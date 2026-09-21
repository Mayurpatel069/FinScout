"""
ETL Pipeline – orchestrates daily ingestion:
  1. Scrape BSE / NSE for new filings
  2. Download PDFs (deduplicated via MD5)
  3. Process & chunk PDFs
  4. Generate embeddings (batched)
  5. Upsert to PostgreSQL + pgvector
  6. Update tsvector search index

Run modes:
  • Scheduled (APScheduler, 6 AM daily)
  • Manual:   python -m etl.pipeline --from-date 2025-07-01
"""
from __future__ import annotations
import asyncio
import uuid
import hashlib
from datetime import date, timedelta
from typing import Sequence
import httpx
import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from models.database import AsyncSessionLocal
from models.company import Company
from models.filing  import Filing, FilingStatus, ReportTypeEnum
from models.chunk   import Chunk, ChunkTypeEnum
from etl.bse_scraper     import BSEScraper, BSEFiling
from etl.nse_scraper     import NSEScraper, NSEFiling
from etl.pdf_processor   import PDFProcessor, TextChunk
from etl.classifier      import classify_company
from services.embedding_service import EmbeddingService
from config import get_settings

log      = structlog.get_logger(__name__)
settings = get_settings()


class ETLPipeline:
    def __init__(self):
        self.pdf_proc  = PDFProcessor(settings.chunk_size_tokens, settings.chunk_overlap_tokens)
        self.emb_svc   = EmbeddingService()

    # ── Public entry point ────────────────────────────────────────
    async def run(
        self,
        from_date: date | None = None,
        to_date: date | None   = None,
        dry_run: bool          = False,
    ) -> dict:
        """Run the full ETL pipeline. Returns a summary dict."""
        from_date = from_date or date.today() - timedelta(days=1)
        to_date   = to_date   or date.today()

        log.info("etl_start", from_date=str(from_date), to_date=str(to_date))
        stats = {"fetched": 0, "skipped_dupe": 0, "processed": 0, "failed": 0, "chunks": 0}

        limits = asyncio.Semaphore(settings.max_concurrent_downloads)

        async with httpx.AsyncClient(
            headers={"User-Agent": "FINSCOUT/1.0 (+https://finscout.in)"},
            follow_redirects=True,
            timeout=60,
        ) as http:
            bse  = BSEScraper(http)
            nse  = NSEScraper(http)
            tasks = []

            async for filing in bse.fetch_filings(from_date, to_date):
                stats["fetched"] += 1
                tasks.append(self._process_filing(filing, http, limits, dry_run))

            async for filing in nse.fetch_filings(from_date, to_date):
                stats["fetched"] += 1
                tasks.append(self._process_filing(filing, http, limits, dry_run))

            results = await asyncio.gather(*tasks, return_exceptions=True)

        for r in results:
            if isinstance(r, Exception):
                stats["failed"] += 1
                log.error("filing_error", error=str(r))
            elif isinstance(r, dict):
                if r.get("skipped"):
                    stats["skipped_dupe"] += 1
                else:
                    stats["processed"] += 1
                    stats["chunks"]    += r.get("chunks", 0)

        log.info("etl_complete", **stats)
        return stats

    # ── Per-filing processing ─────────────────────────────────────
    async def _process_filing(
        self,
        filing: BSEFiling | NSEFiling,
        http: httpx.AsyncClient,
        sem: asyncio.Semaphore,
        dry_run: bool,
    ) -> dict:
        async with sem:
            async with AsyncSessionLocal() as db:
                company = await self._get_or_create_company(db, filing)

                # ── Check for duplicate ──────────────────────────
                dedup_id = getattr(filing, "attachment_id", None) or getattr(filing, "doc_id", "")
                if await self._is_duplicate(db, dedup_id):
                    return {"skipped": True}

                # ── Download PDF ─────────────────────────────────
                pdf_bytes = await self._download_pdf(http, filing.pdf_url)
                if pdf_bytes is None:
                    return {"failed": True}

                checksum = hashlib.md5(pdf_bytes).hexdigest()

                if dry_run:
                    return {"processed": True, "chunks": 0}

                # ── Create Filing record ─────────────────────────
                db_filing = Filing(
                    id=str(uuid.uuid4()),
                    company_id=company.id,
                    report_type=self._map_report_type(filing.report_type),
                    financial_year=filing.financial_year,
                    filing_date=filing.filing_date,
                    pdf_url=filing.pdf_url,
                    file_size_bytes=len(pdf_bytes),
                    status=FilingStatus.PROCESSING,
                    checksum_md5=checksum,
                )
                db.add(db_filing)
                await db.flush()

                # ── Process PDF ──────────────────────────────────
                doc = self.pdf_proc.process(pdf_bytes)
                if doc.error:
                    db_filing.status = FilingStatus.FAILED
                    db_filing.error_message = doc.error
                    await db.commit()
                    return {"failed": True}

                db_filing.page_count = doc.page_count
                db_filing.is_ocr     = doc.is_ocr

                # ── Generate & store chunks ──────────────────────
                chunk_count = await self._store_chunks(
                    db, db_filing, company, doc.chunks
                )

                db_filing.status      = FilingStatus.INDEXED
                db_filing.chunk_count = chunk_count

                # ── Refresh full-text search vectors ────────────
                await db.execute(
                    text(
                        "UPDATE chunks SET search_vector = to_tsvector('english', text) "
                        "WHERE filing_id = :fid AND search_vector IS NULL"
                    ),
                    {"fid": db_filing.id},
                )

                await db.commit()
                log.info("filing_indexed", company=filing.company_name, fy=filing.financial_year, chunks=chunk_count)
                return {"processed": True, "chunks": chunk_count}

    async def _store_chunks(
        self,
        db: AsyncSession,
        filing: Filing,
        company: Company,
        text_chunks: Sequence[TextChunk],
    ) -> int:
        if not text_chunks:
            return 0

        texts = [c.text for c in text_chunks]
        embeddings = await self.emb_svc.embed_batch(texts)

        for tc, emb in zip(text_chunks, embeddings):
            chunk = Chunk(
                id=str(uuid.uuid4()),
                filing_id=filing.id,
                company_id=company.id,
                text=tc.text,
                page_number=tc.page_number,
                chunk_index=tc.chunk_index,
                chunk_type=ChunkTypeEnum(tc.chunk_type),
                section_title=tc.section_title,
                financial_year=filing.financial_year,
                token_count=tc.token_count,
                company_name=company.name,
                industry=company.industry,
                sector=company.sector,
                net_worth=company.net_worth,
                revenue=company.revenue,
                market_cap=company.market_cap,
                embedding=emb,
            )
            db.add(chunk)

        await db.flush()
        return len(text_chunks)

    async def _download_pdf(self, http: httpx.AsyncClient, url: str) -> bytes | None:
        try:
            resp = await http.get(url, timeout=120)
            resp.raise_for_status()
            if "pdf" not in resp.headers.get("content-type", "").lower():
                log.warning("not_pdf", url=url)
            return resp.content
        except Exception as exc:
            log.error("download_failed", url=url, error=str(exc))
            return None

    async def _get_or_create_company(
        self, db: AsyncSession, f: BSEFiling | NSEFiling
    ) -> Company:
        from sqlalchemy import select, or_
        from models.company import ExchangeEnum

        is_nse = isinstance(f, NSEFiling)

        lookup = (
            Company.nse_symbol == f.nse_symbol  # type: ignore[union-attr]
            if is_nse
            else Company.bse_code == f.bse_code  # type: ignore[union-attr]
        )
        row = (await db.execute(select(Company).where(lookup))).scalar_one_or_none()
        if row:
            return row

        tags = classify_company(None, "Unknown", f.company_name)
        company = Company(
            id=str(uuid.uuid4()),
            name=f.company_name,
            cin=None,
            bse_code=getattr(f, "bse_code", None),
            nse_symbol=getattr(f, "nse_symbol", None),
            exchange=ExchangeEnum.NSE if is_nse else ExchangeEnum.BSE,
            industry="Unknown",
            sector=tags["sector_inferred"],
        )
        db.add(company)
        await db.flush()
        return company

    async def _is_duplicate(self, db: AsyncSession, attachment_id: str) -> bool:
        from sqlalchemy import select, exists
        stmt = select(exists().where(Filing.pdf_url.contains(attachment_id)))
        return bool((await db.execute(stmt)).scalar())

    def _map_report_type(self, raw: str) -> ReportTypeEnum:
        raw_l = raw.lower()
        if "integrat" in raw_l: return ReportTypeEnum.INTEGRATED_REPORT
        if "sustain"  in raw_l: return ReportTypeEnum.SUSTAINABILITY
        if "governance" in raw_l: return ReportTypeEnum.CORP_GOVERNANCE
        return ReportTypeEnum.ANNUAL_REPORT


# ── CLI entry ─────────────────────────────────────────────────────
if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="FINSCOUT ETL Pipeline")
    parser.add_argument("--from-date", type=date.fromisoformat)
    parser.add_argument("--to-date",   type=date.fromisoformat)
    parser.add_argument("--dry-run",   action="store_true")
    args = parser.parse_args()

    stats = asyncio.run(
        ETLPipeline().run(
            from_date=args.from_date,
            to_date=args.to_date,
            dry_run=args.dry_run,
        )
    )
    print(stats)

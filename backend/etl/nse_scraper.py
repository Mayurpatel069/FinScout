"""
NSE Scraper – fetches annual report filings from NSE India.
NSE exposes an XBRL / document listing API under its corporate filings section.
"""
from __future__ import annotations
import re
from datetime import date, timedelta
from dataclasses import dataclass
from typing import AsyncIterator
import httpx
import structlog

log = structlog.get_logger(__name__)

NSE_FILING_URL = "https://www.nseindia.com/api/annual-reports"
NSE_DOC_BASE   = "https://www.nseindia.com"

ANNUAL_REPORT_TYPES = {"Annual Report", "Annual Report - Integrated"}


@dataclass
class NSEFiling:
    nse_symbol: str
    company_name: str
    financial_year: str
    report_type: str
    filing_date: date
    pdf_url: str
    doc_id: str


class NSEScraper:
    """
    NSE requires a browser session cookie; we replicate it by first hitting
    the homepage to obtain the session, then calling the API.
    """

    _HEADERS = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/124.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "Referer": "https://www.nseindia.com/",
    }

    def __init__(self, http_client: httpx.AsyncClient):
        self.http       = http_client
        self._sessioned = False

    async def _ensure_session(self):
        """Hit NSE homepage once to acquire cookies required for API calls."""
        if self._sessioned:
            return
        try:
            await self.http.get(
                "https://www.nseindia.com/",
                headers=self._HEADERS,
                timeout=15,
            )
            self._sessioned = True
        except Exception as exc:
            log.warning("nse_session_failed", error=str(exc))

    async def fetch_filings(
        self,
        from_date: date | None = None,
        to_date: date | None   = None,
    ) -> AsyncIterator[NSEFiling]:
        """Yield annual report filings from NSE between two dates."""
        if from_date is None:
            from_date = date.today() - timedelta(days=1)
        if to_date is None:
            to_date = date.today()

        await self._ensure_session()

        params = {
            "index":    "equities",
            "from_date": from_date.strftime("%d-%m-%Y"),
            "to_date":   to_date.strftime("%d-%m-%Y"),
        }

        try:
            resp = await self.http.get(
                NSE_FILING_URL,
                params=params,
                headers={**self._HEADERS, "Accept": "application/json"},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
        except Exception as exc:
            log.error("nse_fetch_failed", error=str(exc))
            return

        for record in data.get("data", []):
            doc_type = record.get("subject", "")
            if not any(t in doc_type for t in ANNUAL_REPORT_TYPES):
                continue
            filing = self._parse_record(record)
            if filing:
                yield filing

    def _parse_record(self, rec: dict) -> NSEFiling | None:
        try:
            filing_date_raw = rec.get("date", "")
            filing_date = date.fromisoformat(filing_date_raw[:10])
        except Exception:
            filing_date = date.today()

        attachments = rec.get("attachments", [])
        pdf_url = ""
        doc_id  = ""
        for att in attachments:
            if att.get("fileExt", "").lower() == "pdf":
                pdf_url = NSE_DOC_BASE + att.get("filePath", "")
                doc_id  = att.get("fileId", "")
                break

        if not pdf_url:
            return None

        return NSEFiling(
            nse_symbol=rec.get("symbol", ""),
            company_name=rec.get("companyName", ""),
            financial_year=self._extract_fy(rec.get("subject", "")),
            report_type=rec.get("subject", "Annual Report"),
            filing_date=filing_date,
            pdf_url=pdf_url,
            doc_id=doc_id,
        )

    def _extract_fy(self, subject: str) -> str:
        m = re.search(r"20\d\d[-–]\d{2,4}", subject)
        if m:
            raw = m.group()
            parts = raw.split("-")
            if len(parts) == 2 and len(parts[1]) == 2:
                return f"{parts[0]}-{parts[1]}"
            return raw
        return f"{date.today().year - 1}-{str(date.today().year)[2:]}"

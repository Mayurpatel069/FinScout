"""
Search service – hybrid semantic + full-text retrieval with metadata filtering
"""
from __future__ import annotations
import re
from typing import Any
from sqlalchemy import select, text, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from models.chunk import Chunk
from models.company import Company
from models.filing import Filing
from services.embedding_service import EmbeddingService
from config import get_settings

settings = get_settings()


class SearchService:
    def __init__(self, db: AsyncSession):
        self.db  = db
        self.emb = EmbeddingService()

    async def search(
        self,
        query: str,
        top_k: int,
        filters: dict[str, Any],
    ) -> tuple[list[dict], int, int]:
        """
        Hybrid search:
          1. Embed query → pgvector cosine similarity (semantic)
          2. Full-text ts_rank (lexical)
          3. Reciprocal Rank Fusion to merge scores
          4. Apply metadata filters
        Returns (chunks, total_count, distinct_company_count)
        """
        embedding = await self.emb.embed(query)
        where_clauses = self._build_filters(filters)

        # ── Semantic (vector) retrieval ──────────────────────────
        semantic_stmt = (
            select(
                Chunk,
                (1 - Chunk.embedding.cosine_distance(embedding)).label("sem_score"),
            )
            .where(and_(*where_clauses))
            .order_by(Chunk.embedding.cosine_distance(embedding))
            .limit(top_k * 3)
        )

        # ── Lexical (full-text) retrieval ────────────────────────
        tsquery = self._to_tsquery(query)
        fts_stmt = (
            select(
                Chunk,
                func.ts_rank(
                    Chunk.search_vector,
                    func.plainto_tsquery("english", query),
                ).label("fts_score"),
            )
            .where(
                and_(
                    *where_clauses,
                    Chunk.search_vector.op("@@")(
                        func.plainto_tsquery("english", query)
                    ),
                )
            )
            .order_by(text("fts_score DESC"))
            .limit(top_k * 3)
        )

        sem_rows = (await self.db.execute(semantic_stmt)).all()
        fts_rows = (await self.db.execute(fts_stmt)).all()

        # ── Reciprocal Rank Fusion ───────────────────────────────
        fused = self._rrf_merge(sem_rows, fts_rows, top_k)

        # ── Total & company counts ───────────────────────────────
        total_stmt = select(func.count()).select_from(Chunk).where(and_(*where_clauses))
        total = (await self.db.execute(total_stmt)).scalar() or 0

        company_ids = {c.company_id for c, _ in fused}
        companies   = len(company_ids)

        chunks = [self._serialize(c, score, query) for c, score in fused]
        return chunks, total, companies

    def _build_filters(self, f: dict[str, Any]) -> list:
        clauses = [Chunk.embedding.isnot(None)]

        if f.get("years"):
            clauses.append(Chunk.financial_year.in_(f["years"]))
        if f.get("industries"):
            clauses.append(Chunk.industry.in_(f["industries"]))
        if f.get("net_worth_min") is not None:
            clauses.append(Chunk.net_worth >= f["net_worth_min"])
        if f.get("net_worth_max") is not None:
            clauses.append(Chunk.net_worth <= f["net_worth_max"])
        if f.get("revenue_min") is not None:
            clauses.append(Chunk.revenue >= f["revenue_min"])
        if f.get("revenue_max") is not None:
            clauses.append(Chunk.revenue <= f["revenue_max"])
        if f.get("chunk_types"):
            clauses.append(Chunk.chunk_type.in_(f["chunk_types"]))

        return clauses

    def _rrf_merge(
        self,
        sem: list,
        fts: list,
        top_k: int,
        k: int = 60,
    ) -> list[tuple[Chunk, float]]:
        scores: dict[str, float] = {}
        chunks: dict[str, Chunk] = {}

        for rank, (chunk, _) in enumerate(sem):
            scores[chunk.id]  = scores.get(chunk.id, 0) + 1 / (k + rank + 1)
            chunks[chunk.id]  = chunk
        for rank, (chunk, _) in enumerate(fts):
            scores[chunk.id]  = scores.get(chunk.id, 0) + 1 / (k + rank + 1)
            chunks[chunk.id]  = chunk

        ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)[:top_k]
        return [(chunks[cid], score) for cid, score in ranked]

    def _to_tsquery(self, query: str) -> str:
        # normalise query to tsquery format
        words = re.sub(r"[^\w\s]", " ", query).split()
        return " & ".join(w for w in words if len(w) > 2)

    def _highlight(self, text: str, query: str) -> str:
        terms = re.sub(r"[^\w\s]", " ", query).lower().split()
        highlighted = text
        for term in terms:
            if len(term) > 2:
                pattern = re.compile(re.escape(term), re.IGNORECASE)
                highlighted = pattern.sub(f'<mark>{term}</mark>', highlighted)
        return highlighted[:600] + ("..." if len(highlighted) > 600 else "")

    def _serialize(self, chunk: Chunk, score: float, query: str) -> dict:
        return {
            "chunk_id":        chunk.id,
            "company_id":      chunk.company_id,
            "company_name":    chunk.company_name,
            "industry":        chunk.industry,
            "financial_year":  chunk.financial_year,
            "page_number":     chunk.page_number,
            "chunk_type":      chunk.chunk_type,
            "text":            chunk.text,
            "highlighted_text": self._highlight(chunk.text, query),
            "relevance_score": round(score, 4),
            "net_worth":       chunk.net_worth,
            "revenue":         chunk.revenue,
            "market_cap":      chunk.market_cap,
            "auditor":         None,
            "pdf_url":         "",
            "filing_id":       chunk.filing_id,
        }

    async def get_suggestions(self, q: str) -> list[dict]:
        # Company name typeahead via trigram similarity
        stmt = (
            select(Company.id, Company.name, Company.industry)
            .where(Company.name.ilike(f"%{q}%"))
            .limit(5)
        )
        rows = (await self.db.execute(stmt)).all()
        return [{"type": "company", "text": r.name, "subtitle": r.industry} for r in rows]

    async def get_trending(self) -> list[dict]:
        from models.search_log import SearchLog
        from sqlalchemy import func
        stmt = (
            select(SearchLog.query, func.count().label("cnt"))
            .group_by(SearchLog.query)
            .order_by(func.count().desc())
            .limit(10)
        )
        rows = (await self.db.execute(stmt)).all()
        if rows:
            return [{"query": r.query, "count": r.cnt} for r in rows]
        # seed defaults until real data accumulates
        defaults = [
            "common control transaction accounting",
            "Ind AS 116 lease liability recognition",
            "related party transactions disclosure",
            "impairment of goodwill Ind AS 36",
            "ESOP accounting Ind AS 102",
            "revenue recognition Ind AS 115",
            "deferred tax asset recognition",
            "going concern disclosure",
            "fair value measurement Ind AS 113",
            "segment reporting Ind AS 108",
        ]
        return [{"query": q, "count": 0} for q in defaults]

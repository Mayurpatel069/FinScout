"""
RAG service – Retrieval-Augmented Generation using Claude
Strict citation-only answers: every claim must be grounded in retrieved chunks.
"""
from __future__ import annotations
import re
import time
from typing import Any
from sqlalchemy.ext.asyncio import AsyncSession
import anthropic

from config import get_settings

settings = get_settings()

SYSTEM_PROMPT = """You are a financial research assistant specialising in Indian listed companies,
Ind AS accounting standards, corporate governance, and SEBI regulations.

CRITICAL RULES — follow without exception:
1. Answer ONLY from the provided document chunks. Never invent information.
2. Every factual claim must cite the source chunk using [CITE:N] where N is the chunk number.
3. Use precise accounting and legal terminology.
4. If the chunks do not contain enough information, say so explicitly.
5. Structure your answer: brief summary, then detailed explanation with citations.
6. Highlight key accounting treatments, Ind AS references, and deviations from norm.
7. Use ₹ for Indian Rupees and maintain consistency in units (Crores unless specified).
"""


class RAGService:
    def __init__(self, db: AsyncSession):
        self.db     = db
        self.client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    async def generate_answer(
        self,
        query: str,
        chunks: list[dict[str, Any]],
        filters: dict[str, Any],
    ) -> dict:
        start = time.time()

        # Build the context document from top-k chunks
        top_chunks = chunks[: settings.rag_top_k]
        context    = self._format_context(top_chunks)

        user_message = f"""USER QUERY: {query}

FILTER CONTEXT: {self._describe_filters(filters)}

RETRIEVED DOCUMENT CHUNKS:
{context}

Provide a comprehensive, cited answer based solely on the above chunks."""

        message = self.client.messages.create(
            model=settings.llm_model,
            max_tokens=2048,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_message}],
        )

        raw_answer = message.content[0].text
        citations  = self._extract_citations(raw_answer, top_chunks)
        confidence = self._estimate_confidence(raw_answer, top_chunks)

        return {
            "answer":             self._clean_answer(raw_answer),
            "citations":          citations,
            "matching_companies": len({c["company_id"] for c in chunks}),
            "matching_reports":   len({c["filing_id"]  for c in chunks}),
            "confidence":         confidence,
            "query_topics":       self._extract_topics(query),
            "processing_time":    round(time.time() - start, 2),
        }

    def _format_context(self, chunks: list[dict]) -> str:
        parts = []
        for i, c in enumerate(chunks, 1):
            parts.append(
                f"[CHUNK {i}] Company: {c['company_name']} | FY: {c['financial_year']} "
                f"| Page: {c['page_number']} | Type: {c['chunk_type']}\n"
                f"{c['text']}\n"
            )
        return "\n".join(parts)

    def _describe_filters(self, f: dict) -> str:
        parts = []
        if f.get("net_worth_max"): parts.append(f"Net Worth ≤ ₹{f['net_worth_max']} Cr")
        if f.get("industries"):    parts.append(f"Industry: {', '.join(f['industries'])}")
        if f.get("years"):         parts.append(f"Years: {', '.join(f['years'])}")
        return "; ".join(parts) or "No specific filters"

    def _extract_citations(self, answer: str, chunks: list[dict]) -> list[dict]:
        cited_nums = set(map(int, re.findall(r"\[CITE:(\d+)\]", answer)))
        citations  = []
        for n in sorted(cited_nums):
            idx = n - 1
            if 0 <= idx < len(chunks):
                c = chunks[idx]
                citations.append({
                    "id":             n,
                    "company":        c["company_name"],
                    "company_id":     c["company_id"],
                    "financial_year": c["financial_year"],
                    "page_number":    c["page_number"],
                    "excerpt":        c["text"][:300] + "...",
                    "pdf_url":        c.get("pdf_url", "#"),
                    "relevance":      c.get("relevance_score", 0.9),
                    "chunk_type":     c["chunk_type"],
                })
        return citations

    def _clean_answer(self, text: str) -> str:
        # Convert [CITE:N] to superscript markers for the frontend
        return re.sub(r"\[CITE:(\d+)\]", r"[\1]", text)

    def _estimate_confidence(self, answer: str, chunks: list[dict]) -> float:
        if not chunks:
            return 0.0
        # Heuristic: average relevance of cited chunks, penalise for hedging language
        cited = set(map(int, re.findall(r"\[CITE:(\d+)\]", answer)))
        if not cited:
            return 0.5
        avg_relevance = sum(
            chunks[n - 1].get("relevance_score", 0.8)
            for n in cited if 0 < n <= len(chunks)
        ) / len(cited)
        hedge_words = ["unclear", "insufficient", "cannot determine", "not found"]
        penalty = 0.05 * sum(1 for w in hedge_words if w in answer.lower())
        return round(min(1.0, max(0.0, avg_relevance - penalty)) * 100, 1)

    def _extract_topics(self, query: str) -> list[str]:
        """Simple keyword extraction for topic badges."""
        topic_map = {
            "common control":     "Common Control",
            "pooling":            "Pooling of Interests",
            "ind as 103":         "Ind AS 103",
            "esop":               "ESOP Accounting",
            "ind as 116":         "Ind AS 116 – Leases",
            "ind as 115":         "Ind AS 115 – Revenue",
            "ind as 109":         "Ind AS 109 – Financial Instruments",
            "related party":      "Related Party Transactions",
            "impairment":         "Impairment",
            "going concern":      "Going Concern",
            "revenue recogni":    "Revenue Recognition",
            "fair value":         "Fair Value Measurement",
            "deferred tax":       "Deferred Tax",
        }
        q_lower = query.lower()
        return [label for keyword, label in topic_map.items() if keyword in q_lower] or ["Financial Reporting"]

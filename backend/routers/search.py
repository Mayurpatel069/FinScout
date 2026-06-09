"""
Search router – handles both semantic vector search and AI-powered RAG queries
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, Field
from typing import Optional
import time

from models.database import get_db
from services.search_service import SearchService
from services.rag_service import RAGService

router = APIRouter()


# ── Request / Response schemas ──────────────────────────────────

class SearchRequest(BaseModel):
    query: str                                   = Field(..., min_length=3, max_length=1000)
    top_k: int                                   = Field(20, ge=1, le=100)
    years: list[str]                             = Field(default_factory=list)
    industries: list[str]                        = Field(default_factory=list)
    sectors: list[str]                           = Field(default_factory=list)
    exchanges: list[str]                         = Field(default_factory=list)
    net_worth_min: Optional[float]               = None
    net_worth_max: Optional[float]               = None
    revenue_min: Optional[float]                 = None
    revenue_max: Optional[float]                 = None
    market_cap_min: Optional[float]              = None
    market_cap_max: Optional[float]              = None
    auditors: list[str]                          = Field(default_factory=list)
    chunk_types: list[str]                       = Field(default_factory=list)
    generate_ai_answer: bool                     = True


class ChunkResult(BaseModel):
    chunk_id: str
    company_id: str
    company_name: str
    industry: Optional[str]
    financial_year: str
    page_number: int
    chunk_type: str
    text: str
    highlighted_text: str
    relevance_score: float
    net_worth: Optional[float]
    revenue: Optional[float]
    market_cap: Optional[float]
    auditor: Optional[str]
    pdf_url: str
    filing_id: str


class Citation(BaseModel):
    id: int
    company: str
    company_id: str
    financial_year: str
    page_number: int
    excerpt: str
    pdf_url: str
    relevance: float
    chunk_type: str


class AIAnswerResponse(BaseModel):
    answer: str
    citations: list[Citation]
    matching_companies: int
    matching_reports: int
    confidence: float
    query_topics: list[str]
    processing_time: float


class SearchResponse(BaseModel):
    results: list[ChunkResult]
    total_results: int
    total_companies: int
    ai_answer: Optional[AIAnswerResponse]
    query_time_ms: float
    filters_applied: dict


# ── Endpoints ────────────────────────────────────────────────────

@router.post("/", response_model=SearchResponse)
async def search(
    req: SearchRequest,
    db: AsyncSession = Depends(get_db),
):
    start = time.time()

    svc = SearchService(db)
    rag = RAGService(db)

    filters = {
        "years":          req.years,
        "industries":     req.industries,
        "sectors":        req.sectors,
        "exchanges":      req.exchanges,
        "net_worth_min":  req.net_worth_min,
        "net_worth_max":  req.net_worth_max,
        "revenue_min":    req.revenue_min,
        "revenue_max":    req.revenue_max,
        "market_cap_min": req.market_cap_min,
        "market_cap_max": req.market_cap_max,
        "auditors":       req.auditors,
        "chunk_types":    req.chunk_types,
    }

    # Run vector + hybrid search
    chunks, total, companies = await svc.search(req.query, req.top_k, filters)

    # Optionally generate RAG answer
    ai_answer = None
    if req.generate_ai_answer and chunks:
        ai_answer = await rag.generate_answer(req.query, chunks, filters)

    elapsed = (time.time() - start) * 1000

    return SearchResponse(
        results=chunks,
        total_results=total,
        total_companies=companies,
        ai_answer=ai_answer,
        query_time_ms=round(elapsed, 1),
        filters_applied={k: v for k, v in filters.items() if v},
    )


@router.get("/suggest")
async def suggest(
    q: str = Query(..., min_length=2),
    db: AsyncSession = Depends(get_db),
):
    """Typeahead suggestions: company names, topics, standard queries."""
    svc = SearchService(db)
    return await svc.get_suggestions(q)


@router.get("/trending")
async def trending(db: AsyncSession = Depends(get_db)):
    """Most-searched topics and trending queries over last 7 days."""
    svc = SearchService(db)
    return await svc.get_trending()

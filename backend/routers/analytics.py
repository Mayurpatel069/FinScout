from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
from pydantic import BaseModel
from models.database import get_db
from models.chunk import Chunk
from models.filing import Filing
from models.company import Company
from typing import Optional

router = APIRouter()


class TrendPoint(BaseModel):
    year: str
    count: int
    companies: int
    new_filings: int


class IndustryBreakdown(BaseModel):
    industry: str
    count: int
    percentage: float


class TopicStat(BaseModel):
    topic: str
    count: int
    trend_pct: float


@router.get("/trends", response_model=list[TrendPoint])
async def filing_trends(db: AsyncSession = Depends(get_db)):
    """Filing count trend by financial year."""
    stmt = (
        select(
            Chunk.financial_year,
            func.count(Chunk.id).label("count"),
            func.count(func.distinct(Chunk.company_id)).label("companies"),
        )
        .group_by(Chunk.financial_year)
        .order_by(Chunk.financial_year)
    )
    rows = (await db.execute(stmt)).all()
    return [TrendPoint(year=r.financial_year, count=r.count, companies=r.companies, new_filings=r.count) for r in rows]


@router.get("/industries", response_model=list[IndustryBreakdown])
async def industry_breakdown(db: AsyncSession = Depends(get_db)):
    """Chunk distribution by industry."""
    total_stmt = select(func.count(Chunk.id))
    total = (await db.execute(total_stmt)).scalar() or 1

    stmt = (
        select(Chunk.industry, func.count(Chunk.id).label("count"))
        .where(Chunk.industry.isnot(None))
        .group_by(Chunk.industry)
        .order_by(func.count(Chunk.id).desc())
        .limit(15)
    )
    rows = (await db.execute(stmt)).all()
    return [IndustryBreakdown(industry=r.industry, count=r.count, percentage=round(r.count / total * 100, 1)) for r in rows]


@router.get("/stats")
async def platform_stats(db: AsyncSession = Depends(get_db)):
    """High-level platform statistics for the dashboard."""
    total_chunks    = (await db.execute(select(func.count(Chunk.id)))).scalar()
    total_companies = (await db.execute(select(func.count(Company.id)))).scalar()
    total_filings   = (await db.execute(select(func.count(Filing.id)).where(Filing.status == "indexed"))).scalar()
    return {
        "total_chunks":    total_chunks,
        "total_companies": total_companies,
        "total_filings":   total_filings,
        "years_covered":   10,
    }


@router.get("/recent-filings")
async def recent_filings(limit: int = Query(20, le=100), db: AsyncSession = Depends(get_db)):
    """Latest indexed filings."""
    stmt = (
        select(Filing, Company.name, Company.exchange)
        .join(Company, Company.id == Filing.company_id)
        .where(Filing.status == "indexed")
        .order_by(Filing.filing_date.desc())
        .limit(limit)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "company":       r.name,
            "exchange":      r.exchange,
            "report_type":   r.Filing.report_type,
            "financial_year": r.Filing.financial_year,
            "filed_date":    str(r.Filing.filing_date),
        }
        for r in rows
    ]

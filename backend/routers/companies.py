from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional
from models.database import get_db
from models.company import Company
from models.filing import Filing

router = APIRouter()


class CompanyOut(BaseModel):
    id: str
    name: str
    cin: str
    bse_code: Optional[str]
    nse_symbol: Optional[str]
    industry: Optional[str]
    sector: Optional[str]
    exchange: str
    market_cap: Optional[float]
    net_worth: Optional[float]
    revenue: Optional[float]
    auditor: Optional[str]
    filing_count: int

    class Config:
        from_attributes = True


@router.get("/", response_model=list[CompanyOut])
async def list_companies(
    q: Optional[str]        = Query(None, description="Search by name"),
    industry: Optional[str] = None,
    exchange: Optional[str] = None,
    net_worth_max: Optional[float] = None,
    limit: int              = Query(50, le=200),
    offset: int             = 0,
    db: AsyncSession        = Depends(get_db),
):
    stmt = (
        select(Company, func.count(Filing.id).label("filing_count"))
        .outerjoin(Filing, Filing.company_id == Company.id)
        .group_by(Company.id)
    )
    if q:
        stmt = stmt.where(Company.name.ilike(f"%{q}%"))
    if industry:
        stmt = stmt.where(Company.industry == industry)
    if exchange:
        stmt = stmt.where(Company.exchange == exchange)
    if net_worth_max is not None:
        stmt = stmt.where(Company.net_worth <= net_worth_max)

    stmt = stmt.order_by(Company.market_cap.desc().nullslast()).offset(offset).limit(limit)
    rows = (await db.execute(stmt)).all()
    results = []
    for row in rows:
        c = row.Company
        out = CompanyOut(
            id=str(c.id), name=c.name, cin=c.cin,
            bse_code=c.bse_code, nse_symbol=c.nse_symbol,
            industry=c.industry, sector=c.sector,
            exchange=c.exchange.value if hasattr(c.exchange, "value") else str(c.exchange),
            market_cap=c.market_cap, net_worth=c.net_worth, revenue=c.revenue,
            auditor=c.auditor, filing_count=row.filing_count,
        )
        results.append(out)
    return results


@router.get("/{company_id}")
async def get_company(company_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(Company).where(Company.id == company_id)
    company = (await db.execute(stmt)).scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company


@router.get("/{company_id}/filings")
async def get_company_filings(company_id: str, db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Filing)
        .where(Filing.company_id == company_id, Filing.status == "indexed")
        .order_by(Filing.financial_year.desc())
    )
    filings = (await db.execute(stmt)).scalars().all()
    return filings

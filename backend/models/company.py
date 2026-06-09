from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, Enum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from models.database import Base
import enum


class ExchangeEnum(str, enum.Enum):
    BSE  = "BSE"
    NSE  = "NSE"
    BOTH = "BOTH"


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[str]          = mapped_column(String(36), primary_key=True)
    name: Mapped[str]         = mapped_column(String(500), nullable=False)
    cin: Mapped[str]          = mapped_column(String(21), unique=True, nullable=False)
    bse_code: Mapped[str | None]   = mapped_column(String(10))
    nse_symbol: Mapped[str | None] = mapped_column(String(20))
    industry: Mapped[str]          = mapped_column(String(200))
    sector: Mapped[str]            = mapped_column(String(200))
    exchange: Mapped[ExchangeEnum] = mapped_column(Enum(ExchangeEnum), default=ExchangeEnum.BSE)
    market_cap: Mapped[float | None]  = mapped_column(Float)     # Crores
    net_worth: Mapped[float | None]   = mapped_column(Float)
    revenue: Mapped[float | None]     = mapped_column(Float)
    auditor: Mapped[str | None]       = mapped_column(String(300))
    website: Mapped[str | None]       = mapped_column(String(500))
    ir_url: Mapped[str | None]        = mapped_column(String(500))
    is_active: Mapped[bool]           = mapped_column(default=True)
    created_at: Mapped[datetime]      = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime]      = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    filings: Mapped[list["Filing"]]   = relationship("Filing", back_populates="company")  # type: ignore

    __table_args__ = (
        Index("ix_companies_name_trgm", "name", postgresql_using="gin",
              postgresql_ops={"name": "gin_trgm_ops"}),
        Index("ix_companies_industry",  "industry"),
        Index("ix_companies_sector",    "sector"),
        Index("ix_companies_net_worth", "net_worth"),
        Index("ix_companies_revenue",   "revenue"),
    )

from datetime import datetime, date
from sqlalchemy import String, Integer, Float, DateTime, Date, Boolean, ForeignKey, Enum, Index, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from models.database import Base
import enum


class ReportTypeEnum(str, enum.Enum):
    ANNUAL_REPORT        = "Annual Report"
    INTEGRATED_REPORT    = "Integrated Report"
    SUSTAINABILITY       = "Sustainability Report"
    CORP_GOVERNANCE      = "Corporate Governance Report"
    FINANCIAL_STATEMENTS = "Standalone Financial Statements"
    CONCALL_TRANSCRIPT   = "Concall Transcript"


class FilingStatus(str, enum.Enum):
    PENDING     = "pending"
    DOWNLOADING = "downloading"
    PROCESSING  = "processing"
    INDEXED     = "indexed"
    FAILED      = "failed"


class Filing(Base):
    __tablename__ = "filings"

    id: Mapped[str]                   = mapped_column(String(36), primary_key=True)
    company_id: Mapped[str]           = mapped_column(ForeignKey("companies.id"), nullable=False)
    report_type: Mapped[ReportTypeEnum] = mapped_column(Enum(ReportTypeEnum))
    financial_year: Mapped[str]       = mapped_column(String(10))           # e.g. "2024-25"
    filing_date: Mapped[date | None]  = mapped_column(Date)
    pdf_url: Mapped[str]              = mapped_column(String(1000))
    s3_key: Mapped[str | None]        = mapped_column(String(500))
    file_size_bytes: Mapped[int | None] = mapped_column(Integer)
    page_count: Mapped[int | None]    = mapped_column(Integer)
    status: Mapped[FilingStatus]      = mapped_column(Enum(FilingStatus), default=FilingStatus.PENDING)
    is_ocr: Mapped[bool]              = mapped_column(Boolean, default=False)
    checksum_md5: Mapped[str | None]  = mapped_column(String(32))           # for dedup
    chunk_count: Mapped[int]          = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime]      = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime]      = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    company: Mapped["Company"] = relationship("Company", back_populates="filings")  # type: ignore
    chunks: Mapped[list["Chunk"]] = relationship("Chunk", back_populates="filing")  # type: ignore

    __table_args__ = (
        Index("ix_filings_company_fy", "company_id", "financial_year"),
        Index("ix_filings_status",     "status"),
        Index("ix_filings_date",       "filing_date"),
        Index("uq_filings_checksum",   "checksum_md5", unique=True),
    )

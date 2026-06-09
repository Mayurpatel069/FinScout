from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, ForeignKey, Enum, Index, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import JSONB
from pgvector.sqlalchemy import Vector
from models.database import Base
from config import get_settings
import enum

settings = get_settings()


class ChunkTypeEnum(str, enum.Enum):
    PARAGRAPH  = "paragraph"
    TABLE      = "table"
    NOTE       = "note"           # Note to accounts
    POLICY     = "policy"         # Accounting policy
    MDA        = "mda"            # MD&A section
    GOVERNANCE = "governance"
    AUDITOR    = "auditor"
    DIRECTOR   = "director"
    SCHEDULE   = "schedule"


class Chunk(Base):
    __tablename__ = "chunks"

    id: Mapped[str]            = mapped_column(String(36), primary_key=True)
    filing_id: Mapped[str]     = mapped_column(ForeignKey("filings.id"), nullable=False)
    company_id: Mapped[str]    = mapped_column(ForeignKey("companies.id"), nullable=False)
    text: Mapped[str]          = mapped_column(Text, nullable=False)
    page_number: Mapped[int]   = mapped_column(Integer)
    chunk_index: Mapped[int]   = mapped_column(Integer)          # position in filing
    chunk_type: Mapped[ChunkTypeEnum] = mapped_column(Enum(ChunkTypeEnum))
    section_title: Mapped[str | None] = mapped_column(String(500))
    financial_year: Mapped[str]       = mapped_column(String(10))
    token_count: Mapped[int | None]   = mapped_column(Integer)

    # Denormalized company metadata for fast filtering during vector search
    company_name: Mapped[str]        = mapped_column(String(500))
    industry: Mapped[str | None]     = mapped_column(String(200))
    sector: Mapped[str | None]       = mapped_column(String(200))
    net_worth: Mapped[float | None]  = mapped_column(Float)
    revenue: Mapped[float | None]    = mapped_column(Float)
    market_cap: Mapped[float | None] = mapped_column(Float)

    # Full-text search vector (tsvector)
    search_vector: Mapped[str | None] = mapped_column(
        "search_vector",
        Text,
        nullable=True,
    )

    # Semantic embedding vector  (pgvector)
    embedding: Mapped[list[float] | None] = mapped_column(
        Vector(settings.embedding_dimensions),
        nullable=True,
    )

    extra_meta: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime]    = mapped_column(DateTime, default=datetime.utcnow)

    filing: Mapped["Filing"] = relationship("Filing", back_populates="chunks")  # type: ignore

    __table_args__ = (
        # HNSW index for fast ANN search – tune m/ef_construction for your scale
        Index(
            "ix_chunks_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
        Index("ix_chunks_filing",       "filing_id"),
        Index("ix_chunks_company",      "company_id"),
        Index("ix_chunks_fy",           "financial_year"),
        Index("ix_chunks_type",         "chunk_type"),
        Index("ix_chunks_net_worth",    "net_worth"),
        Index("ix_chunks_revenue",      "revenue"),
        # Full-text GIN index
        Index("ix_chunks_fts", "search_vector", postgresql_using="gin"),
    )

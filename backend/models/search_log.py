from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, ForeignKey, Text
from sqlalchemy.dialects.postgresql import JSONB, ARRAY, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column
from models.database import Base


class SearchLog(Base):
    __tablename__ = "search_logs"

    id: Mapped[str]               = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str | None]   = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    query: Mapped[str]            = mapped_column(Text, nullable=False)
    filters: Mapped[dict | None]  = mapped_column(JSONB)
    result_count: Mapped[int | None]    = mapped_column(Integer)
    query_time_ms: Mapped[float | None] = mapped_column(Float)
    ai_confidence: Mapped[float | None] = mapped_column(Float)
    created_at: Mapped[datetime]        = mapped_column(DateTime, default=datetime.utcnow)

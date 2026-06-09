from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Enum
from sqlalchemy.orm import Mapped, mapped_column
from models.database import Base
import enum


class UserRole(str, enum.Enum):
    ADMIN   = "admin"
    ANALYST = "analyst"
    AUDITOR = "auditor"
    VIEWER  = "viewer"


class User(Base):
    __tablename__ = "users"

    id:              Mapped[str]      = mapped_column(String(36), primary_key=True)
    email:           Mapped[str]      = mapped_column(String(255), unique=True, nullable=False)
    hashed_password: Mapped[str]      = mapped_column(String(500), nullable=False)
    full_name:       Mapped[str|None] = mapped_column(String(300))
    organisation:    Mapped[str|None] = mapped_column(String(300))
    role:            Mapped[UserRole] = mapped_column(Enum(UserRole), default=UserRole.ANALYST)
    is_active:       Mapped[bool]     = mapped_column(Boolean, default=True)
    api_key_hash:    Mapped[str|None] = mapped_column(String(64), unique=True)
    last_login:      Mapped[datetime|None] = mapped_column(DateTime)
    created_at:      Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

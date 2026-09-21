from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # App
    app_name: str = "FINSCOUT API"
    app_version: str = "1.0.0"
    debug: bool = False
    allowed_origins: list[str] = ["http://localhost:3000", "https://finscout.in"]

    # Database
    database_url: str = "postgresql+asyncpg://finscout:password@localhost:5432/finscout"
    db_pool_size: int = 20
    db_max_overflow: int = 10

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # AI
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    embedding_model: str = "text-embedding-3-large"
    embedding_dimensions: int = 3072
    llm_model: str = "claude-sonnet-4-6"

    # S3
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_region: str = "ap-south-1"
    s3_bucket: str = "finscout-reports"

    # ETL
    bse_base_url: str = "https://www.bseindia.com"
    nse_base_url: str = "https://www.nseindia.com"
    etl_schedule_cron: str = "0 6 * * *"          # 6 AM daily
    max_concurrent_downloads: int = 5
    pdf_max_pages: int = 1000
    chunk_size_tokens: int = 400
    chunk_overlap_tokens: int = 80

    # Search
    search_top_k: int = 20
    rag_top_k: int = 8
    min_relevance_score: float = 0.65

    # Auth
    jwt_secret_key: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440    # 24 hours

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()

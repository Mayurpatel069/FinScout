"""
Celery tasks – called by the Beat scheduler or triggered manually.
"""
import asyncio
from datetime import date
from etl.celery_app import app
import structlog

log = structlog.get_logger(__name__)


@app.task(name="etl.tasks.run_daily_etl", bind=True, max_retries=2)
def run_daily_etl(self, from_date: str | None = None, to_date: str | None = None):
    """Run the full BSE + NSE ETL pipeline for the given date range."""
    from etl.pipeline import ETLPipeline

    fd = date.fromisoformat(from_date) if from_date else None
    td = date.fromisoformat(to_date)   if to_date   else None

    try:
        stats = asyncio.run(ETLPipeline().run(from_date=fd, to_date=td))
        log.info("celery_etl_done", **stats)
        return stats
    except Exception as exc:
        log.error("celery_etl_failed", error=str(exc))
        raise self.retry(exc=exc, countdown=300)

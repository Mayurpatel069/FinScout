"""
Celery application – task queue for async ETL jobs.
Worker:    celery -A etl.celery_app worker -Q etl -c 2 --loglevel=info
Scheduler: celery -A etl.celery_app beat --loglevel=info
"""
from celery import Celery
from celery.schedules import crontab
from config import get_settings

settings = get_settings()

app = Celery(
    "finscout",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["etl.tasks"],
)

app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_routes={"etl.tasks.*": {"queue": "etl"}},
    worker_prefetch_multiplier=1,
    task_acks_late=True,
)

app.conf.beat_schedule = {
    "daily-etl-bse-nse": {
        "task": "etl.tasks.run_daily_etl",
        "schedule": crontab(hour=6, minute=0),   # 6 AM IST daily
    },
}

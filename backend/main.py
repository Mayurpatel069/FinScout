"""
FINSCOUT API  –  Enterprise Annual Report Research Platform
FastAPI application entry point
"""
from contextlib import asynccontextmanager
import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from models.database import init_db
from routers import search, companies, filings, analytics, auth

log = structlog.get_logger()
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("startup", app=settings.app_name, version=settings.app_version)
    await init_db()
    yield
    log.info("shutdown")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-powered search across Indian listed-company annual reports",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── Middleware ──────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=500)


# ── Global error handler ────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    log.error("unhandled_exception", path=request.url.path, error=str(exc))
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# ── Health check ────────────────────────────────────────────────
@app.get("/health", tags=["system"])
async def health():
    return {"status": "ok", "version": settings.app_version}


# ── Routers ─────────────────────────────────────────────────────
app.include_router(auth.router,      prefix="/api/v1/auth",      tags=["auth"])
app.include_router(search.router,    prefix="/api/v1/search",    tags=["search"])
app.include_router(companies.router, prefix="/api/v1/companies", tags=["companies"])
app.include_router(filings.router,   prefix="/api/v1/filings",   tags=["filings"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])

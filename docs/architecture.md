# FINSCOUT — Enterprise Architecture Document

**Platform:** AI Research Platform for Indian Listed Company Annual Reports  
**Version:** 1.0  
**Stack:** Next.js · FastAPI · PostgreSQL + pgvector · Claude AI · AWS

---

## 1. System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USERS                                         │
│   Auditors · Valuers · Investment Bankers · Analysts · Big 4 Firms      │
└─────────────────────────┬───────────────────────────────────────────────┘
                          │  HTTPS
┌─────────────────────────▼───────────────────────────────────────────────┐
│                    FRONTEND  (Next.js 14)                               │
│  • Search Page (Google-like UX)                                        │
│  • AI Answer with Citations                                             │
│  • Filter Panel (Industry / NW / Revenue / Year / Exchange)            │
│  • PDF Viewer with page-level navigation                               │
│  • Analytics Dashboard (Recharts)                                      │
└─────────────────────────┬───────────────────────────────────────────────┘
                          │  REST / JSON
┌─────────────────────────▼───────────────────────────────────────────────┐
│                     API  (FastAPI)                                      │
│  /api/v1/search      → Hybrid Search (vector + FTS)                   │
│  /api/v1/search      → RAG Answer Generation (Claude)                 │
│  /api/v1/companies   → Company metadata & filings list                │
│  /api/v1/filings     → Filing detail & chunk retrieval                │
│  /api/v1/analytics   → Trend data, industry stats                     │
│  /api/v1/auth        → JWT authentication                             │
└──────┬───────────────────────────────────────────┬──────────────────────┘
       │                                          │
┌──────▼──────────────┐                ┌──────────▼──────────────────────┐
│   PostgreSQL 16      │                │        External AI APIs         │
│   + pgvector         │                │  • OpenAI text-embedding-3-large│
│                      │                │  • Anthropic Claude (RAG)       │
│  companies           │                └─────────────────────────────────┘
│  filings             │
│  chunks (embeddings) │                ┌─────────────────────────────────┐
│  users               │                │          AWS S3                 │
│  search_logs         │                │  PDF Storage (50K+ files)       │
└──────────────────────┘                └─────────────────────────────────┘
                          ▲
          ┌───────────────┴───────────────────┐
          │          ETL PIPELINE             │
          │  (Celery Workers + APScheduler)   │
          │                                   │
          │  1. BSE API Scraper               │
          │  2. NSE Scraper                   │
          │  3. PDF Downloader                │
          │  4. PyMuPDF + OCR Processor       │
          │  5. Chunk Splitter                │
          │  6. OpenAI Embeddings Batch       │
          │  7. pgvector Upsert               │
          └───────────────────────────────────┘
                          ▲
          ┌───────────────┴───────────────────┐
          │         DATA SOURCES              │
          │  • BSE India API                  │
          │  • NSE India website              │
          │  • Company IR websites            │
          └───────────────────────────────────┘
```

---

## 2. Database Schema

### Key Tables

| Table | Rows (est.) | Purpose |
|-------|-------------|---------|
| companies | 5,200 | Master company registry |
| filings | 52,400 | PDF filing metadata |
| chunks | 100M+ | Text chunks with embeddings |
| users | — | Auth & access control |
| search_logs | — | Analytics & trending |
| etl_runs | — | Pipeline history |

### Vector Search Architecture

```sql
-- Semantic search with metadata pre-filtering
SELECT c.*, 1 - (c.embedding <=> $query_embedding) AS score
FROM chunks c
WHERE
    c.net_worth <= 500                 -- metadata filter FIRST
    AND c.financial_year = '2024-25'
    AND c.industry IN ('Manufacturing')
ORDER BY c.embedding <=> $query_embedding   -- ANN search
LIMIT 20;
```

**Index:** HNSW (`m=16`, `ef_construction=128`) — supports ~1M queries/day at <100ms p99 on 100M vectors with pre-filtering.

### Full-Text Search

```sql
-- Lexical search via tsvector
SELECT * FROM chunks
WHERE search_vector @@ plainto_tsquery('english', 'common control pooling')
ORDER BY ts_rank(search_vector, plainto_tsquery('english', 'common control pooling')) DESC;
```

---

## 3. Search Architecture — Hybrid RRF

```
Query: "common control accounting in manufacturing"
          │
          ├──► Embedding (OpenAI)  ──► Vector Search (pgvector HNSW)
          │                              Top 60 chunks by cosine similarity
          │
          └──► Tokenise             ──► Full-Text Search (tsvector GIN)
                                         Top 60 chunks by ts_rank
                                               │
                                    Reciprocal Rank Fusion (k=60)
                                               │
                                    Unified Top-20 by RRF score
                                               │
                                    RAG: Top-8 → Claude API
                                               │
                                    Structured Answer + Citations
```

---

## 4. RAG Pipeline

```
User Query
    │
    ▼
Query Analysis (extract filters: NW range, industry, year, topic)
    │
    ▼
Vector Search + FTS → Top-8 Chunks
    │
    ▼
Prompt Construction:
  [SYSTEM] Financial research assistant. Cite every claim with [CITE:N].
  [CHUNKS] 8 annotated document excerpts (company, FY, page, type)
  [QUERY]  User's question + detected filters
    │
    ▼
Claude API (claude-opus-4-7, 2048 max tokens)
    │
    ▼
Response Parsing:
  • Extract [CITE:N] references
  • Map back to chunk metadata
  • Compute confidence score
  • Return structured response
```

---

## 5. ETL Pipeline — Daily Ingestion

```
6:00 AM  Celery Beat triggers ETL task
    │
    ▼
BSE API  ──► Fetch filings (yesterday to today, category=Annual Report)
NSE Web  ──► Scrape filing announcements
    │
    ▼
For each new filing:
  ├── Check MD5 checksum → skip if duplicate
  ├── Download PDF (async, max 5 concurrent)
  ├── Upload raw PDF to S3
  ├── Process with PyMuPDF:
  │     ├── Text extraction (page-by-page)
  │     ├── OCR fallback (Tesseract) for scanned pages
  │     ├── Table extraction (pdfplumber)
  │     └── Section classification (regex rules)
  ├── Chunk splitting (~400 tokens, 80 overlap)
  ├── Batch embed (OpenAI text-embedding-3-large, 100/batch)
  └── Upsert to PostgreSQL + pgvector
    │
    ▼
Update tsvector trigger fires automatically
    │
    ▼
Log ETL run stats → etl_runs table
```

---

## 6. API Design

### POST /api/v1/search
```json
{
  "query": "How is common control accounting done?",
  "top_k": 20,
  "years": ["2024-25"],
  "industries": ["Manufacturing"],
  "net_worth_max": 500,
  "generate_ai_answer": true
}
```

Response includes:
- `results[]` — Ranked chunks with highlighted text
- `ai_answer` — RAG-generated answer with citations
- `total_results` — Count of matching chunks
- `total_companies` — Distinct companies matched
- `query_time_ms` — Total server-side latency

### GET /api/v1/companies?q=tata&industry=IT&net_worth_max=500
### GET /api/v1/analytics/trends
### GET /api/v1/analytics/industries
### GET /api/v1/analytics/stats

---

## 7. Technology Stack Summary

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js 14, TypeScript, Tailwind | SSR, type-safe, fast |
| API | FastAPI, Pydantic v2 | Async, auto-docs, validation |
| Database | PostgreSQL 16 + pgvector | ACID + ANN search in one DB |
| Vector Index | HNSW (pgvector) | Best recall/speed tradeoff |
| Full-text | tsvector + GIN | Zero extra infra |
| Embeddings | OpenAI text-embedding-3-large | Best semantic quality |
| LLM / RAG | Anthropic Claude (claude-opus-4-7) | Citation compliance |
| PDF | PyMuPDF + pdfplumber + Tesseract | Complete extraction |
| Task Queue | Celery + Redis | Distributed ETL |
| Object Store | AWS S3 (ap-south-1) | Durable PDF archive |
| Container | Docker + Docker Compose | Reproducible deploys |
| Monitoring | structlog + CloudWatch | Structured observability |

---

## 8. Scalability Design

### Current Target
| Metric | Target | Approach |
|--------|--------|---------|
| Annual Reports | 52,400+ | Streaming ETL, S3 storage |
| Text Chunks | 100M+ | pgvector HNSW, pg partitioning |
| Concurrent Users | 500+ | FastAPI async + connection pooling |
| Search Latency | <5s p95 | Pre-filtering + HNSW ANN |
| RAG Latency | <10s p95 | Claude streaming, cache |

### Scaling Path (100M+ chunks)
1. **Partition `chunks` by `financial_year`** — PostgreSQL range partitioning
2. **Read replicas** — Route search queries to replicas
3. **Redis cache** — Cache embedding results and common queries (TTL 24h)
4. **Pinecone migration** — If pgvector hits limits at 500M+ vectors

---

## 9. Security & Compliance

### Data Security
- All API endpoints require JWT authentication
- PDFs stored in private S3 buckets (no public access)
- Database credentials via environment variables (never hardcoded)
- HTTPS enforced end-to-end
- Rate limiting: 100 searches/minute per API key

### Data Compliance
- All data sourced from **publicly available** BSE/NSE filings
- No personal data collection beyond user accounts
- GDPR/PDPA-compliant user data handling
- Audit log for all searches (`search_logs` table)
- No redistribution of full PDFs — links to original BSE/NSE URLs

### Input Validation
- All user inputs validated via Pydantic v2 schemas
- SQL injection: zero risk (SQLAlchemy ORM, parameterised queries)
- Prompt injection: system prompt separation, no user text in system role
- XSS: Next.js escaping + `dangerouslySetInnerHTML` only for pre-processed text

---

## 10. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1–4)
- [ ] PostgreSQL + pgvector setup
- [ ] BSE scraper (filing fetch + PDF download)
- [ ] PDF processor (text + OCR + tables)
- [ ] Embedding pipeline + chunk storage
- [ ] Basic vector search endpoint
- [ ] Frontend home page + search results

### Phase 2 — AI Layer (Weeks 5–8)
- [ ] RAG service (Claude integration)
- [ ] Citation extraction and rendering
- [ ] Advanced filters (NW, revenue, industry)
- [ ] Analytics dashboard
- [ ] NSE scraper

### Phase 3 — Production (Weeks 9–12)
- [ ] Auth & user accounts
- [ ] PDF viewer with page highlighting
- [ ] Company profile pages
- [ ] Saved searches & alerts
- [ ] Docker + AWS ECS deployment
- [ ] Monitoring & alerting
- [ ] NSE + company IR website crawlers

### Phase 4 — Enterprise (Months 4–6)
- [ ] API access for programmatic queries
- [ ] Excel/PDF export of search results
- [ ] Sector benchmarking reports
- [ ] Webhook alerts for new filings
- [ ] White-label offering for Big 4 firms

---

## 11. Directory Structure

```
Universal Search/
├── frontend/               Next.js application
│   ├── app/
│   │   ├── page.tsx        Home / search landing
│   │   ├── search/         Search results + AI answer
│   │   └── analytics/      Analytics dashboard
│   ├── components/         Reusable UI components
│   └── lib/                Types, mock data, constants
│
├── backend/                FastAPI application
│   ├── main.py             App entry point
│   ├── config.py           Settings (pydantic-settings)
│   ├── routers/            API route handlers
│   ├── models/             SQLAlchemy ORM models
│   ├── services/           Business logic
│   │   ├── search_service.py   Hybrid RRF search
│   │   ├── rag_service.py      Claude RAG pipeline
│   │   └── embedding_service.py  OpenAI embeddings
│   └── etl/                Data ingestion pipeline
│       ├── bse_scraper.py  BSE filing fetcher
│       ├── pdf_processor.py  Text/table/OCR extraction
│       └── pipeline.py     Orchestrator
│
├── database/
│   └── schema.sql          Complete PostgreSQL schema
│
├── docker/
│   ├── docker-compose.yml  Full-stack local/prod setup
│   ├── Dockerfile.frontend
│   └── Dockerfile.backend
│
└── docs/
    └── architecture.md     This document
```

---

## 12. Quick Start

```bash
# 1. Clone and configure
cp .env.example .env
# Fill: OPENAI_API_KEY, ANTHROPIC_API_KEY, POSTGRES_PASSWORD

# 2. Start infrastructure
docker compose up -d postgres redis

# 3. Run database schema
docker compose exec postgres psql -U finscout -d finscout -f /docker-entrypoint-initdb.d/01_schema.sql

# 4. Start backend
cd backend && pip install -r requirements.txt
uvicorn main:app --reload

# 5. Start frontend
cd frontend && npm install && npm run dev

# 6. Run ETL (manual first run)
python -m etl.pipeline --from-date 2024-04-01 --to-date 2025-07-31

# 7. Open browser
open http://localhost:3000
```

---

*FINSCOUT — Built for Indian financial research professionals.*  
*Data sourced from BSE India and NSE India public disclosures.*

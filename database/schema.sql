-- ═══════════════════════════════════════════════════════════════
-- FINSCOUT  –  PostgreSQL Schema with pgvector
-- Run with: psql -d finscout -f schema.sql
-- ═══════════════════════════════════════════════════════════════

-- Prerequisites
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;       -- trigram similarity for name search
CREATE EXTENSION IF NOT EXISTS btree_gin;

-- ── Enumerations ─────────────────────────────────────────────────
CREATE TYPE exchange_enum   AS ENUM ('BSE','NSE','BOTH');
CREATE TYPE report_type     AS ENUM (
    'Annual Report',
    'Integrated Report',
    'Sustainability Report',
    'Corporate Governance Report',
    'Standalone Financial Statements',
    'Concall Transcript'
);
CREATE TYPE filing_status   AS ENUM ('pending','downloading','processing','indexed','failed');
CREATE TYPE chunk_type_enum AS ENUM (
    'paragraph','table','note','policy','mda',
    'governance','auditor','director','schedule'
);
CREATE TYPE user_role       AS ENUM ('admin','analyst','auditor','viewer');

-- ────────────────────────────────────────────────────────────────
-- companies
-- ────────────────────────────────────────────────────────────────
CREATE TABLE companies (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            TEXT        NOT NULL,
    cin             VARCHAR(21) UNIQUE NOT NULL,
    bse_code        VARCHAR(10),
    nse_symbol      VARCHAR(20),
    isin            VARCHAR(12),
    industry        VARCHAR(200),
    sector          VARCHAR(200),
    sub_sector      VARCHAR(200),
    exchange        exchange_enum NOT NULL DEFAULT 'BSE',
    market_cap      NUMERIC(18,2),          -- ₹ Crores
    net_worth       NUMERIC(18,2),          -- ₹ Crores
    revenue         NUMERIC(18,2),          -- ₹ Crores
    total_assets    NUMERIC(18,2),
    auditor         VARCHAR(300),
    website         TEXT,
    ir_url          TEXT,
    registered_state VARCHAR(100),
    year_of_incorporation INT,
    is_active       BOOLEAN     DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ix_companies_name_trgm  ON companies USING GIN (name gin_trgm_ops);
CREATE INDEX ix_companies_cin        ON companies (cin);
CREATE INDEX ix_companies_bse        ON companies (bse_code) WHERE bse_code IS NOT NULL;
CREATE INDEX ix_companies_nse        ON companies (nse_symbol) WHERE nse_symbol IS NOT NULL;
CREATE INDEX ix_companies_industry   ON companies (industry);
CREATE INDEX ix_companies_sector     ON companies (sector);
CREATE INDEX ix_companies_net_worth  ON companies (net_worth);
CREATE INDEX ix_companies_revenue    ON companies (revenue);
CREATE INDEX ix_companies_market_cap ON companies (market_cap);

-- ────────────────────────────────────────────────────────────────
-- filings
-- ────────────────────────────────────────────────────────────────
CREATE TABLE filings (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id      UUID        NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    report_type     report_type NOT NULL DEFAULT 'Annual Report',
    financial_year  VARCHAR(10) NOT NULL,       -- e.g. '2024-25'
    filing_date     DATE,
    pdf_url         TEXT        NOT NULL,
    s3_key          TEXT,                       -- s3://bucket/key.pdf
    file_size_bytes BIGINT,
    page_count      INT,
    is_ocr          BOOLEAN     DEFAULT FALSE,
    status          filing_status NOT NULL DEFAULT 'pending',
    checksum_md5    VARCHAR(32) UNIQUE,          -- deduplication
    chunk_count     INT         DEFAULT 0,
    error_message   TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ix_filings_company    ON filings (company_id);
CREATE INDEX ix_filings_fy         ON filings (financial_year);
CREATE INDEX ix_filings_status     ON filings (status);
CREATE INDEX ix_filings_date       ON filings (filing_date DESC);
CREATE INDEX ix_filings_company_fy ON filings (company_id, financial_year);

-- ────────────────────────────────────────────────────────────────
-- chunks  –  the core search table
-- ────────────────────────────────────────────────────────────────
CREATE TABLE chunks (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    filing_id       UUID            NOT NULL REFERENCES filings(id) ON DELETE CASCADE,
    company_id      UUID            NOT NULL REFERENCES companies(id) ON DELETE CASCADE,

    -- Content
    text            TEXT            NOT NULL,
    page_number     INT             NOT NULL,
    chunk_index     INT             NOT NULL,
    chunk_type      chunk_type_enum NOT NULL DEFAULT 'paragraph',
    section_title   TEXT,
    token_count     INT,

    -- Denormalised metadata for fast pre-filtering
    company_name    TEXT            NOT NULL,
    financial_year  VARCHAR(10)     NOT NULL,
    industry        VARCHAR(200),
    sector          VARCHAR(200),
    net_worth       NUMERIC(18,2),
    revenue         NUMERIC(18,2),
    market_cap      NUMERIC(18,2),
    auditor         VARCHAR(300),

    -- Full-text search
    search_vector   TSVECTOR,

    -- Semantic vector  (text-embedding-3-large = 3072 dims)
    embedding       VECTOR(3072),

    extra_meta      JSONB,
    created_at      TIMESTAMPTZ     DEFAULT NOW()
);

-- Semantic ANN index (HNSW – best for high-throughput production)
CREATE INDEX ix_chunks_embedding_hnsw ON chunks USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 128);

-- Full-text GIN index
CREATE INDEX ix_chunks_fts        ON chunks USING GIN (search_vector);

-- Filter indexes (used in WHERE before vector search)
CREATE INDEX ix_chunks_filing      ON chunks (filing_id);
CREATE INDEX ix_chunks_company     ON chunks (company_id);
CREATE INDEX ix_chunks_fy          ON chunks (financial_year);
CREATE INDEX ix_chunks_type        ON chunks (chunk_type);
CREATE INDEX ix_chunks_net_worth   ON chunks (net_worth);
CREATE INDEX ix_chunks_revenue     ON chunks (revenue);
CREATE INDEX ix_chunks_industry    ON chunks (industry);
CREATE INDEX ix_chunks_market_cap  ON chunks (market_cap);

-- Auto-populate tsvector on insert/update
CREATE OR REPLACE FUNCTION chunks_search_vector_update() RETURNS trigger AS $$
BEGIN
    NEW.search_vector := to_tsvector('english', coalesce(NEW.text,''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER chunks_tsvector_trigger
    BEFORE INSERT OR UPDATE OF text ON chunks
    FOR EACH ROW EXECUTE FUNCTION chunks_search_vector_update();

-- ────────────────────────────────────────────────────────────────
-- users
-- ────────────────────────────────────────────────────────────────
CREATE TABLE users (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    hashed_password TEXT        NOT NULL,
    full_name       TEXT,
    organisation    TEXT,
    role            user_role   NOT NULL DEFAULT 'analyst',
    is_active       BOOLEAN     DEFAULT TRUE,
    api_key_hash    TEXT UNIQUE,
    last_login      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────────
-- search_logs  –  analytics & trending
-- ────────────────────────────────────────────────────────────────
CREATE TABLE search_logs (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID        REFERENCES users(id) ON DELETE SET NULL,
    query           TEXT        NOT NULL,
    filters         JSONB,
    result_count    INT,
    top_company_ids UUID[],
    query_time_ms   NUMERIC(8,2),
    ai_confidence   NUMERIC(5,2),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ix_search_logs_created ON search_logs (created_at DESC);
CREATE INDEX ix_search_logs_query   ON search_logs USING GIN (to_tsvector('english', query));

-- ────────────────────────────────────────────────────────────────
-- saved_searches
-- ────────────────────────────────────────────────────────────────
CREATE TABLE saved_searches (
    id          UUID    PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,
    query       TEXT    NOT NULL,
    filters     JSONB,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────────
-- etl_runs  –  pipeline history
-- ────────────────────────────────────────────────────────────────
CREATE TABLE etl_runs (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_date        DATE        NOT NULL,
    source          VARCHAR(10) DEFAULT 'BSE',
    filings_fetched INT         DEFAULT 0,
    filings_indexed INT         DEFAULT 0,
    filings_skipped INT         DEFAULT 0,
    filings_failed  INT         DEFAULT 0,
    chunks_created  INT         DEFAULT 0,
    duration_secs   NUMERIC(10,2),
    error           TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────────
-- Useful views
-- ────────────────────────────────────────────────────────────────

-- Company + latest filing summary
CREATE VIEW company_summary AS
SELECT
    c.id,
    c.name,
    c.cin,
    c.bse_code,
    c.nse_symbol,
    c.industry,
    c.sector,
    c.exchange,
    c.market_cap,
    c.net_worth,
    c.revenue,
    c.auditor,
    COUNT(f.id)                 AS filing_count,
    MAX(f.financial_year)       AS latest_fy,
    SUM(f.chunk_count)          AS total_chunks
FROM companies c
LEFT JOIN filings f ON f.company_id = c.id AND f.status = 'indexed'
GROUP BY c.id;

-- Topic frequency by year (for analytics dashboard)
CREATE VIEW topic_frequency AS
SELECT
    financial_year,
    chunk_type,
    COUNT(*)                    AS occurrence_count,
    COUNT(DISTINCT company_id)  AS company_count
FROM chunks
GROUP BY financial_year, chunk_type
ORDER BY financial_year DESC, occurrence_count DESC;

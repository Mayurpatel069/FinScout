// All API calls go through Next.js rewrites → proxied to FastAPI backend.
// No CORS issues; no NEXT_PUBLIC_ env var needed in fetch calls.

// ── Request & Response types (mirror backend Pydantic models) ────

export interface SearchRequest {
  query: string;
  top_k?: number;
  years?: string[];
  industries?: string[];
  sectors?: string[];
  exchanges?: string[];
  net_worth_min?: number | null;
  net_worth_max?: number | null;
  revenue_min?: number | null;
  revenue_max?: number | null;
  market_cap_min?: number | null;
  market_cap_max?: number | null;
  auditors?: string[];
  chunk_types?: string[];
  generate_ai_answer?: boolean;
}

export interface ChunkResult {
  chunk_id: string;
  company_id: string;
  company_name: string;
  industry: string | null;
  financial_year: string;
  page_number: number;
  chunk_type: string;
  text: string;
  highlighted_text: string;
  relevance_score: number;
  net_worth: number | null;
  revenue: number | null;
  market_cap: number | null;
  auditor: string | null;
  pdf_url: string;
  filing_id: string;
}

export interface APICitation {
  id: number;
  company: string;
  company_id: string;
  financial_year: string;
  page_number: number;
  excerpt: string;
  pdf_url: string;
  relevance: number;
  chunk_type: string;
}

export interface APIAIAnswer {
  answer: string;
  citations: APICitation[];
  matching_companies: number;
  matching_reports: number;
  confidence: number;
  query_topics: string[];
  processing_time: number;
}

export interface SearchResponse {
  results: ChunkResult[];
  total_results: number;
  total_companies: number;
  ai_answer: APIAIAnswer | null;
  query_time_ms: number;
  filters_applied: Record<string, unknown>;
}

export interface Suggestion {
  type: "company" | "topic" | "query";
  text: string;
  subtitle?: string;
}

// ── API functions ────────────────────────────────────────────────

export async function searchReports(req: SearchRequest): Promise<SearchResponse> {
  const res = await fetch("/api/v1/search/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Search failed (${res.status})`);
  }
  return res.json() as Promise<SearchResponse>;
}

export async function getSuggestions(q: string): Promise<Suggestion[]> {
  if (q.length < 2) return [];
  try {
    const res = await fetch(`/api/v1/search/suggest?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    return res.json() as Promise<Suggestion[]>;
  } catch {
    return [];
  }
}

export async function getTrending(): Promise<{ query: string; count: number }[]> {
  try {
    const res = await fetch("/api/v1/search/trending");
    if (!res.ok) return [];
    return res.json() as Promise<{ query: string; count: number }[]>;
  } catch {
    return [];
  }
}

"use client";
import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { INDUSTRIES, YEARS } from "@/lib/mockData";
import type { SearchResult, AIAnswer, FilterState, Citation } from "@/lib/types";
import {
  searchReports, getSuggestions,
  type ChunkResult, type APIAIAnswer, type SearchResponse,
} from "@/lib/api";
import {
  Search, Filter, X, ChevronDown, ChevronUp, ExternalLink,
  BarChart3, Sparkles, BookOpen, AlertCircle, Loader2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

// ── Data transformers ──────────────────────────────────────────

function normalizeResults(chunks: ChunkResult[]): SearchResult[] {
  if (!chunks.length) return [];
  const maxScore = Math.max(...chunks.map(c => c.relevance_score), 0.001);
  return chunks.map(c => ({
    company: {
      id: c.company_id,
      name: c.company_name,
      cin: "",
      industry: c.industry ?? "—",
      sector: "—",
      marketCap: c.market_cap ?? 0,
      netWorth: c.net_worth ?? 0,
      revenue: c.revenue ?? 0,
      exchange: "BSE" as const,
      auditor: c.auditor ?? undefined,
    },
    filing: {
      id: c.filing_id,
      companyId: c.company_id,
      companyName: c.company_name,
      financialYear: c.financial_year,
      filingDate: "",
      reportType: "Annual Report" as const,
      pdfUrl: c.pdf_url,
      pageCount: 0,
    },
    chunk: {
      id: c.chunk_id,
      filingId: c.filing_id,
      companyId: c.company_id,
      text: c.text,
      pageNumber: c.page_number,
      chunkType: c.chunk_type as SearchResult["chunk"]["chunkType"],
      financialYear: c.financial_year,
    },
    relevanceScore: c.relevance_score / maxScore,
    highlightedText: c.highlighted_text,
    matchedTerms: [],
  }));
}

function toFrontendAnswer(a: APIAIAnswer): AIAnswer {
  return {
    answer: a.answer,
    citations: a.citations.map(c => ({
      id: c.id,
      company: c.company,
      companyId: c.company_id,
      financialYear: c.financial_year,
      pageNumber: c.page_number,
      excerpt: c.excerpt,
      pdfUrl: c.pdf_url,
      relevance: Math.round(c.relevance),
      chunkType: c.chunk_type,
    })),
    matchingCompanies: a.matching_companies,
    matchingReports: a.matching_reports,
    confidence: a.confidence,
    queryTopics: a.query_topics,
    queryFilters: {},
    processingTime: a.processing_time,
  };
}

// ── Filter Panel ───────────────────────────────────────────────

function FilterPanel({ filters, onChange, onClose }: {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  onClose: () => void;
}) {
  const toggle = (key: "selectedIndustries" | "selectedYears", val: string) => {
    const arr = filters[key];
    onChange({ ...filters, [key]: arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val] });
  };

  return (
    <div className="card" style={{ padding: 0, overflow: "visible", background: "var(--surface)" }}>
      <div className="flex items-center justify-between px-5 py-4 border-b"
           style={{ borderColor: "var(--border-dim)" }}>
        <span className="font-display font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Filters</span>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4 }}>
          <X size={16} />
        </button>
      </div>

      <div style={{ padding: "16px 20px 20px" }}>
        {/* Exchange */}
        <div className="mb-5">
          <div className="font-mono text-xs mb-3" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>EXCHANGE</div>
          <div className="flex gap-2">
            {(["BSE","NSE","BOTH"] as const).map(ex => (
              <button key={ex} onClick={() => onChange({ ...filters, exchange: filters.exchange === ex ? "ALL" : ex })}
                className="px-4 py-1.5 rounded-lg text-xs font-mono font-bold transition-all"
                style={{
                  background: filters.exchange === ex ? "var(--gold-dim)" : "var(--raised)",
                  color: filters.exchange === ex ? "var(--gold-bright)" : "var(--text-secondary)",
                  border: filters.exchange === ex ? "1px solid rgba(183,137,45,0.35)" : "1px solid var(--border-dim)",
                  cursor: "pointer",
                  letterSpacing: "0.07em",
                }}>
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Financial Year */}
        <div className="mb-5">
          <div className="font-mono text-xs mb-3" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>FINANCIAL YEAR</div>
          <div className="space-y-2">
            {YEARS.map(yr => (
              <label key={yr} className="flex items-center gap-2.5 cursor-pointer">
                <input type="checkbox"
                  checked={filters.selectedYears.includes(yr)}
                  onChange={() => toggle("selectedYears", yr)} />
                <span className="text-xs font-mono" style={{ color: "var(--text-secondary)" }}>{yr}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Net Worth */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-3">
            <div className="font-mono text-xs" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>NET WORTH (₹ CR)</div>
            <span className="font-mono text-xs font-bold" style={{ color: "var(--gold-soft)" }}>
              ≤ {filters.netWorthMax === 999999 ? "∞" : `₹${filters.netWorthMax.toLocaleString()}`}
            </span>
          </div>
          <input type="range" min={0} max={500000} step={5000}
            value={filters.netWorthMax === 999999 ? 500000 : filters.netWorthMax}
            onChange={e => onChange({ ...filters, netWorthMax: e.target.value === "500000" ? 999999 : +e.target.value })} />
        </div>

        {/* Industry */}
        <div>
          <div className="font-mono text-xs mb-3" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>INDUSTRY</div>
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {INDUSTRIES.map(ind => (
              <label key={ind} className="flex items-center gap-2.5 cursor-pointer">
                <input type="checkbox"
                  checked={filters.selectedIndustries.includes(ind)}
                  onChange={() => toggle("selectedIndustries", ind)} />
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>{ind}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="px-5 pb-5">
        <button
          onClick={() => onChange({ selectedYears: [], selectedIndustries: [], netWorthMax: 999999, exchange: "ALL" })}
          className="w-full py-2 rounded-lg text-xs font-semibold font-mono transition-all"
          style={{ background: "var(--raised)", color: "var(--text-secondary)", border: "1px solid var(--border-dim)", cursor: "pointer", letterSpacing: "0.07em" }}>
          RESET FILTERS
        </button>
      </div>
    </div>
  );
}

// ── Citation Card ──────────────────────────────────────────────

function CitationCard({ c }: { c: Citation }) {
  return (
    <div style={{
      background: "var(--citation-bg)",
      border: "1px solid rgba(183,137,45,0.2)",
      borderRadius: 8,
      padding: "12px 14px",
    }}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <div className="font-display font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
            [{c.id}] {c.company}
          </div>
          <div className="font-mono text-xs mt-0.5" style={{ color: "var(--gold-soft)" }}>
            {c.financialYear} · Page {c.pageNumber} · {c.chunkType.toUpperCase()}
          </div>
        </div>
        <div className="badge badge-gold flex-shrink-0" style={{ fontSize: "10px" }}>
          {c.relevance}%
        </div>
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "rgba(237,232,220,0.7)", fontStyle: "italic" }}>
        &ldquo;{c.excerpt}&rdquo;
      </p>
      {c.pdfUrl && c.pdfUrl !== "#" && (
        <a href={c.pdfUrl} target="_blank" rel="noreferrer"
           className="inline-flex items-center gap-1 mt-2 text-xs font-medium"
           style={{ color: "var(--gold-soft)", textDecoration: "none" }}>
          View PDF <ExternalLink size={10} />
        </a>
      )}
    </div>
  );
}

// ── AI Answer Panel ────────────────────────────────────────────

function AIAnswerPanel({ answer }: { answer: AIAnswer }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid rgba(183,137,45,0.25)",
      borderRadius: 12,
      overflow: "hidden",
      marginBottom: 24,
      boxShadow: "0 0 40px rgba(183,137,45,0.08)",
    }}>
      <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-dim)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div className="flex items-center gap-2">
          <Sparkles size={16} style={{ color: "var(--gold)" }} />
          <span className="font-display font-semibold text-sm" style={{ color: "var(--text-primary)" }}>AI Answer</span>
          <span className="badge badge-gold" style={{ fontSize: "10px", marginLeft: 4 }}>{answer.confidence}% confident</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>{answer.processingTime}s</span>
          <button onClick={() => setExpanded(!expanded)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 4, fontSize: 12 }}>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {expanded ? "Less" : "Expand"}
          </button>
        </div>
      </div>

      <div style={{ padding: "20px", background: "linear-gradient(135deg, rgba(183,137,45,0.04), rgba(46,158,107,0.03))" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {answer.queryTopics.map(t => (
            <span key={t} className="badge badge-blue" style={{ fontSize: "10px" }}>{t}</span>
          ))}
        </div>
        <div style={{
          fontSize: 14,
          lineHeight: 1.75,
          color: "var(--text-primary)",
          whiteSpace: "pre-wrap",
          maxHeight: expanded ? "none" : 220,
          overflow: "hidden",
        }}
          dangerouslySetInnerHTML={{ __html: answer.answer.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }}
        />
        {!expanded && (
          <button onClick={() => setExpanded(true)}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--gold-soft)", marginTop: 8, padding: 0 }}>
            Show full answer ↓
          </button>
        )}
      </div>

      {expanded && answer.citations.length > 0 && (
        <div style={{ padding: "0 20px 20px" }}>
          <div className="font-mono text-xs mb-3" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>
            SOURCES — {answer.citations.length} CITATIONS
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
            {answer.citations.map(c => <CitationCard key={c.id} c={c} />)}
          </div>
        </div>
      )}

      <div style={{ padding: "10px 20px", borderTop: "1px solid var(--border-dim)", display: "flex", gap: 12, alignItems: "center" }}>
        <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
          {answer.matchingCompanies} companies · {answer.matchingReports} reports
        </span>
      </div>
    </div>
  );
}

// ── Result Card ────────────────────────────────────────────────

function ResultCard({ r, index }: { r: SearchResult; index: number }) {
  const scoreColor = r.relevanceScore >= 0.9 ? "var(--emerald-bright)"
    : r.relevanceScore >= 0.6 ? "var(--gold-soft)"
    : "var(--text-muted)";

  return (
    <div className="card animate-slide-up" style={{ padding: 20, marginBottom: 12, animationDelay: `${index * 60}ms` }}>
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-display font-semibold text-base truncate" style={{ color: "var(--text-primary)" }}>
              {r.company.name}
            </h3>
            <span className={r.company.exchange === "NSE" ? "tag-nse" : r.company.exchange === "BSE" ? "tag-bse" : "tag-both"}>
              {r.company.exchange}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
              {r.filing.financialYear} · {r.filing.reportType}
            </span>
            <span style={{ color: "var(--border-dim)" }}>·</span>
            <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>p. {r.chunk.pageNumber}</span>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div className="font-mono font-bold text-sm" style={{ color: scoreColor }}>
            {Math.round(r.relevanceScore * 100)}%
          </div>
          <div style={{ fontSize: 10, color: "var(--text-muted)" }}>relevance</div>
        </div>
      </div>

      <p className="text-sm leading-relaxed mb-3"
         style={{ color: "var(--text-secondary)" }}
         dangerouslySetInnerHTML={{ __html: r.highlightedText }} />

      {r.matchedTerms.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {r.matchedTerms.map(t => (
            <span key={t} className="badge badge-gold" style={{ fontSize: "10px" }}>{t}</span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex gap-5">
          {r.company.netWorth > 0 && (
            <div>
              <div className="font-mono text-xs font-bold" style={{ color: "var(--gold-soft)" }}>
                ₹{r.company.netWorth.toLocaleString("en-IN")}Cr
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Net Worth</div>
            </div>
          )}
          {r.company.revenue > 0 && (
            <div>
              <div className="font-mono text-xs font-bold" style={{ color: "var(--emerald-soft)" }}>
                ₹{r.company.revenue.toLocaleString("en-IN")}Cr
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Revenue</div>
            </div>
          )}
          {r.company.industry !== "—" && (
            <div>
              <div className="font-mono text-xs font-bold" style={{ color: "var(--text-secondary)" }}>{r.company.industry}</div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Industry</div>
            </div>
          )}
        </div>
        {r.filing.pdfUrl && r.filing.pdfUrl !== "#" && (
          <a href={r.filing.pdfUrl} target="_blank" rel="noreferrer"
             className="flex items-center gap-1.5 text-xs font-semibold font-mono px-3 py-1.5 rounded-lg"
             style={{
               background: "var(--gold-dim)",
               color: "var(--gold-bright)",
               border: "1px solid rgba(183,137,45,0.28)",
               textDecoration: "none",
               letterSpacing: "0.05em",
             }}>
            VIEW PDF <ExternalLink size={11} />
          </a>
        )}
      </div>
    </div>
  );
}

// ── Loading Skeleton ───────────────────────────────────────────

function ResultSkeleton() {
  return (
    <div className="card" style={{ padding: 20, marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <div>
          <div style={{ width: 220, height: 16, background: "var(--raised)", borderRadius: 6, marginBottom: 8 }} />
          <div style={{ width: 140, height: 11, background: "var(--raised)", borderRadius: 4 }} />
        </div>
        <div style={{ width: 40, height: 40, background: "var(--raised)", borderRadius: 8 }} />
      </div>
      <div style={{ width: "100%", height: 11, background: "var(--raised)", borderRadius: 4, marginBottom: 6 }} />
      <div style={{ width: "85%", height: 11, background: "var(--raised)", borderRadius: 4, marginBottom: 6 }} />
      <div style={{ width: "60%", height: 11, background: "var(--raised)", borderRadius: 4 }} />
    </div>
  );
}

function AIAnswerSkeleton() {
  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid rgba(183,137,45,0.15)",
      borderRadius: 12,
      padding: 20,
      marginBottom: 24,
    }}>
      <div className="flex items-center gap-2 mb-4">
        <Loader2 size={16} style={{ color: "var(--gold)", animation: "spin 1s linear infinite" }} />
        <span className="font-display text-sm" style={{ color: "var(--text-secondary)" }}>Generating AI answer…</span>
      </div>
      {[100, 90, 80, 70].map(w => (
        <div key={w} style={{ width: `${w}%`, height: 11, background: "var(--raised)", borderRadius: 4, marginBottom: 8 }} />
      ))}
    </div>
  );
}

// ── Main Search Content ────────────────────────────────────────

function SearchContent() {
  const searchParams   = useSearchParams();
  const initialQ       = searchParams.get("q") ?? "";
  const [query, setQuery]           = useState(initialQ);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    selectedYears: [],
    selectedIndustries: [],
    netWorthMax: 999999,
    exchange: "ALL",
  });
  const [isLoading, setIsLoading]   = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [apiData, setApiData]       = useState<SearchResponse | null>(null);
  const [suggestions, setSuggestions] = useState<{ type: string; text: string; subtitle?: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Search ─────────────────────────────────────────────────
  const doSearch = useCallback(async (q: string, f: FilterState) => {
    if (!q.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await searchReports({
        query: q,
        top_k: 20,
        years:       f.selectedYears.length     ? f.selectedYears     : undefined,
        industries:  f.selectedIndustries.length ? f.selectedIndustries : undefined,
        exchanges:   f.exchange !== "ALL"         ? [f.exchange]         : undefined,
        net_worth_max: f.netWorthMax < 999999     ? f.netWorthMax        : undefined,
        generate_ai_answer: true,
      });
      setApiData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed. Is the backend running?");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Trigger on mount (URL query) and when filters change
  useEffect(() => {
    if (initialQ) doSearch(initialQ, filters);
  }, [initialQ, filters, doSearch]);

  // Typeahead
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (suggestDebounce.current) clearTimeout(suggestDebounce.current);
    if (val.length >= 2) {
      suggestDebounce.current = setTimeout(async () => {
        const s = await getSuggestions(val);
        setSuggestions(s);
        setShowSuggestions(s.length > 0);
      }, 250);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleSubmit = () => {
    if (query.trim()) {
      setShowSuggestions(false);
      window.location.href = `/search?q=${encodeURIComponent(query)}`;
    }
  };

  // Derived display data
  const results   = apiData ? normalizeResults(apiData.results) : [];
  const aiAnswer  = apiData?.ai_answer ? toFrontendAnswer(apiData.ai_answer) : null;
  const hasResults = !!initialQ;

  return (
    <div className="min-h-screen bg-void">
      <div className="fixed inset-0 bg-dots pointer-events-none opacity-20" />

      {/* ── Top Nav ── */}
      <nav className="sticky top-0 z-20 border-b"
           style={{ background: "var(--nav-bg)", backdropFilter: "blur(20px)", borderColor: "var(--border-dim)", transition: "background 0.25s" }}>
        <div style={{ maxWidth: 1380, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", gap: 16, height: 60 }}>
          <a href="/" className="flex items-center gap-2 flex-shrink-0" style={{ textDecoration: "none" }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                 style={{ background: "linear-gradient(135deg, var(--gold), var(--gold-soft))" }}>
              <Search size={13} style={{ color: "#02040C" }} />
            </div>
            <span className="font-display font-bold text-sm" style={{ letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
              FIN<span style={{ color: "var(--gold-soft)", fontStyle: "italic" }}>SCOUT</span>
            </span>
          </a>

          {/* Search bar */}
          <div style={{ flex: 1, maxWidth: 640, position: "relative" }}>
            <div style={{
              background: "var(--surface)",
              border: "1px solid rgba(183,137,45,0.28)",
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              padding: "5px 5px 5px 14px",
            }}>
              <Search size={15} style={{ color: "var(--gold)", marginRight: 10, flexShrink: 0 }} />
              <input
                type="text"
                value={query}
                onChange={e => handleQueryChange(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                placeholder="Search annual reports…"
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  fontSize: 14,
                  color: "var(--text-primary)",
                  padding: "6px 0",
                }}
                onKeyDown={e => e.key === "Enter" && handleSubmit()}
              />
              <button
                onClick={handleSubmit}
                className="font-mono font-bold"
                style={{
                  fontSize: 11,
                  letterSpacing: "0.07em",
                  color: "#02040C",
                  background: "linear-gradient(135deg, var(--gold), var(--gold-soft))",
                  border: "none",
                  borderRadius: 7,
                  padding: "7px 16px",
                  cursor: "pointer",
                }}>
                GO →
              </button>
            </div>

            {/* Typeahead dropdown */}
            {showSuggestions && (
              <div style={{
                position: "absolute",
                top: "calc(100% + 6px)",
                left: 0, right: 0,
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                overflow: "hidden",
                zIndex: 50,
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
              }}>
                {suggestions.map((s, i) => (
                  <button key={i}
                    onMouseDown={() => {
                      setQuery(s.text);
                      setShowSuggestions(false);
                      window.location.href = `/search?q=${encodeURIComponent(s.text)}`;
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      width: "100%",
                      padding: "10px 14px",
                      background: "none",
                      border: "none",
                      borderBottom: i < suggestions.length - 1 ? "1px solid var(--border-dim)" : "none",
                      cursor: "pointer",
                      textAlign: "left",
                    }}>
                    <Search size={12} style={{ color: "var(--gold)", flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13, color: "var(--text-primary)" }}>{s.text}</div>
                      {s.subtitle && (
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{s.subtitle}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 ml-auto flex-shrink-0">
            <button onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold font-mono transition-all"
              style={{
                background: showFilters ? "var(--gold-dim)" : "var(--raised)",
                color: showFilters ? "var(--gold-bright)" : "var(--text-secondary)",
                border: showFilters ? "1px solid rgba(183,137,45,0.3)" : "1px solid var(--border-dim)",
                cursor: "pointer",
                letterSpacing: "0.06em",
              }}>
              <Filter size={12} /> FILTERS
            </button>
            <a href="/analytics"
               className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold font-mono"
               style={{ background: "var(--raised)", color: "var(--text-secondary)", border: "1px solid var(--border-dim)", textDecoration: "none", letterSpacing: "0.06em" }}>
              <BarChart3 size={12} /> ANALYTICS
            </a>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* ── Body ── */}
      <div style={{ maxWidth: 1380, margin: "0 auto", padding: "24px 24px 60px", position: "relative", zIndex: 1 }}>
        {hasResults ? (
          <div style={{ display: "grid", gridTemplateColumns: showFilters ? "280px 1fr" : "1fr", gap: 20 }}>
            {showFilters && (
              <aside style={{ position: "sticky", top: 80, height: "fit-content" }}>
                <FilterPanel filters={filters} onChange={setFilters} onClose={() => setShowFilters(false)} />
              </aside>
            )}

            <div>
              {/* Error banner */}
              {error && (
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 16px",
                  marginBottom: 16,
                  background: "rgba(194,69,58,0.08)",
                  border: "1px solid rgba(194,69,58,0.25)",
                  borderRadius: 10,
                }}>
                  <AlertCircle size={16} style={{ color: "var(--coral-soft)", flexShrink: 0 }} />
                  <div>
                    <div className="text-sm font-semibold" style={{ color: "var(--coral-soft)" }}>API Error</div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>{error}</div>
                  </div>
                </div>
              )}

              {/* Meta bar */}
              {!isLoading && apiData && (
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      <span className="font-mono font-bold" style={{ color: "var(--gold-soft)" }}>{apiData.total_results.toLocaleString()}</span> results
                      {" "}across{" "}
                      <span className="font-mono font-bold" style={{ color: "var(--emerald-soft)" }}>{apiData.total_companies}</span> companies
                    </span>
                    <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {apiData.query_time_ms.toFixed(0)}ms
                    </span>
                  </div>
                  <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                    &ldquo;{initialQ}&rdquo;
                  </span>
                </div>
              )}

              {/* AI Answer — skeleton while loading, real panel when ready */}
              {isLoading && <AIAnswerSkeleton />}
              {!isLoading && aiAnswer && <AIAnswerPanel answer={aiAnswer} />}

              {/* Results */}
              <div className="flex items-center gap-2 mb-4">
                <BookOpen size={14} style={{ color: "var(--text-muted)" }} />
                <span className="font-mono text-xs" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>
                  SOURCE DOCUMENTS
                </span>
              </div>

              {isLoading && [1, 2, 3, 4].map(i => <ResultSkeleton key={i} />)}
              {!isLoading && results.map((r, i) => <ResultCard key={r.chunk.id} r={r} index={i} />)}

              {/* Empty state (after successful search with no results) */}
              {!isLoading && !error && apiData && results.length === 0 && (
                <div style={{ textAlign: "center", padding: "48px 0" }}>
                  <div style={{ fontSize: 15, color: "var(--text-secondary)" }}>
                    No results found for <strong style={{ color: "var(--gold-soft)" }}>&ldquo;{initialQ}&rdquo;</strong>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 8 }}>
                    Try different keywords or remove filters.
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Empty state — no query yet */
          <div style={{ textAlign: "center", padding: "80px 48px" }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
                 style={{ background: "var(--gold-dim)", border: "1px solid rgba(183,137,45,0.25)" }}>
              <Search size={28} style={{ color: "var(--gold)" }} />
            </div>
            <h2 className="font-display mb-3" style={{ fontSize: 28, fontWeight: 400, color: "var(--text-primary)" }}>
              Search <em style={{ fontStyle: "italic", color: "var(--gold-soft)", fontWeight: 300 }}>annual reports</em>
            </h2>
            <p style={{ fontSize: 15, color: "var(--text-secondary)", maxWidth: 440, margin: "0 auto" }}>
              Ask any question in plain language. FINSCOUT returns AI-synthesized answers with citations from source documents.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-void flex items-center justify-center">
        <div className="font-mono text-sm" style={{ color: "var(--text-muted)" }}>Loading…</div>
      </div>
    }>
      <SearchContent />
    </Suspense>
  );
}

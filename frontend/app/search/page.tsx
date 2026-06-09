"use client";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { mockAIAnswer, mockSearchResults, INDUSTRIES, YEARS } from "@/lib/mockData";
import type { SearchResult, AIAnswer, FilterState, Citation } from "@/lib/types";
import {
  Search, Filter, X, ChevronDown, ChevronUp, ExternalLink,
  BarChart3, Sparkles, BookOpen, Building2, FileText,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

/* ── Filter Panel ────────────────────────────────────────────── */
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
      {/* Header */}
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

      {/* Reset */}
      <div className="px-5 pb-5">
        <button onClick={() => onChange({ selectedYears: [], selectedIndustries: [], netWorthMax: 999999, exchange: "ALL" })}
          className="w-full py-2 rounded-lg text-xs font-semibold font-mono transition-all"
          style={{ background: "var(--raised)", color: "var(--text-secondary)", border: "1px solid var(--border-dim)", cursor: "pointer", letterSpacing: "0.07em" }}>
          RESET FILTERS
        </button>
      </div>
    </div>
  );
}

/* ── Citation Card ───────────────────────────────────────────── */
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
      <a href={c.pdfUrl} className="inline-flex items-center gap-1 mt-2 text-xs font-medium"
         style={{ color: "var(--gold-soft)", textDecoration: "none" }}>
        View PDF <ExternalLink size={10} />
      </a>
    </div>
  );
}

/* ── AI Answer Panel ─────────────────────────────────────────── */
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
      {/* Header */}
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

      {/* Body */}
      <div style={{ padding: "20px", background: "linear-gradient(135deg, rgba(183,137,45,0.04), rgba(46,158,107,0.03))" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {answer.queryTopics.map(t => (
            <span key={t} className="badge badge-blue" style={{ fontSize: "10px" }}>{t}</span>
          ))}
        </div>
        <div className="cursor-blink" style={{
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
          <button onClick={() => setExpanded(true)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--gold-soft)", marginTop: 8, padding: 0 }}>
            Show full answer ↓
          </button>
        )}
      </div>

      {/* Citations */}
      {expanded && (
        <div style={{ padding: "0 20px 20px" }}>
          <div className="font-mono text-xs mb-3" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>
            SOURCES — {answer.citations.length} CITATIONS
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
            {answer.citations.map(c => <CitationCard key={c.id} c={c} />)}
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{ padding: "10px 20px", borderTop: "1px solid var(--border-dim)", display: "flex", gap: 12, alignItems: "center" }}>
        <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
          {answer.matchingCompanies} companies · {answer.matchingReports} reports
        </span>
      </div>
    </div>
  );
}

/* ── Result Card ─────────────────────────────────────────────── */
function ResultCard({ r, index }: { r: SearchResult; index: number }) {
  const scoreColor = r.relevanceScore >= 0.9 ? "var(--emerald-bright)" : r.relevanceScore >= 0.75 ? "var(--gold-soft)" : "var(--text-muted)";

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

      {/* Excerpt */}
      <p className="text-sm leading-relaxed mb-3"
         style={{ color: "var(--text-secondary)" }}
         dangerouslySetInnerHTML={{ __html: r.highlightedText }} />

      {/* Matched terms */}
      <div className="flex flex-wrap gap-2 mb-3">
        {r.matchedTerms.map(t => (
          <span key={t} className="badge badge-gold" style={{ fontSize: "10px" }}>{t}</span>
        ))}
      </div>

      {/* Metrics */}
      <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex gap-5">
          {r.company.netWorth && (
            <div>
              <div className="font-mono text-xs font-bold" style={{ color: "var(--gold-soft)" }}>
                ₹{(r.company.netWorth / 100).toFixed(0)}Cr
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Net Worth</div>
            </div>
          )}
          {r.company.revenue && (
            <div>
              <div className="font-mono text-xs font-bold" style={{ color: "var(--emerald-soft)" }}>
                ₹{(r.company.revenue / 100).toFixed(0)}Cr
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Revenue</div>
            </div>
          )}
          <div>
            <div className="font-mono text-xs font-bold" style={{ color: "var(--text-secondary)" }}>{r.company.industry}</div>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Industry</div>
          </div>
        </div>
        <a href={r.chunk.pdfUrl} target="_blank" rel="noreferrer"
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
      </div>
    </div>
  );
}

/* ── Main Search Content ─────────────────────────────────────── */
function SearchContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQ);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    selectedYears: [],
    selectedIndustries: [],
    netWorthMax: 999999,
    exchange: "ALL",
  });

  const hasResults = initialQ.length > 0;

  return (
    <div className="min-h-screen bg-void">
      <div className="fixed inset-0 bg-dots pointer-events-none opacity-20" />

      {/* ── Top Nav ── */}
      <nav className="sticky top-0 z-20 border-b"
           style={{ background: "var(--nav-bg)", backdropFilter: "blur(20px)", borderColor: "var(--border-dim)", transition: "background 0.25s" }}>
        <div style={{ maxWidth: 1380, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", gap: 16, height: 60 }}>
          {/* Logo */}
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
          <div style={{
            flex: 1, maxWidth: 640,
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
              onChange={e => setQuery(e.target.value)}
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
              onKeyDown={e => {
                if (e.key === "Enter" && query.trim())
                  window.location.href = `/search?q=${encodeURIComponent(query)}`;
              }}
            />
            <button
              onClick={() => query.trim() && (window.location.href = `/search?q=${encodeURIComponent(query)}`)}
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
            {/* Filter sidebar */}
            {showFilters && (
              <aside style={{ position: "sticky", top: 80, height: "fit-content" }}>
                <FilterPanel filters={filters} onChange={setFilters} onClose={() => setShowFilters(false)} />
              </aside>
            )}

            {/* Results */}
            <div>
              {/* Meta bar */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                    <span className="font-mono font-bold" style={{ color: "var(--gold-soft)" }}>{mockAIAnswer.matchingReports}</span> results
                    {" "}across{" "}
                    <span className="font-mono font-bold" style={{ color: "var(--emerald-soft)" }}>{mockAIAnswer.matchingCompanies}</span> companies
                  </span>
                </div>
                <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                  Query: &ldquo;{initialQ}&rdquo;
                </span>
              </div>

              {/* AI Answer */}
              <AIAnswerPanel answer={mockAIAnswer} />

              {/* Result cards */}
              <div className="flex items-center gap-2 mb-4">
                <BookOpen size={14} style={{ color: "var(--text-muted)" }} />
                <span className="font-mono text-xs" style={{ color: "var(--text-muted)", letterSpacing: "0.1em" }}>
                  SOURCE DOCUMENTS
                </span>
              </div>
              {mockSearchResults.map((r, i) => (
                <ResultCard key={r.chunk.id} r={r} index={i} />
              ))}
            </div>
          </div>
        ) : (
          /* Empty state */
          <div style={{ textAlign: "center", padding: "80px 48px" }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
                 style={{ background: "var(--gold-dim)", border: "1px solid rgba(183,137,45,0.25)" }}>
              <Search size={28} style={{ color: "var(--gold)" }} />
            </div>
            <h2 className="font-display mb-3" style={{ fontSize: 28, fontWeight: 400, color: "var(--text-primary)" }}>
              Search <em style={{ fontStyle: "italic", color: "var(--gold-soft)", fontWeight: 300 }}>52,400+ annual reports</em>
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

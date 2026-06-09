"use client";
import { useState } from "react";
import { Search, ChevronRight, TrendingUp, Database, Zap, Shield, BarChart3, FileText, Building2, Users, ArrowUpRight } from "lucide-react";
import { TRENDING_QUERIES } from "@/lib/mockData";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Home() {
  const [query, setQuery] = useState("");

  return (
    <div className="min-h-screen bg-void">
      <div className="fixed inset-0 bg-dots pointer-events-none opacity-30" />

      {/* ── Navigation ── */}
      <nav className="sticky top-0 z-30 flex items-center justify-between px-8 py-4 border-b"
           style={{ background: "var(--nav-bg)", backdropFilter: "blur(20px)", borderColor: "var(--border-dim)", transition: "background 0.25s" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
               style={{ background: "linear-gradient(135deg, var(--gold), var(--gold-soft))" }}>
            <Search size={13} style={{ color: "#02040C" }} />
          </div>
          <span className="font-display font-bold text-base" style={{ letterSpacing: "-0.02em" }}>
            FIN<span style={{ color: "var(--gold-soft)", fontStyle: "italic" }}>SCOUT</span>
          </span>
        </div>
        <div className="flex items-center gap-6">
          <a href="/search"    className="text-sm font-medium" style={{ color: "var(--text-secondary)", textDecoration: "none" }}>Search</a>
          <a href="/analytics" className="text-sm font-medium" style={{ color: "var(--text-secondary)", textDecoration: "none" }}>Analytics</a>
          <a href="/search?q=common+control+accounting"
             className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold"
             style={{ background: "var(--gold-dim)", color: "var(--gold-bright)", border: "1px solid rgba(183,137,45,0.3)", textDecoration: "none" }}>
            Try FINSCOUT <ChevronRight size={14} />
          </a>
          <ThemeToggle />
        </div>
      </nav>

      {/* ── Hero ── */}
      <section style={{ padding: "88px 48px 72px", position: "relative", zIndex: 1 }}>
        <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center" }}>
          <div className="badge badge-gold mb-6" style={{ display: "inline-flex", gap: 6 }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--emerald-bright)", animation: "pulse 2s infinite", display: "inline-block", alignSelf: "center" }} />
            52,400+ Reports Indexed · Updated Daily
          </div>

          <h1 className="font-display" style={{
            fontSize: "clamp(44px, 7vw, 88px)",
            fontWeight: 400,
            lineHeight: 1.0,
            letterSpacing: "-0.03em",
            color: "var(--text-primary)",
            marginBottom: 28,
          }}>
            <em style={{ fontStyle: "italic", fontWeight: 300, color: "var(--gold-soft)" }}>Intelligent</em> Research
            <br />Across Every
            <br /><em style={{ fontStyle: "italic", fontWeight: 300, color: "var(--emerald-soft)" }}>Annual Report</em>
          </h1>

          <p style={{
            fontSize: 17,
            color: "var(--text-secondary)",
            maxWidth: 540,
            margin: "0 auto 52px",
            lineHeight: 1.65,
          }}>
            AI-powered natural language search across 52,400+ BSE and NSE annual reports.
            Get cited answers with exact page references — no hallucinations.
          </p>

          {/* Search bar */}
          <div style={{
            maxWidth: 700,
            margin: "0 auto",
            background: "var(--surface)",
            border: "1px solid rgba(183,137,45,0.35)",
            borderRadius: 14,
            display: "flex",
            alignItems: "center",
            padding: "6px 6px 6px 20px",
            boxShadow: "0 0 48px rgba(183,137,45,0.1), 0 4px 24px rgba(0,0,0,0.4)",
          }}>
            <Search size={18} style={{ color: "var(--gold)", flexShrink: 0, marginRight: 12 }} />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="How do companies account for common control transactions?"
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                fontSize: 15,
                color: "var(--text-primary)",
                padding: "10px 0",
              }}
              onKeyDown={e => {
                if (e.key === "Enter" && query.trim())
                  window.location.href = `/search?q=${encodeURIComponent(query)}`;
              }}
            />
            <a
              href={query.trim() ? `/search?q=${encodeURIComponent(query)}` : "/search?q=common+control+accounting"}
              className="font-mono font-bold"
              style={{
                fontSize: 12,
                letterSpacing: "0.07em",
                color: "#02040C",
                background: "linear-gradient(135deg, var(--gold), var(--gold-soft))",
                borderRadius: 9,
                padding: "11px 22px",
                flexShrink: 0,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}>
              SEARCH →
            </a>
          </div>

          {/* Quick queries */}
          <div style={{ marginTop: 22, display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {TRENDING_QUERIES.slice(0, 5).map(q => (
              <a key={q} href={`/search?q=${encodeURIComponent(q)}`}
                 style={{
                   fontSize: 12,
                   color: "var(--text-secondary)",
                   background: "var(--raised)",
                   border: "1px solid var(--border-dim)",
                   borderRadius: 20,
                   padding: "5px 14px",
                   textDecoration: "none",
                 }}>
                {q}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats Strip ── */}
      <div style={{
        borderTop: "1px solid var(--border-dim)",
        borderBottom: "1px solid var(--border-dim)",
        background: "var(--section-alt)",
        padding: "32px 0",
        position: "relative",
        zIndex: 1,
      }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "0 48px", display: "grid", gridTemplateColumns: "repeat(4,1fr)" }}>
          {[
            { value: "52,400+", label: "Annual Reports",   sub: "BSE + NSE filings" },
            { value: "5,247+",  label: "Listed Companies", sub: "Active coverage" },
            { value: "142M+",   label: "Text Chunks",      sub: "Indexed & searchable" },
            { value: "10 yrs",  label: "Historical Depth", sub: "2015 to present" },
          ].map((s, i) => (
            <div key={s.label} style={{
              padding: "0 32px",
              borderRight: i < 3 ? "1px solid var(--border-dim)" : "none",
              textAlign: "center",
            }}>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 500, color: "var(--text-primary)", letterSpacing: "-0.025em", lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)", marginTop: 6 }}>{s.label}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{s.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Features ── */}
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "80px 48px 64px", position: "relative", zIndex: 1 }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div className="badge badge-gold mx-auto mb-4" style={{ display: "inline-flex" }}>Platform Capabilities</div>
          <h2 className="font-display" style={{ fontSize: 42, fontWeight: 400, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
            Built for <em style={{ fontStyle: "italic", color: "var(--gold-soft)", fontWeight: 300 }}>financial professionals</em>
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20 }}>
          {[
            { icon: Zap,       title: "AI-Powered Answers",  desc: "Ask any question in plain language. Claude AI synthesizes cited answers from relevant report passages — mandatory citations, zero hallucinations.",  color: "var(--gold)" },
            { icon: Search,    title: "Hybrid Search",        desc: "Semantic vector search + full-text search merged via Reciprocal Rank Fusion for maximum recall and precision across 142M+ indexed chunks.",          color: "var(--emerald-soft)" },
            { icon: Shield,    title: "Zero Hallucinations",  desc: "Every claim is backed by a direct citation from the source PDF with company name, financial year, page number, and verbatim excerpt.",              color: "var(--coral-soft)" },
            { icon: Database,  title: "52,000+ Reports",      desc: "Complete BSE and NSE coverage. New annual reports are automatically collected, processed, and indexed within hours of filing.",                      color: "var(--gold-soft)" },
            { icon: BarChart3, title: "Advanced Filters",     desc: "Pre-filter by Net Worth, Revenue, Industry, Auditor, Exchange, and Financial Year before the AI search runs for targeted results.",                 color: "var(--emerald-bright)" },
            { icon: FileText,  title: "PDF Deep-Links",        desc: "Every result links directly to the exact page in the source PDF for instant one-click verification of any accounting disclosure.",                   color: "var(--gold)" },
          ].map(f => (
            <div key={f.title} className="card p-6">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                   style={{ background: `${f.color}18`, border: `1px solid ${f.color}28` }}>
                <f.icon size={20} style={{ color: f.color }} />
              </div>
              <h3 className="font-display font-semibold mb-2" style={{ fontSize: 16, color: "var(--text-primary)" }}>{f.title}</h3>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Who Uses FINSCOUT ── */}
      <section style={{ borderTop: "1px solid var(--border-dim)", background: "var(--section-alt)", padding: "64px 0", position: "relative", zIndex: 1 }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "0 48px" }}>
          <div style={{ textAlign: "center", marginBottom: 44 }}>
            <h2 className="font-display" style={{ fontSize: 38, fontWeight: 400, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
              Who uses <em style={{ fontStyle: "italic", color: "var(--gold-soft)", fontWeight: 300 }}>FINSCOUT</em>
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
            {[
              { icon: Users,      title: "Auditors & CAs",     desc: "Verify accounting policies, identify peer precedents, ensure consistency across engagements.",   accent: "var(--gold)" },
              { icon: Building2,  title: "Investment Bankers",  desc: "Deep-dive due diligence on disclosure quality, segment reporting, related party transactions.",  accent: "var(--emerald-soft)" },
              { icon: TrendingUp, title: "Equity Analysts",     desc: "Track disclosure trends across sectors, monitor accounting policy changes year-over-year.",       accent: "var(--coral-soft)" },
              { icon: FileText,   title: "Valuers",             desc: "Extract accounting basis, asset classifications, and useful life assumptions instantly.",          accent: "var(--gold-soft)" },
            ].map(u => (
              <div key={u.title} className="card p-5">
                <u.icon size={22} style={{ color: u.accent, marginBottom: 12 }} />
                <h3 className="font-display font-semibold mb-2" style={{ fontSize: 15, color: "var(--text-primary)" }}>{u.title}</h3>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>{u.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Trending Topics ── */}
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "64px 48px", position: "relative", zIndex: 1 }}>
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="badge badge-gold mb-3" style={{ display: "inline-flex" }}>Trending Research</div>
            <h2 className="font-display" style={{ fontSize: 30, fontWeight: 400, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
              Popular search topics
            </h2>
          </div>
          <a href="/analytics" className="flex items-center gap-1.5 text-sm font-medium"
             style={{ color: "var(--gold-soft)", textDecoration: "none" }}>
            View analytics <ArrowUpRight size={14} />
          </a>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
          {TRENDING_QUERIES.map((q, i) => (
            <a key={q} href={`/search?q=${encodeURIComponent(q)}`}
               className="card flex items-center justify-between p-4"
               style={{ textDecoration: "none" }}>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold" style={{ color: "var(--gold)", minWidth: 20 }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}>{q}</span>
              </div>
              <ChevronRight size={14} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
            </a>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "0 48px 80px", position: "relative", zIndex: 1 }}>
        <div style={{
          background: "var(--surface)",
          border: "1px solid rgba(183,137,45,0.28)",
          borderRadius: 16,
          padding: "60px 72px",
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
        }}>
          <div style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            background: "radial-gradient(800px 400px at 50% -10%, rgba(183,137,45,0.1), transparent 65%)",
          }} />
          <div style={{ position: "relative", zIndex: 1 }}>
            <h2 className="font-display" style={{ fontSize: 42, fontWeight: 400, letterSpacing: "-0.025em", color: "var(--text-primary)", marginBottom: 16 }}>
              Start researching <em style={{ fontStyle: "italic", color: "var(--gold-soft)", fontWeight: 300 }}>now</em>
            </h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", maxWidth: 420, margin: "0 auto 36px", lineHeight: 1.6 }}>
              No signup required. Search any accounting topic across every Indian listed company annual report.
            </p>
            <a href="/search?q=common+control+accounting"
               className="font-mono font-bold inline-flex items-center gap-2"
               style={{
                 fontSize: 13,
                 letterSpacing: "0.07em",
                 color: "#02040C",
                 background: "linear-gradient(135deg, var(--gold), var(--gold-soft))",
                 borderRadius: 10,
                 padding: "14px 36px",
                 textDecoration: "none",
               }}>
              SEARCH REPORTS <ChevronRight size={16} />
            </a>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: "1px solid var(--border-dim)",
        padding: "28px 48px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        position: "relative",
        zIndex: 1,
      }}>
        <div className="flex items-center gap-3">
          <span className="font-display font-bold" style={{ color: "var(--text-primary)" }}>
            FIN<span style={{ color: "var(--gold-soft)", fontStyle: "italic" }}>SCOUT</span>
          </span>
          <span className="font-mono" style={{ fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.1em" }}>
            · AI RESEARCH PLATFORM
          </span>
        </div>
        <div className="flex items-center gap-8">
          <a href="/search"    style={{ fontSize: 12, color: "var(--text-secondary)", textDecoration: "none" }}>Search</a>
          <a href="/analytics" style={{ fontSize: 12, color: "var(--text-secondary)", textDecoration: "none" }}>Analytics</a>
          <span className="font-mono" style={{ fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em" }}>BSE + NSE · DAILY ETL</span>
        </div>
      </footer>
    </div>
  );
}

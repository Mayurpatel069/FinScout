"use client";
import { useState } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  Area, AreaChart,
} from "recharts";
import {
  Search, TrendingUp, TrendingDown, Minus, Building2, FileText,
  BarChart3, Database, RefreshCw, ArrowUpRight, ArrowDownRight,
  ChevronRight,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  mockAnalyticsTrends, mockIndustryBreakdown, mockTopicFrequency, mockRecentFilings,
} from "@/lib/mockData";
import type { TopicFrequency, RecentFiling } from "@/lib/types";

/* ── Custom Tooltip ──────────────────────────────────────────── */
const CustomTooltip = ({ active, payload, label }: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-raised rounded-xl p-3" style={{ minWidth: 140 }}>
      <p className="font-mono text-xs mb-2" style={{ color: "var(--text-muted)" }}>{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color }} />
            <span className="text-xs capitalize" style={{ color: "var(--text-secondary)" }}>{p.name}</span>
          </div>
          <span className="font-mono text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
            {typeof p.value === "number" ? p.value.toLocaleString() : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ── Stat Card ───────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon: Icon, color, trend }: {
  label: string; value: string; sub: string; icon: React.ElementType; color: string; trend?: "up" | "down";
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
             style={{ background: `${color}18`, border: `1px solid ${color}28` }}>
          <Icon size={18} style={{ color }} />
        </div>
        {trend && (
          <span className={`badge ${trend === "up" ? "badge-high" : "badge-low"}`} style={{ fontSize: "10px" }}>
            {trend === "up" ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
            {trend === "up" ? "+12%" : "-3%"} YoY
          </span>
        )}
      </div>
      <div className="font-display font-bold text-2xl mb-0.5" style={{ color: "var(--text-primary)", letterSpacing: "-0.03em" }}>{value}</div>
      <div className="text-sm font-semibold mb-0.5" style={{ color: "var(--text-secondary)" }}>{label}</div>
      <div className="text-xs" style={{ color: "var(--text-muted)" }}>{sub}</div>
    </div>
  );
}

/* ── Topic Row ───────────────────────────────────────────────── */
function TopicRow({ t, rank }: { t: TopicFrequency; rank: number }) {
  const TrendIcon = t.trend === "up" ? TrendingUp : t.trend === "down" ? TrendingDown : Minus;
  const trendColor = t.trend === "up" ? "var(--green)" : t.trend === "down" ? "var(--red)" : "var(--text-muted)";
  const maxVal = 6000;
  const pct = (t.count2024 / maxVal) * 100;

  return (
    <tr className="border-t hover:bg-raised transition-colors group" style={{ borderColor: "var(--border-dim)" }}>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs w-5 text-right" style={{ color: "var(--text-muted)" }}>{rank}</span>
          <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{t.topic}</span>
        </div>
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-3">
          <div className="h-2 rounded-full overflow-hidden flex-1" style={{ background: "var(--raised)", maxWidth: 120 }}>
            <div className="h-full rounded-full transition-all"
                 style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--gold), var(--gold-soft))" }} />
          </div>
          <span className="font-mono text-xs font-semibold w-12 text-right" style={{ color: "var(--gold-soft)" }}>
            {t.count2024.toLocaleString()}
          </span>
        </div>
      </td>
      <td className="py-3 px-4 text-right font-mono text-xs" style={{ color: "var(--text-muted)" }}>
        {t.count2023.toLocaleString()}
      </td>
      <td className="py-3 px-4 text-right font-mono text-xs" style={{ color: "var(--text-muted)" }}>
        {t.count2022.toLocaleString()}
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center justify-end gap-1.5">
          <TrendIcon size={13} style={{ color: trendColor }} />
          <span className="font-mono text-xs font-semibold" style={{ color: trendColor }}>
            {t.trend !== "stable" ? `${Math.abs(t.trendPercent)}%` : "—"}
          </span>
        </div>
      </td>
    </tr>
  );
}

/* ── Recent Filing Row ───────────────────────────────────────── */
function FilingRow({ f }: { f: RecentFiling }) {
  return (
    <tr className="border-t hover:bg-raised transition-colors" style={{ borderColor: "var(--border-dim)" }}>
      <td className="py-3 px-4">
        <div className="font-display font-semibold text-sm" style={{ color: "var(--text-primary)" }}>{f.company}</div>
        <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{f.industry}</div>
      </td>
      <td className="py-3 px-4">
        <span className={`badge ${f.exchange === "BSE" ? "tag-bse" : f.exchange === "NSE" ? "tag-nse" : "tag-both"}`} style={{ fontSize: "10px" }}>
          {f.exchange}
        </span>
      </td>
      <td className="py-3 px-4 text-xs" style={{ color: "var(--text-secondary)" }}>{f.reportType}</td>
      <td className="py-3 px-4 text-xs font-mono" style={{ color: "var(--gold-soft)" }}>{f.financialYear}</td>
      <td className="py-3 px-4 text-xs font-mono text-right" style={{ color: "var(--text-muted)" }}>{f.filedDate}</td>
    </tr>
  );
}

/* ── Pie Colors — MIS palette ────────────────────────────────── */
const PIE_COLORS = ["#B7892D","#2E9E6B","#C2453A","#D4A857","#3DB87D","#1B5E6E","#5E3B6E","#D8695C","#3B4255","#8A8070"];

/* ── Main Analytics Page ─────────────────────────────────────── */
export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<"overview" | "topics" | "filings">("overview");

  return (
    <div className="min-h-screen bg-void">
      <div className="fixed inset-0 bg-dots pointer-events-none opacity-40" />

      {/* Nav */}
      <nav className="sticky top-0 z-20 flex items-center justify-between px-8 py-4 border-b"
           style={{ background: "var(--nav-bg)", backdropFilter: "blur(14px)", borderColor: "var(--border-dim)", transition: "background 0.25s" }}>
        <div className="flex items-center gap-4">
          <a href="/" className="flex items-center gap-2" style={{ textDecoration: "none" }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                 style={{ background: "linear-gradient(135deg, var(--gold), var(--gold-soft))" }}>
              <Search size={13} style={{ color: "#02040C" }} />
            </div>
            <span className="font-display font-bold text-sm" style={{ letterSpacing: "-0.02em" }}>
              FIN<span style={{ color: "var(--gold-soft)", fontStyle: "italic" }}>SCOUT</span>
            </span>
          </a>
          <span style={{ color: "var(--border-dim)" }}>/</span>
          <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Analytics</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge badge-high flex items-center gap-1" style={{ fontSize: "10px" }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--emerald-bright)", animation: "pulse 2s infinite", display: "inline-block" }} />
            Updated 2h ago
          </span>
          <a href="/search?q=common+control+accounting"
             className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold font-mono"
             style={{ background: "var(--gold-dim)", color: "var(--gold-bright)", border: "1px solid rgba(183,137,45,0.2)", textDecoration: "none", letterSpacing: "0.06em" }}>
            <Search size={12} /> SEARCH REPORTS
          </a>
          <ThemeToggle />
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8" style={{ position: "relative", zIndex: 1 }}>
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 size={20} style={{ color: "var(--gold)" }} />
            <h1 className="font-display font-bold text-2xl" style={{ color: "var(--text-primary)", letterSpacing: "-0.02em" }}>Platform Analytics</h1>
          </div>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Aggregate intelligence across 52,400+ annual reports from 5,200+ Indian listed companies
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard label="Annual Reports"   value="52,400"  sub="BSE + NSE filings"    icon={FileText}   color="var(--gold)"           trend="up" />
          <StatCard label="Listed Companies" value="5,247"   sub="Active coverage"      icon={Building2}  color="var(--emerald-soft)"   trend="up" />
          <StatCard label="Text Chunks"      value="142M+"   sub="Indexed & searchable" icon={Database}   color="var(--gold-soft)" />
          <StatCard label="Filings Today"    value="38"      sub="Auto-collected"        icon={RefreshCw}  color="var(--emerald-bright)" trend="up" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 p-1 rounded-xl" style={{ background: "var(--surface)", border: "1px solid var(--border-dim)", width: "fit-content" }}>
          {(["overview", "topics", "filings"] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className="px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-all"
              style={{
                background: activeTab === tab ? "var(--gold)" : "transparent",
                color: activeTab === tab ? "#02040C" : "var(--text-secondary)",
                border: "none",
                cursor: "pointer",
                fontFamily: "'Fraunces', Georgia, serif",
              }}>
              {tab}
            </button>
          ))}
        </div>

        {/* ── Overview ── */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-5 gap-5">
              {/* Area chart */}
              <div className="card p-5 md:col-span-3">
                <div className="flex items-start justify-between mb-5">
                  <div>
                    <h3 className="font-display font-bold text-base mb-0.5" style={{ color: "var(--text-primary)" }}>Annual Filings Trend</h3>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>Total disclosures indexed per year</p>
                  </div>
                  <span className="badge badge-high" style={{ fontSize: "10px" }}>+24.7% YoY</span>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={mockAnalyticsTrends} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#B7892D" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#B7892D" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradEmer" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#2E9E6B" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#2E9E6B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,137,45,0.1)" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: "11px", color: "var(--text-secondary)", paddingTop: "8px" }} />
                    <Area type="monotone" dataKey="count"     name="Disclosures" stroke="#B7892D" strokeWidth={2} fill="url(#gradGold)" dot={{ r: 3, fill: "#B7892D" }} />
                    <Area type="monotone" dataKey="companies" name="Companies"   stroke="#2E9E6B" strokeWidth={2} fill="url(#gradEmer)" dot={{ r: 3, fill: "#2E9E6B" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Pie chart */}
              <div className="card p-5 md:col-span-2">
                <div className="mb-4">
                  <h3 className="font-display font-bold text-base mb-0.5" style={{ color: "var(--text-primary)" }}>By Industry</h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>Filing distribution</p>
                </div>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={mockIndustryBreakdown.slice(0, 8)} cx="50%" cy="50%"
                         innerRadius={45} outerRadius={75}
                         paddingAngle={2} dataKey="count">
                      {mockIndustryBreakdown.slice(0, 8).map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => v.toLocaleString()}
                      contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11, fontFamily: "JetBrains Mono" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-3 space-y-1.5 max-h-36 overflow-y-auto">
                  {mockIndustryBreakdown.slice(0, 8).map((item, i) => (
                    <div key={item.industry} className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: PIE_COLORS[i] }} />
                      <span className="text-xs flex-1 truncate" style={{ color: "var(--text-secondary)" }}>{item.industry}</span>
                      <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>{item.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bar chart */}
            <div className="card p-5">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <h3 className="font-display font-bold text-base mb-0.5" style={{ color: "var(--text-primary)" }}>New Filings Added Per Year</h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>Net-new reports indexed into the corpus</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={mockAnalyticsTrends} margin={{ top: 0, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(183,137,45,0.1)" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "JetBrains Mono" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="newFilings" name="New Filings" fill="var(--gold)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ── Topics ── */}
        {activeTab === "topics" && (
          <div className="card overflow-hidden">
            <div className="p-5 border-b" style={{ borderColor: "var(--border-dim)" }}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-base mb-0.5" style={{ color: "var(--text-primary)" }}>Disclosure Topic Frequency</h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>How often each topic appears across annual reports by year</p>
                </div>
                <a href="/search?q=common+control+accounting" className="flex items-center gap-1.5 text-xs font-medium"
                   style={{ color: "var(--gold-soft)", textDecoration: "none" }}>
                  Explore a topic <ChevronRight size={12} />
                </a>
              </div>
            </div>
            <table className="w-full">
              <thead>
                <tr style={{ background: "var(--raised)" }}>
                  {["TOPIC", "FY 2024-25", "FY 2023-24", "FY 2022-23", "TREND"].map((h, i) => (
                    <th key={h} className="py-3 px-4 text-left text-xs font-semibold font-mono"
                        style={{ color: "var(--text-muted)", letterSpacing: "0.07em", textAlign: i > 1 ? "right" : "left" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mockTopicFrequency.map((t, i) => <TopicRow key={t.topic} t={t} rank={i + 1} />)}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Filings ── */}
        {activeTab === "filings" && (
          <div className="card overflow-hidden">
            <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: "var(--border-dim)" }}>
              <div>
                <h3 className="font-display font-bold text-base mb-0.5" style={{ color: "var(--text-primary)" }}>Recent Filings</h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Latest reports indexed from BSE & NSE</p>
              </div>
              <span className="badge badge-high flex items-center gap-1.5" style={{ fontSize: "10px" }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--emerald-bright)", animation: "pulse 2s infinite", display: "inline-block" }} />
                Live feed
              </span>
            </div>
            <table className="w-full">
              <thead>
                <tr style={{ background: "var(--raised)" }}>
                  {["COMPANY", "EXCHANGE", "REPORT TYPE", "FY", "FILED"].map(h => (
                    <th key={h} className="py-3 px-4 text-left text-xs font-semibold font-mono"
                        style={{ color: "var(--text-muted)", letterSpacing: "0.07em" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mockRecentFilings.map((f, i) => <FilingRow key={i} f={f} />)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export interface Company {
  id: string;
  name: string;
  cin: string;
  bseCode?: string;
  nseSymbol?: string;
  industry: string;
  sector: string;
  marketCap: number;
  netWorth: number;
  revenue: number;
  exchange: "BSE" | "NSE" | "BOTH";
  auditor?: string;
}

export interface Filing {
  id: string;
  companyId: string;
  companyName: string;
  financialYear: string;
  filingDate: string;
  reportType: "Annual Report" | "Integrated Report" | "Sustainability Report" | "Corporate Governance";
  pdfUrl: string;
  pageCount: number;
  fileSize?: string;
}

export interface Chunk {
  id: string;
  filingId: string;
  companyId: string;
  text: string;
  pageNumber: number;
  chunkType: "paragraph" | "table" | "note" | "policy" | "mda" | "governance" | "auditor";
  financialYear: string;
  confidence?: number;
}

export interface SearchResult {
  company: Company;
  filing: Filing;
  chunk: Chunk;
  relevanceScore: number;
  highlightedText: string;
  matchedTerms: string[];
}

export interface Citation {
  id: number;
  company: string;
  companyId: string;
  financialYear: string;
  pageNumber: number;
  excerpt: string;
  pdfUrl: string;
  relevance: number;
  chunkType: string;
}

export interface AIAnswer {
  answer: string;
  citations: Citation[];
  matchingCompanies: number;
  matchingReports: number;
  confidence: number;
  queryTopics: string[];
  queryFilters: {
    topic?: string;
    netWorthMax?: number;
    netWorthMin?: number;
    revenueMax?: number;
    industry?: string;
    financialYear?: string;
  };
  processingTime: number;
}

export interface FilterState {
  years: string[];
  industries: string[];
  sectors: string[];
  exchanges: ("BSE" | "NSE")[];
  netWorthMin: number;
  netWorthMax: number;
  revenueMin: number;
  revenueMax: number;
  marketCapMin: number;
  marketCapMax: number;
  auditors: string[];
  reportTypes: string[];
  searchQuery: string;
}

export interface AnalyticsTrend {
  year: string;
  count: number;
  companies: number;
  newFilings: number;
}

export interface IndustryBreakdown {
  industry: string;
  count: number;
  percentage: number;
  trend: "up" | "down" | "stable";
}

export interface TopicFrequency {
  topic: string;
  count2024: number;
  count2023: number;
  count2022: number;
  trend: "up" | "down" | "stable";
  trendPercent: number;
}

export interface RecentFiling {
  company: string;
  exchange: "BSE" | "NSE" | "BOTH";
  reportType: string;
  financialYear: string;
  filedDate: string;
  industry: string;
}

export interface SearchSuggestion {
  type: "query" | "company" | "topic";
  text: string;
  subtitle?: string;
}

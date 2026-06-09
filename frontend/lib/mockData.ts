import type {
  SearchResult, AIAnswer, AnalyticsTrend, IndustryBreakdown,
  TopicFrequency, RecentFiling, Company, Filing
} from "./types";

export const mockCompanies: Company[] = [
  { id: "c1", name: "Tata Motors Limited", cin: "L28920MH1945PLC004520", bseCode: "500570", nseSymbol: "TATAMOTORS", industry: "Automobiles", sector: "Consumer Discretionary", marketCap: 248500, netWorth: 42300, revenue: 437300, exchange: "BOTH", auditor: "B S R & Co. LLP" },
  { id: "c2", name: "Infosys Limited", cin: "L85110KA1981PLC013115", bseCode: "500209", nseSymbol: "INFY", industry: "IT Services", sector: "Technology", marketCap: 612000, netWorth: 80200, revenue: 153700, exchange: "BOTH", auditor: "Deloitte Haskins & Sells" },
  { id: "c3", name: "Vedanta Limited", cin: "L13209MH1965PLC291394", bseCode: "500295", nseSymbol: "VEDL", industry: "Mining & Metals", sector: "Materials", marketCap: 156800, netWorth: 38600, revenue: 141200, exchange: "BOTH", auditor: "S R Batliboi & Co. LLP" },
  { id: "c4", name: "Punjab National Bank", cin: "L65191DL1894GOI018620", bseCode: "532461", nseSymbol: "PNB", industry: "Banking", sector: "Financials", marketCap: 128400, netWorth: 96100, revenue: 108400, exchange: "BOTH", auditor: "M.S. Jagannathan & Visvanathan" },
  { id: "c5", name: "Mahindra & Mahindra", cin: "L65990MH1945PLC004558", bseCode: "500520", nseSymbol: "M&M", industry: "Automobiles", sector: "Consumer Discretionary", marketCap: 314200, netWorth: 56800, revenue: 198600, exchange: "BOTH", auditor: "Deloitte Haskins & Sells" },
  { id: "c6", name: "Cipla Limited", cin: "L24239MH1935PLC002380", bseCode: "500087", nseSymbol: "CIPLA", industry: "Pharmaceuticals", sector: "Healthcare", marketCap: 98600, netWorth: 22400, revenue: 24600, exchange: "BOTH", auditor: "Price Waterhouse" },
];

export const mockAIAnswer: AIAnswer = {
  answer: `Under **Ind AS 103 – Business Combinations**, transactions involving entities under common control are explicitly excluded from the standard's scope. Companies with net worth below ₹500 crore predominantly apply the **pooling of interests method** (as permitted under the Companies Act, 2013 and guided by the ICAI's guidance note).

**Key accounting treatment observed:**

1. **Assets and liabilities** are recorded at their **carrying amounts** in the transferor's books — no fair value step-up.
2. **Difference** between purchase consideration and book value of net assets is adjusted directly against **Capital Reserve** or **Goodwill** (where negative and positive respectively).
3. **Comparative financials** are generally **not restated** for periods prior to the combination date.
4. **No purchase price allocation** or goodwill amortization involved.

This approach is materially different from acquisitions of non-common-control entities, where full fair value measurement under Ind AS 103 applies.`,
  citations: [
    { id: 1, company: "Tata Motors Limited", companyId: "c1", financialYear: "2024-25", pageNumber: 132, excerpt: "Business combinations involving entities under common control have been accounted for using the pooling of interests method as described in guidance note issued by ICAI. The assets and liabilities are recorded at their carrying values.", pdfUrl: "#", relevance: 97, chunkType: "note" },
    { id: 2, company: "Mahindra & Mahindra", companyId: "c5", financialYear: "2024-25", pageNumber: 87, excerpt: "Pursuant to the scheme of amalgamation, the Company has accounted for the merger using pooling of interests method. The difference of ₹24.3 crores between consideration paid and book value has been adjusted to Capital Reserve.", pdfUrl: "#", relevance: 94, chunkType: "note" },
    { id: 3, company: "Vedanta Limited", companyId: "c3", financialYear: "2023-24", pageNumber: 214, excerpt: "Common control business combination with Bharat Aluminium Company Limited was recorded at carrying values. No goodwill has been recognised on this transaction as it falls under common control.", pdfUrl: "#", relevance: 91, chunkType: "policy" },
    { id: 4, company: "Punjab National Bank", companyId: "c4", financialYear: "2023-24", pageNumber: 56, excerpt: "The amalgamation of OBC and United Bank of India with PNB being entities under common control, the combination has been recorded using pooling of interests. All prior period comparatives have been restated.", pdfUrl: "#", relevance: 88, chunkType: "note" },
  ],
  matchingCompanies: 47,
  matchingReports: 83,
  confidence: 94,
  queryTopics: ["Common Control Accounting", "Pooling of Interests", "Business Combinations", "Ind AS 103"],
  queryFilters: { topic: "Common Control Accounting", netWorthMax: 500 },
  processingTime: 3.2,
};

export const mockSearchResults: SearchResult[] = [
  {
    company: mockCompanies[0],
    filing: { id: "f1", companyId: "c1", companyName: "Tata Motors Limited", financialYear: "2024-25", filingDate: "2025-07-12", reportType: "Annual Report", pdfUrl: "#", pageCount: 342, fileSize: "18.4 MB" },
    chunk: { id: "ch1", filingId: "f1", companyId: "c1", text: "Business combinations involving entities under common control have been accounted for using the pooling of interests method as described in guidance note issued by ICAI. The assets and liabilities are recorded at their carrying values. The difference between the consideration and the net assets taken over has been adjusted in the Capital Reserve.", pageNumber: 132, chunkType: "note", financialYear: "2024-25", confidence: 0.97 },
    relevanceScore: 0.97,
    highlightedText: "Business combinations involving entities under <mark>common control</mark> have been accounted for using the <mark>pooling of interests method</mark>",
    matchedTerms: ["common control", "pooling of interests", "capital reserve"],
  },
  {
    company: mockCompanies[4],
    filing: { id: "f2", companyId: "c5", companyName: "Mahindra & Mahindra", financialYear: "2024-25", filingDate: "2025-06-28", reportType: "Annual Report", pdfUrl: "#", pageCount: 298, fileSize: "14.1 MB" },
    chunk: { id: "ch2", filingId: "f2", companyId: "c5", text: "Pursuant to the scheme of amalgamation, the Company has accounted for the merger using pooling of interests method. The difference of ₹24.3 crores between consideration paid and book value has been adjusted to Capital Reserve. No fair value uplift has been recorded.", pageNumber: 87, chunkType: "note", financialYear: "2024-25", confidence: 0.94 },
    relevanceScore: 0.94,
    highlightedText: "The Company has accounted for the merger using <mark>pooling of interests method</mark>. The difference...has been adjusted to <mark>Capital Reserve</mark>",
    matchedTerms: ["pooling of interests", "capital reserve", "amalgamation"],
  },
  {
    company: mockCompanies[2],
    filing: { id: "f3", companyId: "c3", companyName: "Vedanta Limited", financialYear: "2023-24", filingDate: "2024-08-05", reportType: "Annual Report", pdfUrl: "#", pageCount: 412, fileSize: "22.6 MB" },
    chunk: { id: "ch3", filingId: "f3", companyId: "c3", text: "Common control business combination with Bharat Aluminium Company Limited was recorded at carrying values as prescribed under the pooling of interests method. No goodwill has been recognised on this transaction as it falls under common control per Ind AS 103.", pageNumber: 214, chunkType: "policy", financialYear: "2023-24", confidence: 0.91 },
    relevanceScore: 0.91,
    highlightedText: "<mark>Common control business combination</mark>...recorded at carrying values...No goodwill has been recognised",
    matchedTerms: ["common control", "carrying values", "Ind AS 103"],
  },
  {
    company: mockCompanies[3],
    filing: { id: "f4", companyId: "c4", companyName: "Punjab National Bank", financialYear: "2023-24", filingDate: "2024-07-20", reportType: "Annual Report", pdfUrl: "#", pageCount: 524, fileSize: "31.8 MB" },
    chunk: { id: "ch4", filingId: "f4", companyId: "c4", text: "The amalgamation of OBC and United Bank of India with PNB being entities under common control, the combination has been recorded using pooling of interests method. All prior period comparatives have been restated to include OBC and United Bank financials from the beginning of earliest comparative period.", pageNumber: 56, chunkType: "note", financialYear: "2023-24", confidence: 0.88 },
    relevanceScore: 0.88,
    highlightedText: "entities under <mark>common control</mark>...recorded using <mark>pooling of interests</mark>. Prior period comparatives have been restated",
    matchedTerms: ["common control", "pooling of interests", "comparatives restated"],
  },
  {
    company: mockCompanies[5],
    filing: { id: "f5", companyId: "c6", companyName: "Cipla Limited", financialYear: "2022-23", filingDate: "2023-08-10", reportType: "Annual Report", pdfUrl: "#", pageCount: 276, fileSize: "11.2 MB" },
    chunk: { id: "ch5", filingId: "f5", companyId: "c6", text: "The Company acquired a wholly owned subsidiary under a common control transaction. The acquisition has been recorded using the pooling of interests method, with assets and liabilities recognised at book value. No purchase price allocation exercise was undertaken.", pageNumber: 98, chunkType: "note", financialYear: "2022-23", confidence: 0.85 },
    relevanceScore: 0.85,
    highlightedText: "acquisition recorded using <mark>pooling of interests method</mark>, assets and liabilities recognised at <mark>book value</mark>",
    matchedTerms: ["pooling of interests", "book value", "common control"],
  },
];

export const mockAnalyticsTrends: AnalyticsTrend[] = [
  { year: "2019-20", count: 312, companies: 248, newFilings: 312 },
  { year: "2020-21", count: 428, companies: 334, newFilings: 116 },
  { year: "2021-22", count: 876, companies: 702, newFilings: 448 },
  { year: "2022-23", count: 1243, companies: 1018, newFilings: 367 },
  { year: "2023-24", count: 1687, companies: 1412, newFilings: 444 },
  { year: "2024-25", count: 2104, companies: 1876, newFilings: 417 },
];

export const mockIndustryBreakdown: IndustryBreakdown[] = [
  { industry: "Banking & Finance",     count: 8420,  percentage: 21.2, trend: "up"     },
  { industry: "IT & Technology",       count: 6830,  percentage: 17.2, trend: "up"     },
  { industry: "Pharmaceuticals",       count: 4210,  percentage: 10.6, trend: "stable" },
  { industry: "Automobiles",           count: 3870,  percentage: 9.8,  trend: "up"     },
  { industry: "Manufacturing",         count: 3640,  percentage: 9.2,  trend: "down"   },
  { industry: "FMCG",                  count: 2980,  percentage: 7.5,  trend: "stable" },
  { industry: "Real Estate",           count: 2450,  percentage: 6.2,  trend: "up"     },
  { industry: "Energy & Power",        count: 2100,  percentage: 5.3,  trend: "up"     },
  { industry: "Metals & Mining",       count: 1890,  percentage: 4.8,  trend: "down"   },
  { industry: "Others",                count: 3310,  percentage: 8.2,  trend: "stable" },
];

export const mockTopicFrequency: TopicFrequency[] = [
  { topic: "Common Control Transactions",   count2024: 2104, count2023: 1687, count2022: 1243, trend: "up",     trendPercent: 24.7 },
  { topic: "Ind AS 116 – Leases",           count2024: 4820, count2023: 4612, count2022: 4380, trend: "up",     trendPercent: 4.5  },
  { topic: "Revenue Recognition (Ind AS 115)", count2024: 5210, count2023: 5106, count2022: 4980, trend: "stable", trendPercent: 2.0 },
  { topic: "Related Party Transactions",    count2024: 5180, count2023: 5020, count2022: 4880, trend: "stable", trendPercent: 3.2  },
  { topic: "ESOP Accounting",               count2024: 2890, count2023: 2540, count2022: 2180, trend: "up",     trendPercent: 13.8 },
  { topic: "Fair Value Measurement",        count2024: 3420, count2023: 3210, count2022: 2980, trend: "up",     trendPercent: 6.5  },
  { topic: "Impairment of Assets",          count2024: 3180, count2023: 3280, count2022: 3100, trend: "down",   trendPercent: -3.0 },
  { topic: "Deferred Tax",                  count2024: 5020, count2023: 4980, count2022: 4820, trend: "stable", trendPercent: 0.8  },
  { topic: "Going Concern",                 count2024: 1240, count2023: 980,  count2022: 820,  trend: "up",     trendPercent: 26.5 },
  { topic: "Ind AS 109 – Financial Instruments", count2024: 2180, count2023: 2040, count2022: 1820, trend: "up", trendPercent: 6.9 },
];

export const mockRecentFilings: RecentFiling[] = [
  { company: "Reliance Industries Limited", exchange: "BSE", reportType: "Annual Report", financialYear: "2024-25", filedDate: "2025-07-28", industry: "Energy" },
  { company: "HDFC Bank Limited",           exchange: "NSE", reportType: "Annual Report", financialYear: "2024-25", filedDate: "2025-07-26", industry: "Banking" },
  { company: "Infosys Limited",             exchange: "NSE", reportType: "Annual Report", financialYear: "2024-25", filedDate: "2025-07-24", industry: "IT Services" },
  { company: "ITC Limited",                 exchange: "BSE", reportType: "Sustainability Report", financialYear: "2024-25", filedDate: "2025-07-23", industry: "FMCG" },
  { company: "Tata Consultancy Services",   exchange: "BOTH", reportType: "Annual Report", financialYear: "2024-25", filedDate: "2025-07-22", industry: "IT Services" },
  { company: "Bharti Airtel Limited",       exchange: "BSE", reportType: "Integrated Report", financialYear: "2024-25", filedDate: "2025-07-21", industry: "Telecom" },
];

export const INDUSTRIES = ["Banking & Finance", "IT & Technology", "Pharmaceuticals", "Automobiles", "Manufacturing", "FMCG", "Real Estate", "Energy & Power", "Metals & Mining", "Telecom", "Healthcare", "Infrastructure"];
export const SECTORS = ["Consumer Discretionary", "Consumer Staples", "Financials", "Health Care", "Industrials", "Information Technology", "Materials", "Real Estate", "Energy", "Utilities", "Communication Services"];
export const AUDITORS = ["Deloitte Haskins & Sells", "B S R & Co. LLP", "S R Batliboi & Co. LLP", "Price Waterhouse", "Walker Chandiok & Co.", "KPMG", "Ernst & Young", "Grant Thornton"];
export const YEARS = ["2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20", "2018-19"];
export const TRENDING_QUERIES = [
  "Common Control Accounting",
  "Ind AS 116 Leases",
  "Revenue Recognition Policies",
  "Related Party Disclosures",
  "ESOP Accounting",
  "Fair Value Measurement",
  "Ind AS 109",
  "Going Concern",
  "Impairment Testing",
  "Deferred Tax Assets",
  "Business Combination",
  "Goodwill Amortisation",
];

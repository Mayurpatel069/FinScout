"""
Classifier – assigns multi-dimensional tags to companies and filings.

Market cap thresholds (SEBI / AMFI definitions, ₹ Crores):
  Large Cap  : rank 1-100   (~market cap > ₹20,000 Cr)
  Mid Cap    : rank 101-250 (~₹5,000 – ₹20,000 Cr)
  Small Cap  : rank 251+    (< ₹5,000 Cr)

We use numeric thresholds as a proxy when rank data isn't available.
"""
from __future__ import annotations


LARGE_CAP_THRESHOLD = 20_000   # ₹ Crores
MID_CAP_THRESHOLD   =  5_000   # ₹ Crores

SECTOR_KEYWORDS: dict[str, list[str]] = {
    "Banking & Finance":      ["bank", "nbfc", "finance", "financial", "insurance", "housing finance"],
    "Information Technology": ["software", "it services", "technology", "infosys", "tcs", "wipro"],
    "Pharmaceuticals":        ["pharma", "drug", "medicine", "healthcare", "biotech", "hospital"],
    "Energy":                 ["oil", "gas", "petroleum", "power", "energy", "refinery", "coal"],
    "Consumer Goods":         ["fmcg", "consumer", "food", "beverage", "tobacco", "retail"],
    "Automobiles":            ["auto", "vehicle", "car", "motor", "tyre"],
    "Infrastructure":         ["infra", "construction", "cement", "steel", "real estate", "road"],
    "Telecom":                ["telecom", "telecomm", "broadband", "mobile", "wireless"],
    "Metals & Mining":        ["metal", "mining", "iron", "steel", "aluminium", "copper", "zinc"],
    "Agriculture":            ["agri", "fertilizer", "pesticide", "seeds", "sugar"],
}


def classify_market_cap(market_cap_cr: float | None) -> str:
    """Return 'Large Cap', 'Mid Cap', or 'Small Cap'."""
    if market_cap_cr is None:
        return "Unknown"
    if market_cap_cr >= LARGE_CAP_THRESHOLD:
        return "Large Cap"
    if market_cap_cr >= MID_CAP_THRESHOLD:
        return "Mid Cap"
    return "Small Cap"


def infer_sector(industry: str | None, company_name: str | None = None) -> str:
    """Best-effort sector inference from industry string and company name."""
    text = " ".join(filter(None, [industry, company_name])).lower()
    for sector, keywords in SECTOR_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            return sector
    return "Diversified"


def classify_company(
    market_cap: float | None,
    industry: str | None,
    company_name: str | None = None,
) -> dict[str, str]:
    """Return a dict of classification tags for a company."""
    return {
        "cap_category": classify_market_cap(market_cap),
        "sector_inferred": infer_sector(industry, company_name),
    }

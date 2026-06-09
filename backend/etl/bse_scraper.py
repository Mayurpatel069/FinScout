"""
BSE Scraper – fetches new filings from BSE India
Targets: Annual Reports, Integrated Reports, Sustainability Reports
"""
from __future__ import annotations
import asyncio
import re
from datetime import date, timedelta
from dataclasses import dataclass
from typing import AsyncIterator
import httpx
import structlog

log = structlog.get_logger(__name__)

BSE_FILING_URL = "https://api.bseindia.com/BseIndiaAPI/api/AnnualReport/w"
BSE_DOCS_URL   = "https://www.bseindia.com/xml-data/corpfiling/AttachLive/"

ANNUAL_REPORT_CATEGORIES = {
    "Annual Report",
    "Annual Report (Standalone)",
    "Annual Report (Consolidated)",
    "Integrated Annual Report",
    "Sustainability Report",
    "Corporate Governance Report",
    "Business Responsibility and Sustainability Report",
}


@dataclass
class BSEFiling:
    bse_code: str
    company_name: str
    financial_year: str
    report_type: str
    filing_date: date
    pdf_url: str
    attachment_id: str


class BSEScraper:
    def __init__(self, http_client: httpx.AsyncClient):
        self.http     = http_client
        self.base_url = BSE_FILING_URL

    async def fetch_filings(
        self,
        from_date: date | None = None,
        to_date: date | None   = None,
    ) -> AsyncIterator[BSEFiling]:
        """Yield new annual report filings from BSE between two dates."""
        if from_date is None:
            from_date = date.today() - timedelta(days=1)
        if to_date is None:
            to_date = date.today()

        params = {
            "strCat":       "Annual Report",
            "strPrevDate":  from_date.strftime("%Y%m%d"),
            "strScrip":     "",
            "stType":       "C",
            "strToDate":    to_date.strftime("%Y%m%d"),
        }

        try:
            resp = await self.http.get(self.base_url, params=params, timeout=30)
            resp.raise_for_status()
            data = resp.json()
        except Exception as exc:
            log.error("bse_fetch_failed", error=str(exc))
            return

        for record in data.get("Table", []):
            cat = record.get("CATEGORYNAME", "")
            if not any(c in cat for c in ANNUAL_REPORT_CATEGORIES):
                continue
            yield self._parse_record(record)

    def _parse_record(self, rec: dict) -> BSEFiling:
        filing_date_raw = rec.get("DissemDT", "")
        try:
            from datetime import datetime
            filing_date = datetime.strptime(filing_date_raw[:10], "%Y-%m-%d").date()
        except Exception:
            filing_date = date.today()

        attachment_id = rec.get("ATTACHMENTNAME", "")
        pdf_url = f"{BSE_DOCS_URL}{attachment_id}"

        return BSEFiling(
            bse_code=rec.get("SCRIP_CD", ""),
            company_name=rec.get("SLONGNAME", ""),
            financial_year=self._extract_fy(rec.get("HEADLINE", "")),
            report_type=rec.get("CATEGORYNAME", "Annual Report"),
            filing_date=filing_date,
            pdf_url=pdf_url,
            attachment_id=attachment_id,
        )

    def _extract_fy(self, headline: str) -> str:
        """Extract FY like '2024-25' from report headline text."""
        m = re.search(r"20\d\d[-–]\d{2,4}", headline)
        if m:
            raw = m.group()
            if "-" in raw:
                parts = raw.split("-")
                if len(parts[1]) == 2:
                    return f"{parts[0]}-{parts[1]}"
                return raw
        return f"{date.today().year - 1}-{str(date.today().year)[2:]}"

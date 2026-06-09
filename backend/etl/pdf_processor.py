"""
PDF Processor – extracts, classifies, and chunks text from annual report PDFs.

Supports:
  • Text-based PDFs  (PyMuPDF)
  • Scanned/image PDFs  (Tesseract OCR via pytesseract)
  • Table extraction  (pdfplumber)
  • Section classification  (rule-based + keyword matching)
"""
from __future__ import annotations
import io
import re
import hashlib
from dataclasses import dataclass, field
from pathlib import Path
import structlog

log = structlog.get_logger(__name__)

# Section header patterns → chunk type
SECTION_PATTERNS: list[tuple[str, str]] = [
    (r"notes?\s+to\s+(the\s+)?(financial|standalone|consolidated)", "note"),
    (r"accounting\s+polic(y|ies)",                                  "policy"),
    (r"management\s+(discussion|report)",                           "mda"),
    (r"significant\s+accounting",                                   "policy"),
    (r"independent\s+auditor",                                      "auditor"),
    (r"board\s+of\s+directors\s+report",                            "director"),
    (r"corporate\s+governance",                                     "governance"),
    (r"schedule\s+[a-z0-9]+",                                       "schedule"),
]

SECTION_RE = [(re.compile(p, re.IGNORECASE), t) for p, t in SECTION_PATTERNS]


@dataclass
class TextChunk:
    text: str
    page_number: int
    chunk_index: int
    chunk_type: str = "paragraph"
    section_title: str = ""
    token_count: int = 0


@dataclass
class ProcessedDocument:
    text: str
    chunks: list[TextChunk]
    page_count: int
    is_ocr: bool
    checksum_md5: str
    error: str | None = None


class PDFProcessor:
    def __init__(self, chunk_size: int = 400, chunk_overlap: int = 80):
        self.chunk_size    = chunk_size
        self.chunk_overlap = chunk_overlap

    def process(self, pdf_bytes: bytes) -> ProcessedDocument:
        """Main entry point – processes a PDF bytes object."""
        checksum = hashlib.md5(pdf_bytes).hexdigest()
        try:
            import fitz                 # PyMuPDF
            doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            page_count = len(doc)
            pages_text, is_ocr = self._extract_text(doc)
            doc.close()

            # Try table extraction on top
            tables = self._extract_tables(pdf_bytes)

            full_text  = "\n\n".join(t for t in pages_text if t.strip())
            chunks     = self._chunk_document(pages_text, tables)

            return ProcessedDocument(
                text=full_text,
                chunks=chunks,
                page_count=page_count,
                is_ocr=is_ocr,
                checksum_md5=checksum,
            )
        except Exception as exc:
            log.error("pdf_processing_failed", error=str(exc))
            return ProcessedDocument(
                text="", chunks=[], page_count=0,
                is_ocr=False, checksum_md5=checksum,
                error=str(exc),
            )

    def _extract_text(self, doc) -> tuple[list[str], bool]:
        """Extract text page-by-page; fall back to OCR if text yield is low."""
        pages: list[str] = []
        ocr_page_count = 0

        for page in doc:
            text = page.get_text("text")
            if len(text.strip()) < 50:          # likely scanned
                text = self._ocr_page(page)
                ocr_page_count += 1
            pages.append(self._clean_text(text))

        is_ocr = ocr_page_count > len(pages) * 0.5
        return pages, is_ocr

    def _ocr_page(self, page) -> str:
        try:
            import pytesseract
            from PIL import Image
            import fitz

            mat  = fitz.Matrix(2, 2)                  # 2x zoom for better OCR
            pix  = page.get_pixmap(matrix=mat)
            img  = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            text = pytesseract.image_to_string(img, lang="eng", config="--psm 6")
            return text
        except Exception as exc:
            log.warning("ocr_failed", error=str(exc))
            return ""

    def _extract_tables(self, pdf_bytes: bytes) -> list[dict]:
        """Extract tables using pdfplumber, return as formatted text chunks."""
        tables = []
        try:
            import pdfplumber
            with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
                for page_num, page in enumerate(pdf.pages, 1):
                    for table in page.extract_tables():
                        if not table or len(table) < 2:
                            continue
                        text = self._table_to_text(table)
                        if len(text.strip()) > 50:
                            tables.append({
                                "text":        text,
                                "page_number": page_num,
                                "chunk_type":  "table",
                            })
        except Exception as exc:
            log.warning("table_extraction_failed", error=str(exc))
        return tables

    def _table_to_text(self, table: list[list]) -> str:
        rows = []
        for row in table:
            clean_row = [str(cell or "").strip() for cell in row]
            if any(clean_row):
                rows.append(" | ".join(clean_row))
        return "\n".join(rows)

    def _clean_text(self, text: str) -> str:
        text = re.sub(r"\f",           "\n\n", text)
        text = re.sub(r"[ \t]+",       " ",    text)
        text = re.sub(r"\n{3,}",       "\n\n", text)
        text = re.sub(r"[-–—]{3,}",    "",     text)
        text = text.strip()
        return text

    def _chunk_document(
        self,
        pages_text: list[str],
        tables: list[dict],
    ) -> list[TextChunk]:
        """
        Chunk strategy:
        1. Detect section boundaries (section headers)
        2. Within each section, split into ~400-token paragraphs with overlap
        3. Append table chunks at their respective pages
        """
        chunks: list[TextChunk] = []
        chunk_index = 0
        current_section_type  = "paragraph"
        current_section_title = ""

        for page_num, page_text in enumerate(pages_text, 1):
            paragraphs = [p.strip() for p in page_text.split("\n\n") if p.strip()]

            for para in paragraphs:
                # Detect section change
                detected = self._classify_section(para)
                if detected:
                    current_section_type  = detected
                    current_section_title = para[:150]
                    continue                    # header itself – skip as standalone chunk

                # Split into token-sized pieces
                word_chunks = self._split_into_chunks(para)
                for wc in word_chunks:
                    if len(wc.split()) < 10:   # too short
                        continue
                    chunks.append(TextChunk(
                        text=wc,
                        page_number=page_num,
                        chunk_index=chunk_index,
                        chunk_type=current_section_type,
                        section_title=current_section_title,
                        token_count=len(wc.split()),
                    ))
                    chunk_index += 1

        # Append extracted table chunks
        for tbl in tables:
            chunks.append(TextChunk(
                text=tbl["text"],
                page_number=tbl["page_number"],
                chunk_index=chunk_index,
                chunk_type="table",
                section_title="",
                token_count=len(tbl["text"].split()),
            ))
            chunk_index += 1

        return chunks

    def _classify_section(self, text: str) -> str | None:
        stripped = text.strip()
        if len(stripped) > 200:
            return None
        for pattern, ctype in SECTION_RE:
            if pattern.search(stripped):
                return ctype
        return None

    def _split_into_chunks(self, text: str) -> list[str]:
        """Split text into chunks of ~self.chunk_size words with overlap."""
        words = text.split()
        if len(words) <= self.chunk_size:
            return [text]

        result = []
        start  = 0
        while start < len(words):
            end   = min(start + self.chunk_size, len(words))
            chunk = " ".join(words[start:end])
            result.append(chunk)
            start += self.chunk_size - self.chunk_overlap

        return result

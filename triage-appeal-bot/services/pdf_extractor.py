"""PDF text extraction with pdfplumber."""
import io

import pdfplumber


def extract_text_from_pdf_bytes(data: bytes) -> str:
    """Extract concatenated text from every page of a PDF held in memory."""
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        pages = [page.extract_text() or "" for page in pdf.pages]
    return "\n\n".join(pages)

# Architecture

The React frontend communicates with FastAPI through JSON REST requests. The backend validates Pydantic payloads, uses SQLAlchemy for SQLite profiles, parses uploaded documents, performs normalized keyword analysis, and generates exports.

## Request lifecycle

1. The browser sends a request to a `/api` endpoint.
2. FastAPI validates the payload and invokes the route dependency.
3. SQLite operations use a request-scoped SQLAlchemy session.
4. Pydantic or JSON responses are serialized back to the browser.

## Resume parsing

PDF parsing uses PyMuPDF, DOCX parsing uses python-docx, and TXT parsing uses UTF-8 decoding. Extracted text is shown as review-required data rather than silently replacing the master profile.

## ATS scoring

The implementation normalizes text, extracts keywords, compares sets, and calculates cosine similarity over word-frequency vectors. The weighted result combines keyword relevance, skill matching, experience relevance, formatting coverage, and completeness. The response explicitly identifies internal estimate status.

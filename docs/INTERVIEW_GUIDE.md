# Interview Guide

## 30-second introduction

ResumeCraft AI is a full-stack resume workspace that turns a verified master profile and a real job description into a reviewable, exportable resume. It includes upload parsing, ATS-style keyword analysis, profile persistence, and application tracking.

## Technical explanation

React provides the dashboard experience and calls a FastAPI REST API. FastAPI validates requests, SQLAlchemy persists profile data to SQLite, and document libraries parse and export resumes. The ATS engine normalizes text, extracts job keywords, compares skills, and combines weighted components. The core generator does not use external AI or invent facts.

## Interview questions

- Why use a deterministic fallback? It keeps the core workflow reliable and verifiable when AI credentials are unavailable.
- How are unsupported claims prevented? Generation reads only fields that exist in the supplied profile and does not invent employment or education facts.
- Why is SQLite used locally? It makes setup immediate while SQLAlchemy can be configured for PostgreSQL in deployment.
- How does ATS scoring work? It combines normalized keyword coverage and cosine similarity with formatting and completeness components.
- How are uploads handled safely? File extensions and maximum size are checked before parsing.

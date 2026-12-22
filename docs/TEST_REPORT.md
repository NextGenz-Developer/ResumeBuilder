# Test Report

## Latest verification — 2026-12-22

- Backend: `pytest -q` — **24 passed**.
- Frontend: `npm run build` — **passed**.
- Python compilation: `app/main.py` and `tests/test_api.py` — **passed**.
- Template export coverage: all six templates produced valid PDF and DOCX files; extracted document text contained the actual resume name, skills, experience, projects, and certifications; template styles differed.
- CORS coverage: preflight from `127.0.0.1:5173` passed.
- Browser E2E: **PASS** using Chromium against fresh current-source Vite/FastAPI processes and SQLite. Created a resume from the saved profile; verified live editor content, My Resumes retrieval, template change persisted through reload, valid PDF/DOCX browser downloads, and dashboard count matched the API after refresh.
- Browser console/runtime/network errors during the passing workflow: **none**.
- The pre-existing Vite process initially served a stale `localhost:8000` API URL, which caused CORS/network failures. A fresh test instance used the configured backend URL; the CORS default now allows both localhost and IPv4 loopback on port 5173.
- Groq HTTP adapter: verified chat-completions endpoint, bearer auth, configured model, and JSON response mode with an isolated transport test.
- Resume workflow: verified persisted owner profile retrieval, job-description analysis, validated structured draft preview without saving, explicit approval, resume/version persistence, retrieval, and rejection of changed profile skills.
- The Groq workflow test uses a controlled provider response; it does not claim live Groq inference.

## Status for the requested workflows

| Workflow | Result | Evidence |
|---|---|---|
| Six resume templates and live preview | PASS | Browser preview changed with template selection and remained correct after reload |
| PDF export | PASS | All template-specific PDFs passed content extraction; browser received a valid PDF download |
| DOCX export | PASS | All template-specific DOCX files passed content extraction; browser received a valid DOCX download |
| My Resumes persistence/retrieval | PASS | Newly created resume appeared in the API and UI, reopened with saved content, and remained retrievable after reload |
| Dashboard statistics | PASS | Backend counts updated on create and matched the refreshed dashboard UI |
| PostgreSQL/Supabase live persistence | BLOCKED | No `DATABASE_URL` or Supabase configuration; live workflow used SQLite |
| Supabase-authenticated browser session | BLOCKED | Credentials are not configured |

## Previously executed persistence/import verification

- Profile `PUT` then `GET` round trip — passed.
- Generated real DOCX and PDF documents parsed with text/contact/project extraction — passed.
- Live DOCX `parse -> import -> retrieve -> delete test record` — passed against the local configured database.
- Master-profile-to-resume creation and version persistence — passed.
- Local migration stamp preserved existing SQLite data.

## Blocked external checks

- Live Groq inference — **BLOCKED**: `GROQ_API_KEY` is not configured in this environment.
- PostgreSQL/Supabase persistence — **BLOCKED**: no `DATABASE_URL` or Supabase configuration is present; persistence tests ran on local SQLite.
- Supabase login/cross-user browser workflow — **BLOCKED**: credentials are not configured.
- Live job-provider request — **BLOCKED**: provider credentials are not configured.
- Browser Playwright workflow — **PASS**: Chromium browser verification executed successfully.

# Functional Audit

| Feature | Frontend | Backend | Database | API integration | Status | Remaining work |
|---|---|---|---|---|---|---|
| Health/readiness | N/A | Implemented | Database query | `/health`, `/ready` | PASS | Configure production database |
| Authentication | Supabase session; guest workspace available | JWKS token verification | Owner-scoped records | Bearer token | BLOCKED (live Supabase) | Supabase credentials are unavailable; guest-mode browser workflow passed |
| Profile | Explicit Save action, upload review, backend refresh | CRUD with commit/rollback | `profiles` | `PUT/GET /api/profile` | PASS (SQLite) | Live PostgreSQL verification requires `DATABASE_URL` |
| Resume CRUD | Implemented | GET/POST/PUT/PATCH/DELETE/duplicate | `resumes`, `resume_versions` | `/api/resumes` | PASS | Expand editor autosave |
| Create from master profile | Dashboard/My Resumes actions; opens editor with saved content | Reads saved owner profile, creates resume + initial version atomically | Configured SQLAlchemy database | `POST /api/resumes/from-profile`, then `GET /api/resumes/{id}` | PASS (SQLite and browser) | Live PostgreSQL verification requires `DATABASE_URL` |
| Resume upload parsing | Upload control | PDF/DOCX/TXT parsing | `uploaded_documents` | `/api/resumes/parse` | PASS | OCR remains unavailable |
| Structured resume import | Review/import control | Profile + resume transaction | `profiles`, `resumes`, `resume_versions` | `/api/resumes/import` | PASS | PostgreSQL credential absent; SQLite persistence executed |
| ATS analysis | Implemented | Deterministic NLP/TF-IDF analysis | `ats_reports` | `/api/ats/analyze` | PASS | Score is an estimate, not employer ATS |
| AI resume generation | Groq draft preview + explicit approval | Reads owner profile, analyzes JD, validates content, persists only after approval | `resumes`, `resume_versions` | `POST /api/resumes/generate`, `POST /api/resumes/approve-generated` | PASS in workflow tests; LIVE BLOCKED | Configure `GROQ_API_KEY`; external provider not configured in this environment |
| Cover letter | Generation and saved history UI | Optional AI with template fallback | `cover_letters` | `/api/cover-letters` | BLOCKED (live AI) | Configure provider credentials to verify personalized generation |
| Job search | Search page implemented | Adzuna/JSearch service | Saved jobs/history | `/api/jobs/*` | BLOCKED (live provider) | Configure job-provider credentials |
| Job matching | Backend only | Deterministic ATS matching | `job_match_reports` | `/api/jobs/match` | PASS | Frontend saved-resume selector |
| Saved jobs | Search results can be saved | CRUD | `saved_jobs` | `/api/jobs/saved` | BLOCKED (live provider) | Configure provider credentials for end-to-end search-and-save |
| Applications | Implemented | CRUD | `applications` | `/api/applications` | PASS | Add application detail fields |
| Resume templates and live preview | Six selectable template-specific previews | Persists selected template for saved resumes | `resumes.template` | `/api/resumes/{id}` PATCH | PASS | None for the tested template flow |
| My Resumes retrieval | Lists, opens, duplicates, deletes, downloads | Owner-scoped resume retrieval | `resumes`, `resume_versions` | `GET /api/resumes` | PASS | None for the tested retrieval flow |
| PDF/DOCX export | Browser download actions | Template-specific ReportLab/python-docx layouts | Persisted resume content | `/api/resumes/{id}/export` | PASS | None for the tested export flow |
| Dashboard | Statistics refresh from backend after mutations | Owner-scoped database aggregates | Multiple tables | `/api/dashboard/analytics` | PASS | None for tested statistics |
| Settings | Settings page | Persisted data | `user_settings` | `/api/settings` | PASS | Add account actions |

## Latest verification — 2026-12-22

- Backend pytest suite: 24 passed.
- Python compilation: passed.
- Frontend production build: passed.
- Browser E2E: passed against a fresh Vite and FastAPI instance using the current source; verified master-profile resume creation, actual saved profile content in preview, My Resumes listing/retrieval, all selected template persistence after reload, PDF and DOCX downloads, and dashboard resume statistics.
- Browser console/runtime/network errors during the passing workflow: none.
- CORS now allows both `localhost:5173` and `127.0.0.1:5173` by default; the browser test used an explicitly allowed test origin.
- Alembic: local existing database marked at `20261222_1100`; migration chain has the `20261222_1100` head.
- Live Supabase/PostgreSQL, Groq, Gemini, OpenAI, Adzuna, JSearch: not configured; those external integrations remain BLOCKED rather than simulated.

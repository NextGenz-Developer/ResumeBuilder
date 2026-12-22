# Deployment

## Frontend

Vercel builds from `frontend/`. Configure these environment variables for the Production environment:

- `VITE_API_BASE_URL`: the public Render backend URL, without a trailing slash.
- `VITE_SUPABASE_URL`: the Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the Supabase publishable key (or legacy anon key).

Do not set service-role keys or provider secrets in Vite variables. Rebuild/redeploy after changing frontend environment variables.

## Backend

Render runs with `APP_ENV=production`; set `DATABASE_URL`, `ALLOWED_ORIGINS`, and `SUPABASE_URL` as private environment variables. `GROQ_API_KEY` is optional and should be configured only if AI generation is enabled. Set `ALLOWED_ORIGINS` to the exact deployed Vercel origin(s), comma-separated, without a trailing slash.

The backend loads `backend/.env` first, then the repository-root `.env` (neither file is tracked). Render environment variables take precedence. `frontend/.env` is loaded separately by Vite and is not read by the backend.

Production startup refuses to use SQLite and refuses to start without `DATABASE_URL` or `SUPABASE_URL`. Local SQLite is available only in explicit `development` or `test` mode. PostgreSQL connection failures are surfaced; they never fall back to SQLite.

Run `alembic upgrade head` from `backend/` before starting the API. Render runs this as its pre-deploy command. `/health` reports the configured SQLAlchemy dialect; `/ready` checks database connectivity and verifies that all application tables exist.

## Database

Use the Supabase PostgreSQL connection URL in the backend `DATABASE_URL`. The backend normalizes `postgresql://` to `postgresql+psycopg://`, uses the installed psycopg v3 driver, defaults to `DB_SSLMODE=require`, and enables bounded SQLAlchemy connection pooling. Do not share the database password or commit environment files.

## External providers

Configure one AI provider: Groq, Gemini, or OpenAI.
Configure one job provider: Adzuna (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) or JSearch (`JSEARCH_API_KEY`).
Provider credentials belong only in the backend environment.

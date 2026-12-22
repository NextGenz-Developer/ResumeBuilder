# Deployment

## Frontend

Set `VITE_API_BASE_URL` to the public Render API URL and configure the Supabase URL/publishable key. Build with `npm run build`.

## Backend

Set `DATABASE_URL`, `ALLOWED_ORIGINS`, and Supabase variables. Run migrations with `alembic upgrade head`, then start Uvicorn on `$PORT`.

## Database

Use the Supabase PostgreSQL connection URL. The backend supports `postgresql://` and `postgresql+psycopg://`, SSL via `DB_SSLMODE`, and pooled SQLAlchemy connections.

## External providers

Configure one AI provider: Groq, Gemini, or OpenAI.
Configure one job provider: Adzuna (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) or JSearch (`JSEARCH_API_KEY`).

Do not expose private keys through Vite variables.

# ResumeCraft AI

**One Profile. Every Opportunity. A Tailored Resume.**

ResumeCraft AI is a full-stack, portfolio-oriented resume workspace that helps users organize verified career information, create role-focused resume drafts, analyze keyword compatibility, and manage job applications.

The project uses a React and TypeScript interface with a FastAPI backend. It works locally with SQLite and a deterministic, fact-preserving resume generator; external AI credentials are optional and are not required for the MVP.

## What problem does it solve?

Applying for many roles usually means maintaining several versions of a resume, manually identifying missing keywords, and repeatedly rewriting the same profile information.

ResumeCraft AI centralizes the reusable profile and provides a transparent workflow for:

- storing verified profile information
- comparing resume content with a job description
- identifying missing keywords
- creating a tailored draft without inventing profile facts
- organizing application status
- exporting resume content

## Implemented features

### Dashboard

- Profile completion indicator
- Profile and ATS summary cards
- Recent activity and quick-action areas
- Quick navigation to profile, resume builder, and ATS scanner
- Job application tracking
- Dark and light interface themes

The dashboard currently presents sample counts and empty states from actual application state where available. It does not fabricate resume counts or ATS scores.

### Master profile

- Personal details and professional summary
- Professional title
- Email, phone, and location
- Technical skills
- Local automatic saving
- Profile completion calculation
- SQLite-backed profile API

Education, experience, project, and additional structured profile editors are currently represented in the application data model and are planned for the complete UI.

### Resume builder

- Target company and role inputs
- Complete job-description input
- Live resume preview
- Fact-preserving deterministic generation
- Matched and missing requirement information
- No external AI dependency for the core workflow

The current builder uses the profile fields supplied by the user and does not invent employment, education, certifications, achievements, or unsupported project details.

### ATS compatibility checker

- Internal overall compatibility estimate
- Keyword relevance
- Skill matching
- Text similarity
- Formatting and content completeness components
- Matched and missing keywords
- Missing-section detection
- Weak-action and improvement recommendations
- Clear labeling as an internal estimate, not an official ATS score

### Job description analysis

- Required and preferred skill extraction
- Job keywords
- Responsibility and experience-requirement hints
- Skill-gap data
- Personalized missing-skill checklist

### Resume upload and parsing

- PDF, DOCX, and TXT upload support
- File extension and size validation
- PDF text extraction with PyMuPDF
- DOCX text extraction with python-docx
- Email, phone, name, title, and source-text extraction
- Review-required parsed data

OCR is not included. Scanned PDFs may require manual entry.

### Export

- PDF export endpoint
- DOCX export endpoint
- TXT export endpoint
- JSON-compatible generated data
- Selectable-text PDF output through ReportLab

### Cover letters and applications

- Deterministic cover-letter endpoint
- Editable response data prepared for a frontend editor
- Job application create, list, update, and delete APIs
- Application status fields
- Job URL and deadline fields

### Templates

The interface includes six template choices:

1. ATS Classic
2. Modern Professional
3. Harvard Minimal
4. Software Engineer
5. AI/ML Engineer
6. Elegant Lavender

These are currently preview cards and layouts rather than six independent, export-specific template engines.

## Requirement coverage

| Requested area | Status | Current implementation |
| --- | --- | --- |
| Dashboard overview | Partial | Profile completion, ATS result, quick actions, overview cards, and empty states |
| Resume counts and recent resumes | Planned | Backend resume CRUD and dashboard persistence are not complete |
| Resume builder sections | Partial | Summary, title, skills, and generated preview; advanced section editors are planned |
| Live preview and autosave | Partial | Preview is live after generation; profile values autosave locally |
| Undo and redo | Planned | Not yet implemented |
| Six resume templates | Partial | Six template choices are visible; template-specific export engines are planned |
| ATS upload analysis | Partial | Backend PDF/DOCX/TXT parsing and ATS calculation exist; PDF/DOCX upload UI is planned |
| Formatting, readability, and content analysis | Partial | Keyword, formatting, completeness, missing sections, and recommendations exist |
| Analysis history | Planned | Database and UI history are not complete |
| Job Description Matcher | Partial | Job analysis and ATS matching endpoints exist; saved-resume selection UI is planned |
| Match history | Planned | Not persisted yet |
| PDF and DOCX export | Partial | Backend export endpoints are implemented; the full resume editor download UI is planned |
| Cover Letter Builder | Partial | Backend generation exists; templates, live preview, editing, and downloads need UI |
| My Resumes management | Planned | Saved resume CRUD, duplication, rename, delete, and last-edited dates need implementation |
| Settings and account management | Planned | Appearance settings exist; authentication and account deletion require Supabase |

## Technology stack

### Frontend

- React 19
- TypeScript
- Vite
- Framer Motion
- Lucide React
- Responsive CSS

### Backend

- Python 3.12+
- FastAPI
- Pydantic
- SQLAlchemy
- SQLite for local development
- Uvicorn

### Parsing and export

- PyMuPDF
- python-docx
- ReportLab

## Architecture

```mermaid
flowchart LR
  Browser[React dashboard] -->|REST JSON| API[FastAPI]
  API --> Profile[(SQLite profile)]
  API --> Parser[PDF, DOCX, and TXT parser]
  API --> Analysis[Job analysis and ATS engine]
  API --> Export[PDF, DOCX, and TXT export]
  API --> Jobs[Application tracker]
```

## ATS methodology

The internal compatibility estimate combines:

| Component | Weight |
| --- | ---: |
| Keyword relevance | 30% |
| Skills matching | 25% |
| Experience/text relevance | 20% |
| Formatting compatibility | 15% |
| Content completeness | 10% |

When a component is unavailable, it is not assigned an arbitrary value. The result is clearly identified as an internal estimate and is not represented as an official employer ATS score.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health |
| `GET` | `/api/profile` | Read guest profile |
| `PUT` | `/api/profile` | Save guest profile |
| `POST` | `/api/resumes/upload` | Upload and extract resume text |
| `POST` | `/api/resumes/parse` | Parse basic profile fields |
| `POST` | `/api/jobs/analyze` | Analyze a job description |
| `POST` | `/api/ats/analyze` | Calculate ATS compatibility |
| `POST` | `/api/resumes/generate` | Generate a fact-preserving draft |
| `POST` | `/api/resumes/{id}/export` | Export PDF, DOCX, or TXT |
| `POST` | `/api/cover-letters/generate` | Generate a deterministic cover letter |
| `POST` | `/api/skills/gap-analysis` | Compare skills with job requirements |
| `GET` | `/api/templates` | List available templates |
| `GET` | `/api/applications` | List applications |
| `POST` | `/api/applications` | Add an application |
| `PATCH` | `/api/applications/{id}` | Update application status |
| `DELETE` | `/api/applications/{id}` | Delete an application |

Swagger documentation is available at `http://localhost:8000/docs`.

## Local setup

### Prerequisites

- Node.js 20+
- Python 3.12+

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Backend

```bash
cd backend
python3 -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Docker

```bash
docker compose up --build
```

The backend health endpoint is available at `http://localhost:8000/health`.

## Database setup

The backend uses SQLAlchemy 2 with a synchronous database engine.

- PostgreSQL connections use `psycopg[binary]` and a normalized `postgresql+psycopg://` URL.
- Supabase pooler connections should include `sslmode=require`.
- PostgreSQL uses `pool_pre_ping`, bounded pool sizing, overflow, timeout, and recycle settings.
- SQLite remains available only as a local fallback through `sqlite:///./resume_craft.db`.
- `create_all()` is used for startup compatibility, while Alembic is the migration source of truth.

Example Supabase URL format:

```text
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<host>:5432/postgres?sslmode=require
```

Do not commit the real URL or password. Store it in a local `.env` or the hosting provider's secret settings.

Run migrations:

```bash
cd backend
alembic upgrade head
alembic current
```

When a Supabase access token is supplied as `Authorization: Bearer <token>`, the backend verifies it against the project's JWKS endpoint and isolates records by the token subject. The optional publishable API key is for Supabase client operations; backend authorization is never trusted from that key alone.

## Environment variables

Copy `.env.example` to `.env`.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Frontend API base URL |
| `DATABASE_URL` | SQLAlchemy database URL |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins |
| `DB_SSLMODE` | PostgreSQL SSL mode, normally `require` |
| `DB_POOL_SIZE` | PostgreSQL base pool size |
| `DB_MAX_OVERFLOW` | PostgreSQL overflow connections |
| `DB_POOL_TIMEOUT` | PostgreSQL pool wait timeout |
| `DB_POOL_RECYCLE` | PostgreSQL connection recycle interval |
| `GROQ_API_KEY` | Optional Groq provider credential |
| `GEMINI_API_KEY` | Optional Gemini provider credential |
| `OPENAI_API_KEY` | Optional OpenAI provider credential |
| `SUPABASE_URL` | Optional Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable API key used by server configuration |
| `VITE_SUPABASE_URL` | Supabase project URL for browser authentication |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable API key for browser authentication |

No AI or Supabase credential is required to run the MVP.

## Testing

```bash
# Frontend production build
cd frontend
npm run build

# Backend tests
cd backend
pytest -q
```

The backend test suite covers health, root routing, profile persistence, upload validation, ATS analysis, job analysis, and fact-preserving generation.

## Security and privacy

- Guest profile data is stored in browser local storage and local SQLite.
- Uploaded files are restricted to PDF, DOCX, and TXT.
- Upload size is restricted to 5 MB.
- CORS origins are environment-configurable.
- The deterministic generator uses only supplied profile fields.
- AI keys and database credentials remain outside the frontend source.
- `.env` files and SQLite databases are excluded from Git.

Authentication, private per-user document storage, and full account deletion are not yet enabled.

## Deployment

Deployment configuration includes:

- `Dockerfile`
- `docker-compose.yml`
- `render.yaml`
- `frontend/vercel.json`
- GitHub Actions CI

For production, configure `DATABASE_URL`, `ALLOWED_ORIGINS`, and optional AI/Supabase credentials through the hosting platform's environment settings.

## Planned roadmap

- Public landing page
- Supabase authentication and OAuth
- PostgreSQL migration and per-user ownership checks
- Complete profile, education, experience, project, and certification editors
- Interactive resume editor with drag-and-drop ordering
- Undo and redo history
- Independent saved-resume and analysis records
- Six distinct export templates
- ATS resume PDF/DOCX upload workflow
- Job description matcher with saved-resume selection
- Editable cover-letter templates and PDF/DOCX download
- Resume duplication and rename workflows
- Account preferences and data deletion
- Optional external AI providers
- Playwright end-to-end tests

## Repository structure

```text
frontend/                 React application
backend/app/              FastAPI application
backend/tests/            Backend unit and API tests
docs/                     Architecture and interview documentation
.github/workflows/        Continuous integration
Dockerfile               Backend container
docker-compose.yml       Local container setup
render.yaml              Render deployment configuration
frontend/vercel.json     Vercel SPA configuration
```

## License

MIT. See [LICENSE](LICENSE).

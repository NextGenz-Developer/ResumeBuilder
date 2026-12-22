# API Documentation

Swagger: `GET /docs`
OpenAPI: `GET /openapi.json`

## Health

- `GET /health`
- `GET /ready`

## Profile and settings

- `GET /api/profile`
- `PUT /api/profile`
- `GET /api/settings`
- `PUT /api/settings`

## Resumes

- `GET /api/resumes`
- `POST /api/resumes`
- `POST /api/resumes/generate` — creates an unsaved Groq-generated draft from the authenticated user's saved master profile.
- `POST /api/resumes/approve-generated` — persists the reviewed draft and creates its initial version.
- `GET /api/resumes/{resume_id}`
- `PUT /api/resumes/{resume_id}`
- `PATCH /api/resumes/{resume_id}`
- `DELETE /api/resumes/{resume_id}`
- `POST /api/resumes/{resume_id}/duplicate`
- `GET /api/resumes/{resume_id}/versions`
- `POST /api/resumes/upload`
- `POST /api/resumes/parse`
- `POST /api/resumes/{resume_id}/export?format=pdf|docx|txt|json`

## Analysis

- `POST /api/ats/analyze`
- `GET /api/ats/reports`
- `POST /api/jobs/analyze`
- `POST /api/jobs/match`
- `GET /api/jobs/matches`
- `POST /api/skills/gap-analysis`

## Jobs

- `GET /api/jobs/search?query=&location=&remote=&employment_type=&page=`
- `GET /api/jobs/history`
- `GET /api/jobs/saved`
- `POST /api/jobs/saved`
- `DELETE /api/jobs/saved/{job_id}`

## Cover letters and applications

- `POST /api/cover-letters/generate`
- `GET /api/cover-letters`
- `POST /api/cover-letters`
- `PATCH /api/cover-letters/{letter_id}`
- `DELETE /api/cover-letters/{letter_id}`
- `GET /api/applications`
- `POST /api/applications`
- `PATCH /api/applications/{application_id}`
- `DELETE /api/applications/{application_id}`

## AI

- `GET /api/ai/status`
- `POST /api/ai/test`

Private endpoints require `Authorization: Bearer <Supabase access token>` when Supabase is configured.

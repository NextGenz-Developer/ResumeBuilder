from fastapi.testclient import TestClient
from app.main import app
from app.auth import get_owner_id


client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "sqlite"


def test_ready_requires_database_tables():
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "sqlite"}


def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "ResumeCraft AI"


def test_profile_round_trip():
    response = client.put("/api/profile", json={
        "full_name": "Ada Lovelace",
        "email": "ada@example.com",
        "professional_title": "Software Engineer",
        "summary": "Verified profile summary",
        "data": {
            "skills": ["Python"],
            "education": [{"degree": "BSc", "school": "Example University"}],
            "links": [{"label": "Portfolio", "url": "https://example.com"}],
        },
    })
    assert response.status_code == 200
    fetched = client.get("/api/profile")
    assert fetched.json()["full_name"] == "Ada Lovelace"
    assert fetched.json()["id"] == response.json()["id"]
    assert fetched.json()["data"]["education"][0]["school"] == "Example University"
    assert fetched.json()["data"]["links"][0]["url"] == "https://example.com"


def test_invalid_upload_extension():
    response = client.post("/api/resumes/upload", files={"file": ("resume.exe", b"bad", "application/octet-stream")})
    assert response.status_code == 400


def test_resume_create_get_versions_and_delete():
    created = client.post("/api/resumes", json={
        "name": "Test Resume",
        "template": "ATS Classic",
        "content": {"full_name": "Test User"},
        "target_company": "Example",
        "target_job_title": "Engineer",
    })
    assert created.status_code == 200
    resume_id = created.json()["id"]
    assert client.get(f"/api/resumes/{resume_id}").status_code == 200
    updated = client.put(f"/api/resumes/{resume_id}", json={
        "name": "Updated Resume",
        "template": "ATS Classic",
        "content": {"full_name": "Test User", "summary": "Verified summary"},
        "target_company": "Example",
        "target_job_title": "Engineer",
    })
    assert updated.status_code == 200
    assert client.get(f"/api/resumes/{resume_id}/versions").status_code == 200
    assert client.delete(f"/api/resumes/{resume_id}").status_code == 200


def test_create_resume_from_saved_master_profile():
    app.dependency_overrides[get_owner_id] = lambda: "master-profile-resume-owner"
    try:
        profile = client.put("/api/profile", json={
            "full_name": "Master Profile Candidate",
            "email": "master@example.com",
            "phone": "555-0100",
            "location": "Portland",
            "professional_title": "Data Engineer",
            "summary": "Builds reliable data platforms.",
            "data": {
                "skills": ["Python", "SQL"],
                "experience": [{"title": "Engineer", "company": "Example", "description": "Built pipelines."}],
                "education": [{"degree": "BS Computer Science", "school": "Example University"}],
                "projects": [{"name": "Data Platform", "description": "Created a reporting platform.", "technologies": "Python, SQL"}],
                "certifications": ["Cloud Practitioner"],
                "links": [{"label": "Portfolio", "url": "https://example.com"}],
            },
        })
        assert profile.status_code == 200
        created = client.post("/api/resumes/from-profile", json={"name": "Profile Resume", "template": "ATS Classic"})
        assert created.status_code == 200
        resume_id = created.json()["id"]
        assert created.json()["content"]["full_name"] == "Master Profile Candidate"
        assert created.json()["content"]["skills"] == ["Python", "SQL"]
        assert created.json()["content"]["projects"][0]["name"] == "Data Platform"
        assert created.json()["content"]["links"][0]["url"] == "https://example.com"
        exported = client.post(f"/api/resumes/{resume_id}/export?format=txt")
        assert "https://example.com" in exported.text
        fetched = client.get(f"/api/resumes/{resume_id}")
        assert fetched.status_code == 200
        assert fetched.json()["content"] == created.json()["content"]
        versions = client.get(f"/api/resumes/{resume_id}/versions")
        assert versions.status_code == 200
        assert versions.json()[0]["content"] == created.json()["content"]
        assert client.delete(f"/api/resumes/{resume_id}").status_code == 200
    finally:
        app.dependency_overrides.clear()
        from app.database import SessionLocal
        from app.models import Profile
        db = SessionLocal()
        try:
            profile_record = db.query(Profile).filter_by(owner_id="master-profile-resume-owner").first()
            if profile_record:
                db.delete(profile_record)
                db.commit()
        finally:
            db.close()


def test_groq_generation_preview_approval_persists_profile_snapshot(monkeypatch):
    import app.main as main

    app.dependency_overrides[get_owner_id] = lambda: "groq-resume-owner"
    monkeypatch.setattr(main, "groq_generate", lambda prompt, max_tokens: (
        '{"summary":"Data engineer with verified Python and SQL experience."}'
    ))
    try:
        profile = client.put("/api/profile", json={
            "full_name": "Verified Candidate",
            "email": "verified@example.com",
            "phone": "555-0177",
            "location": "Seattle",
            "professional_title": "Data Engineer",
            "summary": "Builds data systems.",
            "data": {
                "skills": ["Python", "SQL"],
                "experience": [{"title": "Engineer", "company": "Real Company", "description": "Built ETL pipelines."}],
                "education": [{"degree": "BS", "school": "State University"}],
                "projects": [{"name": "Pipeline", "description": "Built a data pipeline.", "technologies": "Python"}],
                "certifications": [],
            },
        })
        assert profile.status_code == 200
        assert client.get("/api/resumes").json() == []

        draft = client.post("/api/resumes/generate", json={
            "company": "Target Inc",
            "job_title": "Data Engineer",
            "job_description": "Required Python and SQL experience. Build reliable data pipelines.",
            "template": "ATS Classic",
            "profile": {"full_name": "Untrusted browser profile"},
        })
        assert draft.status_code == 200
        draft_data = draft.json()
        assert draft_data["generation_mode"] == "groq"
        assert draft_data["content"]["full_name"] == "Verified Candidate"
        assert draft_data["content"]["projects"][0]["name"] == "Pipeline"
        assert "required_skills" in draft_data["job_analysis"]
        assert draft_data["content"]["summary"].startswith("Data engineer")
        assert client.get("/api/resumes").json() == []

        saved = client.post("/api/resumes/approve-generated", json={
            "name": "Approved Data Engineer Resume",
            "template": draft_data["template"],
            "company": draft_data["company"],
            "job_title": draft_data["job_title"],
            "content": draft_data["content"],
        })
        assert saved.status_code == 200
        resume_id = saved.json()["id"]
        reloaded = client.get(f"/api/resumes/{resume_id}")
        assert reloaded.status_code == 200
        assert reloaded.json()["content"] == draft_data["content"]
        assert reloaded.json()["target_company"] == "Target Inc"
        assert client.get(f"/api/resumes/{resume_id}/versions").json()[0]["label"] == "Approved Groq resume"

        tampered_content = dict(draft_data["content"])
        tampered_content["skills"] = ["Python", "Invented skill"]
        rejected = client.post("/api/resumes/approve-generated", json={
            "name": "Tampered",
            "template": "ATS Classic",
            "content": tampered_content,
        })
        assert rejected.status_code == 422
        assert client.delete(f"/api/resumes/{resume_id}").status_code == 200
    finally:
        app.dependency_overrides.clear()
        from app.database import SessionLocal
        from app.models import Profile
        db = SessionLocal()
        try:
            profile_record = db.query(Profile).filter_by(owner_id="groq-resume-owner").first()
            if profile_record:
                db.delete(profile_record)
                db.commit()
        finally:
            db.close()


def test_application_create_update_delete():
    created = client.post("/api/applications", json={
        "company": "Example",
        "job_title": "Engineer",
        "status": "Saved",
    })
    assert created.status_code == 200
    application_id = created.json()["id"]
    updated = client.patch(f"/api/applications/{application_id}", json={"status": "Applied"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "Applied"
    assert client.delete(f"/api/applications/{application_id}").status_code == 200


def test_authenticated_owner_isolation_and_export():
    app.dependency_overrides[get_owner_id] = lambda: "owner-a"
    try:
        created = client.post("/api/resumes", json={
            "name": "Private Resume",
            "template": "ATS Classic",
            "content": {"full_name": "Owner A", "summary": "Backend engineer"},
        })
        assert created.status_code == 200
        resume_id = created.json()["id"]

        assert client.get(f"/api/resumes/{resume_id}").status_code == 200
        assert client.post(f"/api/resumes/{resume_id}/export?format=pdf").status_code == 200
        assert client.get(f"/api/resumes/{resume_id}/versions").status_code == 200

        app.dependency_overrides[get_owner_id] = lambda: "owner-b"
        assert client.get(f"/api/resumes/{resume_id}").status_code == 404
        assert client.delete(f"/api/resumes/{resume_id}").status_code == 404
        assert client.post(f"/api/resumes/{resume_id}/export?format=pdf").status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_ats_reports_and_dashboard_analytics():
    analyzed = client.post("/api/ats/analyze", json={
        "resume_text": "Skills: Python, SQL, experience, education, projects",
        "job_description": "Required Python and SQL experience",
    })
    assert analyzed.status_code == 200
    assert analyzed.json()["internal_estimate"] is True
    reports = client.get("/api/ats/reports")
    assert reports.status_code == 200
    assert reports.json()
    analytics = client.get("/api/dashboard/analytics")
    assert analytics.status_code == 200


def test_settings_are_persisted_and_owner_scoped():
    app.dependency_overrides[get_owner_id] = lambda: "settings-owner-a"
    try:
        saved = client.put("/api/settings", json={"data": {"dark_mode": True}})
        assert saved.status_code == 200
        assert saved.json()["data"]["dark_mode"] is True
        assert client.get("/api/settings").json()["dark_mode"] is True

        app.dependency_overrides[get_owner_id] = lambda: "settings-owner-b"
        assert client.get("/api/settings").json() == {}
    finally:
        app.dependency_overrides.clear()
        from app.database import SessionLocal
        from app.models import UserSetting
        db = SessionLocal()
        try:
            db.query(UserSetting).filter(UserSetting.owner_id.in_(["settings-owner-a", "settings-owner-b"])).delete()
            db.commit()
        finally:
            db.close()


def test_jobs_templates_cover_letter_and_skill_gap():
    description = "Required skills: Python, SQL. Preferred Docker."
    assert client.post("/api/jobs/analyze", json={"job_description": description}).status_code == 200
    assert client.get("/api/templates").status_code == 200
    payload = {
        "profile": {"full_name": "Test User", "professional_title": "Engineer", "skills": ["Python"]},
        "company": "Example",
        "job_title": "Engineer",
        "job_description": description,
    }
    assert client.post("/api/cover-letters/generate", json=payload).status_code in {200, 503}
    assert client.post("/api/skills/gap-analysis", json=payload).status_code == 200


def test_docx_upload_and_export():
    from docx import Document
    from io import BytesIO

    doc = Document()
    doc.add_paragraph("Test Candidate")
    doc.add_paragraph("test@example.com")
    source = BytesIO()
    doc.save(source)
    parsed = client.post(
        "/api/resumes/parse",
        files={"file": ("resume.docx", source.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert parsed.status_code == 200
    assert parsed.json()["profile"]["email"] == "test@example.com"

    created = client.post("/api/resumes", json={
        "name": "Export Resume",
        "content": {"full_name": "Test Candidate", "summary": "Verified summary"},
    })
    resume_id = created.json()["id"]
    for fmt in ("pdf", "docx", "txt", "json"):
        response = client.post(f"/api/resumes/{resume_id}/export?format={fmt}")
        assert response.status_code == 200
        assert len(response.content) > 0
        if fmt == "pdf":
            import fitz
            with fitz.open(stream=response.content, filetype="pdf") as exported:
                assert "Test Candidate" in "\n".join(page.get_text() for page in exported)
        if fmt == "txt":
            assert b"Test Candidate" in response.content
    client.delete(f"/api/resumes/{resume_id}")


def test_all_templates_export_structured_resume_content():
    from io import BytesIO
    import fitz
    from docx import Document

    templates = [
        "ATS Classic", "Modern Professional", "Harvard Minimal",
        "Software Engineer", "AI/ML Engineer", "Elegant Lavender",
    ]
    content = {
        "full_name": "Export Candidate",
        "email": "export@example.com",
        "phone": "555-0177",
        "location": "Seattle",
        "professional_title": "Software Engineer",
        "summary": "Builds production systems.",
        "skills": ["Python", "SQL"],
        "experience": [{"title": "Engineer", "company": "Example Corp", "description": "Built reliable APIs."}],
        "education": [{"degree": "BS Computer Science", "school": "State University"}],
        "projects": [{"name": "Search Engine", "description": "Indexed documents.", "technologies": "Python"}],
        "certifications": ["Cloud Practitioner"],
    }
    created = client.post("/api/resumes", json={"name": "All Template Export", "content": content})
    assert created.status_code == 200
    resume_id = created.json()["id"]
    pdfs = set()
    docx_title_colors = set()
    try:
        for template in templates:
            patched = client.patch(f"/api/resumes/{resume_id}", json={"template": template})
            assert patched.status_code == 200

            pdf_response = client.post(f"/api/resumes/{resume_id}/export?format=pdf")
            assert pdf_response.status_code == 200
            assert pdf_response.headers["content-type"].startswith("application/pdf")
            with fitz.open(stream=pdf_response.content, filetype="pdf") as pdf:
                extracted = "\n".join(page.get_text() for page in pdf)
            for expected in ("Export Candidate", "Python", "Example Corp", "Search Engine", "Cloud Practitioner"):
                assert expected in extracted
            pdfs.add(pdf_response.content)

            docx_response = client.post(f"/api/resumes/{resume_id}/export?format=docx")
            assert docx_response.status_code == 200
            assert docx_response.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument")
            exported = Document(BytesIO(docx_response.content))
            extracted_docx = "\n".join(paragraph.text for paragraph in exported.paragraphs)
            for expected in ("Export Candidate", "Python", "Example Corp", "Search Engine", "Cloud Practitioner"):
                assert expected in extracted_docx
            docx_title_colors.add(str(exported.styles["Title"].font.color.rgb))
        assert len(pdfs) == len(templates)
        assert len(docx_title_colors) == len(templates)
    finally:
        client.delete(f"/api/resumes/{resume_id}")


def test_cors_allows_loopback_vite_origin():
    response = client.options(
        "/api/profile",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:5173"


def test_dashboard_and_resume_list_are_owner_scoped_and_current():
    from app.database import SessionLocal
    from app.models import Profile

    owner = "dashboard-current-test-owner"
    app.dependency_overrides[get_owner_id] = lambda: owner
    resume_ids: list[str] = []
    application_id = ""
    try:
        assert client.put("/api/profile", json={
            "full_name": "Dashboard Candidate",
            "email": "dashboard@example.com",
            "professional_title": "Engineer",
            "summary": "Verified summary",
        }).status_code == 200
        for company in ("Acme", "Northwind"):
            created = client.post("/api/resumes", json={
                "name": f"{company} Resume",
                "content": {"full_name": "Dashboard Candidate", "skills": ["Python"]},
                "target_company": company,
            })
            assert created.status_code == 200
            resume_ids.append(created.json()["id"])
        analysis = client.post("/api/ats/analyze", json={
            "resume_id": resume_ids[0],
            "resume_text": "Python engineer skills experience education projects",
            "job_description": "Required Python engineer experience",
        })
        assert analysis.status_code == 200
        application = client.post("/api/applications", json={
            "company": "Acme", "job_title": "Engineer", "status": "Applied",
        })
        assert application.status_code == 200
        application_id = application.json()["id"]

        resumes = client.get("/api/resumes")
        dashboard = client.get("/api/dashboard/analytics")
        assert resumes.status_code == dashboard.status_code == 200
        assert {resume["id"] for resume in resumes.json()} == set(resume_ids)
        data = dashboard.json()
        assert data["total_resumes"] == 2
        assert data["target_companies"] == ["Acme", "Northwind"]
        assert data["average_ats_score"] is not None
        assert data["application_status"] == {"Applied": 1}
    finally:
        if application_id:
            client.delete(f"/api/applications/{application_id}")
        for resume_id in resume_ids:
            client.delete(f"/api/resumes/{resume_id}")
        app.dependency_overrides.clear()
        db = SessionLocal()
        try:
            profile_record = db.query(Profile).filter_by(owner_id=owner).first()
            if profile_record:
                db.delete(profile_record)
                db.commit()
        finally:
            db.close()


def test_real_docx_pdf_parse_projects_and_import():
    from docx import Document
    from io import BytesIO
    from reportlab.pdfgen import canvas

    doc = Document()
    doc.add_paragraph("Grace Hopper")
    doc.add_paragraph("Software Architect")
    doc.add_paragraph("grace@example.com")
    doc.add_paragraph("+1 555 123 4567")
    doc.add_paragraph("Skills")
    doc.add_paragraph("Python, SQL, Docker")
    doc.add_paragraph("Summary")
    doc.add_paragraph("Verified backend engineering summary.")
    doc.add_paragraph("Experience")
    doc.add_paragraph("Built payment integration at Example Corp")
    doc.add_paragraph("Education")
    doc.add_paragraph("MSc Computer Science")
    doc.add_paragraph("Projects")
    doc.add_paragraph("ResumeParser: Extracted structured resume sections.")
    source = BytesIO()
    doc.save(source)

    docx_response = client.post(
        "/api/resumes/parse",
        files={"file": ("real-resume.docx", source.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert docx_response.status_code == 200
    profile = docx_response.json()["profile"]
    assert profile["full_name"] == "Grace Hopper"
    assert profile["email"] == "grace@example.com"
    assert "Python" in profile["skills"]
    assert profile["projects"][0]["name"] == "ResumeParser"
    assert "structured resume sections" in profile["projects"][0]["description"]

    imported = client.post("/api/resumes/import", json={
        "name": "Grace Hopper Imported",
        "template": "ATS Classic",
        "profile": profile,
    })
    assert imported.status_code == 200
    resume_id = imported.json()["id"]
    fetched = client.get(f"/api/resumes/{resume_id}")
    assert fetched.status_code == 200
    assert fetched.json()["content"]["projects"][0]["name"] == "ResumeParser"
    assert client.delete(f"/api/resumes/{resume_id}").status_code == 200

    pdf_buffer = BytesIO()
    pdf = canvas.Canvas(pdf_buffer)
    pdf.drawString(72, 760, "Grace Hopper")
    pdf.drawString(72, 740, "Software Architect")
    pdf.drawString(72, 720, "grace@example.com")
    pdf.drawString(72, 700, "Skills")
    pdf.drawString(72, 680, "Python, FastAPI, PostgreSQL")
    pdf.drawString(72, 660, "Projects")
    pdf.drawString(72, 640, "DocumentParser: Extracted PDF and DOCX text.")
    pdf.save()

    pdf_response = client.post(
        "/api/resumes/parse",
        files={"file": ("real-resume.pdf", pdf_buffer.getvalue(), "application/pdf")},
    )
    assert pdf_response.status_code == 200
    pdf_profile = pdf_response.json()["profile"]
    assert pdf_profile["full_name"] == "Grace Hopper"
    assert pdf_profile["email"] == "grace@example.com"
    assert "Python" in pdf_profile["skills"]
    assert pdf_profile["projects"][0]["name"] == "DocumentParser"


def test_supabase_config_requires_auth_for_non_guest_access(monkeypatch):
    from fastapi import HTTPException
    import app.auth as auth

    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    try:
        auth.get_owner_id(None)
        assert False, "Supabase mode must not fall back to a shared guest owner"
    except HTTPException as error:
        assert error.status_code == 401


def test_production_without_supabase_never_uses_guest_owner(monkeypatch):
    from fastapi import HTTPException
    import app.auth as auth

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    try:
        auth.get_owner_id(None)
        assert False, "Production must not use a shared guest owner"
    except HTTPException as error:
        assert error.status_code == 503


def test_resume_duplicate_and_ats_without_job(monkeypatch):
    created = client.post("/api/resumes", json={
        "name": "Duplicate Source",
        "content": {"skills": ["Python"], "summary": "Verified engineer"},
    })
    assert created.status_code == 200
    source_id = created.json()["id"]
    duplicate = client.post(f"/api/resumes/{source_id}/duplicate")
    assert duplicate.status_code == 200
    assert duplicate.json()["name"].endswith("(Copy)")

    ats = client.post("/api/ats/analyze", json={
        "resume_text": "Experience education skills projects",
        "job_description": "",
    })
    assert ats.status_code == 200
    assert ats.json()["job_specific"] is False
    assert 0 <= ats.json()["overall_score"] <= 100

    client.delete(f"/api/resumes/{source_id}")
    client.delete(f"/api/resumes/{duplicate.json()['id']}")


def test_saved_jobs_history_and_job_match(monkeypatch):
    app.dependency_overrides[get_owner_id] = lambda: "job-owner"
    try:
        saved = client.post("/api/jobs/saved", json={
            "job_id": "test-job-1",
            "title": "Python Engineer",
            "company": "Example",
            "description": "Python SQL",
            "application_url": "https://example.com/jobs/1",
            "provider": "test",
        })
        assert saved.status_code == 200
        assert client.get("/api/jobs/saved").status_code == 200
        assert client.delete("/api/jobs/saved/test-job-1").status_code == 200

        match = client.post("/api/jobs/match", json={
            "resume_text": "Python engineer with SQL experience",
            "job_description": "Required Python SQL Docker",
        })
        assert match.status_code == 200
        assert "overall_match_percentage" in match.json()
    finally:
        app.dependency_overrides.clear()


def test_external_ai_workflows_report_configuration(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    payload = {
        "profile": {"full_name": "Test User", "skills": ["Python"]},
        "company": "Example",
        "job_title": "Engineer",
        "job_description": "Required Python",
    }
    assert client.post("/api/resumes/generate", json=payload).status_code == 503
    assert client.post("/api/cover-letters/generate", json=payload).status_code == 503
    assert client.post("/api/ai/test").status_code == 503
    assert client.get("/api/jobs/search?query=Python").status_code == 503

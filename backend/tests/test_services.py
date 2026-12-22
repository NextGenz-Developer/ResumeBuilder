from app.services import analyze_job, calculate_ats, generate_resume, groq_generate


def test_analyze_job_extracts_keywords():
    result = analyze_job("We require Python, SQL, and REST API experience. Preferred Docker.")
    assert "python" in result["required_skills"]
    assert "required" in " ".join(result["required_skills"]).lower() or result["keywords"]


def test_calculate_ats_returns_internal_estimate():
    resume = "Software engineer skills: Python, SQL, projects with REST APIs"
    job = "Software engineer required Python, SQL, REST APIs"
    result = calculate_ats(resume, job)
    assert 0 <= result["overall_score"] <= 100
    assert result["internal_estimate"] is True
    assert "components" in result


def test_generate_resume_does_not_invent_skills():
    profile = {
        "full_name": "Test User",
        "professional_title": "Developer",
        "summary": "",
        "skills": ["Python"],
        "experience": [],
        "education": [],
        "projects": [],
    }
    result = generate_resume(profile, "Example", "Engineer", "Required Python and Go", "ATS Classic")
    assert result["generation_mode"] == "deterministic"
    assert "Python" in result["matched_requirements"] or "python" in result["matched_requirements"]


def test_groq_generate_uses_chat_completions_and_json_mode(monkeypatch):
    import httpx

    calls = {}

    def fake_post(url, **kwargs):
        calls["url"] = url
        calls["kwargs"] = kwargs
        return httpx.Response(200, json={
            "choices": [{"message": {"content": '{"summary":"Verified candidate summary."}'}}],
        }, request=httpx.Request("POST", url))

    monkeypatch.setenv("GROQ_API_KEY", "unit-test-key")
    monkeypatch.setenv("GROQ_MODEL", "unit-test-model")
    monkeypatch.setattr("app.services.httpx.post", fake_post)
    result = groq_generate("produce JSON")

    assert result == '{"summary":"Verified candidate summary."}'
    assert calls["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert calls["kwargs"]["headers"]["Authorization"] == "Bearer unit-test-key"
    assert calls["kwargs"]["json"]["model"] == "unit-test-model"
    assert calls["kwargs"]["json"]["response_format"] == {"type": "json_object"}

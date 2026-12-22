import re
import os
from typing import Iterable
from math import sqrt
import httpx


class GroqProviderError(RuntimeError):
    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.status_code = status_code


def groq_generate(prompt: str, max_tokens: int = 1800) -> str:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise GroqProviderError("Groq is not configured. Set GROQ_API_KEY on the backend.", 503)
    model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
    try:
        response = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": "Return only valid JSON matching the requested schema."},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.2,
                "max_tokens": max_tokens,
                "response_format": {"type": "json_object"},
            },
            timeout=httpx.Timeout(45.0, connect=10.0),
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        if not isinstance(content, str) or not content.strip():
            raise ValueError("empty completion")
        return content
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        message = "Groq rate limit exceeded" if status == 429 else f"Groq provider returned HTTP {status}"
        raise GroqProviderError(message, status if status == 429 else (503 if status >= 500 else 502)) from exc
    except (httpx.RequestError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise GroqProviderError("Groq response was unavailable or malformed", 502) from exc


STOP_WORDS = {
    "about", "above", "after", "all", "and", "any", "are", "for", "from", "have",
    "into", "our", "please", "that", "the", "their", "this", "with", "you", "your",
}


def normalize(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text.lower())
    return re.sub(r"[^a-z0-9+#.]+", " ", text)


def extract_keywords(text: str, limit: int = 20) -> list[str]:
    words = re.findall(r"[a-zA-Z][a-zA-Z0-9+#.]{2,}", normalize(text))
    counts: dict[str, int] = {}
    for word in words:
        if word not in STOP_WORDS:
            counts[word] = counts.get(word, 0) + 1
    return [word for word, _ in sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:limit]]


def analyze_job(description: str) -> dict:
    normalized = normalize(description)
    keywords = extract_keywords(description)
    required_markers = re.compile(r"(?:required|must have|minimum|requirements?)[:\s]*([^.]+)", re.I)
    preferred_markers = re.compile(r"(?:preferred|nice to have|bonus)[:\s]*([^.]+)", re.I)
    required_text = " ".join(match.group(1) for match in required_markers.finditer(description))
    preferred_text = " ".join(match.group(1) for match in preferred_markers.finditer(description))
    return {
        "required_skills": extract_keywords(required_text or description, 12),
        "preferred_skills": extract_keywords(preferred_text, 8),
        "keywords": keywords,
        "responsibilities": re.findall(r"(?:responsible for|you will|build|develop|design|lead)\s[^.;]+", description, re.I),
        "experience_requirements": re.findall(r"\d+\+?\s+(?:years?|yrs?)[^.;]*", description, re.I),
    }


def calculate_ats(resume_text: str, job_description: str) -> dict:
    resume = normalize(resume_text)
    job = normalize(job_description)
    if not job:
        required_sections = ["experience", "education", "skills", "projects"]
        present_sections = [section for section in required_sections if section in resume]
        missing_sections = sorted(set(required_sections) - set(present_sections))
        formatting_score = round(100 * len(present_sections) / len(required_sections))
        completeness_score = formatting_score
        components = {
            "formatting_compatibility": formatting_score,
            "content_completeness": completeness_score,
        }
        weights = {"formatting_compatibility": 60, "content_completeness": 40}
        overall = round(sum(components[name] * weights[name] for name in components) / sum(weights.values()))
        return {
            "overall_score": overall,
            "internal_estimate": True,
            "job_specific": False,
            "components": components,
            "matched_keywords": [],
            "missing_keywords": [],
            "matched_skills": [],
            "missing_required_skills": [],
            "missing_preferred_skills": [],
            "formatting_warnings": ["Use standard section headings"] if missing_sections else [],
            "missing_sections": missing_sections,
            "duplicate_content": [],
            "weak_action_verbs": [],
            "improvement_recommendations": ["Add a target job description for job-specific keyword analysis."],
        }
    resume_words = set(resume.split())
    job_words = set(job.split())
    keywords = set(extract_keywords(job_description, 30))
    matched = sorted(keywords & resume_words)
    missing = sorted(keywords - resume_words)
    if not job or not resume:
        return {"overall_score": 0, "components": {}, "unavailable": ["all"], "matched_keywords": [], "missing_keywords": []}

    keyword_score = round(100 * len(matched) / max(len(keywords), 1))
    skills_score = round(100 * len(matched) / max(len(keywords), 1))
    resume_counts = {word: resume.split().count(word) for word in set(resume.split())}
    job_counts = {word: job.split().count(word) for word in set(job.split())}
    shared = set(resume_counts) & set(job_counts)
    dot = sum(resume_counts[word] * job_counts[word] for word in shared)
    resume_norm = sqrt(sum(value * value for value in resume_counts.values()))
    job_norm = sqrt(sum(value * value for value in job_counts.values()))
    similarity = dot / (resume_norm * job_norm) if resume_norm and job_norm else 0
    semantic_score = round(similarity * 100)
    required_sections = ["experience", "education", "skills", "projects"]
    present_sections = [section for section in required_sections if section in resume]
    formatting_score = round(100 * len(present_sections) / len(required_sections))
    completeness_score = round(100 * len(present_sections) / len(required_sections))
    weights = {
        "keyword_relevance": 30,
        "skills_matching": 25,
        "experience_relevance": 20,
        "formatting_compatibility": 15,
        "content_completeness": 10,
    }
    components = {
        "keyword_relevance": keyword_score,
        "skills_matching": skills_score,
        "experience_relevance": semantic_score,
        "formatting_compatibility": formatting_score,
        "content_completeness": completeness_score,
    }
    overall = round(sum(components[name] * weight for name, weight in weights.items()) / 100)
    missing_sections = sorted(set(required_sections) - set(present_sections))
    weak_actions = sorted(set(re.findall(r"\b(helped|worked|responsible|involved)\b", resume)))
    return {
        "overall_score": overall,
        "internal_estimate": True,
        "components": components,
        "matched_keywords": matched,
        "missing_keywords": missing,
        "matched_skills": matched,
        "missing_required_skills": missing[:10],
        "missing_preferred_skills": [],
        "formatting_warnings": ["Use standard section headings" ] if missing_sections else [],
        "missing_sections": missing_sections,
        "duplicate_content": [],
        "weak_action_verbs": weak_actions,
        "improvement_recommendations": [
            f"Add or naturally incorporate: {', '.join(missing[:8])}" if missing else "Continue using clear, measurable achievements."
        ],
    }


def generate_resume(profile: dict, company: str, job_title: str, job_description: str, template: str) -> dict:
    analysis = analyze_job(job_description)
    skills = profile.get("skills", [])
    if isinstance(skills, str):
        skills = [item.strip() for item in skills.split(",") if item.strip()]
    verified = {skill.lower() for skill in skills}
    matched = [skill for skill in analysis["required_skills"] if skill.lower() in verified]
    missing = [skill for skill in analysis["required_skills"] if skill.lower() not in verified]
    summary = profile.get("summary") or (
        f"{profile.get('professional_title', 'Professional')} with experience across "
        f"{', '.join(skills[:4]) if skills else 'relevant areas'}."
    )
    content = {
        "full_name": profile.get("full_name", ""),
        "email": profile.get("email", ""),
        "phone": profile.get("phone", ""),
        "location": profile.get("location", ""),
        "professional_title": profile.get("professional_title", ""),
        "summary": summary,
        "skills": skills,
        "experience": profile.get("experience", []),
        "education": profile.get("education", []),
        "projects": profile.get("projects", []),
        "certifications": profile.get("certifications", []),
    }
    return {
        "template": template,
        "company": company,
        "job_title": job_title,
        "content": content,
        "matched_requirements": matched,
        "missing_requirements": missing,
        "generation_mode": "deterministic",
        "disclaimer": "Generated without inventing profile facts. External AI was not used.",
    }


def ai_generate(prompt: str, max_tokens: int = 1000) -> tuple[str, str]:
    """Call a configured provider, or return a clear no-provider error."""
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    errors: list[str] = []
    providers = [
        ("groq", groq_key),
        ("gemini", gemini_key),
        ("openai", openai_key),
    ]
    for provider, key in providers:
        if not key:
            continue
        try:
            if provider == "groq":
                model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
                response = httpx.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.2, "max_tokens": max_tokens},
                    timeout=30,
                )
                response.raise_for_status()
                return response.json()["choices"][0]["message"]["content"].strip(), "groq"
            if provider == "gemini":
                model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
                response = httpx.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    params={"key": str(key)},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                    timeout=30,
                )
                response.raise_for_status()
                return response.json()["candidates"][0]["content"]["parts"][0]["text"].strip(), "gemini"
            model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
            response = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.2, "max_tokens": max_tokens},
                    timeout=30,
            )
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"].strip(), "openai"
        except httpx.HTTPStatusError as exc:
            errors.append(f"{provider} returned HTTP {exc.response.status_code}")
        except (httpx.RequestError, KeyError, IndexError, TypeError, ValueError) as exc:
            errors.append(f"{provider} returned an unavailable or malformed response")
    if errors:
        raise RuntimeError("; ".join(errors))
    raise RuntimeError("No AI provider is configured")


def generate_cover_letter(profile: dict, company: str, job_title: str, job_description: str) -> dict:
    prompt = (
        "Use only the facts in this data. Do not invent experience, metrics, employers, skills, or qualifications.\n"
        f"Candidate profile: {profile}\n"
        f"Company: {company}\nJob title: {job_title}\nJob description: {job_description}\n\n"
        "Write a concise, personalized cover letter in plain text. Use placeholder only for a missing contact detail."
    )
    content, provider = ai_generate(prompt, 800)
    return {"content": content, "generation_mode": provider}


def search_jobs(query: str = "", location: str = "", remote: bool = False,
                employment_type: str = "", page: int = 1) -> dict:
    app_id = os.getenv("ADZUNA_APP_ID", "").strip()
    app_key = os.getenv("ADZUNA_APP_KEY", "").strip()
    country = os.getenv("ADZUNA_COUNTRY", "us").strip()
    if app_id and app_key:
        params = {
            "app_id": app_id,
            "app_key": app_key,
            "what": query,
            "where": location,
            "page": page,
            "results_per_page": 20,
        }
        if remote:
            params["what"] = f"{query} remote".strip()
        if employment_type:
            params["contract"] = employment_type
        response = httpx.get(
            f"https://api.adzuna.com/v1/api/jobs/{country}/search/{page}",
            params=params,
            timeout=20,
        )
        response.raise_for_status()
        data = response.json()
        jobs = []
        for item in data.get("results", []):
            jobs.append({
                "job_id": str(item.get("id", "")),
                "title": item.get("title", ""),
                "company": (item.get("company") or {}).get("display_name", ""),
                "location": (item.get("location") or {}).get("display_name", ""),
                "employment_type": item.get("contract_type", "") or employment_type,
                "remote": remote,
                "experience_requirements": "",
                "description": item.get("description", ""),
                "salary": item.get("salary_is_predicted"),
                "posting_date": item.get("created", ""),
                "application_url": item.get("redirect_url", ""),
                "provider": "adzuna",
                "data": item,
            })
        return {"jobs": jobs, "count": data.get("count", len(jobs)), "page": page, "provider": "adzuna"}

    jsearch_key = os.getenv("JSEARCH_API_KEY", "").strip()
    if jsearch_key:
        params = {"query": " ".join(part for part in [query, location] if part), "page": str(page)}
        response = httpx.get(
            "https://jsearch.p.rapidapi.com/search",
            headers={"X-RapidAPI-Key": jsearch_key, "X-RapidAPI-Host": "jsearch.p.rapidapi.com"},
            params=params,
            timeout=20,
        )
        response.raise_for_status()
        jobs = []
        for item in response.json().get("data", []):
            jobs.append({
                "job_id": item.get("job_id", ""),
                "title": item.get("job_title", ""),
                "company": item.get("employer_name", ""),
                "location": item.get("job_city") or item.get("job_country") or "",
                "employment_type": item.get("job_employment_type", ""),
                "remote": bool(item.get("job_is_remote")),
                "experience_requirements": item.get("job_required_experience", "") or "",
                "description": item.get("job_description", ""),
                "salary": item.get("job_salary_currency") or item.get("job_min_salary"),
                "posting_date": item.get("job_posted_at_datetime_utc", ""),
                "application_url": item.get("job_apply_link", ""),
                "provider": "jsearch",
                "data": item,
            })
        return {"jobs": jobs, "count": len(jobs), "page": page, "provider": "jsearch"}
    raise RuntimeError("Job search is not configured. Set ADZUNA_APP_ID and ADZUNA_APP_KEY, or JSEARCH_API_KEY.")

from typing import Any, Optional
from pydantic import BaseModel, Field, StrictStr


class ProfilePayload(BaseModel):
    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    professional_title: str = ""
    summary: str = ""
    data: dict[str, Any] = Field(default_factory=dict)


class JobAnalysisRequest(BaseModel):
    company: str = ""
    job_title: str = ""
    job_description: str = Field(min_length=1)
    job_url: str = ""


class ATSRequest(BaseModel):
    resume_text: str = Field(min_length=1)
    job_description: str = ""
    resume_id: str | None = None


class GenerateRequest(BaseModel):
    profile: dict[str, Any]
    company: str = ""
    job_title: str = ""
    job_description: str = Field(min_length=1)
    template: str = "ATS Classic"


class ResumeGenerationRequest(BaseModel):
    company: str = ""
    job_title: str = ""
    job_description: str = Field(min_length=1)
    template: str = "ATS Classic"


class GeneratedResumeContent(BaseModel):
    full_name: StrictStr
    email: StrictStr = ""
    phone: StrictStr = ""
    location: StrictStr = ""
    professional_title: StrictStr = ""
    summary: StrictStr = Field(min_length=1, max_length=2000)
    skills: list[StrictStr] = Field(default_factory=list)
    experience: list[dict[str, Any]] = Field(default_factory=list)
    education: list[dict[str, Any]] = Field(default_factory=list)
    projects: list[dict[str, Any]] = Field(default_factory=list)
    certifications: list[StrictStr] = Field(default_factory=list)
    links: list[dict[str, Any]] = Field(default_factory=list)


class ApproveGeneratedResume(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    template: str = "ATS Classic"
    company: str = ""
    job_title: str = ""
    content: GeneratedResumeContent


class ApplicationPayload(BaseModel):
    company: str
    job_title: str
    status: str = "Saved"
    job_url: str = ""
    application_date: str = ""
    deadline: str = ""
    notes: str = ""
    resume_id: str | None = None


class ApplicationUpdate(BaseModel):
    company: str | None = None
    job_title: str | None = None
    status: str | None = None
    job_url: str | None = None
    application_date: str | None = None
    deadline: str | None = None
    notes: str | None = None
    resume_id: str | None = None


class ResumePayload(BaseModel):
    name: str = "Untitled Resume"
    template: str = "ATS Classic"
    content: dict[str, Any] = Field(default_factory=dict)
    target_company: str = ""
    target_job_title: str = ""


class CreateResumeFromProfile(BaseModel):
    name: str = "Untitled Resume"
    template: str = "ATS Classic"


class ATSReportPayload(BaseModel):
    resume_id: str | None = None
    job_description: str = ""
    report: dict[str, Any] = Field(default_factory=dict)


class ResumePatch(BaseModel):
    name: str | None = None
    template: str | None = None
    content: dict[str, Any] | None = None
    target_company: str | None = None
    target_job_title: str | None = None


class CoverLetterPayload(BaseModel):
    resume_id: str | None = None
    company: str = ""
    job_title: str = ""
    job_description: str = Field(min_length=1)
    content: str | None = None


class CoverLetterUpdate(BaseModel):
    company: str | None = None
    job_title: str | None = None
    content: str | None = None


class SavedJobPayload(BaseModel):
    job_id: str
    title: str = ""
    company: str = ""
    location: str = ""
    description: str = ""
    application_url: str = ""
    provider: str = ""
    data: dict[str, Any] = Field(default_factory=dict)


class JobMatchPayload(BaseModel):
    resume_id: str | None = None
    resume_text: str = ""
    job_description: str = Field(min_length=1)


class SettingsPayload(BaseModel):
    data: dict[str, Any] = Field(default_factory=dict)


class ResumeImportPayload(BaseModel):
    name: str = "Imported Resume"
    template: str = "ATS Classic"
    profile: dict[str, Any] = Field(default_factory=dict)

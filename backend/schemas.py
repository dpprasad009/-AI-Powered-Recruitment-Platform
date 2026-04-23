from pydantic import BaseModel
from typing import Optional, List

class JobBase(BaseModel):
    title: str
    brief: str
    location: Optional[str] = "Remote"
    salary: Optional[str] = None

class JobCreate(JobBase):
    pass

class JobResponse(JobBase):
    id: int
    full_description: Optional[str] = None
    requirements: Optional[str] = None
    location: str
    salary: Optional[str] = None
    status: str

    class Config:
        from_attributes = True

class JDBriefInput(BaseModel):
    title: str
    brief: str

class StatusUpdate(BaseModel):
    status: str
    feedback: Optional[str] = None

class InterviewCreate(BaseModel):
    candidate_id: int
    video_url: str


class ManualInterviewCreate(BaseModel):
    candidate_id: int
    interview_type: str
    interviewer_name: Optional[str] = None
    hr_score: Optional[float] = None
    hr_feedback: Optional[str] = None
    strengths: List[str] = []
    concerns: List[str] = []
    recommendation: Optional[str] = None

class InterviewResponse(BaseModel):
    id: int
    candidate_id: int
    interview_type: Optional[str] = None
    video_url: Optional[str] = None
    transcript: Optional[str] = None
    analysis_score: Optional[float] = None
    communication_score: Optional[float] = None
    relevance_score: Optional[float] = None
    confidence_score: Optional[float] = None
    hr_score: Optional[float] = None
    interviewer_name: Optional[str] = None
    behavioral_notes: Optional[str] = None
    hr_feedback: Optional[str] = None
    strengths: List[str] = []
    concerns: List[str] = []
    evaluation_summary: Optional[str] = None
    interview_recommendation: Optional[str] = None
    
    class Config:
        from_attributes = True


class InterviewEvaluationSummary(BaseModel):
    id: int
    candidate_id: int
    candidate_name: str
    candidate_email: str
    interview_type: Optional[str] = None
    job_id: Optional[int] = None
    job_title: Optional[str] = None
    transcript: Optional[str] = None
    analysis_score: Optional[float] = None
    communication_score: Optional[float] = None
    relevance_score: Optional[float] = None
    confidence_score: Optional[float] = None
    hr_score: Optional[float] = None
    interviewer_name: Optional[str] = None
    behavioral_notes: Optional[str] = None
    hr_feedback: Optional[str] = None
    strengths: List[str] = []
    concerns: List[str] = []
    evaluation_summary: Optional[str] = None
    interview_recommendation: Optional[str] = None


class InterviewEvaluationDetail(InterviewEvaluationSummary):
    video_url: Optional[str] = None

class CandidateResponse(BaseModel):
    id: int
    job_id: Optional[int] = None
    name: str
    email: str
    resume_filename: Optional[str] = None
    resume_text: Optional[str] = None
    ai_score: Optional[float] = None
    skill_match_score: Optional[float] = None
    experience_match_score: Optional[float] = None
    keyword_match_score: Optional[float] = None
    extracted_skills: List[str] = []
    total_experience_years: Optional[float] = None
    relevant_experience_years: Optional[float] = None
    education_summary: Optional[str] = None
    match_highlights: List[str] = []
    missing_requirements: List[str] = []
    recommendation: Optional[str] = None
    screening_reasoning: Optional[str] = None
    gender_identity: Optional[str] = None
    age_band: Optional[str] = None
    diversity_group: Optional[str] = None
    status: str
    rejection_feedback: Optional[str] = None
    offer_letter: Optional[str] = None
    offer_logo: Optional[str] = None
    interviews: List[InterviewResponse] = []

    class Config:
        from_attributes = True

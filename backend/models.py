from sqlalchemy import Column, Integer, String, Text, Boolean, Float, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    brief = Column(Text)
    full_description = Column(Text, nullable=True)
    requirements = Column(Text, nullable=True)
    location = Column(String, default="Remote")
    salary = Column(String, nullable=True)
    status = Column(String, default="Draft") # Draft, Active, Closed
    candidates = relationship("Candidate", back_populates="job", cascade="all, delete-orphan")

class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"))
    name = Column(String, index=True)
    email = Column(String, index=True)
    resume_filename = Column(String, nullable=True)
    resume_text = Column(Text, nullable=True)
    ai_score = Column(Float, nullable=True)
    skill_match_score = Column(Float, nullable=True)
    experience_match_score = Column(Float, nullable=True)
    keyword_match_score = Column(Float, nullable=True)
    extracted_skills = Column(Text, nullable=True)
    total_experience_years = Column(Float, nullable=True)
    relevant_experience_years = Column(Float, nullable=True)
    education_summary = Column(Text, nullable=True)
    match_highlights = Column(Text, nullable=True)
    missing_requirements = Column(Text, nullable=True)
    recommendation = Column(String, nullable=True)
    screening_reasoning = Column(Text, nullable=True)
    gender_identity = Column(String, nullable=True)
    age_band = Column(String, nullable=True)
    diversity_group = Column(String, nullable=True)
    status = Column(String, default="Applied") # Applied, Screened, Shortlisted, Interviewed, Offered, Rejected
    rejection_feedback = Column(Text, nullable=True)
    offer_letter = Column(Text, nullable=True)
    offer_logo = Column(Text, nullable=True)

    job = relationship("Job", back_populates="candidates")
    interviews = relationship("InterviewRecording", back_populates="candidate", cascade="all, delete-orphan")

class InterviewRecording(Base):
    __tablename__ = "interviews"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidates.id"))
    interview_type = Column(String, default="AI Video")
    video_url = Column(String, nullable=True)
    transcript = Column(Text, nullable=True)
    analysis_score = Column(Float, nullable=True)
    communication_score = Column(Float, nullable=True)
    relevance_score = Column(Float, nullable=True)
    confidence_score = Column(Float, nullable=True)
    hr_score = Column(Float, nullable=True)
    interviewer_name = Column(String, nullable=True)
    behavioral_notes = Column(Text, nullable=True)
    hr_feedback = Column(Text, nullable=True)
    strengths = Column(Text, nullable=True)
    concerns = Column(Text, nullable=True)
    evaluation_summary = Column(Text, nullable=True)
    interview_recommendation = Column(String, nullable=True)

    candidate = relationship("Candidate", back_populates="interviews")

class ActionAuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    action_type = Column(String) # "JD_GENERATION", "SCREENING", "INTERVIEW_ANALYSIS"
    reference_id = Column(Integer) # ID of Job or Candidate
    ai_reasoning = Column(Text)
    human_override = Column(Boolean, default=False)
    timestamp = Column(String) # Simplified for SQLite

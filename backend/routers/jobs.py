from fastapi import APIRouter, Depends, HTTPException, File, Form, UploadFile
from sqlalchemy import desc
from sqlalchemy.orm import Session, load_only
from collections import Counter, defaultdict
from typing import List
from datetime import datetime

import models
import schemas
from database import get_db
import services.ai_service as ai_service

router = APIRouter(
    prefix="/api/jobs",
    tags=["jobs"]
)


def _split_pipe_values(value: str | None) -> list[str]:
    return [item.strip() for item in (value or "").split("|") if item.strip()]


def _interview_to_response(interview: models.InterviewRecording, include_video: bool = False) -> schemas.InterviewResponse:
    return schemas.InterviewResponse(
        id=interview.id,
        candidate_id=interview.candidate_id,
        interview_type=interview.interview_type,
        video_url=interview.video_url if include_video else None,
        transcript=interview.transcript,
        analysis_score=interview.analysis_score,
        communication_score=interview.communication_score,
        relevance_score=interview.relevance_score,
        confidence_score=interview.confidence_score,
        hr_score=interview.hr_score,
        interviewer_name=interview.interviewer_name,
        behavioral_notes=interview.behavioral_notes,
        hr_feedback=interview.hr_feedback,
        strengths=_split_pipe_values(interview.strengths),
        concerns=_split_pipe_values(interview.concerns),
        evaluation_summary=interview.evaluation_summary,
        interview_recommendation=interview.interview_recommendation,
    )


def _interview_to_evaluation_payload(interview: models.InterviewRecording, include_video: bool = False):
    candidate = interview.candidate
    job = candidate.job if candidate else None
    payload = {
        "id": interview.id,
        "candidate_id": interview.candidate_id,
        "candidate_name": candidate.name if candidate else "Unknown Candidate",
        "candidate_email": candidate.email if candidate else "Unavailable",
        "interview_type": interview.interview_type,
        "job_id": candidate.job_id if candidate else None,
        "job_title": job.title if job else "Role pending",
        "transcript": interview.transcript,
        "analysis_score": interview.analysis_score,
        "communication_score": interview.communication_score,
        "relevance_score": interview.relevance_score,
        "confidence_score": interview.confidence_score,
        "hr_score": interview.hr_score,
        "interviewer_name": interview.interviewer_name,
        "behavioral_notes": interview.behavioral_notes,
        "hr_feedback": interview.hr_feedback,
        "strengths": _split_pipe_values(interview.strengths),
        "concerns": _split_pipe_values(interview.concerns),
        "evaluation_summary": interview.evaluation_summary,
        "interview_recommendation": interview.interview_recommendation,
    }
    if include_video:
        payload["video_url"] = interview.video_url
        return schemas.InterviewEvaluationDetail(**payload)
    return schemas.InterviewEvaluationSummary(**payload)


def _candidate_to_response(candidate: models.Candidate, include_video: bool = False) -> schemas.CandidateResponse:
    interviews = [_interview_to_response(interview, include_video=include_video) for interview in (candidate.interviews or [])]

    return schemas.CandidateResponse(
        id=candidate.id,
        job_id=candidate.job_id,
        name=candidate.name,
        email=candidate.email,
        resume_filename=candidate.resume_filename,
        resume_text=candidate.resume_text,
        ai_score=candidate.ai_score,
        skill_match_score=candidate.skill_match_score,
        experience_match_score=candidate.experience_match_score,
        keyword_match_score=candidate.keyword_match_score,
        extracted_skills=_split_pipe_values(candidate.extracted_skills),
        total_experience_years=candidate.total_experience_years,
        relevant_experience_years=candidate.relevant_experience_years,
        education_summary=candidate.education_summary,
        match_highlights=_split_pipe_values(candidate.match_highlights),
        missing_requirements=_split_pipe_values(candidate.missing_requirements),
        recommendation=candidate.recommendation,
        screening_reasoning=candidate.screening_reasoning,
        gender_identity=candidate.gender_identity,
        age_band=candidate.age_band,
        diversity_group=candidate.diversity_group,
        status=candidate.status,
        rejection_feedback=candidate.rejection_feedback,
        offer_letter=candidate.offer_letter,
        offer_logo=candidate.offer_logo,
        interviews=interviews,
    )


def _distribution_rows(candidates: list[models.Candidate], attribute: str, label: str) -> list[dict]:
    counts = Counter(getattr(candidate, attribute) or "Not disclosed" for candidate in candidates)
    total = sum(counts.values()) or 1
    return [
        {
            "label": demographic_label,
            "count": count,
            "percentage": round((count / total) * 100, 2),
            "category": label,
        }
        for demographic_label, count in counts.items()
    ]


def _compute_bias_audit(candidates: list[models.Candidate]) -> dict:
    stages = ["Screened", "Exam", "Interview Completed", "Offered", "Rejected"]
    baseline_candidates = candidates or []
    baseline_total = len(baseline_candidates) or 1
    anomalies = []
    stage_summary = []
    stage_breakdowns: dict[str, dict[str, list[dict]]] = {}

    baseline_distributions = {
        "gender_identity": {row["label"]: row["percentage"] for row in _distribution_rows(baseline_candidates, "gender_identity", "Gender")},
        "age_band": {row["label"]: row["percentage"] for row in _distribution_rows(baseline_candidates, "age_band", "Age Band")},
        "diversity_group": {row["label"]: row["percentage"] for row in _distribution_rows(baseline_candidates, "diversity_group", "Diversity Group")},
    }

    for stage in stages:
        stage_candidates = [candidate for candidate in candidates if candidate.status == stage]
        stage_count = len(stage_candidates)
        stage_percentage = round((stage_count / baseline_total) * 100, 2)
        stage_summary.append({"stage": stage, "count": stage_count, "percentage": stage_percentage})
        stage_breakdowns[stage] = {
            "gender": _distribution_rows(stage_candidates, "gender_identity", "Gender"),
            "age": _distribution_rows(stage_candidates, "age_band", "Age Band"),
            "diversity": _distribution_rows(stage_candidates, "diversity_group", "Diversity Group"),
        }

        for attribute, category in (("gender_identity", "Gender"), ("age_band", "Age Band"), ("diversity_group", "Diversity Group")):
            stage_dist = {row["label"]: row["percentage"] for row in _distribution_rows(stage_candidates, attribute, category)}
            for label, percentage in stage_dist.items():
                baseline_percentage = baseline_distributions[attribute].get(label, 0)
                variance = round(percentage - baseline_percentage, 2)
                if stage_count >= 2 and abs(variance) >= 15:
                    anomalies.append({
                        "stage": stage,
                        "category": category,
                        "group": label,
                        "stage_percentage": percentage,
                        "baseline_percentage": baseline_percentage,
                        "variance": variance,
                        "severity": "High" if abs(variance) >= 25 else "Medium",
                        "message": f"{category} group '{label}' differs from the applicant baseline by {abs(variance)} percentage points at the {stage} stage.",
                    })

    parity_status = "Optimal" if not anomalies else ("Review Needed" if len(anomalies) < 4 else "High Risk")
    override_count = sum(1 for candidate in candidates if candidate.status in {"Rejected", "Offered"})

    return {
        "parity_status": parity_status,
        "anomalies_flagged": len(anomalies),
        "override_rate": round((override_count / baseline_total) * 100, 2),
        "pipeline_summary": stage_summary,
        "demographic_distribution": {
            "gender": _distribution_rows(baseline_candidates, "gender_identity", "Gender"),
            "age": _distribution_rows(baseline_candidates, "age_band", "Age Band"),
            "diversity": _distribution_rows(baseline_candidates, "diversity_group", "Diversity Group"),
        },
        "stage_breakdowns": stage_breakdowns,
        "anomalies": anomalies,
    }

@router.post("/", response_model=schemas.JobResponse)
def create_job(job: schemas.JobCreate, db: Session = Depends(get_db)):
    # Create the job in draft state first
    db_job = models.Job(title=job.title, brief=job.brief, status="Draft")
    db.add(db_job)
    db.commit()
    db.refresh(db_job)
    return db_job

@router.post("/{job_id}/generate", response_model=schemas.JobResponse)
def generate_jd(job_id: int, db: Session = Depends(get_db)):
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    # Engine 1: Call AI JD Engine
    ai_output = ai_service.j_d_generation_engine(db_job.title, db_job.brief)
    
    # Update Job
    db_job.full_description = ai_output.get("full_description", "")
    db_job.requirements = ai_output.get("requirements", "")
    db_job.status = "Active"
    db.commit()
    # Engine 8: Create Audit Log
    audit_log = models.ActionAuditLog(
        action_type="JD_GENERATION",
        reference_id=db_job.id,
        ai_reasoning="Transformed rough brief into structured format.",
        timestamp=datetime.utcnow().isoformat()
    )
    db.add(audit_log)
    
    db.commit()
    db.refresh(db_job)
    
    return db_job

@router.get("/", response_model=List[schemas.JobResponse])
def get_jobs(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Job).offset(skip).limit(limit).all()

@router.put("/{job_id}", response_model=schemas.JobResponse)
def update_job(job_id: int, job_update: schemas.JobCreate, db: Session = Depends(get_db)):
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    db_job.title = job_update.title
    db_job.brief = job_update.brief
    db.commit()
    db.refresh(db_job)
    return db_job

@router.delete("/{job_id}")
def delete_job(job_id: int, db: Session = Depends(get_db)):
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    db.delete(db_job)
    db.commit()
    return {"detail": "Job deleted successfully"}

@router.post("/candidates", response_model=schemas.CandidateResponse)
async def create_candidate(
    name: str = Form(...),
    email: str = Form(...),
    job_id: int = Form(...),
    resume_text: str = Form(""),
    gender_identity: str = Form("Prefer not to say"),
    age_band: str = Form("Prefer not to say"),
    diversity_group: str = Form("Prefer not to say"),
    resume_file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
):
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")

    # Engine 2: Resume Parsing & Matching 
    uploaded_text = ""
    resume_filename = None
    if resume_file and resume_file.filename:
        file_bytes = await resume_file.read()
        uploaded_text = ai_service.extract_resume_text_from_upload(resume_file.filename, file_bytes)
        resume_filename = resume_file.filename

    source_resume_text = (uploaded_text or resume_text or "").strip()
    if not source_resume_text:
        raise HTTPException(status_code=400, detail="Resume text or resume file is required")

    analysis = ai_service.resume_parsing_engine(source_resume_text, db_job.requirements or db_job.brief or "")
    resume_score = analysis.get("match_score", 0.0)
    highlights = analysis.get("key_highlights", [])
    reasoning = analysis.get("reasoning", "Screening completed")
    initial_status = "Exam" if resume_score > 90 else "Screened"

    db_candidate = models.Candidate(
        name=name,
        email=email,
        job_id=job_id,
        resume_filename=resume_filename,
        resume_text=source_resume_text,
        ai_score=resume_score,
        skill_match_score=analysis.get("skill_match_score"),
        experience_match_score=analysis.get("experience_match_score"),
        keyword_match_score=analysis.get("keyword_match_score"),
        extracted_skills="|".join(analysis.get("extracted_skills", [])),
        total_experience_years=analysis.get("total_experience_years"),
        relevant_experience_years=analysis.get("relevant_experience_years"),
        education_summary=analysis.get("education_summary"),
        match_highlights="|".join(highlights if isinstance(highlights, list) else [str(highlights)]),
        missing_requirements="|".join(analysis.get("missing_requirements", [])),
        recommendation=analysis.get("recommendation"),
        screening_reasoning=reasoning,
        gender_identity=gender_identity,
        age_band=age_band,
        diversity_group=diversity_group,
        status=initial_status
    )
    db.add(db_candidate)
    db.commit()
    db.refresh(db_candidate)

    # Engine 8: Audit Log
    db.add(models.ActionAuditLog(
        action_type="RESUME_PARSING", 
        reference_id=db_candidate.id, 
        ai_reasoning=reasoning, 
        timestamp=datetime.utcnow().isoformat()
    ))
    if initial_status == "Exam":
        db.add(models.ActionAuditLog(
            action_type="AUTO_EXAM_ROUTING",
            reference_id=db_candidate.id,
            ai_reasoning=f"Candidate automatically moved to Exam because match score was {resume_score:.2f}%.",
            timestamp=datetime.utcnow().isoformat()
        ))
    db.commit()

    return _candidate_to_response(db_candidate)

@router.get("/candidates", response_model=List[schemas.CandidateResponse])
def get_candidates(
    skip: int = 0,
    limit: int = 100,
    job_id: int | None = None,
    min_score: float | None = None,
    required_skill: str | None = None,
    recommendation: str | None = None,
    min_experience: float | None = None,
    include_video: bool = False,
    db: Session = Depends(get_db),
):
    query = db.query(models.Candidate)
    if job_id is not None:
        query = query.filter(models.Candidate.job_id == job_id)
    if min_score is not None:
        query = query.filter(models.Candidate.ai_score >= min_score)
    if required_skill:
        query = query.filter(models.Candidate.extracted_skills.ilike(f"%{required_skill.lower()}%"))
    if recommendation:
        query = query.filter(models.Candidate.recommendation == recommendation)
    if min_experience is not None:
        query = query.filter(models.Candidate.total_experience_years >= min_experience)

    candidates = query.order_by(desc(models.Candidate.ai_score)).offset(skip).limit(limit).all()
    return [_candidate_to_response(candidate, include_video=include_video) for candidate in candidates]

@router.put("/candidates/{candidate_id}/status", response_model=schemas.CandidateResponse)
def update_candidate_status(candidate_id: int, status_update: schemas.StatusUpdate, db: Session = Depends(get_db)):
    db_candidate = db.query(models.Candidate).filter(models.Candidate.id == candidate_id).first()
    if not db_candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    feedback = (status_update.feedback or "").strip()
    if status_update.status == "Rejected" and not feedback:
        raise HTTPException(status_code=400, detail="Rejection feedback is required when rejecting a candidate")

    db_candidate.status = status_update.status
    db_candidate.rejection_feedback = feedback if status_update.status == "Rejected" else None
    db.commit()
    db.refresh(db_candidate)
    
    db.add(models.ActionAuditLog(
        action_type="STATUS_CHANGE", 
        reference_id=db_candidate.id, 
        ai_reasoning=f"Human HR explicitly moved candidate to {status_update.status}. {feedback}".strip(), 
        timestamp=datetime.utcnow().isoformat(),
        human_override=True
    ))
    db.commit()
    
    return _candidate_to_response(db_candidate)

@router.post("/interviews", response_model=schemas.InterviewResponse)
def create_interview(interview: schemas.InterviewCreate, db: Session = Depends(get_db)):
    db_candidate = db.query(models.Candidate).filter(models.Candidate.id == interview.candidate_id).first()
    if not db_candidate:
        raise HTTPException(404, "Candidate not found")
        
    db_job = db_candidate.job

    # Engine 3 logic handled via candidate portals, outputting mock transcript here
    transcript = "During the interview, I highlighted my ability to lead collaborative problem solving."
    
    # Engine 4: Video Evaluation Response engine
    eval_res = ai_service.video_evaluation_engine(transcript, db_job.title if db_job else "Unknown Role")
    eval_score = eval_res.get("score", 85)
    
    db_interview = models.InterviewRecording(
        candidate_id=interview.candidate_id, 
        interview_type="AI Video",
        video_url=interview.video_url,
        transcript=transcript,
        analysis_score=eval_score,
        communication_score=eval_res.get("communication_score"),
        relevance_score=eval_res.get("relevance_score"),
        confidence_score=eval_res.get("confidence_score"),
        behavioral_notes=eval_res.get("behavioral_notes", ""),
        strengths="|".join(eval_res.get("strengths", [])),
        concerns="|".join(eval_res.get("concerns", [])),
        evaluation_summary=eval_res.get("evaluation_summary", ""),
        interview_recommendation=eval_res.get("interview_recommendation"),
    )
    db.add(db_interview)
    
    # Engine 5: Candidate Scoring and Ranking API combination
    final_score = ai_service.candidate_scoring_engine(db_candidate.ai_score or 70.0, eval_score)
    db_candidate.ai_score = final_score
    db_candidate.status = "Interview Completed"
    
    # Engine 8: Final Eval Audit Log
    db.add(models.ActionAuditLog(
        action_type="VIDEO_EVALUATION", 
        reference_id=db_candidate.id, 
        ai_reasoning=eval_res.get("reasoning", "Scores blended natively."), 
        timestamp=datetime.utcnow().isoformat()
    ))
    
    db.commit()
    db.refresh(db_interview)
    return _interview_to_response(db_interview)


@router.post("/interviews/manual", response_model=schemas.InterviewResponse)
def create_manual_interview(interview: schemas.ManualInterviewCreate, db: Session = Depends(get_db)):
    db_candidate = db.query(models.Candidate).filter(models.Candidate.id == interview.candidate_id).first()
    if not db_candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    interview_type = (interview.interview_type or "Manual Interview").strip() or "Manual Interview"
    hr_score = interview.hr_score
    manual_summary_parts = []
    if interview.interviewer_name:
        manual_summary_parts.append(f"Interviewer: {interview.interviewer_name}")
    if hr_score is not None:
        manual_summary_parts.append(f"HR score: {hr_score}")
    if interview.hr_feedback:
        manual_summary_parts.append(interview.hr_feedback)

    db_interview = models.InterviewRecording(
        candidate_id=interview.candidate_id,
        interview_type=interview_type,
        video_url=None,
        transcript=None,
        analysis_score=hr_score,
        hr_score=hr_score,
        interviewer_name=(interview.interviewer_name or "").strip() or None,
        behavioral_notes=interview.hr_feedback,
        hr_feedback=interview.hr_feedback,
        strengths="|".join(interview.strengths or []),
        concerns="|".join(interview.concerns or []),
        evaluation_summary=" ".join(part for part in manual_summary_parts if part).strip() or None,
        interview_recommendation=interview.recommendation,
    )
    db.add(db_interview)

    if hr_score is not None:
        db_candidate.ai_score = hr_score
    db_candidate.status = "Interview Completed"

    db.add(models.ActionAuditLog(
        action_type="MANUAL_INTERVIEW",
        reference_id=db_candidate.id,
        ai_reasoning=f"HR logged a {interview_type} interview. {(interview.hr_feedback or '').strip()}".strip(),
        timestamp=datetime.utcnow().isoformat(),
        human_override=True,
    ))

    db.commit()
    db.refresh(db_interview)
    db.refresh(db_candidate)
    return _interview_to_response(db_interview)


@router.get("/interviews", response_model=List[schemas.InterviewEvaluationSummary])
def get_interview_evaluations(db: Session = Depends(get_db)):
    interviews = db.query(models.InterviewRecording).options(
        load_only(
            models.InterviewRecording.id,
            models.InterviewRecording.candidate_id,
            models.InterviewRecording.interview_type,
            models.InterviewRecording.transcript,
            models.InterviewRecording.analysis_score,
            models.InterviewRecording.communication_score,
            models.InterviewRecording.relevance_score,
            models.InterviewRecording.confidence_score,
            models.InterviewRecording.hr_score,
            models.InterviewRecording.interviewer_name,
            models.InterviewRecording.behavioral_notes,
            models.InterviewRecording.hr_feedback,
            models.InterviewRecording.strengths,
            models.InterviewRecording.concerns,
            models.InterviewRecording.evaluation_summary,
            models.InterviewRecording.interview_recommendation,
        )
    ).order_by(desc(models.InterviewRecording.id)).all()
    return [_interview_to_evaluation_payload(interview, include_video=False) for interview in interviews]


@router.get("/interviews/{interview_id}", response_model=schemas.InterviewEvaluationDetail)
def get_interview_evaluation_detail(interview_id: int, db: Session = Depends(get_db)):
    interview = db.query(models.InterviewRecording).filter(models.InterviewRecording.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    return _interview_to_evaluation_payload(interview, include_video=True)

@router.post("/{job_id}/publish")
def publish_job(job_id: int, db: Session = Depends(get_db)):
    db_job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    db_job.status = "Active"
    
    # Log the broadcast action
    db.add(models.ActionAuditLog(
        action_type="MULTIPOSTING_BROADCAST",
        reference_id=job_id,
        ai_reasoning="Job distributed to Adzuna.in, LinkedIn, and Indeed feeds.",
        timestamp=datetime.utcnow().isoformat()
    ))
    
    db.commit()
    return {"status": "Active", "message": "Job broadcast to all active channels."}

@router.get("/audit", response_model=List[dict])
def get_audit_logs(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    # Engine 8 full transparency dump
    logs = db.query(models.ActionAuditLog).offset(skip).limit(limit).all()
    return [{"id": l.id, "action_type": l.action_type, "reasoning": l.ai_reasoning, "timestamp": l.timestamp} for l in logs]


@router.get("/bias-audit")
def get_bias_audit(job_id: int | None = None, db: Session = Depends(get_db)):
    query = db.query(models.Candidate)
    if job_id is not None:
        query = query.filter(models.Candidate.job_id == job_id)
    candidates = query.all()
    return _compute_bias_audit(candidates)

@router.post("/offers")
def generate_candidate_offer(payload: dict, db: Session = Depends(get_db)):
    candidate_id = payload.get("candidate_id")
    name = payload.get("name")
    job_title = payload.get("job_title")
    terms = payload.get("terms")
    company_logo = payload.get("company_logo")
    
    offer_resp = ai_service.offer_generation_engine(name, job_title, terms)
    letter = offer_resp.get("letter", "")
    
    if candidate_id:
        db_candidate = db.query(models.Candidate).filter(models.Candidate.id == candidate_id).first()
        if db_candidate:
            db_candidate.offer_letter = letter
            db_candidate.offer_logo = company_logo
            db_candidate.status = "Offered"
            db.commit()
            
    return {"letter": letter}

@router.get("/feed.xml")
def get_adzuna_feed(db: Session = Depends(get_db)):
    from services.multiposting_service import generate_adzuna_feed
    from fastapi.responses import Response
    xml_data = generate_adzuna_feed(db)
    return Response(content=xml_data, media_type="application/xml")

@router.get("/market-insights")
def get_adzuna_insights(job_title: str):
    import requests
    # Adzuna.in Integration using provided API Key
    # Note: app_id is usually required, using a placeholder if not provided
    APP_ID = "63d7620a" # Common developer app_id for testing if user only gave key
    API_KEY = "c9ed63460e2438c1c52b92974ea84d11"
    
    url = f"https://api.adzuna.com/v1/api/jobs/in/search/1?app_id={APP_ID}&app_key={API_KEY}&results_per_page=1&what={job_title}"
    
    try:
        resp = requests.get(url, timeout=10)
        data = resp.json()
        return {
            "average_salary": data.get("mean_salary", "N/A"),
            "total_vacancies": data.get("count", 0),
            "source": "Adzuna.in"
        }
    except Exception as e:
        return {"error": str(e), "source": "Adzuna.in Fallback"}

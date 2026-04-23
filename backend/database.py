import os
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from dotenv import load_dotenv

load_dotenv()

# Uses Supabase/Postgres when DATABASE_URL is set, otherwise falls back to local SQLite.
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./bhr2.db")
if SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine_kwargs = {}
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["use_native_hstore"] = False
    if ".pooler.supabase.com" in SQLALCHEMY_DATABASE_URL:
        # Supabase poolers already manage connection reuse. Avoid holding extra
        # SQLAlchemy-side clients open, especially in local reload mode.
        engine_kwargs["poolclass"] = NullPool
    else:
        engine_kwargs["pool_size"] = int(os.getenv("DB_POOL_SIZE", "5"))
        engine_kwargs["max_overflow"] = int(os.getenv("DB_MAX_OVERFLOW", "10"))
        engine_kwargs["pool_recycle"] = int(os.getenv("DB_POOL_RECYCLE", "1800"))

engine = create_engine(SQLALCHEMY_DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


Base = declarative_base()


def is_sqlite_database() -> bool:
    return SQLALCHEMY_DATABASE_URL.startswith("sqlite")


def is_supabase_pooler_database() -> bool:
    return ".pooler.supabase.com" in SQLALCHEMY_DATABASE_URL


def get_database_runtime_label() -> str:
    if is_sqlite_database():
        return "sqlite-local"
    if is_supabase_pooler_database():
        if ":6543/" in SQLALCHEMY_DATABASE_URL:
            return "supabase-transaction-pooler"
        return "supabase-session-pooler"
    return f"{engine.dialect.name}-direct"


def ensure_schema_upgrades():
    inspector = inspect(engine)
    if not inspector.has_table("candidates"):
        return

    with engine.begin() as connection:
        if inspector.has_table("candidates"):
            existing_candidate_columns = {column["name"] for column in inspector.get_columns("candidates")}
            required_candidate_columns = {
                "resume_filename": "ALTER TABLE candidates ADD COLUMN resume_filename VARCHAR",
                "skill_match_score": "ALTER TABLE candidates ADD COLUMN skill_match_score FLOAT",
                "experience_match_score": "ALTER TABLE candidates ADD COLUMN experience_match_score FLOAT",
                "keyword_match_score": "ALTER TABLE candidates ADD COLUMN keyword_match_score FLOAT",
                "extracted_skills": "ALTER TABLE candidates ADD COLUMN extracted_skills TEXT",
                "total_experience_years": "ALTER TABLE candidates ADD COLUMN total_experience_years FLOAT",
                "relevant_experience_years": "ALTER TABLE candidates ADD COLUMN relevant_experience_years FLOAT",
                "education_summary": "ALTER TABLE candidates ADD COLUMN education_summary TEXT",
                "match_highlights": "ALTER TABLE candidates ADD COLUMN match_highlights TEXT",
                "missing_requirements": "ALTER TABLE candidates ADD COLUMN missing_requirements TEXT",
                "recommendation": "ALTER TABLE candidates ADD COLUMN recommendation VARCHAR",
                "screening_reasoning": "ALTER TABLE candidates ADD COLUMN screening_reasoning TEXT",
                "gender_identity": "ALTER TABLE candidates ADD COLUMN gender_identity VARCHAR",
                "age_band": "ALTER TABLE candidates ADD COLUMN age_band VARCHAR",
                "diversity_group": "ALTER TABLE candidates ADD COLUMN diversity_group VARCHAR",
                "rejection_feedback": "ALTER TABLE candidates ADD COLUMN rejection_feedback TEXT",
                "offer_logo": "ALTER TABLE candidates ADD COLUMN offer_logo TEXT",
            }
            for column_name, statement in required_candidate_columns.items():
                if column_name not in existing_candidate_columns:
                    connection.execute(text(statement))

        if inspector.has_table("interviews"):
            existing_interview_columns = {column["name"] for column in inspector.get_columns("interviews")}
            required_interview_columns = {
                "communication_score": "ALTER TABLE interviews ADD COLUMN communication_score FLOAT",
                "relevance_score": "ALTER TABLE interviews ADD COLUMN relevance_score FLOAT",
                "confidence_score": "ALTER TABLE interviews ADD COLUMN confidence_score FLOAT",
                "interview_type": "ALTER TABLE interviews ADD COLUMN interview_type VARCHAR",
                "hr_score": "ALTER TABLE interviews ADD COLUMN hr_score FLOAT",
                "interviewer_name": "ALTER TABLE interviews ADD COLUMN interviewer_name VARCHAR",
                "strengths": "ALTER TABLE interviews ADD COLUMN strengths TEXT",
                "concerns": "ALTER TABLE interviews ADD COLUMN concerns TEXT",
                "hr_feedback": "ALTER TABLE interviews ADD COLUMN hr_feedback TEXT",
                "evaluation_summary": "ALTER TABLE interviews ADD COLUMN evaluation_summary TEXT",
                "interview_recommendation": "ALTER TABLE interviews ADD COLUMN interview_recommendation VARCHAR",
            }
            for column_name, statement in required_interview_columns.items():
                if column_name not in existing_interview_columns:
                    connection.execute(text(statement))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

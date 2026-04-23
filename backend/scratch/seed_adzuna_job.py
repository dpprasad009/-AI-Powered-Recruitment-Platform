import os
import sys
# Add parent directory to path so we can import from backend root
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import SessionLocal
import models

def seed_perfect_job():
    db = SessionLocal()
    try:
        # Create a job that has every detail Adzuna needs
        adzuna_job = models.Job(
            title="Senior Machine Learning Engineer (Synycs AI)",
            brief="Exciting opportunity to build real-time voice AI agents at Synycs AI.",
            full_description="""
            ## About Synycs AI
            We are at the forefront of the AI-powered recruitment revolution.
            
            ## The Role
            As a Senior ML Engineer, you will:
            - Architect low-latency STT/TTS pipelines.
            - Fine-tune Llama 3.1 and Whisper models for production.
            - Personalize AI personas using XTTS-v2.
            
            ## Benefits
            - Flexible Remote Work
            - Equity and Competitive Bonus
            - Growth-focused team environment
            """,
            requirements="Masters in Computer Science, 5+ years experience in Python, PyTorch, and Transformer architectures.",
            location="Bangalore, India (Remote Friendly)",
            salary="₹2,400,000 - ₹3,600,000 per annum",
            status="Active" # Make it Active so it shows up in feed.xml
        )
        
        db.add(adzuna_job)
        db.commit()
        print(f"Success: Perfect Adzuna Job created with ID: {adzuna_job.id}")
        print(f"Visit http://localhost:8000/api/jobs/feed.xml to see it live!")
        
    except Exception as e:
        print(f"Error seeding job: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_perfect_job()

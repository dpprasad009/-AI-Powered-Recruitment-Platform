from sqlalchemy.orm import Session
from datetime import datetime
import models

def generate_adzuna_feed(db: Session):
    import xml.etree.ElementTree as ET
    root = ET.Element("source")
    
    publisher = ET.SubElement(root, "publisher")
    publisher.text = "Synycs AI Recruitment"
    
    publisher_url = ET.SubElement(root, "publisherurl")
    publisher_url.text = "http://synycs.ai"
    
    last_build = ET.SubElement(root, "lastBuildDate")
    last_build.text = datetime.utcnow().strftime("%a, %d %b %Y %H:%M:%S GMT")
    
    # Only fetch Active jobs
    active_jobs = db.query(models.Job).filter(models.Job.status == "Active").all()
    
    for job in active_jobs:
        job_node = ET.SubElement(root, "job")
        
        ET.SubElement(job_node, "title").text = job.title
        ET.SubElement(job_node, "date").text = datetime.utcnow().strftime("%Y-%m-%d")
        ET.SubElement(job_node, "referencenumber").text = str(job.id)
        ET.SubElement(job_node, "url").text = f"http://synycs.ai/jobs/{job.id}"
        ET.SubElement(job_node, "company").text = "Synycs AI"
        ET.SubElement(job_node, "location").text = job.location or "India"
        ET.SubElement(job_node, "description").text = job.full_description or job.brief
        ET.SubElement(job_node, "salary").text = job.salary or "Competitive"
        ET.SubElement(job_node, "category").text = "IT Jobs"

    return ET.tostring(root, encoding='utf-8', method='xml').decode('utf-8')

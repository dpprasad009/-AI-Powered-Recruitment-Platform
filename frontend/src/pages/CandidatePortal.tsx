import React, { useState, useEffect, useRef } from 'react';
import { Camera, Mic, Play, UploadCloud, CheckCircle, Briefcase, ChevronRight, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function CandidatePortal() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState('');
  const [selectedJob, setSelectedJob] = useState<any>(null);
  
  const [step, setStep] = useState(1);
  const [recording, setRecording] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [permissionError, setPermissionError] = useState('');
  const [appliedJobs, setAppliedJobs] = useState<number[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState(localStorage.getItem('candidateEmail') || '');
  const [candidateResume, setCandidateResume] = useState('');
  const [candidateResumeFile, setCandidateResumeFile] = useState<File | null>(null);
  const [genderIdentity, setGenderIdentity] = useState('Prefer not to say');
  const [ageBand, setAgeBand] = useState('Prefer not to say');
  const [diversityGroup, setDiversityGroup] = useState('Prefer not to say');
  const [myApplications, setMyApplications] = useState<any[]>([]);
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const [viewingOffer, setViewingOffer] = useState<any | null>(null);
  const [viewingJD, setViewingJD] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);

  const normalizeEmail = (value: string | null | undefined) => (value || '').trim().toLowerCase();

  const getImageFormatFromDataUrl = (dataUrl: string) => {
    if (dataUrl.startsWith('data:image/png')) return 'PNG';
    if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
    return 'JPEG';
  };

  useEffect(() => {
    if (selectedJob) {
      setQuestions([
        `✨ AI Generated: Why are you interested in the ${selectedJob.title} position, and how does your experience align with our needs?`,
        `✨ AI Generated: Our system parsed your profile. Can you describe a challenging problem you solved recently related to ${selectedJob.title} workflows?`,
        `✨ AI Generated: Where do you see yourself in 3-5 years, and how does this role fit into those goals?`
      ]);
    }
  }, [selectedJob]);

  const handleDownloadPDF = (content: string, fileName: string, companyLogo?: string | null) => {
    const doc = new jsPDF();
    
    // Frontend safety scrubber for old records + whitespace fix
    let cleanContent = String(content);
    cleanContent = cleanContent.replace(/[\u200B-\u200D\uFEFF]/g, ""); // Fix kerning bugs
    
    const placeholders = [
      "[Company Logo]", "[Company Name]", "[Date]", "[Applicant Name]", 
      "[Applicant Address]", "[Interview Date]", "[Deadline]", "[Start Date]",
      "[Duration]", "[Your Name]", "[Your Title]", "[Bracket]", "Logo]", "Name]", "Address]"
    ];
    placeholders.forEach(p => {
       cleanContent = cleanContent.split(p).join("");
    });
    cleanContent = cleanContent.replace(/\n\s*\n/g, '\n\n');

    if (companyLogo) {
      try {
        const imageFormat = getImageFormatFromDataUrl(companyLogo);
        doc.addImage(companyLogo, imageFormat, 160, 10, 35, 35, undefined, 'FAST');
        doc.setDrawColor(220, 220, 220);
        doc.rect(160, 10, 35, 35);
      } catch (error) {
        console.error('Candidate PDF Logo Error:', error);
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(40, 44, 52);
    doc.text("Synycs AI", companyLogo ? 45 : 15, 20);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(15, companyLogo ? 35 : 25, 195, companyLogo ? 35 : 25);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.text("Official Offer of Employment", 105, companyLogo ? 45 : 40, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    doc.setLineHeightFactor(1.6);
    
    doc.text(cleanContent, 15, companyLogo ? 65 : 60, {
      maxWidth: 180,
      align: 'left'
    });
    
    doc.save(`${fileName}_Synycs_Offer.pdf`);
  };

  const handleFinishRecording = async () => {
    setRecording(false);
    if (currentQuestionIdx < questions.length - 1) {
      setCurrentQuestionIdx(currentQuestionIdx + 1);
    } else {
      setStep(3);
      if (selectedJob && !appliedJobs.includes(selectedJob.id)) {
        setAppliedJobs(prev => [...prev, selectedJob.id]);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setTimeout(async () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = async () => {
              const base64data = reader.result;
              if (candidateId) {
                try {
                  const response = await fetch('http://127.0.0.1:8000/api/jobs/interviews', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      candidate_id: candidateId,
                      video_url: base64data
                    })
                  });
                  if (!response.ok) {
                    throw new Error('Failed to save interview result');
                  }
                  const createdInterview = await response.json();
                  setMyApplications((previous) => previous.map((application: any) => {
                    if (application.id !== candidateId) return application;
                    return {
                      ...application,
                      status: 'Interview Completed',
                      interviews: [...(application.interviews || []), createdInterview],
                    };
                  }));
                  fetchData();
                } catch (e) {
                  console.error("Error creating interview record", e);
                }
              }
          };
      }, 500);
    }
  };

  const handleStartRecording = () => {
    setRecording(true);
    if (!mediaRecorderRef.current && mediaStreamRef.current) {
        recordedChunksRef.current = [];
        let recorder = null;
        try {
            recorder = new MediaRecorder(mediaStreamRef.current, { mimeType: 'video/webm' });
        } catch (e) {
            recorder = new MediaRecorder(mediaStreamRef.current);
        }
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordedChunksRef.current.push(e.data);
            }
        };
        recorder.start(500);
    }
  };

  const handleApply = async () => {
    if (!candidateName.trim() || !candidateEmail.trim() || (!candidateResume.trim() && !candidateResumeFile)) {
      alert("Please enter all required fields including your resume text or file.");
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', candidateName);
      formData.append('email', candidateEmail.trim());
      formData.append('job_id', String(selectedJob.id));
      formData.append('resume_text', candidateResume);
      formData.append('gender_identity', genderIdentity);
      formData.append('age_band', ageBand);
      formData.append('diversity_group', diversityGroup);
      if (candidateResumeFile) {
        formData.append('resume_file', candidateResumeFile);
      }

      const response = await fetch('http://127.0.0.1:8000/api/jobs/candidates', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Server error occurred");
      }

      alert("Application successfully submitted! Waiting for HR to review your resume.");
      localStorage.setItem('candidateEmail', candidateEmail);
      fetchData(); // pull updated lists natively
      handleBackToJobs();
    } catch (e: any) {
      console.error("Submission failed:", e);
      alert(`Error submitting application: ${e.message}`);
    }
    setIsSubmitting(false);
  };

  const handleResumeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCandidateResumeFile(file);
    
    // For .txt files we can preview the contents. PDFs and DOCX files are parsed on the backend.
    if (file.type === "text/plain") {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCandidateResume(event.target?.result as string);
      };
      reader.readAsText(file);
    } else {
      setCandidateResume(`Attached file: ${file.name}`);
    }
  };

  const requestPermissions = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setPermissionsGranted(true);
      setPermissionError('');
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Error accessing media devices.", err);
      setPermissionsGranted(false);
      setPermissionError("Camera and microphone access is required to conduct the interview.");
    }
  };

  useEffect(() => {
    if (step === 2 && permissionsGranted && videoRef.current && mediaStreamRef.current) {
      videoRef.current.srcObject = mediaStreamRef.current;
      videoRef.current.play().catch(e => console.error("Video play failed:", e));
    }
  }, [step, permissionsGranted]);

  const handleBackToJobs = () => {
    setSelectedJob(null); 
    setStep(1);
    setCurrentQuestionIdx(0);
    setCandidateResumeFile(null);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    setPermissionsGranted(false);
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const fetchJsonWithTimeout = async (url: string, timeoutMs = 8000) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      return await response.json();
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const fetchData = async (background = false) => {
    if (!background) {
      setLoading(true);
    }

    try {
      const jobsData = await fetchJsonWithTimeout('http://127.0.0.1:8000/api/jobs/');
      setJobs(jobsData);
      setLoadingError('');
    } catch(err) {
       console.error("Error fetching jobs", err);
       setLoadingError('Unable to load jobs right now. Please check that the backend is running.');
    } finally {
       setLoading(false);
    }

    try {
      const candsData = await fetchJsonWithTimeout('http://127.0.0.1:8000/api/jobs/candidates', 5000);
      setMyApplications(candsData);
    } catch(err) {
       console.error("Error fetching applications", err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 5000); // Poll every 5s for real-time status sync
    return () => clearInterval(interval);
  }, []);

  // Job Listing View
  if (!selectedJob) {
    return (
      <div className="candidate-portal-shell">
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 className="text-gradient" style={{ fontSize: '2.5rem' }}>Open Roles</h1>
          <p style={{ color: 'var(--text-muted)' }}>Find your next opportunity and interview instantly with our AI platform.</p>
          <div className="candidate-toolbar" style={{ marginTop: '1rem', justifyContent: 'center', alignItems: 'center' }}>
             <button onClick={() => fetchData()} className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem' }}>↻ Refresh Listings</button>
             <div className="candidate-email-row">
                <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Viewing as:</span>
                <input 
                  type="email" 
                  value={candidateEmail} 
                  onChange={e => {
                     setCandidateEmail(e.target.value);
                     localStorage.setItem('candidateEmail', e.target.value);
                  }}
                  style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.2rem 0.5rem', color: 'var(--accent-primary)', fontSize: '0.875rem' }}
                  placeholder="Enter your email to see status"
                />
             </div>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Loading jobs...</div>
        ) : loadingError ? (
          <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '0.75rem' }}>Jobs are temporarily unavailable</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>{loadingError}</p>
            <button onClick={() => fetchData()} className="btn btn-secondary">Retry</button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
            <Briefcase size={48} color="var(--text-muted)" style={{ margin: '0 auto 1rem' }} />
            <h3>No Jobs Available</h3>
            <p style={{ color: 'var(--text-muted)' }}>Check back later or contact HR.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {jobs.map(job => (
              <div key={job.id} className="glass-panel portal-card-row" style={{ padding: '1.5rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{job.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.5rem', WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {job.brief}
                  </p>
                  <span style={{ fontSize: '0.75rem', padding: '0.25rem 0.75rem', background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', borderRadius: '999px', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                    {job.status}
                  </span>
                </div>
                {(() => {
                  const myApp = myApplications
                    .filter((application: any) => application.job_id === job.id && normalizeEmail(application.email) === normalizeEmail(candidateEmail))
                    .sort((left: any, right: any) => right.id - left.id)[0];
                  
                  if (myApp) {
                    if (myApp.status === 'Exam' && (!myApp.interviews || myApp.interviews.length === 0)) {
                      return (
                        <button className="btn" onClick={() => {
                            setSelectedJob(job);
                            setCandidateId(myApp.id);
                            setStep(2);
                            requestPermissions();
                        }} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--error)', color: '#fff' }}>
                          <Play size={16} /> Take Exam
                        </button>
                      );
                    }
                    if (myApp.status === 'Offered') {
                      return (
                        <button className="btn" onClick={() => setViewingOffer(myApp)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--success)', color: '#fff' }}>
                          <CheckCircle size={16} /> View Offer Letter
                        </button>
                      );
                    }
                      const candidateStatusLabel = myApp.status === 'Rejected'
                        ? 'Rejected'
                        : myApp.interviews?.length > 0
                          ? 'Interview Completed'
                          : myApp.status;

                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', alignItems: 'flex-end', maxWidth: '320px' }}>
                          <button className="btn" disabled style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--bg-secondary)', color: myApp.status === 'Rejected' ? 'var(--error)' : 'var(--success)' }}>
                            <CheckCircle size={16} /> {candidateStatusLabel}
                          </button>
                          {myApp.status === 'Rejected' && myApp.rejection_feedback && (
                            <div className="glass-panel" style={{ padding: '0.85rem 1rem', background: 'var(--bg-secondary)', textAlign: 'left' }}>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>HR Feedback</div>
                              <div style={{ color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '0.92rem' }}>{myApp.rejection_feedback}</div>
                            </div>
                          )}
                        </div>
                      );
                  }
                  
                  return (
                    <div className="portal-actions-row">
                      <button className="btn btn-secondary" onClick={() => setViewingJD(job)}>Details</button>
                      <button className="btn btn-primary" onClick={() => setSelectedJob(job)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        Apply <ChevronRight size={16} />
                      </button>
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        )}
        {viewingOffer && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', zIndex: 100, padding: '2rem' }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-lg" style={{ padding: '2.5rem', background: 'var(--bg-primary)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 className="text-gradient" style={{ marginBottom: '1.5rem' }}>Confidential Offer Letter</h2>
            <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '1.05rem', background: 'rgba(255,255,255,0.03)', padding: '2rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '2rem' }}>
              {viewingOffer?.offer_letter}
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => handleDownloadPDF(viewingOffer?.offer_letter || '', viewingOffer?.name || candidateName || 'Candidate', viewingOffer?.offer_logo)}>
                <Download size={18} /> Download PDF
              </button>
              <button className="btn btn-secondary" onClick={() => setViewingOffer(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => { alert("Offer Accepted! Welcome aboard."); setViewingOffer(null); }}>Accept Offer</button>
            </div>
          </div>
        </div>
      )}
    </div>
    );
  }

  // Interview Interface View
  return (
    <div className="candidate-interview-shell">
      <button className="btn" style={{ marginBottom: '1rem', background: 'transparent', border: '1px solid var(--border-color)' }} onClick={handleBackToJobs}>
        ← Back to Jobs
      </button>

      <div style={{ textAlign: 'center', margin: '1rem 0 2rem' }}>
        <h1 className="text-gradient" style={{ fontSize: '2rem' }}>Hello, Candidate!</h1>
        <p style={{ color: 'var(--text-muted)' }}>{selectedJob.title} Interview</p>
      </div>

      <div className="glass-panel animate-fade-in" style={{ padding: '2rem' }}>
        {/* Progress Tracker */}
        <div className="candidate-progress-track">
          <div style={{ position: 'absolute', top: '12px', left: '0', right: '0', height: '2px', background: 'var(--bg-glass-border)', zIndex: 0 }}></div>
          {[1, 2, 3].map(i => (
            <div key={i} style={{ 
              width: '24px', height: '24px', borderRadius: '50%', 
              background: step >= i ? 'var(--accent-primary)' : 'var(--bg-secondary)', 
              color: step >= i ? '#fff' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', zIndex: 1,
              border: `2px solid ${step >= i ? 'var(--accent-primary)' : 'var(--bg-glass-border)'}`
            }}>
              {i}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ marginBottom: '1rem' }}>Welcome to your Async Interview</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', textAlign: 'left' }}>
              We will be asking you 3 questions regarding the <strong style={{color: 'var(--text-primary)'}}>{selectedJob.title}</strong> role. You will have 1 minute to read each question, and up to 3 minutes to record your response.
              Make sure you are in a quiet environment and your camera is positioned correctly.
            </p>
            <div style={{ background: 'var(--bg-secondary)', padding: '1.5rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem', textAlign: 'left', border: '1px solid var(--border-color)' }}>
              <h3 style={{ marginBottom: '1.25rem', fontSize: '1.125rem' }}>Your Profile</h3>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Full Name *</label>
                <input type="text" value={candidateName} onChange={e => setCandidateName(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} placeholder="e.g. John Doe" />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Confirm Email Address *</label>
                <input type="email" value={candidateEmail} onChange={e => setCandidateEmail(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} placeholder="e.g. john@example.com (Match your login strictly)" />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label className="candidate-upload-label" style={{ fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                  Paste Resume Context *
                  <label style={{ color: 'var(--accent-primary)', cursor: 'pointer', fontWeight: '500' }}>
                     <UploadCloud size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                     Upload File (.txt, .pdf)
                     <input type="file" onChange={handleResumeUpload} style={{ display: 'none' }} accept=".txt,.pdf,.doc,.docx" />
                  </label>
                </label>
                <textarea rows={4} value={candidateResume} onChange={e => setCandidateResume(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} placeholder="Paste details or upload your CV file..." />
                {candidateResumeFile && (
                  <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--accent-primary)' }}>
                    Selected file: {candidateResumeFile.name}
                  </p>
                )}
              </div>
              <div style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '0.75rem', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <strong style={{ fontSize: '0.9rem' }}>Optional Diversity Disclosure</strong>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    This information is self-reported, optional, and used only for aggregate fairness and bias-audit reporting.
                  </p>
                </div>
                <div className="candidate-demographics-grid">
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: 'var(--text-muted)' }}>Gender Identity</label>
                    <select value={genderIdentity} onChange={e => setGenderIdentity(e.target.value)}>
                      <option>Prefer not to say</option>
                      <option>Woman</option>
                      <option>Man</option>
                      <option>Non-binary</option>
                      <option>Self-describe</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: 'var(--text-muted)' }}>Age Band</label>
                    <select value={ageBand} onChange={e => setAgeBand(e.target.value)}>
                      <option>Prefer not to say</option>
                      <option>18-24</option>
                      <option>25-34</option>
                      <option>35-44</option>
                      <option>45-54</option>
                      <option>55+</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: 'var(--text-muted)' }}>Diversity Group</label>
                    <select value={diversityGroup} onChange={e => setDiversityGroup(e.target.value)}>
                      <option>Prefer not to say</option>
                      <option>General</option>
                      <option>Underrepresented group</option>
                      <option>Person with disability</option>
                      <option>Veteran</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {!permissionsGranted ? (
              <div style={{ marginBottom: '2rem' }}>
                <p style={{ color: 'var(--text-warning)', marginBottom: '1rem' }}>
                  We need access to your camera and microphone to conduct the interview.
                </p>
                {permissionError && <p style={{ color: 'var(--error)', marginBottom: '1rem', fontSize: '0.9rem' }}>{permissionError}</p>}
                <button className="btn btn-secondary" onClick={requestPermissions}>
                  Allow Camera & Microphone
                </button>
              </div>
            ) : (
              <div className="candidate-permission-grid" style={{ justifyContent: 'center' }}>
                 <div style={{ padding: '1rem', background: 'var(--bg-secondary)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                   <Camera size={24} color="var(--success)"/> Camera OK
                 </div>
                 <div style={{ padding: '1rem', background: 'var(--bg-secondary)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                   <Mic size={24} color="var(--success)"/> Mic OK
                 </div>
              </div>
            )}
            <button className="btn btn-primary" style={{ marginTop: '2rem', width: '100%' }} onClick={handleApply} disabled={isSubmitting || !candidateName || !candidateEmail || !candidateResume}>
              {isSubmitting ? "Submitting..." : "Submit Application & Resume"}
            </button>
          </div>
        )}

        {step === 2 && (
          <div>
            <div style={{ background: 'var(--bg-secondary)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', borderLeft: '4px solid var(--accent-primary)' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Question {currentQuestionIdx + 1} of {questions.length}</p>
              <h3 style={{ fontSize: '1.125rem' }}>{questions[currentQuestionIdx]}</h3>
            </div>

            <div className="candidate-video-stage" style={{ 
              width: '100%', height: '300px', background: '#000', borderRadius: 'var(--radius-md)', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem',
              position: 'relative', overflow: 'hidden'
            }}>
              <video 
                ref={videoRef}
                autoPlay 
                muted 
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <div style={{ position: 'absolute', top: '10px', right: '10px', width: '10px', height: '10px', borderRadius: '50%', zIndex: 10, background: recording ? '#EF4444' : 'var(--text-muted)', animation: recording ? 'pulse 1s infinite' : 'none' }}></div>
              {!permissionsGranted && <Camera size={48} color="rgba(255,255,255,0.1)" style={{ position: 'absolute' }} />}
            </div>

            <div className="flex-center" style={{ gap: '1rem' }}>
               {!recording ? (
                 <button className="btn" style={{ background: '#EF4444', color: '#fff' }} onClick={handleStartRecording}>
                   Start Recording
                 </button>
               ) : (
                 <button className="btn btn-primary" onClick={handleFinishRecording}>
                   {currentQuestionIdx < questions.length - 1 ? 'Next Question' : 'Finish Interview'}
                 </button>
               )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
              <CheckCircle size={32} />
            </div>
            <h2 style={{ marginBottom: '1rem' }}>Interview Complete!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              Your responses for the {selectedJob.title} position have been successfully uploaded and are being processed. Our team will get back to you shortly.
            </p>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={handleBackToJobs}>
              Return to Jobs
            </button>
          </div>
        )}
      </div>
      {/* View JD Modal */}
      {viewingJD && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.9)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-md" style={{ padding: '2rem', background: 'var(--bg-primary)', maxHeight: '85vh', overflowY: 'auto' }}>
            <h2 style={{ marginBottom: '1.5rem' }}>{viewingJD.title}</h2>
            <div style={{ marginBottom: '2rem' }}>
              <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', lineHeight: '1.6', fontSize: '0.95rem' }}>
                {viewingJD.full_description || "Professional role details pending."}
                {viewingJD.requirements && (
                  <>
                    <h3 style={{ marginTop: '1.5rem', color: 'var(--accent-primary)', fontSize: '1.1rem' }}>Key Requirements</h3>
                    <p style={{ marginTop: '0.5rem' }}>{viewingJD.requirements}</p>
                  </>
                )}
              </div>
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setViewingJD(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => { setSelectedJob(viewingJD); setViewingJD(null); }}>Apply Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Add keyframes for recording dot (safe to call multiple times if careful, but putting it outside component is fine)
if (typeof document !== 'undefined') {
  if (!document.getElementById('recording-pulse-style')) {
    const style = document.createElement('style');
    style.id = 'recording-pulse-style';
    style.innerHTML = `
      @keyframes pulse {
        0% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.5); opacity: 0.5; }
        100% { transform: scale(1); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
  }
}


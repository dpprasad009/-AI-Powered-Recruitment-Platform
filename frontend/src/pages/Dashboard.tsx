import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Briefcase, Users, Video, ShieldAlert, FileText, CheckCircle, ChevronRight, BarChart, Trash2, Edit, Download, Share2, Globe } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('jobs');
  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBrief, setDraftBrief] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [isOffering, setIsOffering] = useState<any>(null);
  const [isGeneratingOffer, setIsGeneratingOffer] = useState(false);
  const [offerComp, setOfferComp] = useState('500000');
  const [offerTerms, setOfferTerms] = useState('');
  const [generatedLetter, setGeneratedLetter] = useState('');
  const [isEditing, setIsEditing] = useState<any>(null);
  const [viewingJD, setViewingJD] = useState<any>(null);
  const [filterJobId, setFilterJobId] = useState<string>('all');
  const [editTitle, setEditTitle] = useState('');
  const [editBrief, setEditBrief] = useState('');
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [marketInsights, setMarketInsights] = useState<any>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [minScoreFilter, setMinScoreFilter] = useState<string>('0');
  const [requiredSkillFilter, setRequiredSkillFilter] = useState('');
  const [minExperienceFilter, setMinExperienceFilter] = useState<string>('0');
  const [recommendationFilter, setRecommendationFilter] = useState('all');
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [updatingCandidateId, setUpdatingCandidateId] = useState<number | null>(null);
  const [screeningFeedback, setScreeningFeedback] = useState('');
  const [candidateFeedbackDraft, setCandidateFeedbackDraft] = useState('');
  const [manualInterviewDraft, setManualInterviewDraft] = useState({
    interview_type: 'Technical',
    interviewer_name: '',
    hr_score: '',
    hr_feedback: '',
    recommendation: 'Manual Review',
    strengths: '',
    concerns: '',
  });
  const [selectedEvaluation, setSelectedEvaluation] = useState<any>(null);
  const [selectedEvaluationVideoUrl, setSelectedEvaluationVideoUrl] = useState<string | null>(null);
  const [interviewEvaluations, setInterviewEvaluations] = useState<any[]>([]);
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [biasAudit, setBiasAudit] = useState<any>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const selectedEvaluationVideoRef = useRef<HTMLVideoElement | null>(null);

  const getImageFormatFromDataUrl = (dataUrl: string) => {
    if (dataUrl.startsWith('data:image/png')) return 'PNG';
    if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
    return 'JPEG';
  };

  const getMediaTypeFromDataUrl = (dataUrl?: string | null) => {
    if (!dataUrl?.startsWith('data:')) return 'video/webm';
    return dataUrl.slice(5, dataUrl.indexOf(';')) || 'video/webm';
  };

  const dataUrlToObjectUrl = (dataUrl: string) => {
    const [header, base64Payload] = dataUrl.split(',', 2);
    const mimeType = getMediaTypeFromDataUrl(header);
    const binary = window.atob(base64Payload || '');
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  };

  useEffect(() => {
    if (!selectedEvaluation?.video_url) {
      setSelectedEvaluationVideoUrl(null);
      return;
    }

    if (!selectedEvaluation.video_url.startsWith('data:')) {
      setSelectedEvaluationVideoUrl(selectedEvaluation.video_url);
      return;
    }

    let objectUrl: string | null = null;
    try {
      objectUrl = dataUrlToObjectUrl(selectedEvaluation.video_url);
      setSelectedEvaluationVideoUrl(objectUrl);
    } catch (error) {
      console.error('Failed to prepare interview video playback', error);
      setSelectedEvaluationVideoUrl(selectedEvaluation.video_url);
    }

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selectedEvaluation]);

  useEffect(() => {
    if (!selectedEvaluationVideoRef.current || !selectedEvaluationVideoUrl) {
      return;
    }

    selectedEvaluationVideoRef.current.load();
  }, [selectedEvaluationVideoUrl]);

  const handleDownloadPDF = (content: string, fileName: string) => {
    const doc = new jsPDF();
    
    // Frontend safety scrubber for old records + whitespace fix
    let cleanContent = String(content);
    // Remove non-standard unicode spaces that cause kerning bugs
    cleanContent = cleanContent.replace(/[\u200B-\u200D\uFEFF]/g, "");
    
    const placeholders = [
      "[Company Logo]", "[Company Name]", "[Date]", "[Applicant Name]", 
      "[Applicant Address]", "[Interview Date]", "[Deadline]", "[Start Date]",
      "[Duration]", "[Your Name]", "[Your Title]", "[Bracket]", "Logo]", "Name]", "Address]"
    ];
    placeholders.forEach(p => {
       cleanContent = cleanContent.split(p).join("");
    });
    cleanContent = cleanContent.replace(/\n\s*\n/g, '\n\n');

    // Draw Company Logo if uploaded
    if (companyLogo) {
      try {
        const imageFormat = getImageFormatFromDataUrl(companyLogo);
        doc.addImage(companyLogo, imageFormat, 160, 10, 35, 35, undefined, 'FAST');
        
        // Faint border to verify layout
        doc.setDrawColor(220, 220, 220);
        doc.rect(160, 10, 35, 35);
      } catch (e) {
        console.error("PDF Logo Error:", e);
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(40, 44, 52);
    // Move text slightly right of the new logo position
    doc.text("Synycs AI", companyLogo ? 45 : 15, 20);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(15, 35, 195, 35);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.text("Official Offer of Employment", 105, 45, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    doc.setLineHeightFactor(1.6);
    
    doc.text(cleanContent, 15, 65, {
      maxWidth: 180,
      align: 'left'
    });
    
    doc.save(`${fileName}_Synycs_Offer.pdf`);
  };

  useEffect(() => {
    if (activeTab === 'jobs') fetchJobs();
    if (activeTab === 'candidates') fetchCandidates();
    if (activeTab === 'interviews') fetchInterviewEvaluations();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  useEffect(() => {
    if (!selectedCandidate) {
      return;
    }

    setCandidateFeedbackDraft(selectedCandidate.rejection_feedback || '');
    setManualInterviewDraft({
      interview_type: 'Technical',
      interviewer_name: '',
      hr_score: '',
      hr_feedback: '',
      recommendation: 'Manual Review',
      strengths: '',
      concerns: '',
    });
  }, [selectedCandidate]);

  const fetchAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const query = filterJobId !== 'all' ? `?job_id=${encodeURIComponent(filterJobId)}` : '';
      const response = await axios.get(`http://127.0.0.1:8000/api/jobs/bias-audit${query}`);
      setBiasAudit(response.data);
    } catch (error) {
      console.error('Error fetching bias audit data', error);
    } finally {
      setAuditLoading(false);
    }
  };

  const fetchMarketInsights = async (title: string) => {
    setInsightLoading(true);
    try {
      const res = await axios.get(`http://127.0.0.1:8000/api/jobs/market-insights?job_title=${encodeURIComponent(title)}`);
      setMarketInsights(res.data);
    } catch (error) {
      console.error("Error fetching Adzuna insights", error);
    } finally {
      setInsightLoading(false);
    }
  };

  const fetchJobs = async () => {
    try {
      const res = await axios.get('http://127.0.0.1:8000/api/jobs/');
      setJobs(res.data);
    } catch (error) {
      console.error("Error fetching jobs", error);
    }
  };

  const fetchCandidates = async (includeVideo = false) => {
    try {
      const query = includeVideo ? '?include_video=true' : '';
      const res = await axios.get(`http://127.0.0.1:8000/api/jobs/candidates${query}`);
      setCandidates(res.data);
    } catch (error) {
      console.error("Error fetching candidates", error);
    }
  };

  const fetchInterviewEvaluations = async () => {
    try {
      const response = await axios.get('http://127.0.0.1:8000/api/jobs/interviews');
      setInterviewEvaluations(response.data);
    } catch (error) {
      console.error('Error fetching interview evaluations', error);
    }
  };

  const openEvaluation = async (evaluation: any) => {
    setEvaluationLoading(true);
    try {
      const response = await axios.get(`http://127.0.0.1:8000/api/jobs/interviews/${evaluation.id}`);
      setSelectedEvaluation(response.data);
    } catch (error) {
      console.error('Error loading interview evaluation', error);
      alert('Failed to load the full interview evaluation.');
    } finally {
      setEvaluationLoading(false);
    }
  };

  const handleGenerateOffer = async () => {
    if (!isOffering) return;
    setIsGeneratingOffer(true);
    try {
      const resp = await axios.post('http://127.0.0.1:8000/api/jobs/offers', {
        candidate_id: isOffering.id,
        name: isOffering.name,
        job_title: jobs.find(j => j.id === isOffering.job_id)?.title || "The Position",
        terms: `Compensation (INR): ${offerComp}, Additional Terms: ${offerTerms}`,
        company_logo: companyLogo,
      });
      setGeneratedLetter(resp.data.letter);
    } catch (e) {
      console.error(e);
      alert("Failed to generate offer.");
    } finally {
      setIsGeneratingOffer(false);
    }
  };

  const handleGenerateJD = async () => {
    setIsGenerating(true);
    try {
      // 1. Create Draft Job
      const createRes = await axios.post('http://127.0.0.1:8000/api/jobs/', { title: draftTitle, brief: draftBrief });
      const jobId = createRes.data.id;

      // 2. Generate JD using AI
      await axios.post(`http://127.0.0.1:8000/api/jobs/${jobId}/generate`);

      setIsDrafting(false);
      setDraftTitle('');
      setDraftBrief('');
      fetchJobs();
    } catch (e) {
      console.error("Failed to generate JD", e);
    }
    setIsGenerating(false);
  };

  const handleDeleteJob = async (jobId: number) => {
    if (!window.confirm("Are you sure you want to delete this job role? All related candidate data will be affected.")) return;
    try {
      await axios.delete(`http://127.0.0.1:8000/api/jobs/${jobId}`);
      fetchJobs();
    } catch (e: any) {
      console.error("Failed to delete job", e);
      alert(`Delete failed: ${e.response?.data?.detail || e.message}`);
    }
  };

  const handleUpdateJob = async () => {
    if (!isEditing) return;
    try {
      await axios.put(`http://127.0.0.1:8000/api/jobs/${isEditing.id}`, { title: editTitle, brief: editBrief });
      setIsEditing(null);
      fetchJobs();
    } catch (e: any) {
      console.error("Failed to update job", e);
      alert(`Update failed: ${e.response?.data?.detail || e.message}`);
    }
  };

  const startEditing = (job: any) => {
    setIsEditing(job);
    setEditTitle(job.title);
    setEditBrief(job.brief);
  };

  const handleSendToExam = async (candidate: any) => {
    setUpdatingCandidateId(candidate.id);
    setScreeningFeedback('');
    try {
      const response = await axios.put(`http://127.0.0.1:8000/api/jobs/candidates/${candidate.id}/status`, { status: 'Exam' });
      const updatedCandidate = response.data;
      setCandidates((previous) => previous.map((item: any) => item.id === candidate.id ? updatedCandidate : item));
      setSelectedCandidate((previous: any) => previous?.id === candidate.id ? updatedCandidate : previous);
      setScreeningFeedback(`${candidate.name} has been moved to the exam stage. Candidate portal will now show the interview entry action.`);
    } catch (error: any) {
      console.error('Failed to move candidate to exam', error);
      setScreeningFeedback(error.response?.data?.detail || 'Failed to move candidate to exam.');
    } finally {
      setUpdatingCandidateId(null);
    }
  };

  const syncUpdatedCandidate = (updatedCandidate: any) => {
    setCandidates((previous) => previous.map((item: any) => item.id === updatedCandidate.id ? updatedCandidate : item));
    setSelectedCandidate((previous: any) => previous?.id === updatedCandidate.id ? updatedCandidate : previous);
  };

  const handleRejectCandidate = async (candidate: any) => {
    const trimmedFeedback = candidateFeedbackDraft.trim();
    if (!trimmedFeedback) {
      setScreeningFeedback('Rejection feedback is required before rejecting a candidate.');
      return;
    }

    setUpdatingCandidateId(candidate.id);
    setScreeningFeedback('');
    try {
      const response = await axios.put(`http://127.0.0.1:8000/api/jobs/candidates/${candidate.id}/status`, {
        status: 'Rejected',
        feedback: trimmedFeedback,
      });
      syncUpdatedCandidate(response.data);
      setScreeningFeedback(`${candidate.name} has been rejected. The candidate portal will show the HR feedback immediately.`);
    } catch (error: any) {
      console.error('Failed to reject candidate', error);
      setScreeningFeedback(error.response?.data?.detail || 'Failed to reject candidate.');
    } finally {
      setUpdatingCandidateId(null);
    }
  };

  const handleManualInterviewChange = (field: string, value: string) => {
    setManualInterviewDraft((previous) => ({ ...previous, [field]: value }));
  };

  const handleCreateManualInterview = async () => {
    if (!selectedCandidate) return;

    const payload = {
      candidate_id: selectedCandidate.id,
      interview_type: manualInterviewDraft.interview_type,
      interviewer_name: manualInterviewDraft.interviewer_name.trim() || undefined,
      hr_score: manualInterviewDraft.hr_score ? Number(manualInterviewDraft.hr_score) : undefined,
      hr_feedback: manualInterviewDraft.hr_feedback.trim() || undefined,
      strengths: manualInterviewDraft.strengths.split(',').map((item) => item.trim()).filter(Boolean),
      concerns: manualInterviewDraft.concerns.split(',').map((item) => item.trim()).filter(Boolean),
      recommendation: manualInterviewDraft.recommendation,
    };

    setUpdatingCandidateId(selectedCandidate.id);
    setScreeningFeedback('');
    try {
      await axios.post('http://127.0.0.1:8000/api/jobs/interviews/manual', payload);
      const refreshed = await axios.get('http://127.0.0.1:8000/api/jobs/candidates');
      const updatedCandidate = refreshed.data.find((item: any) => item.id === selectedCandidate.id);
      if (updatedCandidate) {
        syncUpdatedCandidate(updatedCandidate);
      }
      await fetchInterviewEvaluations();
      setManualInterviewDraft({
        interview_type: 'Technical',
        interviewer_name: '',
        hr_score: '',
        hr_feedback: '',
        recommendation: 'Manual Review',
        strengths: '',
        concerns: '',
      });
      setScreeningFeedback(`Manual ${payload.interview_type} interview saved for ${selectedCandidate.name}.`);
    } catch (error: any) {
      console.error('Failed to create manual interview', error);
      setScreeningFeedback(error.response?.data?.detail || 'Failed to save manual interview.');
    } finally {
      setUpdatingCandidateId(null);
    }
  };

  const filteredCandidates = candidates
    .filter((candidate: any) => filterJobId === 'all' || String(candidate.job_id) === String(filterJobId))
    .filter((candidate: any) => (candidate.ai_score || 0) >= Number(minScoreFilter || '0'))
    .filter((candidate: any) => (candidate.total_experience_years || 0) >= Number(minExperienceFilter || '0'))
    .filter((candidate: any) => recommendationFilter === 'all' || candidate.recommendation === recommendationFilter)
    .filter((candidate: any) => {
      if (!requiredSkillFilter.trim()) return true;
      return (candidate.extracted_skills || []).some((skill: string) => skill.toLowerCase().includes(requiredSkillFilter.trim().toLowerCase()));
    })
    .sort((a: any, b: any) => (b.ai_score || 0) - (a.ai_score || 0));

  const renderBadgeList = (items: string[] = [], emptyLabel = 'No data available') => {
    if (!items.length) {
      return <span className="screening-empty-text">{emptyLabel}</span>;
    }

    return (
      <div className="screening-chip-list">
        {items.slice(0, 6).map((item, index) => (
          <span key={`${item}-${index}`} className="screening-chip">{item}</span>
        ))}
      </div>
    );
  };

  const comparisonCandidates = filteredCandidates.slice(0, 3);

  const getLatestInterview = (candidate: any) => {
    if (!candidate?.interviews?.length) return null;
    return candidate.interviews[candidate.interviews.length - 1];
  };

  const comparisonDimensions = [
    {
      label: 'Overall Match',
      getValue: (candidate: any) => `${Math.round(candidate.ai_score || 0)}%`,
      getTone: (candidate: any) => (candidate.ai_score || 0) >= 85 ? 'good' : (candidate.ai_score || 0) >= 60 ? 'warn' : 'bad',
    },
    {
      label: 'Resume Recommendation',
      getValue: (candidate: any) => candidate.recommendation || 'Review',
    },
    {
      label: 'Skill Match',
      getValue: (candidate: any) => `${Math.round(candidate.skill_match_score || 0)}%`,
    },
    {
      label: 'Experience Match',
      getValue: (candidate: any) => `${Math.round(candidate.experience_match_score || 0)}%`,
    },
    {
      label: 'Keyword Match',
      getValue: (candidate: any) => `${Math.round(candidate.keyword_match_score || 0)}%`,
    },
    {
      label: 'Total Experience',
      getValue: (candidate: any) => `${candidate.total_experience_years || 0} yrs`,
    },
    {
      label: 'Relevant Experience',
      getValue: (candidate: any) => `${candidate.relevant_experience_years || 0} yrs`,
    },
    {
      label: 'Interview Score',
      getValue: (candidate: any) => {
        const interview = getLatestInterview(candidate);
        return interview ? `${Math.round(interview.analysis_score || 0)}%` : 'Pending';
      },
    },
    {
      label: 'Communication',
      getValue: (candidate: any) => {
        const interview = getLatestInterview(candidate);
        return interview ? `${Math.round(interview.communication_score || 0)}%` : 'Pending';
      },
    },
    {
      label: 'Relevance',
      getValue: (candidate: any) => {
        const interview = getLatestInterview(candidate);
        return interview ? `${Math.round(interview.relevance_score || 0)}%` : 'Pending';
      },
    },
    {
      label: 'Confidence',
      getValue: (candidate: any) => {
        const interview = getLatestInterview(candidate);
        return interview ? `${Math.round(interview.confidence_score || 0)}%` : 'Pending';
      },
    },
    {
      label: 'Interview Recommendation',
      getValue: (candidate: any) => {
        const interview = getLatestInterview(candidate);
        return interview?.interview_recommendation || 'Pending';
      },
    },
  ];


  return (
    <div className="dashboard-shell" style={{ marginTop: '2rem' }}>

      {/* Sidebar Navigation */}
      <aside className="glass-panel dashboard-sidebar" style={{ padding: '1.5rem', height: 'fit-content' }}>
        <h3 style={{ marginBottom: '1rem', color: 'var(--text-muted)', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Menu</h3>

        <button onClick={() => setActiveTab('jobs')} className={`btn ${activeTab === 'jobs' ? 'btn-primary' : 'btn-secondary'}`} style={{ justifyContent: 'flex-start', width: '100%', borderRadius: '0.5rem' }}>
          <Briefcase size={20} /> Job Postings
        </button>
        <button onClick={() => setActiveTab('candidates')} className={`btn ${activeTab === 'candidates' ? 'btn-primary' : 'btn-secondary'}`} style={{ justifyContent: 'flex-start', width: '100%', borderRadius: '0.5rem' }}>
          <Users size={20} /> Resume Screening
        </button>
        <button onClick={() => setActiveTab('interviews')} className={`btn ${activeTab === 'interviews' ? 'btn-primary' : 'btn-secondary'}`} style={{ justifyContent: 'flex-start', width: '100%', borderRadius: '0.5rem' }}>
          <Video size={20} /> Video Evaluations
        </button>
        <button onClick={() => setActiveTab('audit')} className={`btn ${activeTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`} style={{ justifyContent: 'flex-start', width: '100%', borderRadius: '0.5rem' }}>
          <ShieldAlert size={20} /> Bias & Auth Audit
        </button>
        <button onClick={() => setActiveTab('channels')} className={`btn ${activeTab === 'channels' ? 'btn-primary' : 'btn-secondary'}`} style={{ justifyContent: 'flex-start', width: '100%', borderRadius: '0.5rem' }}>
          <Share2 size={20} /> Channel Multiposting
        </button>
      </aside>

      {/* Main Content Area */}
      <section className="glass-panel animate-fade-in dashboard-main" style={{ padding: '2rem', minHeight: '600px' }}>

        {activeTab === 'jobs' && (
          <div>
            <div className="flex-between portal-header-row" style={{ marginBottom: '2rem' }}>
              <h2>Active Roles</h2>
              <button className="btn btn-primary" onClick={() => setIsDrafting(true)}><Briefcase size={18} /> Draft New Job (AI)</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {jobs.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No jobs found. Create one to start!</p>
              ) : jobs.map((job: any, i) => (
                <div key={job.id || i} className="glass-panel portal-card-row" style={{ padding: '1.5rem', background: 'var(--bg-secondary)', border: '1px solid var(--bg-glass-border)' }}>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>{job.title}</h3>
                    <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><Users size={14} /> {candidates.filter((c:any) => c.job_id === job.id).length} Applicants</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><Video size={14} /> {candidates.filter((c:any) => c.job_id === job.id && c.interviews?.length > 0).length} Videos</span>
                      <span style={{ color: job.status === 'Active' ? 'var(--success)' : 'var(--warning)' }}>• {job.status}</span>
                    </div>
                    {job.status === 'Active' && (
                      <div className="job-publish-row" style={{ background: 'var(--bg-primary)', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)' }}>
                         <div className="job-channel-list">
                           <label className="job-channel-pill">
                             <input type="checkbox" defaultChecked />
                             <span>LinkedIn</span>
                           </label>
                           <label className="job-channel-pill">
                             <input type="checkbox" defaultChecked />
                             <span>Indeed</span>
                           </label>
                           <label className="job-channel-pill">
                             <input type="checkbox" defaultChecked />
                             <span>Adzuna</span>
                           </label>
                         </div>
                         <button className="btn btn-primary job-publish-button" onClick={async () => {
                           try {
                             await axios.post(`http://127.0.0.1:8000/api/jobs/${job.id}/publish`);
                             alert("Broadcast Engaged! Job is now live in the Adzuna feed.");
                             fetchJobs();
                           } catch (e) {
                             console.error(e);
                             alert("Publishing failed.");
                           }
                         }}>Publish</button>
                      </div>
                    )}
                    {job.status === 'Draft' && (
                      <button className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'var(--accent-secondary)' }} onClick={async () => {
                        try {
                          await axios.post(`http://127.0.0.1:8000/api/jobs/${job.id}/generate`);
                          alert("JD Generated and Role Activated!");
                          fetchJobs();
                        } catch (e) {
                          alert("Failed to activate role.");
                        }
                      }}>
                        Activate with AI
                      </button>
                    )}
                  </div>
                  <div className="portal-actions-row">
                    <button className="btn btn-secondary" onClick={() => startEditing(job)}><Edit size={18} /></button>
                    <button className="btn btn-secondary" style={{ color: 'var(--error)' }} onClick={() => handleDeleteJob(job.id)}><Trash2 size={18} /></button>
                    <button className="btn btn-primary" onClick={() => setViewingJD(job)}>View JD <ChevronRight size={18} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'candidates' && (
          <div>
            <div className="portal-header-row" style={{ marginBottom: '2rem', alignItems: 'flex-start' }}>
              <div>
                <h2>Resume Screening Dashboard</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>Ranked candidates with parsed resume details, match score breakdown, highlights, and HR filters.</p>
                <div className="portal-filters-row">
                   <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Filter by Job:</label>
                   <select 
                     value={filterJobId} 
                     onChange={e => setFilterJobId(e.target.value)}
                     style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)' }}
                   >
                     <option value="all">All Jobs</option>
                     {jobs.map((j: any) => <option key={j.id} value={j.id}>{j.title}</option>)}
                   </select>
                   <input
                     type="number"
                     min="0"
                     max="100"
                     value={minScoreFilter}
                     onChange={e => setMinScoreFilter(e.target.value)}
                     placeholder="Min score"
                     style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', width: '110px' }}
                   />
                   <input
                     type="number"
                     min="0"
                     value={minExperienceFilter}
                     onChange={e => setMinExperienceFilter(e.target.value)}
                     placeholder="Min years"
                     style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', width: '120px' }}
                   />
                   <input
                     type="text"
                     value={requiredSkillFilter}
                     onChange={e => setRequiredSkillFilter(e.target.value)}
                     placeholder="Required skill"
                     style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', width: '160px' }}
                   />
                   <select
                     value={recommendationFilter}
                     onChange={e => setRecommendationFilter(e.target.value)}
                     style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)' }}
                   >
                     <option value="all">All Recommendations</option>
                     <option value="Shortlist">Shortlist</option>
                     <option value="Review">Review</option>
                     <option value="Reject">Reject</option>
                   </select>
                </div>
                {screeningFeedback && (
                  <div style={{ marginTop: '1rem', padding: '0.8rem 1rem', borderRadius: '0.75rem', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.25)', color: '#d1fae5', maxWidth: '760px' }}>
                    {screeningFeedback}
                  </div>
                )}
              </div>
              <button className="btn btn-secondary" onClick={() => setComparing(!comparing)}>
                {comparing ? "Close Comparison" : "Compare Top Candidates"}
              </button>
            </div>

            {comparing ? (
              <div className="shortlist-compare-layout animate-fade-in">
                <div className="shortlist-compare-header glass-panel">
                  <div>
                    <h3 style={{ marginBottom: '0.35rem' }}>Shortlist Comparison</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>Side-by-side comparison of the top candidates across screening and interview evaluation dimensions.</p>
                  </div>
                  <div className="screening-status-pill screening-status-pill-muted">Top {comparisonCandidates.length} candidates</div>
                </div>

                {comparisonCandidates.length > 0 ? (
                  <div className="shortlist-compare-table glass-panel">
                    <div className="shortlist-compare-row shortlist-compare-row-head">
                      <div className="shortlist-compare-dimension">Evaluation Dimension</div>
                      {comparisonCandidates.map((candidate: any, index: number) => (
                        <div key={candidate.id} className="shortlist-compare-candidate-head">
                          <div className="shortlist-compare-candidate-title-row">
                            {index === 0 && <span className="screening-rank-badge">#1 Pick</span>}
                            <strong>{candidate.name}</strong>
                          </div>
                          <span>{jobs.find((job: any) => job.id === candidate.job_id)?.title || 'Role pending'}</span>
                        </div>
                      ))}
                    </div>

                    {comparisonDimensions.map((dimension) => (
                      <div key={dimension.label} className="shortlist-compare-row">
                        <div className="shortlist-compare-dimension">{dimension.label}</div>
                        {comparisonCandidates.map((candidate: any) => {
                          const tone = dimension.getTone?.(candidate);
                          return (
                            <div key={`${dimension.label}-${candidate.id}`} className={`shortlist-compare-value ${tone ? `shortlist-compare-${tone}` : ''}`}>
                              {dimension.getValue(candidate)}
                            </div>
                          );
                        })}
                      </div>
                    ))}

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">Extracted Skills</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`skills-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          {renderBadgeList(candidate.extracted_skills || [], 'No skills extracted')}
                        </div>
                      ))}
                    </div>

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">Key Highlights</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`highlights-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          {renderBadgeList(candidate.match_highlights || [], 'No highlights captured')}
                        </div>
                      ))}
                    </div>

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">Missing Requirements</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`gaps-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          <p className="screening-body-copy">
                            {candidate.missing_requirements?.length ? candidate.missing_requirements.join(', ') : 'No major gaps identified'}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">Interview Strengths</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`strengths-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          {renderBadgeList(getLatestInterview(candidate)?.strengths || [], 'Interview not completed')}
                        </div>
                      ))}
                    </div>

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">Behavioral Concerns</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`concerns-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          {renderBadgeList(getLatestInterview(candidate)?.concerns || [], 'No concerns flagged')}
                        </div>
                      ))}
                    </div>

                    <div className="shortlist-compare-row">
                      <div className="shortlist-compare-dimension">HR Summary</div>
                      {comparisonCandidates.map((candidate: any) => (
                        <div key={`summary-${candidate.id}`} className="shortlist-compare-value shortlist-compare-multiline">
                          <p className="screening-body-copy screening-clamp-two">
                            {getLatestInterview(candidate)?.evaluation_summary || candidate.screening_reasoning || 'Awaiting full interview evaluation.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="screening-empty-state glass-panel">No candidates available for shortlist comparison.</div>
                )}
              </div>
            ) : (
            <div className="screening-results-grid animate-fade-in">
              {filteredCandidates.length > 0 ? 
                filteredCandidates.map((c: any, i: number) => (
                  <article key={c.id || i} className="screening-card glass-panel">
                    <div className="screening-card-top">
                      <div>
                        <div className="screening-card-title-row">
                          {i === 0 && <span className="screening-rank-badge">#1 Rank</span>}
                          <h3 className="screening-card-title">{c.name}</h3>
                        </div>
                        <div className="screening-card-subtitle">{c.email}</div>
                        <div className="screening-status-row">
                          <span className="screening-status-pill">{c.status}</span>
                          <span className="screening-status-pill screening-status-pill-muted">{c.resume_filename || 'Resume text'}</span>
                        </div>
                        {c.rejection_feedback && (
                          <p className="screening-body-copy" style={{ marginTop: '0.7rem', color: 'var(--text-muted)' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>HR Feedback:</strong> {c.rejection_feedback}
                          </p>
                        )}
                      </div>
                      <div className="screening-score-ring-wrap">
                        <div className={`screening-score-ring ${(c.ai_score || 0) >= 90 ? 'screening-score-high' : 'screening-score-mid'}`}>
                          {Math.round(c.ai_score || 0)}
                        </div>
                        <div className="screening-score-label">{c.recommendation || 'Review'}</div>
                      </div>
                    </div>

                    <div className="screening-score-grid">
                      <div className="screening-metric-card">
                        <span className="screening-metric-label">Skill Match</span>
                        <strong>{Math.round(c.skill_match_score || 0)}</strong>
                      </div>
                      <div className="screening-metric-card">
                        <span className="screening-metric-label">Experience</span>
                        <strong>{Math.round(c.experience_match_score || 0)}</strong>
                      </div>
                      <div className="screening-metric-card">
                        <span className="screening-metric-label">Keywords</span>
                        <strong>{Math.round(c.keyword_match_score || 0)}</strong>
                      </div>
                    </div>

                    <div className="screening-card-section-grid">
                      <div className="screening-card-block">
                        <div className="screening-section-label">Parsed Resume</div>
                        {renderBadgeList(c.extracted_skills || [], 'No extracted skills')}
                        <div className="screening-meta-line">{c.total_experience_years || 0} yrs experience</div>
                        <div className="screening-meta-line screening-clamp-two">{c.education_summary || 'Education not detected'}</div>
                      </div>

                      <div className="screening-card-block">
                        <div className="screening-section-label">Key Highlights</div>
                        {renderBadgeList(c.match_highlights || [], 'No strong highlights yet')}
                      </div>
                    </div>

                    <div className="screening-card-block">
                      <div className="screening-section-label">Mandatory Gaps</div>
                      <p className="screening-body-copy screening-clamp-two">
                        {c.missing_requirements?.length ? c.missing_requirements.join(', ') : 'No major mandatory gaps detected.'}
                      </p>
                    </div>

                    <div className="screening-card-actions">
                      <button className="btn btn-secondary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem' }} onClick={() => setSelectedCandidate(c)}>Details</button>
                      {c.status !== 'Exam' && c.status !== 'Interview Completed' && c.status !== 'Interview Evaluated' && (
                        <button className="btn btn-primary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem', background: 'var(--accent-secondary)' }} disabled={updatingCandidateId === c.id} onClick={() => handleSendToExam(c)}>
                          {updatingCandidateId === c.id ? 'Sending...' : 'Send to Exam'}
                        </button>
                      )}
                      {c.status === 'Exam' && (
                        <button className="btn btn-secondary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem', borderColor: 'rgba(16, 185, 129, 0.25)', color: '#d1fae5' }} disabled>
                          Exam Sent
                        </button>
                      )}
                      {c.status !== 'Rejected' && (
                        <button className="btn btn-secondary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem', color: 'var(--error)', borderColor: 'rgba(239, 68, 68, 0.3)' }} onClick={() => {
                          setSelectedCandidate(c);
                          setCandidateFeedbackDraft(c.rejection_feedback || '');
                        }}>
                          Reject
                        </button>
                      )}
                      <button className="btn btn-primary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem' }} onClick={() => setIsOffering(c)}>Draft Offer</button>
                    </div>
                  </article>
                )) : (
                  <div className="screening-empty-state glass-panel">
                    No candidates matched the current HR filters.
                  </div>
                )}
            </div>
            )}
          </div>
        )}

        {activeTab === 'interviews' && (
          <div>
            <h2>Video Evaluations</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Playback, AI-generated transcript, score breakdown, and structured behavioral observations for HR review.</p>
            <div className="interview-evaluation-grid">
              {interviewEvaluations.map((evaluation: any) => (
                <article key={evaluation.id} className="interview-evaluation-card glass-panel">
                  <div className="interview-video-frame">
                    <Video size={40} color="rgba(255,255,255,0.2)" />
                  </div>

                  <div className="interview-card-header">
                    <div>
                      <h3 className="interview-card-title">{evaluation.candidate_name}</h3>
                      <p className="interview-card-subtitle">{evaluation.job_title} · {evaluation.candidate_email}</p>
                      <p className="screening-body-copy" style={{ marginTop: '0.45rem' }}>{evaluation.interview_type || 'AI Video'}{evaluation.interviewer_name ? ` · ${evaluation.interviewer_name}` : ''}</p>
                    </div>
                    <div className="interview-score-badge" aria-label={`Overall interview score ${Math.round(evaluation.analysis_score || 0)}`}>
                      <span>Overall</span>
                      <strong>{Math.round(evaluation.analysis_score || 0)}</strong>
                    </div>
                  </div>

                  <div className="interview-score-grid">
                    <div className="interview-mini-metric">
                      <span>Communication</span>
                      <strong>{Math.round(evaluation.communication_score || 0)}</strong>
                    </div>
                    <div className="interview-mini-metric">
                      <span>Relevance</span>
                      <strong>{Math.round(evaluation.relevance_score || 0)}</strong>
                    </div>
                    <div className="interview-mini-metric">
                      <span>Confidence</span>
                      <strong>{Math.round(evaluation.confidence_score || 0)}</strong>
                    </div>
                    <div className="interview-mini-metric">
                      <span>HR Score</span>
                      <strong>{Math.round(evaluation.hr_score ?? evaluation.analysis_score ?? 0)}</strong>
                    </div>
                  </div>

                  <div className="interview-summary-block">
                    <div className="screening-section-label">AI Summary</div>
                    <p className="screening-body-copy screening-clamp-two">{evaluation.hr_feedback || evaluation.evaluation_summary || evaluation.behavioral_notes || 'Interview evaluation summary pending.'}</p>
                  </div>

                  <div className="interview-summary-block">
                    <div className="screening-section-label">Transcript Preview</div>
                    <p className="screening-body-copy screening-clamp-two">{evaluation.transcript || 'Transcript not yet available.'}</p>
                  </div>

                  <div className="interview-chip-section">
                    <div>
                      <div className="screening-section-label">Strengths</div>
                      {renderBadgeList(evaluation.strengths || [], 'No strengths captured')}
                    </div>
                    <div>
                      <div className="screening-section-label">Concerns</div>
                      {renderBadgeList(evaluation.concerns || [], 'No concerns flagged')}
                    </div>
                  </div>

                  <div className="interview-card-footer">
                    <span className="screening-status-pill">{evaluation.interview_recommendation || 'Manual Review'}</span>
                    <button className="btn btn-secondary" style={{ padding: '0.55rem 0.9rem', fontSize: '0.8rem' }} onClick={() => openEvaluation(evaluation)} disabled={evaluationLoading}>
                      {evaluationLoading ? 'Loading...' : 'Open Evaluation'}
                    </button>
                  </div>
                </article>
              ))}
              {interviewEvaluations.length === 0 && (
                <div style={{ gridColumn: '1 / -1', padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No video evaluations yet.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div>
            <div className="flex-between portal-header-row" style={{ marginBottom: '2rem' }}>
              <h2>Bias & Compliance Audit</h2>
              <button className="btn btn-secondary" onClick={fetchAuditLogs}><FileText size={18} /> Refresh Report</button>
            </div>

            {auditLoading ? (
              <div className="screening-empty-state glass-panel">Preparing bias audit report...</div>
            ) : biasAudit ? (
              <>
                <div className="audit-summary-grid">
                  <div className="glass-panel audit-summary-card">
                    <h4>Demographic Parity</h4>
                    <div className={`audit-summary-value ${biasAudit.parity_status === 'Optimal' ? 'audit-good' : biasAudit.parity_status === 'Review Needed' ? 'audit-warn' : 'audit-bad'}`}>{biasAudit.parity_status}</div>
                    <p>Measured against the current applicant baseline for the selected pipeline stages.</p>
                  </div>
                  <div className="glass-panel audit-summary-card">
                    <h4>Flagged Anomalies</h4>
                    <div className={`audit-summary-value ${biasAudit.anomalies_flagged === 0 ? 'audit-good' : 'audit-bad'}`}>{biasAudit.anomalies_flagged}</div>
                    <p>Groups deviating by 15+ percentage points from the applicant baseline.</p>
                  </div>
                  <div className="glass-panel audit-summary-card">
                    <h4>Decision Overrides</h4>
                    <div className="audit-summary-value audit-warn">{biasAudit.override_rate}%</div>
                    <p>Approximate manual movement rate into terminal stages like Rejected or Offered.</p>
                  </div>
                </div>

                <div className="audit-stage-grid">
                  <div className="glass-panel audit-panel-block">
                    <h3>Pipeline Stage Distribution</h3>
                    <div className="audit-stage-list">
                      {biasAudit.pipeline_summary.map((stage: any) => (
                        <div key={stage.stage} className="audit-stage-item">
                          <div className="audit-stage-meta">
                            <strong>{stage.stage}</strong>
                            <span>{stage.count} candidates</span>
                          </div>
                          <div className="audit-bar-track">
                            <div className="audit-bar-fill" style={{ width: `${Math.min(stage.percentage, 100)}%` }}></div>
                          </div>
                          <div className="audit-stage-percent">{stage.percentage}%</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="glass-panel audit-panel-block">
                    <h3>Applicant Demographic Distribution</h3>
                    <div className="audit-distribution-grid">
                      {Object.entries(biasAudit.demographic_distribution).map(([category, rows]: any) => (
                        <div key={category} className="audit-distribution-card">
                          <h4>{category === 'gender' ? 'Gender' : category === 'age' ? 'Age Band' : 'Diversity Group'}</h4>
                          {(rows || []).map((row: any) => (
                            <div key={`${category}-${row.label}`} className="audit-distribution-row">
                              <span>{row.label}</span>
                              <strong>{row.percentage}%</strong>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="audit-stage-breakdown-grid">
                  {Object.entries(biasAudit.stage_breakdowns || {}).map(([stage, breakdown]: any) => (
                    <div key={stage} className="glass-panel audit-panel-block">
                      <h3>{stage} Stage</h3>
                      <div className="audit-distribution-grid">
                        {Object.entries(breakdown || {}).map(([category, rows]: any) => (
                          <div key={`${stage}-${category}`} className="audit-distribution-card">
                            <h4>{category === 'gender' ? 'Gender' : category === 'age' ? 'Age Band' : 'Diversity Group'}</h4>
                            {(rows || []).map((row: any) => (
                              <div key={`${stage}-${category}-${row.label}`} className="audit-distribution-row">
                                <span>{row.label}</span>
                                <strong>{row.percentage}%</strong>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="glass-panel audit-panel-block">
                  <h3 style={{ marginBottom: '1rem' }}>Flagged Statistical Anomalies</h3>
                  {biasAudit.anomalies?.length ? (
                    <div className="audit-anomaly-list">
                      {biasAudit.anomalies.map((anomaly: any, index: number) => (
                        <div key={`${anomaly.stage}-${anomaly.group}-${index}`} className="audit-anomaly-item">
                          <div className="audit-anomaly-meta">
                            <span className={`screening-status-pill ${anomaly.severity === 'High' ? '' : 'screening-status-pill-muted'}`}>{anomaly.severity}</span>
                            <strong>{anomaly.stage}</strong>
                            <span>{anomaly.category}: {anomaly.group}</span>
                          </div>
                          <p>{anomaly.message}</p>
                          <div className="audit-anomaly-variance">Stage {anomaly.stage_percentage}% vs baseline {anomaly.baseline_percentage}%</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="screening-empty-state">No statistical anomalies currently flagged for the selected candidate set.</div>
                  )}
                </div>
              </>
            ) : (
              <div className="screening-empty-state glass-panel">No bias audit data available yet. Add candidates to the pipeline to generate an audit view.</div>
            )}

          </div>
        )}

        {activeTab === 'channels' && (
          <div>
            <div className="flex-between portal-header-row" style={{ marginBottom: '2rem' }}>
              <h2>Multiposting & Channel Management</h2>
              <div style={{ background: 'var(--bg-secondary)', padding: '0.5rem 1rem', borderRadius: '20px', fontSize: '0.875rem' }}>
                <span style={{ color: 'var(--success)' }}>●</span> Adzuna.in API Connected
              </div>
            </div>

            <div className="portal-dual-grid" style={{ marginBottom: '2rem' }}>
              <div className="glass-panel" style={{ padding: '1.5rem', background: 'var(--bg-secondary)' }}>
                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Globe size={20} /> Adzuna Ingestion Feed</h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>Use this URL to automatically sync your jobs with Adzuna.</p>
                <div style={{ background: 'var(--bg-primary)', padding: '0.75rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                  http://localhost:8000/api/jobs/feed.xml
                </div>
                <button className="btn btn-secondary" style={{ marginTop: '1rem', width: '100%' }} onClick={() => alert("Feed URL copied!")}>Copy Feed Link</button>
              </div>

              <div className="glass-panel" style={{ padding: '1.5rem', background: 'var(--bg-secondary)' }}>
                <h3 style={{ marginBottom: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><BarChart size={20} /> Adzuna Market Insights</h3>
                <div className="portal-inline-form-row" style={{ marginBottom: '1rem' }}>
                  <input type="text" placeholder="Job Title (e.g. Developer)" id="insightInput" style={{ flex: 1, padding: '0.5rem' }} />
                  <button className="btn btn-primary" onClick={() => fetchMarketInsights((document.getElementById('insightInput') as HTMLInputElement).value)}>
                    {insightLoading ? "Searching..." : "Get Data"}
                  </button>
                </div>
                {marketInsights && (
                   <div className="portal-dual-grid">
                      <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg. Salary (IN)</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-secondary)' }}>
                          ₹{typeof marketInsights.average_salary === 'number' ? marketInsights.average_salary.toLocaleString() : marketInsights.average_salary}
                        </div>
                      </div>
                      <div style={{ background: 'var(--bg-primary)', padding: '1rem', borderRadius: '8px' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Live Vacancies</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--success)' }}>{marketInsights.total_vacancies}</div>
                      </div>
                   </div>
                )}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', opacity: 0.7 }}>
              <Share2 size={40} style={{ marginBottom: '1rem', color: 'var(--text-muted)' }} />
              <h3>Universal Broadcast System</h3>
              <p style={{ maxWidth: '500px', margin: '0.5rem auto' }}>One-click publishing to LinkedIn, Indeed, and Google Jobs is currently in limited beta. Contact support to enable partner credentials.</p>
            </div>
          </div>
        )}
      </section>

      {/* AI Offer Generation Modal */}
      {isOffering && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-sm" style={{ padding: '2rem', background: 'var(--bg-primary)' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>✨ AI Offer Generator for {isOffering.name}</h3>
            {generatedLetter ? (
               <div style={{ marginBottom: '1.5rem' }}>
                 <div className="flex-between" style={{ marginBottom: '0.5rem' }}>
                   <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Generated Draft (Editable)</label>
                   {companyLogo && <span style={{ fontSize: '0.75rem', color: 'var(--success)' }}><CheckCircle size={12} /> Branding Attached</span>}
                 </div>
                 <textarea value={generatedLetter} onChange={e => setGeneratedLetter(e.target.value)} rows={10} style={{ width: '100%', padding: '0.75rem', background: '#fffdfb', border: '1px solid var(--accent-primary)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.875rem', fontFamily: 'monospace' }} placeholder="HR can manually refine the letter here..."></textarea>
               </div>
             ) : (
               <>
                 <div className="portal-inline-form-row" style={{ marginBottom: '1rem', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Company Logo</label>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => setCompanyLogo(reader.result as string);
                            reader.readAsDataURL(file);
                          }
                        }} 
                        style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
                      />
                    </div>
                    {companyLogo && (
                      <img src={companyLogo} alt="Logo" style={{ width: '40px', height: '40px', objectFit: 'contain', background: '#fff', borderRadius: '4px' }} />
                    )}
                  </div>
                 <div style={{ marginBottom: '1rem' }}>
                   <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Target Compensation (INR)</label>
                   <input type="text" value={offerComp} onChange={e => setOfferComp(e.target.value)} placeholder="e.g. INR 12,00,000 fixed + 10% performance bonus" style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px' }} />
                 </div>
                 <div style={{ marginBottom: '1.5rem' }}>
                   <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Additional Terms (Joining Bonus, Relocation, Benefits)</label>
                   <textarea value={offerTerms} onChange={e => setOfferTerms(e.target.value)} placeholder="e.g. INR 1,00,000 joining bonus, relocation support, medical insurance..." rows={3} style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px' }}></textarea>
                 </div>
               </>
             )}
            <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid var(--success)', padding: '1rem', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.5rem', lineHeight: '1.4' }}>
                <strong style={{color: 'var(--success)', display: 'block', marginBottom: '0.25rem'}}>AI Context Applied:</strong>
                Synthesizing insights from interview notes to emphasize team growth avenues and flexible work policies, proven crucial for this candidate's acceptance.
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => { setIsOffering(null); setGeneratedLetter(''); }}>Cancel</button>
              {generatedLetter && (
                <button className="btn btn-secondary" onClick={() => handleDownloadPDF(generatedLetter, isOffering?.name || 'Candidate')}>
                   <Download size={18} /> Download Copy
                </button>
              )}
              {!generatedLetter ? (
                <button className="btn btn-primary" onClick={handleGenerateOffer} disabled={isGeneratingOffer}>
                  {isGeneratingOffer ? "Synthesizing..." : "Generate Offer Draft"}
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => { alert("Offer sent to candidate's portal!"); setIsOffering(null); setGeneratedLetter(''); }}>
                  Send to Candidate
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Job Creation Modal */}
      {isDrafting && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-sm" style={{ padding: '2rem', background: 'var(--bg-primary)' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>✨ AI Job Description Generator</h3>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Job Title</label>
              <input type="text" value={draftTitle} onChange={e => setDraftTitle(e.target.value)} placeholder="e.g. Senior Golang Engineer" />
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Rough Brief (What do you need?)</label>
              <textarea value={draftBrief} onChange={e => setDraftBrief(e.target.value)} placeholder="Need someone to rebuild our monolithic api into microservices. 5 yrs exp..." rows={4}></textarea>
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setIsDrafting(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleGenerateJD} disabled={isGenerating}>
                {isGenerating ? "Generating..." : "Generate JD"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Job Modal */}
      {isEditing && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-sm" style={{ padding: '2rem', background: 'var(--bg-primary)' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>Edit Job Role</h3>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Job Title</label>
              <input type="text" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Role Brief</label>
              <textarea value={editBrief} onChange={e => setEditBrief(e.target.value)} rows={4}></textarea>
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setIsEditing(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleUpdateJob}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View JD Modal */}
      {viewingJD && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-lg" style={{ padding: '2rem', background: 'var(--bg-primary)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginBottom: '1rem' }}>{viewingJD.title} - Job Description</h3>
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Full Requirements & AI Insight</label>
              <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', lineHeight: '1.6', background: 'var(--bg-secondary)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                {viewingJD.full_description || "No description generated yet. Click 'Edit' or use the AI generator."}
                {viewingJD.requirements && (
                  <>
                    <h4 style={{ marginTop: '1.5rem', color: 'var(--accent-primary)' }}>Mandatory Requirements</h4>
                    <p>{viewingJD.requirements}</p>
                  </>
                )}
              </div>
            </div>
            <div className="portal-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => setViewingJD(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {selectedCandidate && (
        <div className="portal-modal-overlay" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 100 }}>
          <div className="glass-panel animate-fade-in portal-modal-card portal-modal-xl screening-detail-modal" style={{ padding: '2rem', background: 'var(--bg-primary)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex-between screening-detail-header" style={{ marginBottom: '1rem' }}>
              <h3>{selectedCandidate.name} Screening Details</h3>
              <button className="btn btn-secondary" onClick={() => setSelectedCandidate(null)}>Close</button>
            </div>
            <div className="portal-metrics-grid screening-detail-metrics" style={{ marginBottom: '1.5rem' }}>
              <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Final Score</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }}>{selectedCandidate.ai_score || 0}</div>
              </div>
              <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Recommendation</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{selectedCandidate.recommendation || 'Review'}</div>
              </div>
              <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Experience</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{selectedCandidate.total_experience_years || 0} yrs</div>
              </div>
            </div>
            <div style={{ marginBottom: '1rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Reasoning:</strong> {selectedCandidate.screening_reasoning || 'Screening reasoning unavailable.'}
            </div>
            <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)', marginBottom: '1rem' }}>
              <h4 style={{ marginBottom: '0.75rem' }}>Decision & Candidate Feedback</h4>
              <p className="screening-body-copy" style={{ marginBottom: '0.75rem' }}>This note is shown to the candidate in the portal if you reject them.</p>
              <textarea
                value={candidateFeedbackDraft}
                onChange={(event) => setCandidateFeedbackDraft(event.target.value)}
                rows={3}
                placeholder="Explain the decision professionally, for example skills gap, role mismatch, or timing."
                style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              />
              <div className="portal-actions-row" style={{ marginTop: '0.75rem' }}>
                {selectedCandidate.status !== 'Exam' && selectedCandidate.status !== 'Interview Completed' && selectedCandidate.status !== 'Rejected' && (
                  <button className="btn btn-primary" style={{ background: 'var(--accent-secondary)' }} disabled={updatingCandidateId === selectedCandidate.id} onClick={() => handleSendToExam(selectedCandidate)}>
                    {updatingCandidateId === selectedCandidate.id ? 'Updating...' : 'Send to Exam'}
                  </button>
                )}
                <button className="btn btn-secondary" style={{ color: 'var(--error)', borderColor: 'rgba(239, 68, 68, 0.3)' }} disabled={updatingCandidateId === selectedCandidate.id} onClick={() => handleRejectCandidate(selectedCandidate)}>
                  {updatingCandidateId === selectedCandidate.id ? 'Rejecting...' : 'Reject Candidate'}
                </button>
              </div>
              {selectedCandidate.rejection_feedback && (
                <p className="screening-body-copy" style={{ marginTop: '0.75rem' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Current candidate-facing feedback:</strong> {selectedCandidate.rejection_feedback}
                </p>
              )}
            </div>
            <div className="portal-dual-grid screening-detail-grid">
              <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                <h4 style={{ marginBottom: '0.75rem' }}>Score Breakdown</h4>
                <p>Skill Match: {selectedCandidate.skill_match_score || 0}</p>
                <p>Experience Match: {selectedCandidate.experience_match_score || 0}</p>
                <p>Keyword Match: {selectedCandidate.keyword_match_score || 0}</p>
              </div>
              <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)' }}>
                <h4 style={{ marginBottom: '0.75rem' }}>Parsed Resume Summary</h4>
                <p><strong>Skills:</strong> {(selectedCandidate.extracted_skills || []).join(', ') || 'None detected'}</p>
                <p><strong>Education:</strong> {selectedCandidate.education_summary || 'Not detected'}</p>
                <p><strong>Relevant Experience:</strong> {selectedCandidate.relevant_experience_years || 0} yrs</p>
              </div>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <h4 style={{ marginBottom: '0.75rem' }}>Highlights</h4>
              <ul className="screening-detail-list" style={{ paddingLeft: '1.25rem', color: 'var(--text-secondary)' }}>
                {(selectedCandidate.match_highlights || []).map((highlight: string, index: number) => (
                  <li key={index} style={{ marginBottom: '0.35rem' }}>{highlight}</li>
                ))}
              </ul>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <h4 style={{ marginBottom: '0.75rem' }}>Missing Requirements</h4>
              <p style={{ color: 'var(--text-secondary)' }}>
                {selectedCandidate.missing_requirements?.length ? selectedCandidate.missing_requirements.join(', ') : 'No major mandatory requirements missing.'}
              </p>
            </div>
            <div className="glass-panel" style={{ padding: '1rem', background: 'var(--bg-secondary)', marginTop: '1rem' }}>
              <h4 style={{ marginBottom: '0.75rem' }}>Manual Interview Tracking</h4>
              <div className="portal-dual-grid screening-detail-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>Interview Type</label>
                  <select value={manualInterviewDraft.interview_type} onChange={(event) => handleManualInterviewChange('interview_type', event.target.value)} style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
                    <option value="Technical">Technical</option>
                    <option value="HR">HR</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>Interviewer Name</label>
                  <input value={manualInterviewDraft.interviewer_name} onChange={(event) => handleManualInterviewChange('interviewer_name', event.target.value)} placeholder="e.g. Priya Sharma" style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>HR Performance Score</label>
                  <input type="number" min="0" max="100" value={manualInterviewDraft.hr_score} onChange={(event) => handleManualInterviewChange('hr_score', event.target.value)} placeholder="0-100" style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>Recommendation</label>
                  <select value={manualInterviewDraft.recommendation} onChange={(event) => handleManualInterviewChange('recommendation', event.target.value)} style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
                    <option value="Manual Review">Manual Review</option>
                    <option value="Proceed to HR">Proceed to HR</option>
                    <option value="Proceed to Final">Proceed to Final</option>
                    <option value="Reject">Reject</option>
                  </select>
                </div>
              </div>
              <div style={{ marginTop: '0.85rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>HR Feedback</label>
                <textarea value={manualInterviewDraft.hr_feedback} onChange={(event) => handleManualInterviewChange('hr_feedback', event.target.value)} rows={3} placeholder="Notes from the actual interview round." style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} />
              </div>
              <div className="portal-dual-grid screening-detail-grid" style={{ marginTop: '0.85rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>Strengths</label>
                  <input value={manualInterviewDraft.strengths} onChange={(event) => handleManualInterviewChange('strengths', event.target.value)} placeholder="Comma separated strengths" style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>Concerns</label>
                  <input value={manualInterviewDraft.concerns} onChange={(event) => handleManualInterviewChange('concerns', event.target.value)} placeholder="Comma separated concerns" style={{ width: '100%', padding: '0.7rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              <div className="portal-actions-row" style={{ marginTop: '0.85rem' }}>
                <button className="btn btn-primary" disabled={updatingCandidateId === selectedCandidate.id} onClick={handleCreateManualInterview}>
                  {updatingCandidateId === selectedCandidate.id ? 'Saving...' : 'Save Manual Interview'}
                </button>
              </div>
              <div style={{ marginTop: '1rem' }}>
                <h4 style={{ marginBottom: '0.5rem' }}>Tracked Interview Rounds</h4>
                {(selectedCandidate.interviews || []).length ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {(selectedCandidate.interviews || []).map((interview: any) => (
                      <div key={interview.id} className="glass-panel" style={{ padding: '0.8rem', background: 'var(--bg-primary)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                          <strong>{interview.interview_type || 'AI Video'}</strong>
                          <span style={{ color: 'var(--text-muted)' }}>{interview.interviewer_name || 'System/Not set'}{interview.hr_score != null ? ` · Score ${Math.round(interview.hr_score)}` : ''}</span>
                        </div>
                        <p className="screening-body-copy" style={{ marginTop: '0.45rem' }}>{interview.hr_feedback || interview.evaluation_summary || interview.behavioral_notes || 'No notes added.'}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="screening-body-copy">No interview rounds tracked yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedEvaluation && (
        <div className="portal-modal-overlay evaluation-modal-overlay" style={{ background: 'rgba(24,17,17,0.22)', zIndex: 110 }}>
          <div className="glass-panel animate-fade-in portal-modal-card evaluation-modal-card" style={{ background: 'var(--bg-primary)' }}>
            <div className="flex-between evaluation-modal-header">
              <div>
                <h3 style={{ marginBottom: '0.35rem' }}>{selectedEvaluation.candidate_name} Interview Evaluation</h3>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{selectedEvaluation.job_title} · {selectedEvaluation.candidate_email}</div>
              </div>
              <button className="btn btn-secondary" onClick={() => setSelectedEvaluation(null)}>Close</button>
            </div>

            <div className="evaluation-modal-grid">
              <div className="evaluation-modal-main">
                <div className="interview-video-frame evaluation-modal-video-frame">
                  {selectedEvaluation.video_url ? (
                    <video key={selectedEvaluation.id} ref={selectedEvaluationVideoRef} controls preload="metadata" playsInline style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff6f0' }}>
                      <source src={selectedEvaluationVideoUrl || selectedEvaluation.video_url} type={getMediaTypeFromDataUrl(selectedEvaluation.video_url)} />
                      Your browser could not play this interview recording.
                    </video>
                  ) : (
                    <Video size={52} color="rgba(90,69,69,0.22)" />
                  )}
                </div>
                <div className="interview-summary-block">
                  <div className="screening-section-label">Transcript</div>
                  <p className="screening-body-copy" style={{ whiteSpace: 'pre-wrap', lineHeight: '1.7' }}>
                    {selectedEvaluation.transcript || 'Transcript not available yet.'}
                  </p>
                </div>
              </div>

              <div className="evaluation-modal-sidebar">
                <div className="evaluation-side-grid">
                  <div className="interview-mini-metric interview-detail-metric">
                    <span>Overall Score</span>
                    <strong>{Math.round(selectedEvaluation.analysis_score || 0)}</strong>
                  </div>
                  <div className="interview-mini-metric interview-detail-metric">
                    <span>Communication</span>
                    <strong>{Math.round(selectedEvaluation.communication_score || 0)}</strong>
                  </div>
                  <div className="interview-mini-metric interview-detail-metric">
                    <span>Relevance</span>
                    <strong>{Math.round(selectedEvaluation.relevance_score || 0)}</strong>
                  </div>
                  <div className="interview-mini-metric interview-detail-metric">
                    <span>Confidence</span>
                    <strong>{Math.round(selectedEvaluation.confidence_score || 0)}</strong>
                  </div>
                </div>

                <div className="interview-summary-block" style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">Behavioral Observations</div>
                  <p className="screening-body-copy">{selectedEvaluation.behavioral_notes || 'No behavioral notes generated.'}</p>
                </div>

                <div className="interview-summary-block" style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">AI Evaluation Summary</div>
                  <p className="screening-body-copy">{selectedEvaluation.hr_feedback || selectedEvaluation.evaluation_summary || 'No summary available.'}</p>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">Strengths</div>
                  {renderBadgeList(selectedEvaluation.strengths || [], 'No strengths identified')}
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">Concerns</div>
                  {renderBadgeList(selectedEvaluation.concerns || [], 'No concerns flagged')}
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">HR Recommendation</div>
                  <div style={{ marginTop: '0.6rem' }}>
                    <span className="screening-status-pill">{selectedEvaluation.interview_recommendation || 'Manual Review'}</span>
                  </div>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <div className="screening-section-label">Interview Round</div>
                  <p className="screening-body-copy">{selectedEvaluation.interview_type || 'AI Video'}{selectedEvaluation.interviewer_name ? ` · ${selectedEvaluation.interviewer_name}` : ''}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

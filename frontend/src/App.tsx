import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3, BriefcaseBusiness, ChevronRight, FileText, LayoutDashboard,
  Menu, Moon, Plus, Search, Settings, Sparkles, Upload, UserRound, X,
} from 'lucide-react'
import './App.css'
import { supabase } from './lib/supabase'
import { API_BASE_URL } from './lib/api'

type Profile = {
  full_name: string
  email: string
  phone: string
  location: string
  professional_title: string
  summary: string
  skills: string[]
  experience: Array<{ title: string; company: string; description: string }>
  education: Array<{ degree: string; school: string }>
  projects: Array<{ name: string; description: string; technologies: string }>
  certifications: string[]
  links: Array<{ label: string; url: string }>
}

type ATSResult = {
  overall_score: number
  components: Record<string, number>
  matched_keywords: string[]
  missing_keywords: string[]
  missing_sections: string[]
  improvement_recommendations: string[]
  formatting_warnings: string[]
}

type SavedResume = {
  id: string
  name: string
  template: string
  content: Record<string, unknown>
  target_company: string
  target_job_title: string
  updated_at: string
}

type DashboardAnalytics = {
  total_resumes: number
  average_ats_score: number | null
  target_companies: string[]
  application_status: Record<string, number>
  profile_completion: number
}

const emptyProfile: Profile = {
  full_name: '', email: '', phone: '', location: '', professional_title: '', summary: '',
  skills: [], experience: [], education: [], projects: [], certifications: [], links: [],
}

const API = API_BASE_URL

function App() {
  const [active, setActive] = useState('Overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [dark, setDark] = useState(false)
  const [profile, setProfile] = useState<Profile>(() => {
    const saved = localStorage.getItem('resumecraft-profile')
    return saved ? { ...emptyProfile, ...JSON.parse(saved) } : emptyProfile
  })
  const [jobDescription, setJobDescription] = useState('')
  const [company, setCompany] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('ATS Classic')
  const [ats, setAts] = useState<ATSResult | null>(null)
  const [generated, setGenerated] = useState<Record<string, unknown> | null>(null)
  const [pendingGeneration, setPendingGeneration] = useState(false)
  const [loading, setLoading] = useState(false)
  const [creatingResume, setCreatingResume] = useState(false)
  const [toast, setToast] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authUserId, setAuthUserId] = useState('')
  const [authReady, setAuthReady] = useState(!supabase)
  const [profileReadyOwner, setProfileReadyOwner] = useState('')
  const [profilePersistedOwner, setProfilePersistedOwner] = useState('')
  const [savedResumes, setSavedResumes] = useState<SavedResume[]>([])
  const [analytics, setAnalytics] = useState<DashboardAnalytics>({
    total_resumes: 0, average_ats_score: null, target_companies: [], application_status: {}, profile_completion: 0,
  })
  const notify = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }, [])

  useEffect(() => {
    if (!supabase) {
      return
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        notify(`Could not restore your sign-in session: ${error.message}`)
        setAuthReady(true)
        return
      }
      setAccessToken(data.session?.access_token || '')
      setAuthEmail(data.session?.user.email || '')
      setAuthUserId(data.session?.user.id || '')
      setAuthReady(true)
    }).catch(() => {
      notify('Could not restore your sign-in session. Please sign in again.')
      setAuthReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token || '')
      setAuthEmail(session?.user.email || '')
      setAuthUserId(session?.user.id || '')
      setAuthReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const apiHeaders = (extra: Record<string, string> = {}) => ({
    ...extra,
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  })

  const signIn = async () => {
    if (!supabase) return notify('Configure Supabase to enable account sign-in.')
    const email = window.prompt('Enter your account email')
    if (!email) return
    try {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
      if (error) notify(error.message)
      else notify('Check your email for a sign-in link.')
    } catch {
      notify('Could not start email sign-in. Please check your connection and try again.')
    }
  }

  const signOut = async () => {
    if (supabase) {
      try {
        const { error } = await supabase.auth.signOut()
        if (error) return notify(error.message)
      } catch {
        return notify('Could not sign out. Please try again.')
      }
    }
    setAccessToken('')
    setAuthEmail('')
    setAuthUserId('')
    notify('Signed out.')
  }

  useEffect(() => {
    const ownerKey = authUserId || 'guest'
    if (profileReadyOwner === ownerKey) {
      localStorage.setItem(`resumecraft-profile:${ownerKey}`, JSON.stringify(profile))
    }
  }, [profile, authUserId, profileReadyOwner])

  useEffect(() => {
    let cancelled = false
    const ownerKey = authUserId || 'guest'
    if (!authReady || (import.meta.env.PROD && (!supabase || !API_BASE_URL))) return () => { cancelled = true }
    const localProfile = localStorage.getItem(`resumecraft-profile:${ownerKey}`) ||
      (ownerKey === 'guest' ? localStorage.getItem('resumecraft-profile') : null)
    if (localProfile) {
      try {
        setProfile({ ...emptyProfile, ...JSON.parse(localProfile) })
      } catch {
        notify('Saved browser profile could not be read.')
      }
    } else {
      setProfile(emptyProfile)
    }
    fetch(`${API}/api/profile`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    }).then(async response => {
      if (!response.ok) throw new Error('Profile load failed')
      return response.json()
    }).then(remote => {
      if (cancelled) return
      const restored = { ...remote, ...(remote.data || {}) }
      if (remote.id) setProfile({ ...emptyProfile, ...restored })
      setProfilePersistedOwner(remote.id ? ownerKey : '')
      setProfileReadyOwner(ownerKey)
    }).catch(() => {
      if (!cancelled) {
        setProfilePersistedOwner('')
        setProfileReadyOwner(ownerKey)
        notify('Backend profile is unavailable; your browser copy remains available.')
      }
    })
    return () => { cancelled = true }
  }, [accessToken, authReady, authUserId, notify])

  const refreshWorkspace = useCallback(async () => {
    if (!authReady || (import.meta.env.PROD && (!supabase || !API_BASE_URL))) return
    const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    const [analyticsResponse, resumesResponse] = await Promise.all([
      fetch(`${API}/api/dashboard/analytics`, { headers }),
      fetch(`${API}/api/resumes`, { headers }),
    ])
    if (!analyticsResponse.ok || !resumesResponse.ok) throw new Error('Dashboard data could not be loaded')
    const [dashboardData, resumeData] = await Promise.all([analyticsResponse.json(), resumesResponse.json()])
    setAnalytics(dashboardData)
    setSavedResumes(resumeData)
  }, [accessToken, authReady])

  useEffect(() => {
    void refreshWorkspace().catch(() => notify('Dashboard data could not be loaded from the backend.'))
  }, [refreshWorkspace, notify])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  const completion = useMemo(() => {
    const fields = [profile.full_name, profile.email, profile.professional_title, profile.summary,
      profile.skills.length > 0 ? 'skills' : '', profile.experience.length > 0 ? 'experience' : '',
      profile.education.length > 0 ? 'education' : '', profile.projects.length > 0 ? 'projects' : '']
    return Math.round(fields.filter(Boolean).length / fields.length * 100)
  }, [profile])

  const analyze = async () => {
    if (!jobDescription.trim()) return notify('Enter a job description first.')
    setLoading(true)
    try {
      const resumeText = `${profile.professional_title} ${profile.summary} ${(profile.skills || []).join(' ')} ${
        profile.experience.map(item => `${item.title} ${item.company} ${item.description}`).join(' ')}`
      const response = await fetch(`${API}/api/ats/analyze`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ resume_text: resumeText, job_description: jobDescription }),
      })
      if (!response.ok) throw new Error('Analysis failed')
      const result = await response.json()
      setAts(result)
      setAnalytics(current => ({ ...current, average_ats_score: result.overall_score }))
      void refreshWorkspace().catch(() => notify('Analysis completed, but dashboard statistics could not be refreshed.'))
    } catch {
      notify('Could not run ATS analysis. Check sign-in and API connection.')
    } finally {
      setLoading(false)
    }
  }

  const generate = async () => {
    if (!jobDescription.trim()) return notify('Enter a job description first.')
    setLoading(true)
    try {
      const response = await fetch(`${API}/api/resumes/generate`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ company, job_title: jobTitle, job_description: jobDescription, template: selectedTemplate }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Groq resume generation failed')
      }
      const draft = await response.json()
      setGenerated(draft)
      setPendingGeneration(true)
      notify('Resume draft is ready. Review it before saving.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Resume generation failed.')
    } finally {
      setLoading(false)
    }
  }

  const approveGeneratedResume = async () => {
    if (!generated?.content) return
    setLoading(true)
    try {
      const savedResponse = await fetch(`${API}/api/resumes/approve-generated`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: `${profile.full_name || 'Resume'}${company ? ` - ${company}` : ''}`,
          template: generated.template || selectedTemplate,
          content: generated.content,
          company,
          job_title: jobTitle,
        }),
      })
      if (!savedResponse.ok) {
        const error = await savedResponse.json().catch(() => null)
        throw new Error(error?.detail || 'Approved resume could not be saved')
      }
      const saved = await savedResponse.json()
      setSavedResumes(current => [saved, ...current])
      setAnalytics(current => ({ ...current, total_resumes: current.total_resumes + 1 }))
      setGenerated({ id: saved.id, content: saved.content, template: saved.template })
      setSelectedTemplate(saved.template)
      setPendingGeneration(false)
      setActive('AI Resume Builder')
      void refreshWorkspace().catch(() => notify('Resume saved, but dashboard statistics could not be refreshed.'))
      notify('Approved resume saved.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Resume could not be saved.')
    } finally {
      setLoading(false)
    }
  }

  const createResumeFromProfile = async () => {
    setCreatingResume(true)
    try {
      const response = await fetch(`${API}/api/resumes/from-profile`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: `${profile.full_name || 'Untitled'} Resume`, template: selectedTemplate }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Resume could not be created from your profile.')
      }
      const resume: SavedResume = await response.json()
      setSavedResumes(current => [resume, ...current])
      setAnalytics(current => ({ ...current, total_resumes: current.total_resumes + 1 }))
      setGenerated({ id: resume.id, content: resume.content, template: resume.template })
      setSelectedTemplate(resume.template)
      setPendingGeneration(false)
      setActive('AI Resume Builder')
      void refreshWorkspace().catch(() => notify('Resume created, but dashboard statistics could not be refreshed.'))
      notify('Resume created from your saved profile.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Resume could not be created.')
    } finally {
      setCreatingResume(false)
    }
  }

  const applyTemplate = async (template: string) => {
    const resumeId = typeof generated?.id === 'string' ? generated.id : ''
    if (resumeId) {
      try {
        const response = await fetch(`${API}/api/resumes/${resumeId}`, {
          method: 'PATCH',
          headers: apiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ template }),
        })
        if (!response.ok) {
          const error = await response.json().catch(() => null)
          throw new Error(error?.detail || 'Template could not be applied.')
        }
        const updated = await response.json()
        setGenerated(current => current ? { ...current, template: updated.template } : current)
        setSavedResumes(current => current.map(resume => resume.id === resumeId ? { ...resume, template: updated.template } : resume))
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Template could not be applied.')
        return
      }
    } else {
      setGenerated(current => current ? { ...current, template } : current)
    }
    setSelectedTemplate(template)
    setActive('AI Resume Builder')
  }

  const nav = [
    ['Overview', LayoutDashboard], ['My Profile', UserRound], ['My Resumes', FileText],
    ['AI Resume Builder', Sparkles], ['ATS Scanner', BarChart3], ['Resume Templates', FileText],
    ['Job Search', Search], ['Cover Letters', FileText], ['Job Applications', BriefcaseBusiness],
    ['Settings', Settings],
  ] as const

  if (import.meta.env.PROD && (!supabase || !API_BASE_URL)) {
    return <main className="auth-gate"><section className="card"><h1>Production configuration required</h1>
      <p>Set VITE_API_BASE_URL, VITE_SUPABASE_URL, and VITE_SUPABASE_PUBLISHABLE_KEY in the frontend deployment environment, then redeploy.</p>
    </section></main>
  }
  if (import.meta.env.PROD && !authReady) {
    return <main className="auth-gate"><section className="card"><p>Restoring your account session...</p></section></main>
  }
  if (import.meta.env.PROD && !accessToken) {
    return <main className="auth-gate"><section className="card"><h1>Sign in or create an account</h1>
      <p>Use your email to receive a secure Supabase sign-in link.</p>
      <button className="primary" onClick={() => void signIn()}>Continue with email</button>
    </section></main>
  }

  return (
    <div className="app-shell">
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <button className="icon-button close-menu" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        <button className="brand" onClick={() => setActive('Overview')} aria-label="ResumeCraft overview">
          <span className="brand-mark"><FileText size={19} /></span>
          <span>ResumeCraft <b>AI</b></span>
        </button>
        <nav aria-label="Primary navigation">
          {nav.map(([label, Icon]) => (
            <button key={label} className={active === label ? 'nav-item active' : 'nav-item'}
              onClick={() => { setActive(label); setMenuOpen(false) }}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="completion-ring" style={{ '--completion': `${completion * 3.6}deg` } as React.CSSProperties}>
            <span>{completion}%</span>
          </div>
          <div><strong>Profile</strong><small>{completion}% complete</small></div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="guest-badge"><span /> {authEmail || 'Guest workspace'}</div>
          {supabase && (
            <button className="secondary" onClick={accessToken ? signOut : signIn}>
              {accessToken ? 'Sign out' : 'Sign in'}
            </button>
          )}
          <button className="icon-button" onClick={() => setDark(value => !value)} aria-label="Toggle dark mode"><Moon size={18} /></button>
          <div className="avatar">{profile.full_name ? profile.full_name[0].toUpperCase() : 'G'}</div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {active === 'Overview' && (
              <section className="page">
                <div className="page-heading">
                  <div><p className="eyebrow">Workspace overview</p><h1>Good morning{profile.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</h1></div>
                  <button className="primary" onClick={() => void createResumeFromProfile()} disabled={creatingResume}>
                    <Plus size={17} /> {creatingResume ? 'Creating...' : 'New resume'}
                  </button>
                </div>
                <div className="stats-grid">
                  <Stat label="Saved resumes" value={String(analytics.total_resumes)} detail="Your saved drafts" />
                  <Stat label="Estimated ATS score" value={analytics.average_ats_score !== null ? `${analytics.average_ats_score}%` : ats ? `${ats.overall_score}%` : '—'} detail="Internal compatibility estimate" />
                  <Stat label="Target companies" value={String(analytics.target_companies.length)} detail={analytics.target_companies.slice(0, 2).join(', ') || 'Add a target role'} />
                  <Stat label="Profile completion" value={`${completion}%`} detail="Keep your profile current" />
                </div>
                <div className="content-grid">
                  <div className="card">
                    <CardHeading title="Resume activity" action="View all" onAction={() => setActive('My Resumes')} />
                    {savedResumes.length ? (
                      <div className="quick-actions">
                        {savedResumes.slice(0, 4).map(resume => (
                          <button className="recent-resume" key={resume.id} onClick={() => { setGenerated({ id: resume.id, content: resume.content, template: resume.template }); setSelectedTemplate(resume.template); setPendingGeneration(false); setActive('AI Resume Builder') }}>
                            <FileText size={18} />
                            <span><strong>{resume.name}</strong><small>{resume.target_company || 'No target company'} · {new Date(resume.updated_at).toLocaleDateString()}</small></span>
                          </button>
                        ))}
                      </div>
                    ) : <Empty icon={<FileText />} title="No resumes yet" text="Create a resume from your saved master profile." action="Create resume"
                      onAction={() => void createResumeFromProfile()} />}
                  </div>
                  <div className="card">
                    <CardHeading title="Quick actions" />
                    <div className="quick-actions">
                      <button onClick={() => setActive('My Profile')}><UserRound /><span><strong>Complete profile</strong><small>Add verified experience</small></span><ChevronRight /></button>
                      <button onClick={() => setActive('AI Resume Builder')}><Sparkles /><span><strong>Tailor a resume</strong><small>Match a job description</small></span><ChevronRight /></button>
                      <button onClick={() => setActive('ATS Scanner')}><BarChart3 /><span><strong>Run ATS scan</strong><small>Identify missing keywords</small></span><ChevronRight /></button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {active === 'My Profile' && <ProfilePage
              profile={profile}
              setProfile={setProfile}
              notify={notify}
              accessToken={accessToken}
              persisted={profilePersistedOwner === (authUserId || 'guest')}
              onSaved={() => setProfilePersistedOwner(authUserId || 'guest')}
            />}
            {active === 'My Resumes' && (
              <ResumesPage
                resumes={savedResumes}
                apiHeaders={apiHeaders}
                onDelete={resumeId => {
                  setSavedResumes(current => current.filter(resume => resume.id !== resumeId))
                  setAnalytics(current => ({ ...current, total_resumes: Math.max(0, current.total_resumes - 1) }))
                  void refreshWorkspace().catch(() => notify('Resume deleted, but dashboard statistics could not be refreshed.'))
                }}
                onOpen={resume => { setGenerated({ id: resume.id, content: resume.content, template: resume.template }); setSelectedTemplate(resume.template); setPendingGeneration(false); setActive('AI Resume Builder') }}
                onCreate={resume => { setSavedResumes(current => [resume, ...current]); setAnalytics(current => ({ ...current, total_resumes: current.total_resumes + 1 })); setGenerated({ id: resume.id, content: resume.content, template: resume.template }); setSelectedTemplate(resume.template); setPendingGeneration(false); setActive('AI Resume Builder'); void refreshWorkspace().catch(() => notify('Resume created, but dashboard statistics could not be refreshed.')) }}
                onDuplicate={resume => { setSavedResumes(current => [resume, ...current]); setAnalytics(current => ({ ...current, total_resumes: current.total_resumes + 1 })); void refreshWorkspace().catch(() => notify('Resume duplicated, but dashboard statistics could not be refreshed.')) }}
              />
            )}
            {active === 'AI Resume Builder' && (
              <ResumeBuilder company={company} setCompany={setCompany} jobTitle={jobTitle} setJobTitle={setJobTitle}
                jobDescription={jobDescription} setJobDescription={setJobDescription} generate={generate} loading={loading}
                generated={generated} pendingGeneration={pendingGeneration} approve={approveGeneratedResume}
                profile={profile} selectedTemplate={selectedTemplate} />
            )}
            {active === 'ATS Scanner' && (
              <ATSPage jobDescription={jobDescription} setJobDescription={setJobDescription} analyze={analyze} loading={loading} ats={ats} />
            )}
            {active === 'Resume Templates' && <TemplatesPage selected={selectedTemplate} onSelect={template => void applyTemplate(template)} />}
            {active === 'Job Search' && <JobSearchPage accessToken={accessToken} />}
            {active === 'Cover Letters' && <CoverLettersPage accessToken={accessToken} savedResumes={savedResumes} />}
            {active === 'Job Applications' && <ApplicationsPage accessToken={accessToken} />}
            {active === 'Settings' && <SettingsPage dark={dark} setDark={setDark} accessToken={accessToken} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
    </div>
  )
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="stat card"><p>{label}</p><strong>{value}</strong><small>{detail}</small></div>
}

function CardHeading({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return <div className="card-heading"><h2>{title}</h2>{action && <button onClick={onAction}>{action}</button>}</div>
}

function Empty({ icon, title, text, action, onAction }: { icon: React.ReactNode; title: string; text: string; action: string; onAction: () => void }) {
  return <div className="empty"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p><button className="secondary" onClick={onAction}>{action}</button></div>
}

function ProfilePage({ profile, setProfile, notify, accessToken, persisted, onSaved }: {
  profile: Profile
  setProfile: (profile: Profile) => void
  notify: (message: string) => void
  accessToken: string
  persisted: boolean
  onSaved: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [parsedProfile, setParsedProfile] = useState<Profile | null>(null)
  const [importing, setImporting] = useState(false)
  const [editing, setEditing] = useState(false)
  const update = (key: keyof Profile, value: Profile[keyof Profile]) => setProfile({ ...profile, [key]: value })
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const { skills, experience, education, projects, certifications, ...fields } = profile
      const response = await fetch(`${API}/api/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ ...fields, data: { skills, experience, education, projects, certifications } }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Profile save failed')
      }
      const saved = await response.json()
      const restored = { ...emptyProfile, ...saved, ...(saved.data || {}) }
      setProfile(restored)
      onSaved()
      setEditing(false)
      notify('Profile saved successfully.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Profile could not be saved.')
    } finally {
      setSaving(false)
    }
  }
  const upload = async (event: FormEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    try {
      const response = await fetch(`${API}/api/resumes/parse`, {
        method: 'POST',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        body: form,
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Resume parsing failed')
      }
      const parsed = await response.json()
      setProfile({ ...profile, ...parsed.profile, skills: parsed.profile.skills || profile.skills })
      setParsedProfile({ ...emptyProfile, ...parsed.profile, skills: parsed.profile.skills || [] })
      notify('Resume parsed. Review the extracted information before saving.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Resume could not be parsed.')
    } finally {
      event.currentTarget.value = ''
    }
  }
  const importParsed = async () => {
    if (!parsedProfile) return
    setImporting(true)
    try {
      const response = await fetch(`${API}/api/resumes/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          name: `${parsedProfile.full_name || 'Imported'} Resume`,
          template: 'ATS Classic',
          profile: parsedProfile,
        }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Imported resume could not be saved.')
      }
      notify('Resume imported and persisted.')
      setParsedProfile(null)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Imported resume could not be saved.')
    } finally {
      setImporting(false)
    }
  }
  if (persisted && !editing) {
    return (
      <section className="page">
        <div className="page-heading">
          <div><p className="eyebrow">Reusable profile</p><h1>My Profile</h1></div>
          <button className="primary" onClick={() => setEditing(true)}>Edit profile</button>
        </div>
        <div className="card profile-overview">
          <h2>{profile.full_name || 'Professional profile'}</h2>
          <p>{[profile.professional_title, profile.email, profile.phone, profile.location].filter(Boolean).join(' · ')}</p>
          {profile.summary && <section><h3>Professional summary</h3><p>{profile.summary}</p></section>}
          {profile.skills.length > 0 && <section><h3>Skills</h3><p>{profile.skills.join(' · ')}</p></section>}
          {profile.experience.length > 0 && <section><h3>Experience and internships</h3>{profile.experience.map((item, index) =>
            <article key={`${item.company}-${item.title}-${index}`}><strong>{[item.title, item.company].filter(Boolean).join(' · ')}</strong><p>{item.description}</p></article>)}</section>}
          {profile.education.length > 0 && <section><h3>Education</h3>{profile.education.map((item, index) =>
            <p key={`${item.school}-${item.degree}-${index}`}>{[item.degree, item.school].filter(Boolean).join(' · ')}</p>)}</section>}
          {profile.projects.length > 0 && <section><h3>Projects</h3>{profile.projects.map((item, index) =>
            <article key={`${item.name}-${index}`}><strong>{item.name}</strong><p>{item.description}</p>{item.technologies && <small>{item.technologies}</small>}</article>)}</section>}
          {profile.certifications.length > 0 && <section><h3>Certifications</h3><p>{profile.certifications.join(' · ')}</p></section>}
          {profile.links.length > 0 && <section><h3>Professional links</h3>{profile.links.map((item, index) =>
            <p key={`${item.url}-${index}`}>{/^https?:\/\//i.test(item.url)
              ? <a href={item.url} target="_blank" rel="noreferrer">{item.label || item.url}</a>
              : item.label || item.url}</p>)}</section>}
        </div>
      </section>
    )
  }
  return (
    <section className="page">
      <div className="page-heading"><div><p className="eyebrow">Reusable profile</p><h1>My Profile</h1></div>
        <label className="secondary upload-button"><Upload size={17} /> Upload resume
          <input type="file" accept=".pdf,.docx,.txt" onChange={event => void upload(event)} />
        </label></div>
      <form className="profile-grid" onSubmit={event => void submit(event)}>
        <div className="card form-card">
          <h2>Personal details</h2>
          <div className="form-grid">
            <label>Full name<input value={profile.full_name} onChange={e => update('full_name', e.target.value)} placeholder="Ada Lovelace" /></label>
            <label>Professional title<input value={profile.professional_title} onChange={e => update('professional_title', e.target.value)} placeholder="Software Engineer" /></label>
            <label>Email<input type="email" value={profile.email} onChange={e => update('email', e.target.value)} placeholder="ada@example.com" /></label>
            <label>Phone<input value={profile.phone} onChange={e => update('phone', e.target.value)} placeholder="+1 555 010 2026" /></label>
            <label className="full">Location<input value={profile.location} onChange={e => update('location', e.target.value)} placeholder="London, UK" /></label>
            <label className="full">Professional summary<textarea value={profile.summary} onChange={e => update('summary', e.target.value)} placeholder="A concise, verified summary of your experience." /></label>
            <label className="full">Technical skills<textarea value={profile.skills.join(', ')} onChange={e => update('skills', e.target.value.split(',').map(skill => skill.trim()).filter(Boolean))} placeholder="Python, React, SQL" /></label>
          </div>
          <ObjectListEditor
            title="Experience and internships"
            items={profile.experience}
            fields={[{ key: 'title', label: 'Role' }, { key: 'company', label: 'Organization' }, { key: 'description', label: 'Details' }]}
            createItem={() => ({ title: '', company: '', description: '' })}
            onChange={experience => update('experience', experience)}
          />
          <ObjectListEditor
            title="Education"
            items={profile.education}
            fields={[{ key: 'degree', label: 'Degree or program' }, { key: 'school', label: 'School' }]}
            createItem={() => ({ degree: '', school: '' })}
            onChange={education => update('education', education)}
          />
          <ObjectListEditor
            title="Projects"
            items={profile.projects}
            fields={[{ key: 'name', label: 'Project' }, { key: 'description', label: 'Details' }, { key: 'technologies', label: 'Technologies' }]}
            createItem={() => ({ name: '', description: '', technologies: '' })}
            onChange={projects => update('projects', projects)}
          />
          <label className="full">Certifications<textarea value={profile.certifications.join(', ')} onChange={e => update('certifications', e.target.value.split(',').map(item => item.trim()).filter(Boolean))} placeholder="Certification name, issuing body" /></label>
          <ObjectListEditor
            title="Professional links"
            items={profile.links}
            fields={[{ key: 'label', label: 'Link name' }, { key: 'url', label: 'URL' }]}
            createItem={() => ({ label: '', url: '' })}
            onChange={links => update('links', links)}
          />
          <div className="resume-actions">
            <button className="primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save profile'}</button>
            {parsedProfile && <button className="secondary" type="button" onClick={() => void importParsed()} disabled={importing}>
              {importing ? 'Importing...' : 'Import extracted resume'}
            </button>}
          </div>
        </div>
      </form>
    </section>
  )
}

function ObjectListEditor<T extends Record<string, string>>({
  title,
  items,
  fields,
  createItem,
  onChange,
}: {
  title: string
  items: T[]
  fields: Array<{ key: keyof T; label: string }>
  createItem: () => T
  onChange: (items: T[]) => void
}) {
  return (
    <section className="profile-list-editor">
      <h2>{title}</h2>
      {items.map((item, index) => (
        <div className="profile-list-item" key={index}>
          {fields.map(field => (
            <label key={String(field.key)}>{field.label}
              <input
                value={item[field.key]}
                onChange={event => onChange(items.map((entry, itemIndex) =>
                  itemIndex === index ? { ...entry, [field.key]: event.target.value } : entry))}
              />
            </label>
          ))}
          <button className="secondary" type="button" onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}>
            Remove
          </button>
        </div>
      ))}
      <button className="secondary" type="button" onClick={() => onChange([...items, createItem()])}>Add {title.toLowerCase()}</button>
    </section>
  )
}

function ResumeBuilder({ company, setCompany, jobTitle, setJobTitle, jobDescription, setJobDescription, generate, loading, generated, pendingGeneration, approve, profile, selectedTemplate }: {
  company: string; setCompany: (value: string) => void; jobTitle: string; setJobTitle: (value: string) => void;
  jobDescription: string
  setJobDescription: (value: string) => void
  generate: () => void
  loading: boolean
  generated: Record<string, unknown> | null
  pendingGeneration: boolean
  approve: () => void
  profile: Profile
  selectedTemplate: string
}) {
  const content = generated?.content ? generated.content as Profile : profile
  const templateClass = `template-${selectedTemplate.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
  const templateOrder: Record<string, string[]> = {
    'ATS Classic': ['summary', 'skills', 'experience', 'education', 'projects', 'certifications', 'links'],
    'Modern Professional': ['summary', 'experience', 'skills', 'projects', 'education', 'certifications', 'links'],
    'Harvard Minimal': ['summary', 'education', 'experience', 'projects', 'skills', 'certifications', 'links'],
    'Software Engineer': ['skills', 'projects', 'experience', 'education', 'summary', 'certifications', 'links'],
    'AI/ML Engineer': ['summary', 'skills', 'projects', 'experience', 'education', 'certifications', 'links'],
    'Elegant Lavender': ['summary', 'experience', 'education', 'projects', 'skills', 'certifications', 'links'],
  }
  const sections: Record<string, React.ReactNode> = {
    summary: content.summary && <><h2>Summary</h2><p>{content.summary}</p></>,
    skills: content.skills?.length > 0 && <><h2>Skills</h2><p>{content.skills.join(' · ')}</p></>,
    experience: content.experience?.length > 0 && <><h2>Experience</h2>{content.experience.map((item, index) =>
      <div key={`${item.company}-${item.title}-${index}`}><strong>{item.title}{item.company ? ` · ${item.company}` : ''}</strong><p>{item.description}</p></div>)}</>,
    education: content.education?.length > 0 && <><h2>Education</h2>{content.education.map((item, index) =>
      <p key={`${item.degree}-${item.school}-${index}`}>{[item.degree, item.school].filter(Boolean).join(' · ')}</p>)}</>,
    projects: content.projects?.length > 0 && <><h2>Projects</h2>{content.projects.map((item, index) =>
      <div key={`${item.name}-${index}`}><strong>{item.name}</strong><p>{item.description}</p>{item.technologies && <small>{item.technologies}</small>}</div>)}</>,
    certifications: content.certifications?.length > 0 && <><h2>Certifications</h2><ul>{content.certifications.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></>,
    links: content.links?.length > 0 && <><h2>Professional Links</h2><ul>{content.links.map((item, index) =>
      <li key={`${item.url}-${index}`}>{item.label ? `${item.label}: ` : ''}{item.url}</li>)}</ul></>,
  }
  const hasContent = Boolean(content.full_name || content.professional_title || content.summary ||
    content.skills?.length || content.experience?.length || content.education?.length || content.projects?.length)

  return (
    <section className="page">
      <div className="page-heading"><div><p className="eyebrow">{generated ? 'Resume draft' : 'Tailored resume'}</p><h1>{generated?.id ? 'Resume Editor' : 'AI Resume Builder'}</h1></div></div>
      <div className="builder-grid">
        <div className="card builder-form">
          <h2>Target role</h2>
          <label>Company<input value={company} onChange={e => setCompany(e.target.value)} placeholder="Acme Inc." /></label>
          <label>Job title<input value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="Software Engineer" /></label>
          <label>Job description<textarea className="job-text" value={jobDescription} onChange={e => setJobDescription(e.target.value)} placeholder="Paste the complete job description..." /></label>
          <button className="primary wide" onClick={generate} disabled={loading}><Sparkles size={17} /> {loading ? 'Generating...' : 'Generate draft preview'}</button>
          <p className="privacy-note">Generation sends your saved master profile and job description to Groq. Nothing is saved until you approve the preview.</p>
        </div>
        <div className="resume-preview">
          {hasContent ? (
            <div className={`paper resume-paper ${templateClass}`} data-template={selectedTemplate}>
              <h1>{content.full_name}</h1>
              <p>{content.professional_title}</p>
              <p>{[content.email, content.phone, content.location].filter(Boolean).join(' · ')}</p>
              {(templateOrder[selectedTemplate] || templateOrder['ATS Classic']).map(section => <div key={section}>{sections[section]}</div>)}
            </div>
          ) : (
            <div className={`paper placeholder resume-paper ${templateClass}`} data-template={selectedTemplate}>
              <FileText /><h2>Resume preview</h2><p>Add profile details or open a saved resume to preview this template.</p>
            </div>
          )}
          {pendingGeneration && generated && (
            <div className="card">
              <p>Review the draft before saving it to your resumes.</p>
              <button className="primary wide" onClick={approve} disabled={loading}>
                {loading ? 'Saving approved resume...' : 'Approve and save resume'}
              </button>
              {Array.isArray(generated.matched_requirements) && generated.matched_requirements.length > 0 &&
                <p className="recommendation">Matched profile skills: {generated.matched_requirements.join(', ')}</p>}
              {Array.isArray(generated.missing_requirements) && generated.missing_requirements.length > 0 &&
                <p className="recommendation">Not listed in your profile: {generated.missing_requirements.join(', ')}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function ResumesPage({ resumes, apiHeaders, onDelete, onOpen, onCreate, onDuplicate }: {
  resumes: SavedResume[]
  apiHeaders: (extra?: Record<string, string>) => Record<string, string>
  onDelete: (resumeId: string) => void
  onOpen: (resume: SavedResume) => void
  onCreate: (resume: SavedResume) => void
  onDuplicate: (resume: SavedResume) => void
}) {
  const [message, setMessage] = useState('')
  const download = async (resume: SavedResume, format: string) => {
    try {
      const response = await fetch(`${API}/api/resumes/${resume.id}/export?format=${format}`, {
        method: 'POST',
        headers: apiHeaders(),
      })
      if (!response.ok) throw new Error('Export failed')
      const url = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${resume.name.replace(/[^a-z0-9_-]+/gi, '_')}.${format}`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch {
      setMessage('Export failed. Check the backend connection and try again.')
    }
  }
  const remove = async (resume: SavedResume) => {
    if (!window.confirm(`Delete "${resume.name}"?`)) return
    try {
      const response = await fetch(`${API}/api/resumes/${resume.id}`, { method: 'DELETE', headers: apiHeaders() })
      if (!response.ok) throw new Error('Delete failed')
      onDelete(resume.id)
    } catch {
      setMessage('Resume could not be deleted.')
    }
  }
  const create = async () => {
    try {
      const response = await fetch(`${API}/api/resumes/from-profile`, {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: 'Master Profile Resume', template: 'ATS Classic' }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Resume could not be created.')
      }
      onCreate(await response.json())
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Resume could not be created.')
    }
  }
  const duplicate = async (resume: SavedResume) => {
    try {
      const response = await fetch(`${API}/api/resumes/${resume.id}/duplicate`, {
        method: 'POST',
        headers: apiHeaders(),
      })
      if (!response.ok) throw new Error('Resume could not be duplicated.')
      onDuplicate(await response.json())
    } catch {
      setMessage('Resume could not be duplicated.')
    }
  }
  return (
    <section className="page">
      <div className="page-heading"><div><p className="eyebrow">Saved work</p><h1>My Resumes</h1></div>
        <button className="primary" onClick={() => void create()}><Plus size={17} /> Create resume</button></div>
      {message && <p className="recommendation">{message}</p>}
      {resumes.length ? <div className="application-list">{resumes.map(resume => (
        <div className="card application-row" key={resume.id}>
          <button className="resume-open" onClick={() => onOpen(resume)}>
            <strong>{resume.name}</strong><p>{resume.target_job_title || 'No target role'} · {resume.target_company || 'No company'} · Updated {new Date(resume.updated_at).toLocaleDateString()}</p>
          </button>
          <div className="resume-actions">
            <button className="secondary" onClick={() => void download(resume, 'pdf')}>PDF</button>
            <button className="secondary" onClick={() => void download(resume, 'docx')}>DOCX</button>
            <button className="secondary" onClick={() => void duplicate(resume)}>Duplicate</button>
            <button className="secondary" onClick={() => void remove(resume)}>Delete</button>
          </div>
        </div>
      ))}</div> : <div className="card"><Empty icon={<FileText />} title="No saved resumes" text="Create a resume from your saved master profile." action="Create resume" onAction={() => void create()} /></div>}
    </section>
  )
}

function ATSPage({ jobDescription, setJobDescription, analyze, loading, ats }: {
  jobDescription: string; setJobDescription: (value: string) => void; analyze: () => void; loading: boolean; ats: ATSResult | null
}) {
  return (
    <section className="page">
      <div className="page-heading"><div><p className="eyebrow">Compatibility estimate</p><h1>ATS Scanner</h1></div></div>
      <div className="ats-grid">
        <div className="card">
          <h2>Target job description</h2>
          <textarea className="job-text" value={jobDescription} onChange={e => setJobDescription(e.target.value)} placeholder="Paste the job description..." />
          <button className="primary" onClick={analyze} disabled={loading}>{loading ? 'Analyzing...' : 'Analyze compatibility'}</button>
        </div>
        <div className="card">
          {ats ? (
            <>
              <div className="score-row"><div className="score-ring"><span>{ats.overall_score}</span><small>/100</small></div><div><h2>Internal estimate</h2><p>Not an official employer ATS score.</p></div></div>
              <h3>Matched keywords</h3><div className="chips">{ats.matched_keywords.slice(0, 12).map(word => <span className="chip success" key={word}>{word}</span>)}</div>
              <h3>Missing keywords</h3><div className="chips">{ats.missing_keywords.slice(0, 12).map(word => <span className="chip missing" key={word}>{word}</span>)}</div>
              {ats.improvement_recommendations.map(item => <p className="recommendation" key={item}>{item}</p>)}
            </>
          ) : <Empty icon={<BarChart3 />} title="Ready for analysis" text="Enter a job description to calculate a transparent compatibility estimate." action="Paste description"
            onAction={() => document.querySelector<HTMLTextAreaElement>('.job-text')?.focus()} />}
        </div>
      </div>
    </section>
  )
}

function TemplatesPage({ selected, onSelect }: { selected: string; onSelect: (template: string) => void }) {
  const templates = ['ATS Classic', 'Modern Professional', 'Harvard Minimal', 'Software Engineer', 'AI/ML Engineer', 'Elegant Lavender']
  return <section className="page"><div className="page-heading"><div><p className="eyebrow">Resume layouts</p><h1>Resume Templates</h1></div></div>
    <div className="template-grid">{templates.map((name, index) => <button className={selected === name ? 'template-card selected' : 'template-card'} key={name} onClick={() => onSelect(name)} aria-pressed={selected === name}><div className={`template-paper style-${index}`}><span /><b /><i /><i /><i /></div><strong>{name}</strong><small>{selected === name ? 'Selected for your next resume' : index === 0 ? 'Recommended for ATS' : 'Professional layout'}</small></button>)}</div>
  </section>
}

type JobResult = {
  job_id: string
  title: string
  company: string
  location: string
  employment_type: string
  remote: boolean
  experience_requirements: string
  description: string
  salary: unknown
  posting_date: string
  application_url: string
  provider: string
  data: Record<string, unknown>
}

function JobSearchPage({ accessToken }: { accessToken: string }) {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('')
  const [remote, setRemote] = useState(false)
  const [employmentType, setEmploymentType] = useState('')
  const [jobs, setJobs] = useState<JobResult[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}

  const search = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const params = new URLSearchParams({ query, location, remote: String(remote), employment_type: employmentType })
      const response = await fetch(`${API}/api/jobs/search?${params}`, { headers })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Job search failed')
      }
      const result = await response.json()
      setJobs(result.jobs || [])
      if (!result.jobs?.length) setMessage('No live listings were returned by the configured provider.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Job search failed.')
    } finally {
      setLoading(false)
    }
  }

  const saveJob = async (job: JobResult) => {
    try {
      const response = await fetch(`${API}/api/jobs/saved`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_id: job.job_id, title: job.title, company: job.company, location: job.location,
          description: job.description, application_url: job.application_url, provider: job.provider, data: job.data,
        }),
      })
      if (!response.ok) throw new Error('Job could not be saved.')
      setMessage('Job saved.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Job could not be saved.')
    }
  }

  return <section className="page">
    <div className="page-heading"><div><p className="eyebrow">Live listings</p><h1>Job Search</h1></div></div>
    <form className="card application-form" onSubmit={search}>
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Job title or keywords" />
      <input value={location} onChange={event => setLocation(event.target.value)} placeholder="Location" />
      <select aria-label="Employment type" value={employmentType} onChange={event => setEmploymentType(event.target.value)}>
        <option value="">Any employment type</option><option value="full-time">Full-time</option>
        <option value="part-time">Part-time</option><option value="internship">Internship</option>
      </select>
      <label className="toggle-row compact"><span>Remote only</span><input type="checkbox" checked={remote} onChange={event => setRemote(event.target.checked)} /></label>
      <button className="primary" type="submit" disabled={loading}>{loading ? 'Searching...' : 'Search jobs'}</button>
    </form>
    {message && <p className="recommendation">{message}</p>}
    {jobs.length > 0 && <div className="application-list">{jobs.map(job => <article className="card application-row" key={job.job_id}>
      <div><strong>{job.title}</strong><p>{job.company} · {job.location}</p><small>{job.employment_type || 'Employment type not specified'} · {job.provider}</small></div>
      <div className="resume-actions">
        {job.application_url && <button className="secondary" onClick={() => window.open(job.application_url, '_blank', 'noopener,noreferrer')}>Apply</button>}
        <button className="secondary" onClick={() => void saveJob(job)}>Save</button>
      </div>
    </article>)}</div>}
  </section>
}

type CoverLetterRecord = {
  id: string
  resume_id: string | null
  company: string
  job_title: string
  content: string
  updated_at?: string
}

function CoverLettersPage({ accessToken, savedResumes }: { accessToken: string; savedResumes: SavedResume[] }) {
  const [resumeId, setResumeId] = useState('')
  const [company, setCompany] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [content, setContent] = useState('')
  const [letters, setLetters] = useState<CoverLetterRecord[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}

  useEffect(() => {
    fetch(`${API}/api/cover-letters`, { headers }).then(async response => {
      if (response.ok) setLetters(await response.json())
    }).catch(() => setMessage('Saved cover letters could not be loaded.'))
  }, [accessToken])

  const generate = async () => {
    if (!jobDescription.trim()) return setMessage('Enter a job description.')
    setLoading(true)
    setMessage('')
    try {
      const selected = savedResumes.find(resume => resume.id === resumeId)
      const profile = selected?.content || {}
      const response = await fetch(`${API}/api/cover-letters/generate`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, company, job_title: jobTitle, job_description: jobDescription }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || 'Cover letter generation failed')
      }
      const result = await response.json()
      setContent(result.content)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cover letter generation failed.')
    } finally {
      setLoading(false)
    }
  }

  const save = async () => {
    if (!content.trim()) return setMessage('Generate or enter cover letter content first.')
    try {
      const response = await fetch(`${API}/api/cover-letters`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_id: resumeId || null, company, job_title: jobTitle, job_description: jobDescription, content }),
      })
      if (!response.ok) throw new Error('Cover letter could not be saved.')
      const saved = await response.json()
      setLetters(current => [saved, ...current])
      setMessage('Cover letter saved.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cover letter could not be saved.')
    }
  }

  const download = (letter: CoverLetterRecord) => {
    const blob = new Blob([letter.content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${letter.company || 'Cover-letter'}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return <section className="page">
    <div className="page-heading"><div><p className="eyebrow">Personalized writing</p><h1>Cover Letters</h1></div></div>
    <div className="builder-grid">
      <div className="card builder-form">
        <label>Resume<select value={resumeId} onChange={event => setResumeId(event.target.value)}><option value="">Use profile data</option>{savedResumes.map(resume => <option value={resume.id} key={resume.id}>{resume.name}</option>)}</select></label>
        <label>Company<input value={company} onChange={event => setCompany(event.target.value)} /></label>
        <label>Job title<input value={jobTitle} onChange={event => setJobTitle(event.target.value)} /></label>
        <label>Job description<textarea className="job-text" value={jobDescription} onChange={event => setJobDescription(event.target.value)} /></label>
        <button className="primary wide" onClick={generate} disabled={loading}>{loading ? 'Generating...' : 'Generate cover letter'}</button>
      </div>
      <div className="card builder-form">
        <h2>Editable letter</h2>
        <textarea className="job-text" value={content} onChange={event => setContent(event.target.value)} placeholder="Generated content will appear here." />
        <button className="primary wide" onClick={() => void save()}>Save cover letter</button>
      </div>
    </div>
    {message && <p className="recommendation">{message}</p>}
    {letters.length > 0 && <div className="application-list">{letters.map(letter => <div className="card application-row" key={letter.id}>
      <div><strong>{letter.job_title || 'Untitled cover letter'}</strong><p>{letter.company}</p></div>
      <button className="secondary" onClick={() => download(letter)}>Download TXT</button>
    </div>)}</div>}
  </section>
}

function ApplicationsPage({ accessToken }: { accessToken: string }) {
  const [items, setItems] = useState<Array<{ id: string; company: string; job_title: string; status: string }>>([])
  const [company, setCompany] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  useEffect(() => {
    const requestHeaders: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    fetch(`${API}/api/applications`, { headers: requestHeaders }).then(async response => {
      if (!response.ok) throw new Error('Application load failed')
      setItems(await response.json())
    }).catch(() => setMessage('Could not load applications from the backend.'))
  }, [accessToken])
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!company || !title) return
    try {
      const response = await fetch(`${API}/api/applications`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ company, job_title: title }),
      })
      if (!response.ok) throw new Error('Application create failed')
      const created = await response.json()
      setItems(current => [...current, created])
      setCompany(''); setTitle('')
    } catch {
      setMessage('Application could not be saved.')
    }
  }
  const updateStatus = async (id: string, status: string) => {
    try {
      const response = await fetch(`${API}/api/applications/${id}`, {
        method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      })
      if (!response.ok) throw new Error('Status update failed')
      setItems(current => current.map(item => item.id === id ? { ...item, status } : item))
    } catch { setMessage('Application status could not be updated.') }
  }
  const remove = async (id: string) => {
    try {
      const response = await fetch(`${API}/api/applications/${id}`, { method: 'DELETE', headers })
      if (!response.ok) throw new Error('Application delete failed')
      setItems(current => current.filter(item => item.id !== id))
    } catch { setMessage('Application could not be deleted.') }
  }
  return <section className="page"><div className="page-heading"><div><p className="eyebrow">Application pipeline</p><h1>Job Applications</h1></div></div>
    {message && <p className="recommendation">{message}</p>}
    <form className="application-form card" onSubmit={add}><input value={company} onChange={e => setCompany(e.target.value)} placeholder="Company" /><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Job title" /><button className="primary" type="submit"><Plus size={16} /> Add application</button></form>
    {items.length ? <div className="application-list">{items.map(item => <div className="card application-row" key={item.id}><div><strong>{item.job_title}</strong><p>{item.company}</p></div><select aria-label={`Status for ${item.company}`} className="status-select" value={item.status} onChange={event => void updateStatus(item.id, event.target.value)}>{['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'].map(status => <option key={status}>{status}</option>)}</select><button className="secondary" onClick={() => void remove(item.id)}>Delete</button></div>)}</div> :
      <div className="card"><Empty icon={<BriefcaseBusiness />} title="No applications tracked" text="Add a role to start organizing your pipeline." action="Add application" onAction={() => document.querySelector<HTMLInputElement>('.application-form input')?.focus()} /></div>}
  </section>
}

function SettingsPage({ dark, setDark, accessToken }: {
  dark: boolean
  setDark: (value: boolean) => void
  accessToken: string
}) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}

  useEffect(() => {
    let cancelled = false
    fetch(`${API}/api/settings`, { headers }).then(async response => {
      if (!response.ok) throw new Error('Settings could not be loaded from the backend.')
      return response.json()
    }).then(settings => {
      if (!cancelled && typeof settings.dark_mode === 'boolean') setDark(settings.dark_mode)
    }).catch(error => {
      if (!cancelled) setMessage(error instanceof Error ? error.message : 'Settings could not be loaded.')
    })
    return () => { cancelled = true }
  }, [accessToken, setDark])

  const saveDarkMode = async (value: boolean) => {
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch(`${API}/api/settings`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { dark_mode: value } }),
      })
      if (!response.ok) throw new Error('Appearance preference could not be saved.')
      const result = await response.json()
      setDark(Boolean(result.data.dark_mode))
      setMessage('Appearance preference saved.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Appearance preference could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="page"><div className="page-heading"><div><p className="eyebrow">Preferences</p><h1>Settings</h1></div></div>
    <div className="card settings-card"><h2>Appearance</h2><label className="toggle-row"><span><strong>Dark mode</strong><small>Use a darker interface</small></span><input type="checkbox" checked={dark} disabled={saving} onChange={e => void saveDarkMode(e.target.checked)} /></label>
      {message && <p className="recommendation">{message}</p>}</div>
  </section>
}

export default App

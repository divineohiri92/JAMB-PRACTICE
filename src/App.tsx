import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronDown, Cloud, CloudOff, Download, HardDriveDownload, Moon, Settings2, Sparkles, Sun, Wifi, WifiOff } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { AuthDialog } from './components/AuthDialog'
import { Onboarding, type ProfileDraft } from './components/Onboarding'
import { Sidebar, type Page } from './components/Sidebar'
import { StudyDownloads } from './components/StudyDownloads'
const Dashboard = lazy(() => import('./components/Dashboard').then((module) => ({ default: module.Dashboard })))
const Learn = lazy(() => import('./components/Learn').then((module) => ({ default: module.Learn })))
const Syllabus = lazy(() => import('./components/Syllabus').then((module) => ({ default: module.Syllabus })))
const Practice = lazy(() => import('./components/Practice').then((module) => ({ default: module.Practice })))
const Progress = lazy(() => import('./components/Progress').then((module) => ({ default: module.Progress })))
const Tutor = lazy(() => import('./components/Tutor').then((module) => ({ default: module.Tutor })))
const ContentStudio = lazy(() => import('./components/ContentStudio').then((module) => ({ default: module.ContentStudio })))
import { lessons as starterLessons, questions as starterQuestions, starterTopics } from './data/learning'
import { getTopicMastery, makeStudyPlan } from './lib/progression'
import { cacheLesson, getLocalProfile, migrateGuestData } from './lib/offline'
import { loadAttempts, loadCompletedLessonIds, loadLearningContent, loadStudentProfile, saveLessonCompletion, saveStudentProfile, saveStudyPlan, storeAttempt, syncOfflineAttempts, syncOfflineLessonCompletions, insertQuestions, invokeTutor, upsertLesson, upsertQuestion, upsertTopic } from './lib/dataService'
import { supabase, supabaseConfigured } from './lib/supabase'
import { resolveThemePreference, THEME_STORAGE_KEY, type Theme } from './lib/theme'
import type { Attempt, Lesson, Question, StudentProfile, Topic, TutorReply } from './types'
import './styles.css'
import './syllabus.css'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const pageTitles: Record<Page, string> = { home: 'Your study desk', syllabus: 'JAMB syllabus', learn: 'Learn a topic', practice: 'CBT practice', progress: 'Your progress', tutor: 'Study buddy', content: 'Content studio' }

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(!supabaseConfigured)
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSyncPending, setProfileSyncPending] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => {
    let savedTheme: string | null = null
    try { savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) } catch { /* Storage can be unavailable in private browsing. */ }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    return resolveThemePreference(savedTheme, prefersDark)
  })
  const [page, setPage] = useState<Page>('home')
  const [questions, setQuestions] = useState<Question[]>(starterQuestions)
  const [lessons, setLessons] = useState<Lesson[]>(starterLessons)
  const [topics, setTopics] = useState<Topic[]>(starterTopics)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([])
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [practiceSubjectId, setPracticeSubjectId] = useState<string | null>(null)
  const [practiceTopicId, setPracticeTopicId] = useState<string | null>(null)
  const [contentOrigin, setContentOrigin] = useState<'starter' | 'supabase' | 'offline'>('starter')
  const [isAdmin, setIsAdmin] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [downloadsOpen, setDownloadsOpen] = useState(false)
  const [editProfile, setEditProfile] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [notice, setNotice] = useState('')
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)

  const ownerId = profile?.id ?? user?.id ?? 'guest'
  const profileReady = Boolean(profile && (user ? profile.id === user.id : profile.id === 'guest'))
  const mastery = useMemo(() => getTopicMastery(attempts, questions), [attempts, questions])
  const plan = useMemo(() => profile ? makeStudyPlan(profile, attempts, questions, lessons) : [], [profile, attempts, questions, lessons])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (themeColor) themeColor.content = theme === 'dark' ? '#111a1e' : '#102b45'
  }, [theme])

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    let alive = true
    supabase.auth.getSession().then(({ data }) => { if (alive) { setUser(data.session?.user ?? null); setAuthReady(true) } }).catch(() => { if (alive) setAuthReady(true) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false
    setProfileLoading(true)
    async function hydrateProfile() {
      let nextProfile: StudentProfile | null = null
      let needsCloudSync = false
      try {
        if (user && supabase) {
          nextProfile = await loadStudentProfile(supabase, user)
          await migrateGuestData(user.id).catch(() => undefined)
          if (!nextProfile) {
            const localUserProfile = await getLocalProfile(user.id).catch(() => undefined)
            const guestProfile = localUserProfile ?? await getLocalProfile('guest').catch(() => undefined)
            if (guestProfile) {
              nextProfile = { ...guestProfile, id: user.id, displayName: guestProfile.displayName || String(user.user_metadata?.name ?? '') }
              try { await saveStudentProfile(nextProfile, supabase) }
              catch {
                needsCloudSync = true
                setNotice('Your profile is saved on this device. Cloud sync needs a moment to reconnect.')
              }
            }
          }
        } else {
          nextProfile = await getLocalProfile('guest').catch(() => undefined) ?? null
        }
      } catch {
        if (user) await migrateGuestData(user.id).catch(() => undefined)
        const storedProfile = await getLocalProfile(user?.id ?? 'guest').catch(() => undefined)
          ?? (user ? await getLocalProfile('guest').catch(() => undefined) : undefined)
        nextProfile = storedProfile ?? null
        if (user && nextProfile) { nextProfile = { ...nextProfile, id: user.id }; needsCloudSync = true }
      }
      if (!cancelled) {
        setProfile(nextProfile)
        setProfileLoading(false)
        setProfileSyncPending(needsCloudSync)
      }
    }
    void hydrateProfile()
    return () => { cancelled = true }
  }, [authReady, user])

  useEffect(() => {
    if (!profileSyncPending || !user || !supabase || !online || !profileReady || !profile) return
    let cancelled = false
    void saveStudentProfile(profile, supabase).then(() => {
      if (!cancelled) setProfileSyncPending(false)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [profileSyncPending, user?.id, online, profileReady, profile])

  useEffect(() => {
    if (!profileReady || !profile) return
    let cancelled = false
    async function hydrateLearningData() {
      try {
        const [content, savedAttempts, completed] = await Promise.all([
          loadLearningContent(profile!.id, profile!.subjects, isAdmin),
          loadAttempts(user ? supabase : null, profile!.id),
          loadCompletedLessonIds(user ? supabase : null, profile!.id),
        ])
        if (cancelled) return
        setQuestions(content.questions); setLessons(content.lessons); setTopics(content.topics); setContentOrigin(content.origin)
        setAttempts(savedAttempts); setCompletedLessonIds(completed)
        if (user && supabase && navigator.onLine) {
          const result = await syncOfflineAttempts(supabase, profile!.id).catch(() => ({ synced: 0, pending: 0 }))
          await syncOfflineLessonCompletions(supabase, profile!.id).catch(() => ({ synced: 0, pending: 0 }))
          if (!cancelled && result.synced > 0) {
            const refreshed = await loadAttempts(supabase, profile!.id)
            setAttempts(refreshed)
          }
        }
      } catch {
        if (!cancelled) { setQuestions(starterQuestions); setLessons(starterLessons); setTopics(starterTopics); setContentOrigin('starter') }
      }
    }
    void hydrateLearningData()
    return () => { cancelled = true }
  }, [profileReady, profile?.id, profile?.subjects.join('|'), user?.id, online, isAdmin])

  useEffect(() => {
    if (!user || !supabase) { setIsAdmin(false); return }
    let cancelled = false
    setIsAdmin(false)
    supabase.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (!cancelled) setIsAdmin(data?.role === 'admin')
    }, () => { if (!cancelled) setIsAdmin(false) })
    return () => { cancelled = true }
  }, [user?.id])

  useEffect(() => {
    const updateNetwork = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateNetwork); window.addEventListener('offline', updateNetwork)
    const installListener = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent) }
    window.addEventListener('beforeinstallprompt', installListener)
    return () => { window.removeEventListener('online', updateNetwork); window.removeEventListener('offline', updateNetwork); window.removeEventListener('beforeinstallprompt', installListener) }
  }, [])

  useEffect(() => {
    if (!profileReady || !profile || plan.length === 0 || !online) return
    void saveStudyPlan(user ? supabase : null, profile.id, plan).catch(() => undefined)
  }, [profileReady, profile?.id, user?.id, plan, online])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 5200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const saveProfile = useCallback(async (draft: ProfileDraft) => {
    const updated: StudentProfile = { ...draft, id: user?.id ?? 'guest', updatedAt: new Date().toISOString() }
    setSavingProfile(true)
    try {
      await saveStudentProfile(updated, user && supabase ? supabase : null)
      setProfileSyncPending(false)
      setProfile(updated); setEditProfile(false); setPage('home')
      if (user) setNotice('Your profile and study plan are saved to your account.')
    } catch {
      setProfileSyncPending(Boolean(user))
      setProfile(updated); setEditProfile(false); setPage('home')
      setNotice('Saved on this device. Cloud sync is temporarily unavailable; your offline progress is safe here.')
    } finally { setSavingProfile(false) }
  }, [user])

  const updateExamYear = useCallback(async (examYear: number) => {
    if (!profile || !Number.isInteger(examYear) || examYear < 2026 || examYear > 2100) return
    const updated: StudentProfile = { ...profile, examYear, updatedAt: new Date().toISOString() }
    setProfile(updated)
    try {
      await saveStudentProfile(updated, user && supabase ? supabase : null)
      setProfileSyncPending(false)
      setNotice(`Your study plan is now set for JAMB ${examYear}.`)
    } catch {
      setProfileSyncPending(Boolean(user))
      setNotice(`JAMB ${examYear} is saved on this device. Cloud sync will retry when available.`)
    }
  }, [profile, user])

  const startPractice = useCallback((subjectId?: string, topicId?: string) => {
    setPracticeSubjectId(subjectId ?? null); setPracticeTopicId(topicId ?? null); setPage('practice')
  }, [])
  const openLesson = useCallback((lessonId?: string) => { setSelectedLessonId(lessonId ?? null); setPage('learn') }, [])

  async function submitAttempt(question: Question, selectedOption: number) {
    const currentProfile = profile
    if (!currentProfile) return
    const attempt: Attempt = {
      id: crypto.randomUUID(), ownerId: currentProfile.id, questionId: question.id,
      subjectId: question.subjectId, topicId: question.topicId, selectedOption,
      isCorrect: selectedOption === question.correctOption, answeredAt: new Date().toISOString(),
    }
    setAttempts((current) => [attempt, ...current])
    try {
      await storeAttempt(attempt)
      if (user && supabase && navigator.onLine) {
        const synced = await syncOfflineAttempts(supabase, currentProfile.id)
        if (synced.pending === 0 && synced.synced > 0) setNotice('Your practice progress is synced.')
      }
    } catch { setNotice('This answer could not be saved locally. Check your device storage before continuing.') }
  }

  async function completeLesson(lessonId: string) {
    if (!completedLessonIds.includes(lessonId)) setCompletedLessonIds((current) => [...current, lessonId])
    await saveLessonCompletion(user && supabase ? supabase : null, ownerId, lessonId).catch(() => setNotice('Lesson marked on this device. It will sync when cloud access is available.'))
  }

  async function importQuestionBatch(items: Question[], filename: string) {
    const result = await insertQuestions(user && supabase ? supabase : null, ownerId, items, filename)
    setQuestions((current) => [...items, ...current.filter((question) => !items.some((item) => item.id === question.id))])
    return result
  }

  async function createQuestion(question: Question) {
    await insertQuestions(user && supabase ? supabase : null, ownerId, [question], 'manual-question-entry')
    setQuestions((current) => [question, ...current.filter((item) => item.id !== question.id)])
  }

  async function updateQuestion(question: Question) {
    await upsertQuestion(user && supabase ? supabase : null, ownerId, question)
    setQuestions((current) => current.map((item) => item.id === question.id ? question : item))
  }

  async function saveLesson(lesson: Lesson) {
    await upsertLesson(user && supabase ? supabase : null, ownerId, lesson)
    setLessons((current) => [lesson, ...current.filter((item) => item.id !== lesson.id)])
  }

  async function saveTopic(topic: Topic) {
    await upsertTopic(user && supabase ? supabase : null, ownerId, topic)
    setTopics((current) => [topic, ...current.filter((item) => item.id !== topic.id)])
  }

  async function askTutor(payload: { question: string; subjectId?: string; topicId?: string; lessonId?: string }): Promise<TutorReply> {
    if (!supabase || !user) throw new Error('Tutor service needs a signed-in Supabase account.')
    const data = await invokeTutor(supabase, payload)
    if (!data || typeof data.answer !== 'string' || !Array.isArray(data.steps)) throw new Error('The tutor returned an incomplete response.')
    return {
      answer: data.answer.slice(0, 5000), steps: data.steps.filter((step: unknown) => typeof step === 'string').slice(0, 6).map((step: string) => step.slice(0, 700)),
      checkQuestion: typeof data.checkQuestion === 'string' ? data.checkQuestion.slice(0, 500) : 'Can you explain the key idea in your own words?',
      sources: Array.isArray(data.sources) ? data.sources.filter((source: unknown) => typeof source === 'string').slice(0, 4) : [],
      mode: data.mode === 'gemini' ? 'gemini' : 'fallback',
    }
  }

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  function toggleTheme() {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    try { window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme) } catch { /* Keep the selected theme for this session if storage is blocked. */ }
  }

  if (!authReady || profileLoading) return <div className="app-loading"><div className="loading-mark"><BookOpen size={22} /></div><span>Preparing your study desk…</span></div>
  if (!profile || editProfile) return <Onboarding initial={profile} onSave={saveProfile} saving={savingProfile} isDark={theme === 'dark'} onToggleTheme={toggleTheme} onCancel={editProfile && profile ? () => setEditProfile(false) : undefined} />

  const displayName = profile.displayName || (user?.user_metadata?.name as string | undefined) || 'Student'
  const isLocalAuthor = !supabaseConfigured

  return <div className="app-shell">
    <Sidebar page={page} onNavigate={(nextPage) => { setPage(nextPage); if (nextPage !== 'learn') setSelectedLessonId(null) }} name={displayName} course={profile.course} online={online} isAdmin={isAdmin || isLocalAuthor} onAuth={() => setAuthOpen(true)} onProfile={() => setEditProfile(true)} onSignOut={() => { void supabase?.auth.signOut() }} isSignedIn={Boolean(user)} mobileOpen={mobileMenuOpen} setMobileOpen={setMobileMenuOpen} />
    <main className="app-main">
      <header className="app-header"><div className="header-context"><span className="header-context-dot"/><span>{pageTitles[page]}</span><span className="header-context-divider">/</span><span className="header-context-soft">{profile.course}</span></div><div className="header-actions"><span className={`sync-status ${online ? 'connected' : 'disconnected'}`}>{online ? <><Cloud size={14} /> {user ? 'Cloud ready' : 'Local mode'}</> : <><CloudOff size={14} /> Offline</>}</span><button className="header-icon-button" onClick={() => setDownloadsOpen(true)} title="Offline downloads" aria-label="Open offline downloads"><HardDriveDownload size={17} /></button><button className="header-icon-button theme-toggle-button" onClick={toggleTheme} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-pressed={theme === 'dark'}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>{installPrompt && <button className="install-app-button" onClick={() => void installApp()}><Download size={14} /> Install</button>}<button className="header-user-button" onClick={() => setEditProfile(true)}><span className="header-avatar">{displayName.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span>{displayName}</span><ChevronDown size={14} /></button></div></header>
      {notice && <div className="app-notice"><Sparkles size={15} /><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      <div className="main-page-content">
        <Suspense fallback={<div className="screen-loading"><span className="thinking-pulse" />Loading this part of your study desk…</div>}>
        {page === 'home' && <Dashboard profile={profile} attempts={attempts} mastery={mastery} plan={plan} lessons={lessons} online={online} onPractice={startPractice} onLearn={openLesson} onTutor={() => setPage('tutor')} onDownload={() => setDownloadsOpen(true)} />}
        {page === 'syllabus' && <Syllabus profile={profile} lessons={lessons} questions={questions} onExamYearChange={updateExamYear} onPractice={startPractice} onLearn={openLesson} />}
        {page === 'learn' && <Learn lessons={lessons} questions={questions} profile={profile} selectedLessonId={selectedLessonId} onSelectLesson={setSelectedLessonId} onPractice={(subjectId, topicId) => startPractice(subjectId, topicId)} onDownload={(lesson) => { void cacheLesson(ownerId, lesson).then(() => setNotice('Lesson saved for offline study.')).catch(() => setNotice('Could not save that lesson. Check device storage.')) }} onComplete={(lessonId) => void completeLesson(lessonId)} completedLessonIds={completedLessonIds} />}
        {page === 'practice' && <Practice key={`${practiceSubjectId ?? 'all'}:${practiceTopicId ?? 'any'}`} questions={questions} profile={profile} initialSubjectId={practiceSubjectId} initialTopicId={practiceTopicId} onAttempt={(question, selected) => void submitAttempt(question, selected)} onFinish={() => { if (user && supabase && navigator.onLine) void syncOfflineAttempts(supabase, profile.id) }} onProgress={() => setPage('progress')} />}
        {page === 'progress' && <Progress profile={profile} attempts={attempts} mastery={mastery} onPractice={startPractice} onLearn={(lessonId) => openLesson(lessonId)} />}
        {page === 'tutor' && <Tutor profile={profile} lessons={lessons} online={online} backendConfigured={supabaseConfigured} signedIn={Boolean(user)} onAsk={askTutor} />}
        {page === 'content' && <ContentStudio questions={questions} lessons={lessons} topics={topics} isAdmin={isAdmin} cloudEnabled={supabaseConfigured} onImport={importQuestionBatch} onCreate={createQuestion} onUpdate={updateQuestion} onSaveLesson={saveLesson} onSaveTopic={saveTopic} />}
        </Suspense>
      </div>
      <footer className="app-footer"><span>JAMB 350+ <i>·</i> Study with a plan</span><span>{contentOrigin === 'supabase' ? <><Wifi size={13} /> Shared content bank</> : contentOrigin === 'offline' ? <><WifiOff size={13} /> Downloaded content</> : <><BookOpen size={13} /> Starter content pack</>}</span><button onClick={() => setEditProfile(true)}><Settings2 size={13} /> Preferences</button><button onClick={() => setAuthOpen(true)}>{user ? 'Account' : 'Save progress to cloud'}</button></footer>
    </main>
    {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} signedIn={Boolean(user)} />}
    <StudyDownloads open={downloadsOpen} online={online} profile={profile} lessons={lessons} questions={questions} onClose={() => setDownloadsOpen(false)} />
  </div>
}

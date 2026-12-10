import { useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine, BookOpen, Check, CheckCircle2, Clock3, Download, HardDriveDownload, ListChecks, RefreshCw, WifiOff, X } from 'lucide-react'
import { syllabusCatalog } from '../data/syllabus'
import { subjects } from '../data/learning'
import { cacheLesson, cacheQuestionSet, getCachedQuestionSets, getCompletedLessons, getDownloadedLessons, getLocalAttempts, getSavedAnswers, getSyllabusProgress } from '../lib/offline'
import type { Lesson, Question, StudentProfile } from '../types'

interface Props {
  open: boolean
  online: boolean
  profile: StudentProfile
  lessons: Lesson[]
  questions: Question[]
  onClose: () => void
}

function formatSavedTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Saved on this device'
  return `Last refreshed ${new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(date)}`
}

function summarizeSelectedProgress(
  profile: StudentProfile,
  lessons: Lesson[],
  attempts: Awaited<ReturnType<typeof getLocalAttempts>>,
  completedLessonIds: string[],
  coveredAreaIds: string[],
) {
  const selectedSubjects = new Set(profile.subjects)
  const selectedAttempts = attempts.filter((attempt) => selectedSubjects.has(attempt.subjectId))
  const selectedLessonIds = new Set(lessons.filter((lesson) => selectedSubjects.has(lesson.subjectId)).map((lesson) => lesson.id))
  const completed = new Set(completedLessonIds)
  const selectedSyllabusIds = new Set(profile.subjects.flatMap((subjectId) =>
    (syllabusCatalog[subjectId] ?? []).map((unit) => `${subjectId}:${unit.id}`),
  ))
  return {
    savedQuestionIds: new Set(selectedAttempts.map((attempt) => attempt.questionId)),
    progress: {
      attempts: selectedAttempts.length,
      completedLessons: [...completed].filter((lessonId) => selectedLessonIds.has(lessonId)).length,
      coveredAreas: coveredAreaIds.filter((areaId) => selectedSyllabusIds.has(areaId)).length,
    },
  }
}

export function StudyDownloads({ open, online, profile, lessons, questions, onClose }: Props) {
  const [downloadedLessons, setDownloadedLessons] = useState<Awaited<ReturnType<typeof getDownloadedLessons>>>([])
  const [cachedQuestionSets, setCachedQuestionSets] = useState<Awaited<ReturnType<typeof getCachedQuestionSets>>>([])
  const [savedAnswerCount, setSavedAnswerCount] = useState(0)
  const [localProgress, setLocalProgress] = useState({ attempts: 0, completedLessons: 0, coveredAreas: 0 })
  const [busy, setBusy] = useState(false)
  const [loadingSavedState, setLoadingSavedState] = useState(false)
  const [message, setMessage] = useState('')

  const publishedLessons = lessons.filter((lesson) => lesson.status === 'published' && profile.subjects.includes(lesson.subjectId))
  const publishedQuestions = questions.filter((question) => question.status === 'published' && profile.subjects.includes(question.subjectId))
  const totalSyllabusUnits = profile.subjects.reduce((sum, subjectId) => sum + (syllabusCatalog[subjectId]?.length ?? 0), 0)
  const cachedQuestionIds = new Set(cachedQuestionSets.filter((set) => profile.subjects.includes(set.subjectId)).flatMap((set) => set.questions.map((question) => question.id)))
  const totalSavedQuestions = publishedQuestions.filter((question) => cachedQuestionIds.has(question.id)).length
  const latestSavedAt = useMemo(() => {
    const selectedSubjectIds = new Set(profile.subjects)
    const dates = [
      ...downloadedLessons.filter((lesson) => selectedSubjectIds.has(lesson.subjectId)).map((lesson) => lesson.savedAt),
      ...cachedQuestionSets.filter((set) => selectedSubjectIds.has(set.subjectId)).map((set) => set.savedAt),
    ].filter(Boolean).sort()
    return dates.at(-1)
  }, [downloadedLessons, cachedQuestionSets, profile.subjects])

  async function refreshSavedState() {
    setLoadingSavedState(true)
    try {
      const [savedLessons, savedQuestionSets, answers, attempts, completedLessons, coveredAreas] = await Promise.all([
        getDownloadedLessons(profile.id), getCachedQuestionSets(profile.id), getSavedAnswers(profile.id),
        getLocalAttempts(profile.id), getCompletedLessons(profile.id), getSyllabusProgress(profile.id, profile.examYear),
      ])
      const summary = summarizeSelectedProgress(profile, lessons, attempts, completedLessons, coveredAreas)
      setDownloadedLessons(savedLessons)
      setCachedQuestionSets(savedQuestionSets)
      setSavedAnswerCount(answers.filter((answer) => summary.savedQuestionIds.has(answer.questionId)).length)
      setLocalProgress(summary.progress)
    } catch {
      setDownloadedLessons([])
      setCachedQuestionSets([])
      setSavedAnswerCount(0)
      setLocalProgress({ attempts: 0, completedLessons: 0, coveredAreas: 0 })
    } finally { setLoadingSavedState(false) }
  }

  useEffect(() => {
    if (!open) return
    let active = true
    setMessage('')
    setLoadingSavedState(true)
    void Promise.all([
      getDownloadedLessons(profile.id), getCachedQuestionSets(profile.id), getSavedAnswers(profile.id),
      getLocalAttempts(profile.id), getCompletedLessons(profile.id), getSyllabusProgress(profile.id, profile.examYear),
    ]).then(([savedLessons, savedQuestionSets, answers, attempts, completedLessons, coveredAreas]) => {
      if (!active) return
      const summary = summarizeSelectedProgress(profile, lessons, attempts, completedLessons, coveredAreas)
      setDownloadedLessons(savedLessons)
      setCachedQuestionSets(savedQuestionSets)
      setSavedAnswerCount(answers.filter((answer) => summary.savedQuestionIds.has(answer.questionId)).length)
      setLocalProgress(summary.progress)
    }).catch(() => {
      if (!active) return
      setDownloadedLessons([])
      setCachedQuestionSets([])
      setSavedAnswerCount(0)
      setLocalProgress({ attempts: 0, completedLessons: 0, coveredAreas: 0 })
    }).finally(() => { if (active) setLoadingSavedState(false) })
    return () => { active = false }
  }, [open, profile.id, profile.examYear, profile.subjects.join('|'), lessons])

  if (!open) return null

  async function downloadAll() {
    setBusy(true)
    setMessage('')
    try {
      await Promise.all([
        ...publishedLessons.map((lesson) => cacheLesson(profile.id, lesson)),
        ...profile.subjects.map((subjectId) => cacheQuestionSet(profile.id, subjectId, questions.filter((question) => question.subjectId === subjectId && question.status === 'published'))),
      ])
      await refreshSavedState()
      setMessage(`Saved ${publishedLessons.length} lessons and ${publishedQuestions.length} practice questions on this device. Your general topic outline and JAMB ${profile.examYear} check-offs are available in the app.`)
    } catch {
      await refreshSavedState()
      setMessage('Some content could not be saved. Check available device storage, then try again.')
    } finally { setBusy(false) }
  }

  const subjectRows = profile.subjects.map((subjectId) => {
    const subject = subjects.find((item) => item.id === subjectId)
    const subjectLessons = publishedLessons.filter((lesson) => lesson.subjectId === subjectId)
    const subjectQuestions = publishedQuestions.filter((question) => question.subjectId === subjectId)
    const savedLessonsForSubject = downloadedLessons.filter((lesson) => lesson.subjectId === subjectId)
    const savedSet = cachedQuestionSets.find((set) => set.subjectId === subjectId)
    const syllabusAreas = syllabusCatalog[subjectId]?.length ?? 0
    const lessonSaved = subjectLessons.filter((lesson) => savedLessonsForSubject.some((saved) => saved.lessonId === lesson.id)).length
    const cachedQuestionIds = new Set(savedSet?.questions.map((question) => question.id) ?? [])
    const questionsSaved = subjectQuestions.filter((question) => cachedQuestionIds.has(question.id)).length
    const hasContent = subjectLessons.length > 0 || subjectQuestions.length > 0
    const allSaved = (!subjectLessons.length || lessonSaved === subjectLessons.length) && (!subjectQuestions.length || questionsSaved === subjectQuestions.length)
    const partlySaved = lessonSaved > 0 || questionsSaved > 0 || savedLessonsForSubject.length > 0
    const state = !hasContent ? 'Outline only' : allSaved ? 'Saved' : partlySaved ? 'Partly saved' : 'Not saved'
    return { subjectId, subject, subjectLessons, subjectQuestions, syllabusAreas, lessonSaved, questionsSaved, state }
  })

  return <div className="modal-backdrop downloads-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="downloads-dialog downloads-dialog-detailed" role="dialog" aria-modal="true" aria-labelledby="downloads-title">
      <button className="icon-button downloads-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <div className="downloads-title-row"><div className="downloads-icon"><HardDriveDownload size={22} /></div><div><span className="eyebrow">LEARN EVEN WHEN THE NETWORK DROPS</span><h2 id="downloads-title">Your offline study pack.</h2><p>See what is saved for your subjects; the year organizes your plan and progress.</p></div></div>

      <div className="downloads-cycle-card"><div className="downloads-cycle-year"><span className="cycle-year-icon"><Clock3 size={16} /></span><span><small>EXAM CYCLE</small><b>JAMB {profile.examYear}</b></span></div><div className="downloads-cycle-subjects"><small>YOUR FOUR UTME SUBJECTS</small><div>{profile.subjects.map((subjectId) => <span key={subjectId}>{subjects.find((item) => item.id === subjectId)?.short ?? subjectId}</span>)}</div></div></div>

      <div className="downloads-pack-stats"><div><b>{totalSyllabusUnits}</b><span>syllabus areas</span></div><div><b>{publishedLessons.length}</b><span>published lessons</span></div><div><b>{publishedQuestions.length}</b><span>practice questions</span></div><div><b>{savedAnswerCount}</b><span>saved answers</span></div></div>

      <section className="downloads-includes"><div className="downloads-section-heading"><h3>What’s in the pack</h3><span>Saved on this device</span></div><div className="downloads-includes-grid">
        <div><span><Check size={14} /></span><div><b>General topic outline &amp; checklist</b><small>{totalSyllabusUnits} planning areas across your four subjects—not a verified JAMB syllabus for JAMB {profile.examYear}. Check-offs are saved separately by year.</small></div></div>
        <div><span><BookOpen size={14} /></span><div><b>Published lesson notes</b><small>{publishedLessons.length} lesson{publishedLessons.length === 1 ? '' : 's'} with explanations and examples, where available.</small></div></div>
        <div><span><ListChecks size={14} /></span><div><b>Practice questions with explanations</b><small>{publishedQuestions.length} published questions, answer choices and explanations across your subject mix.</small></div></div>
        <div><span><CheckCircle2 size={14} /></span><div><b>Saved answers and study progress</b><small>{savedAnswerCount} saved answers · {localProgress.attempts} attempts · {localProgress.completedLessons} lessons completed · {localProgress.coveredAreas} areas checked for JAMB {profile.examYear}. Attempts and lesson completions sync when signed in and online; syllabus check-offs stay on this device.</small></div></div>
      </div></section>

      <section className="downloads-subjects-section"><div className="downloads-section-heading"><h3>Coverage by subject</h3><span>{loadingSavedState ? 'Checking this device…' : latestSavedAt ? formatSavedTime(latestSavedAt) : 'Not saved on this device yet'}</span></div><div className="downloads-subject-list">{subjectRows.map((row, index) => <div className="downloads-subject-row" key={row.subjectId}>
        <span className={`downloads-subject-number subject-${row.subject?.color ?? 'blue'}`}>0{index + 1}</span><div className="downloads-subject-main"><b>{row.subject?.name ?? row.subjectId}</b><small>{row.syllabusAreas} syllabus areas <i>·</i> {row.lessonSaved}/{row.subjectLessons.length} lessons <i>·</i> {row.questionsSaved}/{row.subjectQuestions.length} questions saved</small></div><span className={`downloads-subject-state ${row.state === 'Saved' ? 'state-saved' : row.state === 'Partly saved' ? 'state-partial' : ''}`}>{row.state}</span>
      </div>)}</div><p className="downloads-question-total">{totalSavedQuestions} practice questions currently stored offline.</p></section>

      <section className="downloads-how-to"><div className="downloads-section-heading"><h3>How to use it offline</h3><span>Three quick steps</span></div><ol>
        <li><b>Open the app online once, then save or refresh this pack.</b><span>The app shell and topic outline are bundled with the app; this saves the published lessons and questions available now.</span></li>
        <li><b>When offline, open Syllabus, Learn or CBT practice.</b><span>Review the outline and downloaded material; answers you submit are saved on this device.</span></li>
        <li><b>Reconnect to sync account progress.</b><span>Signed-in attempts and lesson completions sync online. The tutor and cloud sync need internet; syllabus check-offs remain device-local.</span></li>
      </ol></section>
      <div className="downloads-honesty-note"><WifiOff size={15} /><p>Only published lessons and questions are included. The topic outline is a general planning aid shared across years, not JAMB-verified syllabus coverage for {profile.examYear}. Check JAMB’s official guide for your cycle, including prescribed texts and annual changes. Areas without lessons or practice remain visible; the AI tutor and cloud sync need an internet connection.</p></div>
      {message && <div className={`form-success downloads-message ${message.startsWith('Some') ? 'download-error-message' : ''}`}><CheckCircle2 size={15} />{message}</div>}
      <div className="downloads-dialog-actions"><button className="button button-primary download-all-button" onClick={() => void downloadAll()} disabled={busy}>{busy ? 'Saving your pack…' : downloadedLessons.length || cachedQuestionSets.length ? 'Refresh my offline pack' : 'Save my offline study pack'}{busy ? <RefreshCw size={15} className="download-spin" /> : <ArrowDownToLine size={15} />}</button><button className="text-button downloads-done" onClick={onClose}>Done <Download size={14} /></button></div>
      <p className="downloads-storage-footnote">{online ? 'Connected · download or refresh to include the latest published material.' : 'Offline now · you can still save the content already loaded in this app.'} {latestSavedAt && <span>{formatSavedTime(latestSavedAt)}.</span>}</p>
    </section>
  </div>
}

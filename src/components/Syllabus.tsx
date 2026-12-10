import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, Circle, ClipboardList, ListChecks, Sparkles } from 'lucide-react'
import { subjects } from '../data/learning'
import { syllabusCatalog, syllabusPlanningNote } from '../data/syllabus'
import { getExamYearOptions, withSelectedExamYear } from '../lib/examYear'
import { getSyllabusProgress, saveSyllabusProgress } from '../lib/offline'
import type { Lesson, Question, StudentProfile } from '../types'

interface Props {
  profile: StudentProfile
  lessons: Lesson[]
  questions: Question[]
  onExamYearChange: (year: number) => void | Promise<void>
  onPractice: (subjectId?: string, topicId?: string) => void
  onLearn: (lessonId?: string) => void
}

function progressId(subjectId: string, unitId: string) {
  return `${subjectId}:${unitId}`
}

export function Syllabus({ profile, lessons, questions, onExamYearChange, onPractice, onLearn }: Props) {
  const [activeSubjectId, setActiveSubjectId] = useState(profile.subjects[0] ?? 'english')
  const [coveredUnitIds, setCoveredUnitIds] = useState<string[]>([])
  const [progressLoaded, setProgressLoaded] = useState(false)
  const [storageWarning, setStorageWarning] = useState('')

  useEffect(() => {
    if (!profile.subjects.includes(activeSubjectId)) setActiveSubjectId(profile.subjects[0] ?? 'english')
  }, [profile.subjects, activeSubjectId])

  useEffect(() => {
    let active = true
    setProgressLoaded(false)
    setCoveredUnitIds([])
    setStorageWarning('')
    void getSyllabusProgress(profile.id, profile.examYear).then((saved) => {
      if (active) setCoveredUnitIds(saved)
    }).catch(() => {
      if (active) {
        setCoveredUnitIds([])
        setStorageWarning('This browser could not read saved syllabus check-offs. Your outline is still available.')
      }
    }).finally(() => {
      if (active) setProgressLoaded(true)
    })
    return () => { active = false }
  }, [profile.id, profile.examYear])

  const allSelectedUnits = useMemo(() => profile.subjects.flatMap((subjectId) =>
    (syllabusCatalog[subjectId] ?? []).map((unit) => ({ subjectId, unit })),
  ), [profile.subjects])
  const units = syllabusCatalog[activeSubjectId] ?? []
  const subject = subjects.find((item) => item.id === activeSubjectId)
  const savedCount = allSelectedUnits.filter(({ subjectId, unit }) => coveredUnitIds.includes(progressId(subjectId, unit.id))).length
  const overallPercent = allSelectedUnits.length ? Math.round((savedCount / allSelectedUnits.length) * 100) : 0
  const subjectCoveredCount = units.filter((unit) => coveredUnitIds.includes(progressId(activeSubjectId, unit.id))).length
  const examYearOptions = withSelectedExamYear(getExamYearOptions(), profile.examYear)

  async function toggleCovered(unitId: string) {
    const key = progressId(activeSubjectId, unitId)
    const next = coveredUnitIds.includes(key)
      ? coveredUnitIds.filter((item) => item !== key)
      : [...coveredUnitIds, key]
    setCoveredUnitIds(next)
    setStorageWarning('')
    try {
      await saveSyllabusProgress(profile.id, profile.examYear, next)
    } catch {
      setStorageWarning('Your check-off changed for this session, but this browser could not save it for next time.')
    }
  }

  return <div className="page-stack syllabus-page">
    <div className="page-heading-row syllabus-heading">
      <div>
        <span className="eyebrow">YOUR JAMB {profile.examYear} PREPARATION</span>
        <h1>Know the scope. Own the paper.</h1>
        <p className="page-intro">A clear checklist for your four UTME subjects. Work through an area, practise it, then mark it covered.</p>
      </div>
      <label className="syllabus-year-picker"><span><CalendarDays size={15} /> Exam cycle</span><select aria-label="JAMB exam year" value={profile.examYear} onChange={(event) => void onExamYearChange(Number(event.target.value))}>{examYearOptions.map((year) => <option value={year} key={year}>JAMB {year}</option>)}</select></label>
    </div>

    <section className="panel syllabus-overview">
      <div className="syllabus-overview-copy"><span className="syllabus-overview-icon"><ClipboardList size={19} /></span><div><span className="eyebrow">YOUR STUDY CHECKLIST</span><h2>{savedCount} of {allSelectedUnits.length} study areas marked covered</h2><p>General outline, not year-verified; check-offs are saved on this device separately for each exam year.</p></div></div>
      <div className="syllabus-overview-progress"><span>{overallPercent}%</span><div className="syllabus-progress-track"><i style={{ width: `${overallPercent}%` }} /></div><small>across {profile.subjects.length} selected subjects</small></div>
    </section>

    <div className="syllabus-subject-tabs" role="tablist" aria-label="Your UTME subjects">
      {profile.subjects.map((subjectId, index) => {
        const item = subjects.find((candidate) => candidate.id === subjectId)
        const subjectUnits = syllabusCatalog[subjectId] ?? []
        const done = subjectUnits.filter((unit) => coveredUnitIds.includes(progressId(subjectId, unit.id))).length
        return <button key={subjectId} role="tab" aria-selected={activeSubjectId === subjectId} className={`syllabus-subject-tab ${activeSubjectId === subjectId ? 'active' : ''}`} onClick={() => setActiveSubjectId(subjectId)}>
          <span className={`syllabus-subject-dot dot-${item?.color ?? 'blue'}`} />
          <span><b>{item?.short ?? subjectId}</b><small>{done}/{subjectUnits.length} covered</small></span>
          <span className="syllabus-tab-index">0{index + 1}</span>
        </button>
      })}
    </div>

    <div className="syllabus-list-heading"><div><span className="eyebrow">{subject?.name ?? activeSubjectId}</span><h2>{subjectCoveredCount} of {units.length} areas covered</h2><p>These learning outcomes help break a broad subject into manageable revision blocks.</p></div><span className={`syllabus-subject-progress subject-${subject?.color ?? 'blue'}`}><CheckCircle2 size={15} /> {units.length ? Math.round((subjectCoveredCount / units.length) * 100) : 0}% complete</span></div>

    {!progressLoaded && <div className="syllabus-loading"><span className="thinking-pulse" /> Loading your saved check-offs…</div>}
    {storageWarning && <div className="syllabus-storage-warning">{storageWarning}</div>}

    <div className="syllabus-unit-grid">
      {units.map((unit, index) => {
        const unitTopicIds = unit.topicIds ?? []
        const relatedLessons = lessons.filter((lesson) => lesson.status === 'published' && lesson.subjectId === activeSubjectId && unitTopicIds.includes(lesson.topicId))
        const relatedQuestions = questions.filter((question) => question.status === 'published' && question.subjectId === activeSubjectId && unitTopicIds.includes(question.topicId))
        const practiceTopicId = unitTopicIds.find((topicId) => relatedQuestions.some((question) => question.topicId === topicId))
        const isCovered = coveredUnitIds.includes(progressId(activeSubjectId, unit.id))
        return <article className={`syllabus-unit-card ${isCovered ? 'covered' : ''}`} key={unit.id}>
          <div className="syllabus-unit-card-top"><span className="syllabus-unit-number">{String(index + 1).padStart(2, '0')}</span><button className={`syllabus-cover-button ${isCovered ? 'is-covered' : ''}`} aria-pressed={isCovered} disabled={!progressLoaded} onClick={() => void toggleCovered(unit.id)}>{isCovered ? <><Check size={14} /> Covered</> : <><Circle size={14} /> Mark covered</>}</button></div>
          <span className="syllabus-area-label">{unit.area}</span>
          <h3>{unit.title}</h3>
          <ul className="syllabus-objectives">{unit.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul>
          <div className="syllabus-material-counts"><span><BookOpen size={14} /> {relatedLessons.length} lesson{relatedLessons.length === 1 ? '' : 's'}</span><span><ListChecks size={14} /> {relatedQuestions.length} practice question{relatedQuestions.length === 1 ? '' : 's'}</span></div>
          {(relatedLessons.length > 0 || practiceTopicId) ? <div className="syllabus-unit-actions">
            {relatedLessons[0] && <button className="text-button" onClick={() => onLearn(relatedLessons[0].id)}>Open lesson <ArrowRight size={14} /></button>}
            {practiceTopicId && <button className="text-button" onClick={() => onPractice(activeSubjectId, practiceTopicId)}>Practise this area <ArrowRight size={14} /></button>}
          </div> : <p className="syllabus-material-note"><Sparkles size={13} /> Syllabus outline included; lesson notes and practice for this area are still being added.</p>}
        </article>
      })}
    </div>

    <aside className="syllabus-planning-note"><Sparkles size={15} /><p>{syllabusPlanningNote}</p></aside>
  </div>
}

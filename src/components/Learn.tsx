import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock3, Download, Filter, GraduationCap, Play, Search, Sparkles } from 'lucide-react'
import { subjects } from '../data/learning'
import type { Lesson, Question, StudentProfile } from '../types'

interface Props {
  lessons: Lesson[]
  questions: Question[]
  profile: StudentProfile
  selectedLessonId?: string | null
  onSelectLesson: (lessonId: string | null) => void
  onPractice: (subjectId?: string, topicId?: string) => void
  onDownload: (lesson: Lesson) => void
  onComplete: (lessonId: string) => void
  completedLessonIds: string[]
}

function LessonContent({ body }: { body: string }) {
  const blocks = body.split('\n\n').filter(Boolean)
  return <div className="lesson-content">{blocks.map((block, index) => {
    if (block.startsWith('## ')) return <h3 key={index}>{block.slice(3)}</h3>
    return <p key={index}>{block.split(/(\*\*.*?\*\*)/g).map((part, partIndex) => part.startsWith('**') && part.endsWith('**') ? <strong key={partIndex}>{part.slice(2, -2)}</strong> : part)}</p>
  })}</div>
}

export function Learn({ lessons: lessonBank, questions, profile, selectedLessonId, onSelectLesson, onPractice, onDownload, onComplete, completedLessonIds }: Props) {
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [query, setQuery] = useState('')
  const lesson = lessonBank.find((item) => item.id === selectedLessonId && item.status === 'published')
  const lessonQuestions = lesson ? questions.filter((question) => question.subjectId === lesson.subjectId && question.topicId === lesson.topicId) : []
  const filtered = useMemo(() => lessonBank.filter((item) => {
    if (item.status !== 'published' || !profile.subjects.includes(item.subjectId)) return false
    const matchesSubject = subjectFilter === 'all' || item.subjectId === subjectFilter
    const matchesQuery = `${item.title} ${item.summary}`.toLowerCase().includes(query.toLowerCase())
    const matchesLevel = item.level === 'all' || item.level === profile.experienceLevel || profile.experienceLevel === 'advanced'
    return matchesSubject && matchesQuery && matchesLevel
  }), [lessonBank, subjectFilter, query, profile.experienceLevel, profile.subjects])

  if (lesson) {
    const completed = completedLessonIds.includes(lesson.id)
    return <div className="page-stack learn-page">
      <button className="back-link" onClick={() => onSelectLesson(null)}><ArrowLeft size={16} /> All lessons</button>
      <div className="lesson-reader-header"><div className={`lesson-subject-icon subject-${subjects.find((item) => item.id === lesson.subjectId)?.color ?? 'blue'}`}><BookOpen size={22} /></div><div><span className="eyebrow">JAMB {profile.examYear} PREP <i>·</i> {subjects.find((item) => item.id === lesson.subjectId)?.name ?? lesson.subjectId} <i>·</i> {lesson.level === 'beginner' ? 'FOUNDATIONS' : 'STUDY NOTE'}</span><h1>{lesson.title}</h1><p>{lesson.summary}</p></div></div>
      <div className="lesson-layout"><article className="panel lesson-sheet"><div className="lesson-sheet-top"><span className="lesson-time"><Clock3 size={15} /> About {lesson.estimatedMinutes} min</span><button className="lesson-download-button" onClick={() => onDownload(lesson)}><Download size={15} /> Save for offline</button></div><LessonContent body={lesson.body} /><div className="lesson-callout"><Sparkles size={16} /><p><b>Try active recall:</b> close these notes and explain the key idea out loud before you practise.</p></div><div className="lesson-actions"><button className={`button ${completed ? 'button-complete' : 'button-primary'}`} onClick={() => onComplete(lesson.id)}>{completed ? <><CheckCircle2 size={16} /> Lesson completed</> : <><CheckCircle2 size={16} /> Mark as completed</>}</button><button className="button button-outline" onClick={() => onPractice(lesson.subjectId, lesson.topicId)}>Try {lessonQuestions.length || 'a'} related question{lessonQuestions.length === 1 ? '' : 's'} <ArrowRight size={15} /></button></div></article>
        <aside className="lesson-aside"><div className="panel lesson-aside-card"><span className="eyebrow">LEARNING LOOP</span><div className="loop-step done"><span>1</span><div><b>Learn the idea</b><small>Build a clear mental model</small></div></div><div className="loop-line"/><div className="loop-step current"><span>2</span><div><b>Try it in practice</b><small>Recall, apply and check</small></div></div><div className="loop-line"/><div className="loop-step"><span>3</span><div><b>Come back to it</b><small>Revisit it when it’s due</small></div></div></div><div className="panel lesson-tip-card"><span className="tip-icon"><GraduationCap size={18} /></span><b>Small but steady wins.</b><p>Your plan is designed for {profile.dailyStudyMinutes} minutes a day. A focused session counts.</p></div></aside></div>
    </div>
  }

  return <div className="page-stack learn-page"><div className="page-heading-row"><div><span className="eyebrow">JAMB {profile.examYear} PREP · BUILD THE FOUNDATION</span><h1>Learn it, then own it.</h1><p className="page-intro">Short concept notes for selected study topics, with related practice where available.</p></div><div className="learn-count-pill"><BookOpen size={15} /> {lessonBank.filter((lesson) => lesson.status === 'published').length} published lessons</div></div>
    <div className="learn-toolbar"><label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a concept or topic" /></label><label className="filter-select"><Filter size={15} /><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option value="all">All subjects</option>{profile.subjects.map((id) => <option key={id} value={id}>{subjects.find((item) => item.id === id)?.name ?? id}</option>)}</select></label></div>
    <div className="lesson-grid">{filtered.map((item, index) => {
      const subject = subjects.find((value) => value.id === item.subjectId)
      const count = questions.filter((question) => question.subjectId === item.subjectId && question.topicId === item.topicId).length
      return <button className="lesson-card" key={item.id} onClick={() => onSelectLesson(item.id)}><div className="lesson-card-top"><span className={`lesson-card-icon subject-${subject?.color ?? 'blue'}`}><BookOpen size={19} /></span><span className="lesson-number">LESSON 0{index + 1}</span>{completedLessonIds.includes(item.id) && <CheckCircle2 size={16} className="lesson-completed-check" />}</div><span className="lesson-card-subject">{subject?.name ?? item.subjectId} <i>·</i> {item.level === 'beginner' ? 'FOUNDATIONS' : 'ALL LEVELS'}</span><h3>{item.title}</h3><p>{item.summary}</p><div className="lesson-card-bottom"><span><Clock3 size={14} /> {item.estimatedMinutes} min</span><span><GraduationCap size={14} /> {count} question{count === 1 ? '' : 's'}</span><span className="lesson-card-arrow"><Play size={14} fill="currentColor" /></span></div></button>
    })}</div>
    {filtered.length === 0 && <div className="empty-state"><BookOpen size={23} /><b>No matching lessons yet.</b><span>Try another subject or search term; you can still start a practice set.</span></div>}
    <div className="content-honesty-note"><Sparkles size={15} /><span>This is a starter set of original learning notes. The content studio is ready for your editorial team to add and review syllabus materials.</span></div>
  </div>
}

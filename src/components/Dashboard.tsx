import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Clock3, Flame, LockKeyhole, Sparkles, Target } from 'lucide-react'
import { subjects } from '../data/learning'
import type { Attempt, Lesson, StudentProfile, StudyStep } from '../types'
import type { TopicMastery } from '../lib/progression'

interface Props {
  profile: StudentProfile
  attempts: Attempt[]
  mastery: TopicMastery[]
  plan: StudyStep[]
  lessons: Lesson[]
  online: boolean
  onPractice: (subjectId?: string, topicId?: string) => void
  onLearn: (lessonId?: string) => void
  onTutor: () => void
  onDownload: () => void
}

const todayLabel = new Intl.DateTimeFormat('en-NG', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())

function getEstimatedScore(attempts: Attempt[]) {
  if (attempts.length < 4) return null
  const accuracy = attempts.reduce((score, attempt) => score + Number(attempt.isCorrect), 0) / attempts.length
  return Math.round(200 + accuracy * 200)
}

export function Dashboard({ profile, attempts, mastery, plan, lessons, online, onPractice, onLearn, onTutor, onDownload }: Props) {
  const displayName = profile.displayName.trim().split(' ')[0] || 'there'
  const accuracy = attempts.length ? Math.round((attempts.filter((attempt) => attempt.isCorrect).length / attempts.length) * 100) : 0
  const estimatedScore = getEstimatedScore(attempts)
  const weak = mastery.find((item) => profile.subjects.includes(item.subjectId) && item.attempts >= 2 && item.score < 70)
  const publishedLessons = lessons.filter((lesson) => lesson.status === 'published')
  const nextLesson = weak ? publishedLessons.find((lesson) => lesson.subjectId === weak.subjectId && lesson.topicId === weak.topicId) : publishedLessons.find((lesson) => profile.subjects.includes(lesson.subjectId))
  const firstStep = plan[0]
  const completedMinutes = Math.min(profile.dailyStudyMinutes, attempts.length * 3)
  const subjectLabel = profile.subjects.map((id) => subjects.find((subject) => subject.id === id)?.short ?? id).join(' · ')
  const targetProgress = estimatedScore ? Math.min(100, Math.round((estimatedScore / profile.targetScore) * 100)) : 0
  return <div className="page-stack dashboard-page">
    <div className="dashboard-heading"><div><p className="eyebrow date-eyebrow">{todayLabel.toUpperCase()} <span className="exam-cycle-caption">· JAMB {profile.examYear} PREP</span></p><h1>Good morning, {displayName}<span className="wave">✦</span></h1><p className="page-intro">A clear plan for JAMB {profile.examYear}. A little focus, every day.</p></div><div className="daily-streak"><span className="streak-icon"><Flame size={17} fill="currentColor" /></span><span><b>{attempts.length ? 'Building' : 'Ready'} a rhythm</b><small>{attempts.length ? `${attempts.length} questions answered so far` : 'Your first study session starts here'}</small></span></div></div>

    {!online && <div className="offline-banner"><span className="offline-banner-icon"><LockKeyhole size={16} /></span><span><b>You’re studying offline.</b> Your answers are saved on this device and will sync when you’re back online.</span><button onClick={onDownload}>Manage downloads <ChevronRight size={15} /></button></div>}

    <div className="dashboard-hero-grid">
      <section className="goal-card">
        <div className="goal-card-decoration goal-decoration-one"/><div className="goal-card-decoration goal-decoration-two"/>
        <div className="goal-card-top"><span className="goal-card-kicker"><Target size={15} /> JAMB {profile.examYear} STUDY GOAL</span><span className="goal-score-pill">UTME GOAL</span></div>
        <div className="goal-card-main"><div><p className="goal-label">Your target score</p><div className="goal-number">{profile.targetScore}<span> / 400</span></div><p className="goal-context">{profile.course} <span>·</span> {profile.institution || 'Institution to be confirmed'}</p></div><div className="score-orbit" style={{ '--progress': `${targetProgress}%` } as React.CSSProperties}><div className="score-orbit-inner"><Target size={18} /><small>{estimatedScore ?? '—'}</small><span>{estimatedScore ? 'EST. SCORE' : 'START'}</span></div></div></div>
        <div className="goal-card-bottom"><div className="goal-progress-bar"><span style={{ width: `${Math.max(estimatedScore ? 9 : 0, targetProgress)}%` }} /></div><div className="goal-progress-copy"><span>{estimatedScore ? `${estimatedScore} estimated from practice` : 'Take a short practice set to get your baseline'}</span><span>{estimatedScore ? `${targetProgress}% of goal` : 'No pressure — start when ready'}</span></div></div>
      </section>
      <section className="daily-card"><div className="daily-card-header"><div><span className="daily-kicker">TODAY’S STUDY TIME</span><h3>Your plan, at your pace.</h3></div><div className="daily-clock"><Clock3 size={18} /></div></div><div className="daily-time"><strong>{completedMinutes}</strong><span> / {profile.dailyStudyMinutes} min</span></div><div className="daily-progress"><span style={{ width: `${Math.min(100, (completedMinutes / profile.dailyStudyMinutes) * 100)}%` }} /></div><div className="daily-card-foot"><span><Check size={14} /> {profile.experienceLevel === 'beginner' ? 'Foundations first' : 'Practice-led plan'}</span><button onClick={() => firstStep?.kind === 'lesson' ? onLearn(firstStep.lessonId) : onPractice(firstStep?.subjectId, firstStep?.topicId)}>See today’s plan <ArrowRight size={14} /></button></div></section>
    </div>

    <div className="quick-stats-grid">
      <div className="stat-card stat-blue"><span className="stat-icon"><ListChecksIcon /></span><div><small>QUESTIONS ANSWERED</small><strong>{attempts.length}</strong><span>Practice adds up.</span></div><ArrowUpRight size={16} className="stat-trend" /></div>
      <div className="stat-card stat-green"><span className="stat-icon"><Target size={18} /></span><div><small>OVERALL ACCURACY</small><strong>{attempts.length ? `${accuracy}%` : '—'}</strong><span>{attempts.length ? 'Keep learning from misses.' : 'Your baseline is waiting.'}</span></div><ArrowUpRight size={16} className="stat-trend" /></div>
      <div className="stat-card stat-peach"><span className="stat-icon"><BookOpen size={18} /></span><div><small>SUBJECTS IN YOUR PLAN</small><strong>{profile.subjects.length}</strong><span className="stat-subjects">{subjectLabel}</span></div><ArrowDownRight size={16} className="stat-trend" /></div>
    </div>

    <div className="dashboard-lower-grid">
      <section className="panel plan-panel"><div className="panel-heading"><div><span className="eyebrow">SMALL STEPS, REAL MOMENTUM</span><h2>Your next best steps</h2><p>Built for a {profile.experienceLevel === 'beginner' ? 'from-the-ground-up' : 'practice-first'} learner with {profile.dailyStudyMinutes} minutes today.</p></div><span className="plan-badge"><Sparkles size={13} /> PERSONALIZED</span></div>
        <div className="plan-steps">{plan.map((step, index) => <button className="plan-step" key={step.id} onClick={() => step.kind === 'lesson' ? onLearn(step.lessonId) : onPractice(step.subjectId, step.topicId)}><span className={`plan-step-number step-${step.kind}`}>{index + 1}</span><span className="plan-step-content"><b>{step.title}</b><small>{step.detail}</small></span><span className="plan-step-time">{step.minutes} min</span><ChevronRight size={16} className="plan-chevron" /></button>)}</div>
      </section>
      <section className="panel focus-panel"><div className="panel-heading compact"><div><span className="eyebrow">A LITTLE MORE FOCUS</span><h2>{weak ? 'Let’s strengthen this.' : 'Keep an eye on your gaps.'}</h2></div><span className="focus-spark"><Sparkles size={16} /></span></div>
        {weak ? <><div className="weak-topic-card"><div className="weak-subject-dot"/><div><small>{subjects.find((subject) => subject.id === weak.subjectId)?.name ?? weak.subjectId}</small><b>{weak.label}</b></div><span>{weak.score}%</span></div><p className="focus-copy">You’ve answered {weak.attempts} questions here. The best next move: review the lesson, then try a fresh set.</p><button className="button button-outline focus-action" onClick={() => nextLesson ? onLearn(nextLesson.id) : onPractice(weak.subjectId, weak.topicId)}>{nextLesson ? 'Review this topic' : 'Practice this topic'} <ArrowRight size={15} /></button></> : <><div className="focus-empty"><div className="focus-empty-icon"><Target size={20} /></div><p>Practice reveals the ideas that need another pass. We’ll use your answers to make each next step more useful.</p></div><button className="button button-outline focus-action" onClick={() => onPractice()}>Start a short practice set <ArrowRight size={15} /></button></>}
      </section>
    </div>
    <section className="subject-strip"><div className="subject-strip-heading"><div><span className="eyebrow">YOUR UTME MIX</span><h2>Four subjects. One clear plan.</h2></div><button className="text-button" onClick={() => onPractice()}>Go to practice <ArrowRight size={15} /></button></div><div className="subject-cards">{profile.subjects.map((id, index) => { const subject = subjects.find((item) => item.id === id); const subjectMastery = mastery.filter((item) => item.subjectId === id); const score = subjectMastery.length ? Math.round(subjectMastery.reduce((sum, item) => sum + item.score, 0) / subjectMastery.length) : 0; return <button key={id} className={`subject-card subject-${subject?.color ?? 'blue'}`} onClick={() => onPractice(id)}><span className="subject-card-index">0{index + 1}</span><span className="subject-card-name">{subject?.name ?? id}</span><span className="subject-card-status">{score ? `${score}% topic mastery` : 'Ready to explore'}</span><span className="subject-card-arrow"><ArrowRight size={15} /></span><span className="subject-card-progress"><i style={{ width: `${score}%` }} /></span></button> })}</div></section>
    <div className="dashboard-footer"><span>Need a different explanation?</span><button onClick={onTutor}>Ask your study buddy <Sparkles size={14} /></button><span className="footer-divider"/><span>Want to adjust your target? Edit your study preferences in the menu.</span></div>
  </div>
}

function ListChecksIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
}

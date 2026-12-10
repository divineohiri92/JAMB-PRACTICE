import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleHelp, Clock3, ListChecks, RotateCcw, Target, X } from 'lucide-react'
import { subjects } from '../data/learning'
import { choosePracticeQuestions } from '../lib/progression'
import type { Question, StudentProfile } from '../types'

interface Props {
  questions: Question[]
  profile: StudentProfile
  initialSubjectId?: string | null
  initialTopicId?: string | null
  onAttempt: (question: Question, selectedOption: number) => void
  onFinish: () => void
  onProgress: () => void
}

export function Practice({ questions, profile, initialSubjectId, initialTopicId, onAttempt, onFinish, onProgress }: Props) {
  const [subjectId, setSubjectId] = useState(initialSubjectId || 'all')
  const [session, setSession] = useState<Question[] | null>(null)
  const [index, setIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null)
  const [topicId, setTopicId] = useState<string | null>(initialTopicId ?? null)
  const visibleBank = useMemo(() => questions.filter((question) => profile.subjects.includes(question.subjectId)), [questions, profile.subjects])
  const current = session?.[index]
  const subjectCounts = profile.subjects.map((id) => ({ id, count: questions.filter((question) => question.subjectId === id && question.status === 'published').length })).filter((item) => item.count > 0)
  const practicePool = useMemo(() => choosePracticeQuestions(profile, visibleBank, subjectId === 'all' ? undefined : subjectId, visibleBank.length).filter((question) => !topicId || question.topicId === topicId), [profile, visibleBank, subjectId, topicId])
  const available = practicePool.slice(0, 10)

  useEffect(() => {
    if (!session || session.length === 0 || secondsRemaining === null) return
    const timer = window.setTimeout(() => setSecondsRemaining((remaining) => remaining === null ? null : Math.max(remaining - 1, 0)), 1000)
    return () => window.clearTimeout(timer)
  }, [session, secondsRemaining])

  useEffect(() => {
    if (secondsRemaining === 0 && session && session.length > 0) {
      setSession([])
      onFinish()
    }
  }, [secondsRemaining, session, onFinish])

  function start() {
    const difficultyOrder = profile.experienceLevel === 'advanced' ? ['advanced', 'standard', 'foundation'] : ['foundation', 'standard', 'advanced']
    const selected = difficultyOrder.flatMap((difficulty) => shuffle(practicePool.filter((question) => question.difficulty === difficulty))).slice(0, 10)
    setSession(selected); setIndex(0); setAnswers([]); setSelectedOption(null); setRevealed(false); setStartedAt(Date.now())
    setSecondsRemaining(profile.experienceLevel === 'advanced' ? selected.length * 60 : null)
  }

  function select(option: number) {
    if (revealed || !current) return
    setSelectedOption(option)
    const isCorrect = option === current.correctOption
    setAnswers((prev) => [...prev, isCorrect])
    onAttempt(current, option)
    setRevealed(true)
  }

  function next() {
    if (!session) return
    if (index + 1 >= session.length) { setSession([]); onFinish(); return }
    setIndex((value) => value + 1); setSelectedOption(null); setRevealed(false)
  }

  function retry() {
    setSession(null); setIndex(0); setAnswers([]); setSelectedOption(null); setRevealed(false); setStartedAt(null); setSecondsRemaining(null)
  }

  if (session && session.length === 0) {
    const correct = answers.filter(Boolean).length
    const percent = Math.round((correct / (answers.length || 1)) * 100)
    const seconds = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0
    return <div className="practice-complete-wrap"><section className="panel practice-complete"><div className={`result-emblem ${percent >= 70 ? 'good' : 'keep-going'}`}>{percent >= 70 ? <CheckCircle2 size={28} /> : <Target size={28} />}</div><span className="eyebrow">{secondsRemaining === 0 ? 'TIME IS UP' : 'SET COMPLETE'}</span><h1>{secondsRemaining === 0 ? 'Good effort under time.' : percent >= 70 ? 'A solid step forward.' : 'Good work showing up.'}</h1><p>{secondsRemaining === 0 ? `You reached the end of your timed set after answering ${answers.length} questions.` : `You answered ${answers.length} questions. Every result is a signal for what to learn next.`}</p><div className="result-stats"><div><b>{correct}<small> / {answers.length}</small></b><span>Correct</span></div><div><b>{percent}%</b><span>Accuracy</span></div><div><b>{Math.floor(seconds / 60)}<small>m</small></b><span>Time used</span></div></div><div className="result-next-note"><span className="result-note-icon"><Check size={15} /></span><span>{answers.some((answer) => !answer) ? 'Missed topics are in your revision priorities. We’ll bring them back for another look.' : 'Your answers are part of your topic map. Keep practising to make the ideas stick.'}</span></div><div className="result-actions"><button className="button button-primary" onClick={onProgress}>See my progress <ArrowRight size={16} /></button><button className="button button-outline" onClick={retry}><RotateCcw size={15} /> Try another set</button></div></section></div>
  }

  if (session && current) {
    const subject = subjects.find((item) => item.id === current.subjectId)
    const optionLetters = ['A', 'B', 'C', 'D']
    return <div className="page-stack practice-page"><div className="practice-topbar"><button className="back-link" onClick={retry}><ArrowLeft size={16} /> Exit practice</button><span className="practice-session-label"><span className="live-dot" /> JAMB {profile.examYear} PREP <i>·</i> CBT PRACTICE <i>·</i> {profile.experienceLevel === 'advanced' ? 'CHALLENGE SET' : 'FOUNDATION SET'}</span><span className="practice-session-subject">{subject?.name ?? current.subjectId}</span><span className={`practice-timer-chip ${secondsRemaining !== null && secondsRemaining < 60 ? 'urgent' : ''}`}>{secondsRemaining === null ? <><Clock3 size={13} /> No timer</> : <><Clock3 size={13} /> {Math.floor(secondsRemaining / 60).toString().padStart(2, '0')}:{(secondsRemaining % 60).toString().padStart(2, '0')}</>}</span></div><div className="practice-progress-row"><div className="question-progress-copy"><span>QUESTION <b>{index + 1}</b> <i>OF</i> {session.length}</span><span className="practice-count-right">{answers.filter(Boolean).length} correct so far</span></div><div className="question-progress"><span style={{ width: `${((index + (revealed ? 1 : 0)) / session.length) * 100}%` }} /></div></div>
      <div className="question-layout"><section className="panel question-card"><div className="question-meta"><span className="question-subject-tag"><span className={`tiny-subject-dot dot-${subject?.color ?? 'blue'}`} />{subject?.name}</span><span className={`difficulty-tag diff-${current.difficulty}`}>{current.difficulty}</span><span className="question-topic-tag">{current.topicId.replaceAll('-', ' ')}</span></div><h1>{current.prompt}</h1><div className="answer-options">{current.options.map((option, optionIndex) => {
        const isSelected = selectedOption === optionIndex
        const isCorrect = optionIndex === current.correctOption
        const stateClass = revealed ? (isCorrect ? 'option-correct' : isSelected ? 'option-wrong' : '') : isSelected ? 'option-selected' : ''
        return <button type="button" key={optionIndex} disabled={revealed} onClick={() => select(optionIndex)} className={`answer-option ${stateClass}`}><span className="option-letter">{optionLetters[optionIndex]}</span><span>{option}</span>{revealed && isCorrect && <CheckCircle2 size={18} className="option-result-icon" />}{revealed && isSelected && !isCorrect && <X size={18} className="option-result-icon" />}</button>
      })}</div>{!revealed && <div className="question-help-note"><CircleHelp size={15} /> Choose an answer to see a step-by-step explanation.</div>}
      {revealed && <div className={`answer-explanation ${selectedOption === current.correctOption ? 'explanation-correct' : 'explanation-review'}`}><span className="explanation-icon">{selectedOption === current.correctOption ? <Check size={16} /> : <BookOpenMini />}</span><div><strong>{selectedOption === current.correctOption ? 'That’s right.' : `Not quite — the answer is ${optionLetters[current.correctOption]}.`}</strong><p>{current.explanation}</p><span className="source-line">{current.sourceClassification === 'verified_past' ? `Verified past question${current.examYear ? ` · ${current.examYear}` : ''}` : current.sourceClassification === 'ai_generated' ? 'AI-generated practice · verify before exam use' : 'Original practice question · answer key reviewed'}</span></div></div>}
      <div className="question-card-footer"><span><Clock3 size={14} /> Take your time — understanding beats rushing.</span>{revealed && <button className="button button-primary" onClick={next}>{index + 1 === session.length ? 'Finish set' : 'Next question'} <ArrowRight size={15} /></button>}</div></section><aside className="practice-aside"><div className="panel practice-aside-card"><span className="eyebrow">YOUR SESSION</span><h3>One question at a time.</h3><p>Read the explanation whether you got it right or not. That’s where the learning happens.</p><div className="practice-mini-stats"><div><b>{index + 1}<small> / {session.length}</small></b><span>Question</span></div><div><b>{answers.filter(Boolean).length}</b><span>Correct so far</span></div></div><div className="cbt-note"><ListChecks size={16} /><span>{profile.experienceLevel === 'advanced' ? 'Challenge mode: standard and advanced items first.' : 'Foundation mode: start with the building blocks.'}</span></div></div><div className="practice-quote">“I understand more than I did yesterday.”<small>Keep the momentum gentle.</small></div></aside></div></div>
  }

  return <div className="page-stack practice-page"><div className="page-heading-row"><div><span className="eyebrow">JAMB {profile.examYear} · YOUR NEXT REP</span><h1>Practice with purpose.</h1><p className="page-intro">Every answer builds a clearer picture of what to learn next.</p></div><span className="practice-level-badge"><Target size={15} /> {profile.experienceLevel === 'beginner' ? 'FOUNDATION MODE' : 'CHALLENGE MODE'}</span></div>
    <div className="practice-start-layout"><section className="panel practice-start-card"><div className="practice-start-mark"><ListChecks size={21} /></div><span className="eyebrow">BUILD A PRACTICE SET</span><h2>{profile.experienceLevel === 'beginner' ? 'Start with the essentials.' : 'Make each question count.'}</h2><p>{profile.experienceLevel === 'beginner' ? 'We’ll start with foundation questions and work up. Take your time and learn from each explanation.' : 'Standard and advanced questions come first. Focus on accuracy, pacing and the reasoning behind every choice.'}</p><div className="practice-setup-controls"><label className="field"><span>Choose a subject</span><select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}><option value="all">Mix my four subjects</option>{subjectCounts.map((item) => <option key={item.id} value={item.id}>{subjects.find((subject) => subject.id === item.id)?.name} ({item.count})</option>)}</select></label><label className="field"><span>Focus a topic (optional)</span><select value={topicId ?? ''} onChange={(event) => setTopicId(event.target.value || null)}><option value="">Any topic</option>{questions.filter((question) => question.status === 'published' && (subjectId === 'all' ? profile.subjects.includes(question.subjectId) : question.subjectId === subjectId)).map((question) => question.topicId).filter((topic, index, list) => list.indexOf(topic) === index).map((topic) => <option key={topic} value={topic}>{topic.replaceAll('-', ' ')}</option>)}</select></label></div><div className="practice-set-meta"><span><ListChecks size={14} /> Up to {Math.min(10, available.length)} questions</span><span><Clock3 size={14} /> About {Math.max(1, Math.ceil(available.length * 1.2))} minutes</span></div><button className="button button-primary start-practice-button" disabled={!available.length} onClick={start}>{available.length ? 'Start my practice set' : 'No questions available for this selection'} <ArrowRight size={16} /></button></section><aside className="practice-start-aside"><div className="panel how-it-works"><span className="eyebrow">HOW PROGRESS WORKS</span><div className="how-step"><span>1</span><div><b>Try a question</b><small>No penalty for getting it wrong.</small></div></div><div className="how-step"><span>2</span><div><b>Understand the why</b><small>Every item includes an explanation.</small></div></div><div className="how-step"><span>3</span><div><b>See it again later</b><small>Weak topics return in your revision plan.</small></div></div></div><div className="practice-small-note"><Target size={16} /><span>The year label organises your preparation; it does not make questions year-specific. The bundled starter bank is original practice, not a complete JAMB past-question set. Choose four UTME subjects including Use of English; connect to load newer published material.</span></div></aside></div>
  </div>
}

function shuffle<T>(items: T[]) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function BookOpenMini() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 7v14m0-14c-1.5-3-9-3-9-1v13c0-2 7.5-2 9 1m0-13c1.5-3 9-3 9-1v13c0-2-7.5-2-9 1"/></svg>
}

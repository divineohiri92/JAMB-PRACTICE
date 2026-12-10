import { useState } from 'react'
import { ArrowRight, BookOpen, Check, Lightbulb, LoaderCircle, MessageCircle, RotateCcw, Sparkles, WifiOff } from 'lucide-react'
import { subjects } from '../data/learning'
import type { Lesson, StudentProfile, TutorReply } from '../types'
import { localTutorFallback } from '../lib/fallbackTutor'

interface Props {
  profile: StudentProfile
  lessons: Lesson[]
  online: boolean
  backendConfigured: boolean
  signedIn: boolean
  onAsk: (payload: { question: string; subjectId?: string; topicId?: string; lessonId?: string }) => Promise<TutorReply>
}

const starterPrompts = ['Explain a topic I keep mixing up', 'Help me understand why an answer is wrong', 'Give me a simple way to remember a definition']

export function Tutor({ profile, lessons, online, backendConfigured, signedIn, onAsk }: Props) {
  const [question, setQuestion] = useState('')
  const [subjectId, setSubjectId] = useState(profile.subjects[0] ?? 'english')
  const [lessonId, setLessonId] = useState('')
  const [reply, setReply] = useState<TutorReply | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(value = question) {
    const trimmed = value.trim()
    if (!trimmed || busy) return
    if (trimmed.length > 800) { setError('Keep your question under 800 characters so the tutor can focus.'); return }
    setQuestion(trimmed); setError(''); setBusy(true); setReply(null)
    const lesson = lessons.find((item) => item.id === lessonId && item.status === 'published')
    try {
      const result = await onAsk({ question: trimmed, subjectId, topicId: lesson?.topicId, lessonId: lesson?.id })
      setReply(result)
    } catch {
      setReply(localTutorFallback(trimmed, lesson?.title))
      setError('The tutor service is unavailable right now. Here’s an offline study scaffold instead.')
    } finally { setBusy(false) }
  }

  function reset() { setReply(null); setQuestion(''); setError('') }
  const serviceLabel = !backendConfigured ? 'Local-only mode' : reply?.mode === 'gemini' ? 'Gemini responded' : reply?.mode === 'fallback' ? 'Function fallback' : reply?.mode === 'local' ? 'Local study scaffold' : !signedIn ? 'Sign in for AI' : !online ? 'Offline guide' : 'Function not tested'
  const serviceClass = reply?.mode === 'gemini' ? 'available' : 'offline'

  return <div className="page-stack tutor-page"><div className="page-heading-row"><div><span className="eyebrow">A PATIENT STUDY PARTNER</span><h1>Let’s make it click.</h1><p className="page-intro">Ask about a JAMB topic. Get a clear explanation, not just the answer.</p></div><div className={`tutor-service-pill ${serviceClass}`}><span />{serviceLabel}</div></div>
    <div className="tutor-layout"><section className="panel tutor-compose"><div className="tutor-hero"><div className="tutor-orbit"><div className="tutor-orbit-core"><Sparkles size={23} /></div><span className="orbit-dot dot-a"/><span className="orbit-dot dot-b"/><span className="orbit-dot dot-c"/></div><div><span className="eyebrow">GEMINI-POWERED WHEN CONFIGURED</span><h2>Curiosity is a good place to start.</h2><p>Tell me what feels confusing. I’ll break it into a few steps and give you a quick check for understanding.</p></div></div>
      <div className="tutor-context-grid"><label className="field"><span>Subject</span><select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>{profile.subjects.map((id) => <option key={id} value={id}>{subjects.find((subject) => subject.id === id)?.name ?? id}</option>)}</select></label><label className="field"><span>Link to a lesson (optional)</span><select value={lessonId} onChange={(event) => setLessonId(event.target.value)}><option value="">No lesson selected</option>{lessons.filter((lesson) => lesson.status === 'published' && lesson.subjectId === subjectId).map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}</select></label></div>
      <label className="field tutor-question-field"><span>Your question <small>{question.length} / 800</small></span><textarea maxLength={800} rows={4} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="For example: I understand the formula for acceleration, but why does the velocity-time graph’s slope represent it?" /></label><div className="tutor-compose-foot"><span><MessageCircle size={14} /> No passwords, email addresses or profile details go to the tutor.</span><button className="button button-primary" disabled={!question.trim() || busy} onClick={() => submit()}>{busy ? <><LoaderCircle className="spin" size={16} /> Thinking…</> : <>Ask my study buddy <ArrowRight size={15} /></>}</button></div>
      {error && <div className="tutor-error">{!online && <WifiOff size={15} />}{error}</div>}
      {!reply && !busy && <div className="starter-prompts"><span>NOT SURE WHAT TO ASK?</span>{starterPrompts.map((prompt) => <button key={prompt} onClick={() => { setQuestion(prompt); setError('') }}>{prompt}<ArrowRight size={13} /></button>)}</div>}
      {busy && <div className="tutor-thinking"><span className="thinking-pulse"/><span>Finding the clearest way to explain this…</span></div>}
      {reply && <div className="tutor-reply"><div className="reply-header"><span className={`reply-mode-icon ${reply.mode}`}><Sparkles size={15} /></span><div><b>{reply.mode === 'gemini' ? 'A clear explanation' : reply.mode === 'fallback' ? 'Study scaffold' : 'Local study guide'}</b><small>{reply.mode === 'gemini' ? 'Gemini tutor · structured response' : reply.mode === 'fallback' ? 'The tutor function returned its no-AI fallback.' : 'A local scaffold · no generated answer was received.'}</small></div><button className="icon-button" onClick={reset} aria-label="Ask another question"><RotateCcw size={15} /></button></div><p className="reply-answer">{reply.answer}</p>{reply.steps.length > 0 && <div className="reply-steps">{reply.steps.map((step, index) => <div className="reply-step" key={index}><span>{index + 1}</span><p>{step}</p></div>)}</div>}<div className="reply-check"><span><Lightbulb size={15} /></span><div><b>Quick check for you</b><p>{reply.checkQuestion}</p></div></div>{reply.sources.length > 0 && <div className="reply-sources"><BookOpen size={13} /> Context used: {reply.sources.join(', ')}</div>}</div>}
      <div className="tutor-context-note"><Check size={14} /><span>The tutor receives your study question, validated subject/topic labels, and the published lesson context you choose. Requests are rate-limited server-side.</span></div>
    </section><aside className="tutor-side"><div className="panel tutor-boundaries"><span className="eyebrow">HELPFUL BY DESIGN</span><h3>Made for understanding.</h3><div className="boundary-row"><span className="boundary-icon"><BookOpen size={15} /></span><span><b>Learn the reasoning</b><small>Step-by-step explanations, not answer-only shortcuts.</small></span></div><div className="boundary-row"><span className="boundary-icon"><Check size={15} /></span><span><b>Check your understanding</b><small>A short follow-up prompt helps you remember.</small></span></div><div className="boundary-row"><span className="boundary-icon"><WifiOff size={15} /></span><span><b>Still useful offline</b><small>A local study scaffold is available when AI isn’t.</small></span></div></div><div className="tutor-privacy-card"><span className="privacy-lock"><Check size={15} /></span><b>Private, by default.</b><p>Questions are sent only through the secure server function. Your name, account email and passwords are never included.</p></div></aside></div>
  </div>
}

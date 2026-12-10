import { lazy, Suspense, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowDownToLine, Check, CircleHelp, FileSpreadsheet, Layers3, Pencil, Plus, Search, ShieldCheck, Upload, X } from 'lucide-react'
import { CSV_COLUMNS, parseQuestionCsv } from '../lib/csv'
import { subjects } from '../data/learning'
import type { Lesson, Question, Topic } from '../types'
import type { CsvImportResult } from '../lib/csv'

const LessonStudio = lazy(() => import('./LessonStudio').then((module) => ({ default: module.LessonStudio })))

type QuestionDraft = {
  subjectId: string; topicId: string; prompt: string; optionA: string; optionB: string; optionC: string; optionD: string;
  correct: number; explanation: string; difficulty: Question['difficulty']; source: Question['sourceClassification'];
  verification: Question['verificationStatus']; status: Question['status']; examYear: string;
}
interface Props {
  questions: Question[]
  lessons: Lesson[]
  topics: Topic[]
  isAdmin: boolean
  cloudEnabled: boolean
  onImport: (questions: Question[], filename: string) => Promise<{ inserted: number; localOnly: boolean }>
  onCreate: (question: Question) => Promise<void>
  onUpdate: (question: Question) => Promise<void>
  onSaveLesson: (lesson: Lesson) => Promise<void>
  onSaveTopic: (topic: Topic) => Promise<void>
}

const templateUrl = '/templates/question-import-template.csv'
const emptyDraft = (topicId = 'concord'): QuestionDraft => ({
  subjectId: 'english', topicId, prompt: '', optionA: '', optionB: '', optionC: '', optionD: '', correct: 0,
  explanation: '', difficulty: 'foundation', source: 'original_practice', verification: 'pending', status: 'draft', examYear: '',
})

export function ContentStudio({ questions, lessons, topics, isAdmin, cloudEnabled, onImport, onCreate, onUpdate, onSaveLesson, onSaveTopic }: Props) {
  const [section, setSection] = useState<'questions' | 'lessons'>('questions')
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState<CsvImportResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(8)
  const [showCreate, setShowCreate] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<QuestionDraft>(emptyDraft())
  const topicOptions = topics.filter((topic) => topic.subjectId === draft.subjectId)
  const filtered = useMemo(() => questions.filter((question) => `${question.prompt} ${question.topicId} ${question.subjectId} ${question.sourceClassification} ${question.status}`.toLowerCase().includes(query.toLowerCase())), [questions, query])
  const visibleQuestions = filtered.slice(0, visibleCount)

  function openNewQuestion() {
    setEditingId(null); setDraft(emptyDraft(topics.find((topic) => topic.subjectId === 'english')?.id ?? ''))
    setError(''); setNotice(''); setShowCreate(true)
  }

  function openEditQuestion(question: Question) {
    setEditingId(question.id)
    setDraft({
      subjectId: question.subjectId, topicId: question.topicId, prompt: question.prompt,
      optionA: question.options[0], optionB: question.options[1], optionC: question.options[2], optionD: question.options[3],
      correct: question.correctOption, explanation: question.explanation, difficulty: question.difficulty,
      source: question.sourceClassification, verification: question.verificationStatus, status: question.status,
      examYear: question.examYear ? String(question.examYear) : '',
    })
    setError(''); setNotice(''); setShowCreate(true)
  }

  async function handleFile(file?: File) {
    if (!file) return
    setError(''); setNotice(''); setPreview(null); setFileName(file.name)
    try {
      const result = parseQuestionCsv(await file.text())
      const knownTopics = new Set(topics.map((topic) => `${topic.subjectId}:${topic.id}`))
      const validQuestions: Question[] = []
      result.questions.forEach((question, index) => {
        if (!knownTopics.has(`${question.subjectId}:${question.topicId}`)) {
          result.issues.push({ row: index + 2, message: `Topic “${question.topicId}” does not exist for ${question.subjectId}. Add it in Lessons & topics, then re-import.` })
        } else validQuestions.push(question)
      })
      result.questions = validQuestions
      setPreview(result)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not read that CSV.') }
  }

  async function importRows() {
    if (!preview || preview.questions.length === 0) return
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await onImport(preview.questions, fileName)
      setNotice(`${result.inserted} question${result.inserted === 1 ? '' : 's'} ${result.localOnly ? 'saved on this device only' : 'imported to the content bank'}.`)
      setPreview(null); setFileName('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Import failed. Check your permissions and try again.') }
    finally { setBusy(false) }
  }

  async function saveQuestion(event: FormEvent) {
    event.preventDefault(); setError(''); setNotice('')
    if (!draft.topicId || !draft.prompt.trim() || !draft.explanation.trim() || !draft.optionA.trim() || !draft.optionB.trim() || !draft.optionC.trim() || !draft.optionD.trim()) { setError('Complete the subject, topic, question, four options and explanation.'); return }
    if (!topics.some((topic) => topic.id === draft.topicId && topic.subjectId === draft.subjectId)) { setError('Choose a topic in the selected subject. Add a new topic in Lessons & topics if needed.'); return }
    if (draft.status === 'published' && draft.verification !== 'verified') { setError('Mark the answer, explanation and provenance as verified before publishing this question.'); return }
    const question: Question = {
      id: editingId ?? crypto.randomUUID(), subjectId: draft.subjectId, topicId: draft.topicId, prompt: draft.prompt.trim(),
      options: [draft.optionA.trim(), draft.optionB.trim(), draft.optionC.trim(), draft.optionD.trim()], correctOption: draft.correct as 0 | 1 | 2 | 3,
      explanation: draft.explanation.trim(), difficulty: draft.difficulty, examYear: draft.examYear ? Number(draft.examYear) : undefined,
      sourceClassification: draft.source, verificationStatus: draft.verification, status: draft.status, tags: [draft.topicId],
    }
    setBusy(true)
    try {
      if (editingId) await onUpdate(question)
      else await onCreate(question)
      setNotice(`${editingId ? 'Updated' : 'Saved'} question${question.status === 'published' ? ' and made it available to students' : ' as a draft'}.`)
      setShowCreate(false); setEditingId(null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the question. Check topic and admin access.') }
    finally { setBusy(false) }
  }

  if (cloudEnabled && !isAdmin) return <div className="page-stack content-page"><div className="page-heading-row"><div><span className="eyebrow">EDITORIAL WORKSPACE</span><h1>Content studio</h1><p className="page-intro">Manage the questions and syllabus materials students learn from.</p></div></div><div className="panel admin-required"><div className="admin-lock-icon"><ShieldCheck size={25} /></div><h2>Admin access required</h2><p>This workspace can only be used by an administrator. Ask your project owner to grant your Supabase account the admin role; the database enforces the same rule, not just this screen.</p><div className="admin-policy-note"><CircleHelp size={16} /> No imports have been sent or saved.</div></div></div>

  return <div className="page-stack content-page"><div className="page-heading-row"><div><span className="eyebrow">EDITORIAL WORKSPACE</span><h1>{section === 'questions' ? 'Good content changes outcomes.' : 'Build a learning path that sticks.'}</h1><p className="page-intro">{section === 'questions' ? 'Create, verify and grow the question bank students rely on.' : 'Organize syllabus topics and write lessons that lead into practice.'}</p></div>{section === 'questions' && <button className="button button-primary" onClick={openNewQuestion}><Plus size={16} /> Add a question</button>}</div>
    {!cloudEnabled && <div className="local-admin-banner"><AlertCircle size={16} /><span><b>Local authoring mode.</b> Your changes stay in this browser. Connect Supabase and use an admin account to publish to a shared bank.</span></div>}
    <div className="content-tabs" role="tablist" aria-label="Content type"><button role="tab" aria-selected={section === 'questions'} className={section === 'questions' ? 'active' : ''} onClick={() => { setSection('questions'); setError('') }}><FileSpreadsheet size={15} /> Questions <span>{questions.length}</span></button><button role="tab" aria-selected={section === 'lessons'} className={section === 'lessons' ? 'active' : ''} onClick={() => { setSection('lessons'); setError('') }}><Layers3 size={15} /> Lessons & topics <span>{lessons.length} / {topics.length}</span></button></div>
    {notice && <div className="form-success content-notice"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
    {error && !showCreate && section === 'questions' && <div className="form-error content-error"><AlertCircle size={16} />{error}</div>}

    {section === 'questions' ? <><div className="content-studio-grid"><section className="panel import-panel"><div className="import-panel-heading"><span className="upload-icon"><FileSpreadsheet size={19} /></span><div><h2>Bulk import a question set</h2><p>Use the CSV template to keep every question complete, labelled and reviewable.</p></div></div><div className="import-dropzone"><input id="csv-import" type="file" accept=".csv,text/csv" onChange={(event) => handleFile(event.target.files?.[0])} /><label htmlFor="csv-import"><span className="drop-upload-icon"><Upload size={18} /></span><b>{fileName || 'Choose a CSV file'}</b><small>CSV only · Four options and an explanation required</small><span className="button button-outline import-select-button">Browse files</span></label></div><div className="import-help-row"><a className="text-button" href={templateUrl} download><ArrowDownToLine size={14} /> Download the template</a><span><CircleHelp size={14} /> UTF-8 CSV with a header row</span></div>
        {preview && <div className="csv-preview"><div className="csv-preview-header"><div><b>Import preview</b><small>{fileName} · {preview.questions.length} valid row{preview.questions.length === 1 ? '' : 's'}</small></div><button className="icon-button" onClick={() => { setPreview(null); setFileName('') }} aria-label="Clear preview"><X size={16} /></button></div>{preview.issues.length > 0 && <div className="csv-issues"><AlertCircle size={15} /><span>{preview.issues.length} row{preview.issues.length === 1 ? '' : 's'} need attention. First issue: row {preview.issues[0].row} — {preview.issues[0].message}</span></div>}{preview.questions.slice(0, 3).map((question) => <div className="csv-preview-row" key={question.id}><span className="csv-preview-subject">{subjects.find((item) => item.id === question.subjectId)?.short ?? question.subjectId}</span><span>{question.prompt}</span><small>{question.sourceClassification.replaceAll('_', ' ')}</small></div>)}{preview.questions.length > 0 && <button className="button button-primary import-confirm" disabled={busy} onClick={() => void importRows()}>{busy ? 'Importing…' : `Import ${preview.questions.length} valid question${preview.questions.length === 1 ? '' : 's'}`} <ArrowDownToLine size={15} /></button>}</div>}
        <div className="import-guidelines"><span className="eyebrow">EDITORIAL CHECKS</span><div><span><Check size={13} /> Correct answer and clear explanation</span><span><Check size={13} /> Source type and verification status</span><span><Check size={13} /> Past questions verified before publishing</span></div></div>
      </section>
      <section className="panel question-bank-panel"><div className="question-bank-header"><div><span className="eyebrow">QUESTION BANK</span><h2>Questions at a glance</h2></div><span className="question-bank-count"><Layers3 size={14} /> {questions.length} loaded</span></div><label className="search-box bank-search"><Search size={15} /><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(8) }} placeholder="Search prompt, topic or source" /></label><div className="bank-list">{visibleQuestions.map((question) => <div className="bank-row" key={question.id}><span className="bank-subject-dot"/><div><b>{question.prompt}</b><small>{subjects.find((subject) => subject.id === question.subjectId)?.short} · {question.topicId.replaceAll('-', ' ')} · {question.verificationStatus} · {question.status}</small></div><span className={`bank-source source-${question.sourceClassification}`}>{question.sourceClassification === 'verified_past' ? 'Past' : question.sourceClassification === 'ai_generated' ? 'AI' : 'Original'}</span><button className="bank-edit-button" onClick={() => openEditQuestion(question)} aria-label={`Edit question: ${question.prompt}`}><Pencil size={13} /></button></div>)}{filtered.length === 0 && <div className="bank-empty">No questions match that search.</div>}</div>{visibleCount < filtered.length && <button className="bank-load-more" onClick={() => setVisibleCount((count) => count + 8)}>Show more ({filtered.length - visibleCount})</button>}<div className="question-bank-footer"><ShieldCheck size={14} /> Student responses and content publishing have separate security policies.</div></section></div>
      <div className="content-format-note"><CircleHelp size={15} /><span>CSV columns: {CSV_COLUMNS.slice(0, 8).join(', ')} …</span><span>Draft content stays private; publishing is enforced by database row-level security.</span></div></>
      : <Suspense fallback={<div className="screen-loading"><span className="thinking-pulse" />Loading lesson tools…</div>}><LessonStudio lessons={lessons} topics={topics} onSaveLesson={onSaveLesson} onSaveTopic={onSaveTopic} /></Suspense>}

    {showCreate && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setShowCreate(false) }}><section className="create-question-dialog" role="dialog" aria-modal="true" aria-labelledby="create-question-title"><div className="dialog-title-row"><div><span className="eyebrow">QUESTION EDITOR</span><h2 id="create-question-title">{editingId ? 'Review and refine this question.' : 'Write a clear, useful question.'}</h2></div><button className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveQuestion}><div className="form-grid"><label className="field"><span>Subject</span><select value={draft.subjectId} onChange={(event) => { const subjectId = event.target.value; setDraft({ ...draft, subjectId, topicId: topics.find((topic) => topic.subjectId === subjectId)?.id ?? '' }) }}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label className="field"><span>Topic</span><select value={draft.topicId} onChange={(event) => setDraft({ ...draft, topicId: event.target.value })}><option value="">Choose a topic</option>{topicOptions.map((topic) => <option value={topic.id} key={topic.id}>{topic.name} · {topic.id}</option>)}</select></label><label className="field full-field"><span>Question text</span><textarea rows={3} value={draft.prompt} onChange={(event) => setDraft({ ...draft, prompt: event.target.value })} /></label>{(['optionA', 'optionB', 'optionC', 'optionD'] as const).map((key, index) => <label className="field" key={key}><span>Option {String.fromCharCode(65 + index)}</span><input value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></label>)}<label className="field"><span>Correct answer</span><select value={draft.correct} onChange={(event) => setDraft({ ...draft, correct: Number(event.target.value) })}>{['A', 'B', 'C', 'D'].map((letter, index) => <option value={index} key={letter}>{letter}</option>)}</select></label><label className="field"><span>Difficulty</span><select value={draft.difficulty} onChange={(event) => setDraft({ ...draft, difficulty: event.target.value as Question['difficulty'] })}><option value="foundation">Foundation</option><option value="standard">Standard</option><option value="advanced">Advanced</option></select></label><label className="field full-field"><span>Detailed explanation</span><textarea rows={3} value={draft.explanation} onChange={(event) => setDraft({ ...draft, explanation: event.target.value })} /></label><label className="field"><span>Source classification</span><select value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value as Question['sourceClassification'] })}><option value="original_practice">Original practice</option><option value="verified_past">Verified past question</option><option value="ai_generated">AI-generated</option></select></label><label className="field"><span>Verification status</span><select value={draft.verification} onChange={(event) => setDraft({ ...draft, verification: event.target.value as Question['verificationStatus'] })}><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label><label className="field"><span>Publishing status</span><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Question['status'] })}><option value="draft">Draft</option><option value="published">Published</option></select></label><label className="field"><span>Examination year <small>optional</small></span><input type="number" min={1960} max={new Date().getFullYear()} value={draft.examYear} onChange={(event) => setDraft({ ...draft, examYear: event.target.value })} placeholder="e.g. 2024" /></label></div>{error && <div className="form-error">{error}</div>}<div className="dialog-actions"><button className="button button-quiet" type="button" onClick={() => setShowCreate(false)}>Cancel</button><button className="button button-primary" disabled={busy || !topicOptions.length}>{busy ? 'Saving…' : editingId ? 'Save question changes' : 'Save question'} <Check size={15} /></button></div></form></section></div>}
  </div>
}

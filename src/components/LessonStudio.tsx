import { useMemo, useState, type FormEvent } from 'react'
import { BookOpen, Check, ChevronDown, CirclePlus, FileText, Pencil, Plus, Search, ShieldCheck, Tag, X } from 'lucide-react'
import { subjects } from '../data/learning'
import type { Lesson, Topic } from '../types'

interface Props { lessons: Lesson[]; topics: Topic[]; onSaveLesson: (lesson: Lesson) => Promise<void>; onSaveTopic: (topic: Topic) => Promise<void> }
type LessonDraft = Omit<Lesson, 'id'> & { id?: string }
const blankLesson = (subjectId = 'english', topicId = 'concord'): LessonDraft => ({
  subjectId, topicId, title: '', summary: '', body: '## Start with the core idea\n\nWrite a clear explanation here. Add a worked example and a short exam tip.\n\n## Check your understanding\n\nAdd a short recall prompt or common misconception.', estimatedMinutes: 8, level: 'beginner', status: 'draft',
})

export function LessonStudio({ lessons, topics, onSaveLesson, onSaveTopic }: Props) {
  const [lessonDialog, setLessonDialog] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [lessonDraft, setLessonDraft] = useState<LessonDraft>(blankLesson())
  const [topicDialog, setTopicDialog] = useState(false)
  const [topicDraft, setTopicDraft] = useState({ subjectId: 'english', name: '', description: '' })
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(8)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const filtered = useMemo(() => lessons.filter((lesson) => (subjectFilter === 'all' || lesson.subjectId === subjectFilter) && `${lesson.title} ${lesson.summary} ${lesson.topicId}`.toLowerCase().includes(search.toLowerCase())), [lessons, subjectFilter, search])
  const visible = filtered.slice(0, visibleCount)
  const currentTopics = topics.filter((topic) => topic.subjectId === lessonDraft.subjectId)
  const topicSlug = topicDraft.name.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

  function openNewLesson() {
    const subjectId = subjectFilter !== 'all' ? subjectFilter : 'english'
    const firstTopic = topics.find((topic) => topic.subjectId === subjectId)?.id ?? ''
    setLessonDraft(blankLesson(subjectId, firstTopic)); setEditingId(null); setPreview(false); setError(''); setLessonDialog(true)
  }
  function openEditLesson(lesson: Lesson) { setLessonDraft({ ...lesson }); setEditingId(lesson.id); setPreview(false); setError(''); setLessonDialog(true) }

  async function saveLesson(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!lessonDraft.topicId || !lessonDraft.title.trim() || !lessonDraft.summary.trim() || !lessonDraft.body.trim()) { setError('Choose a topic and complete the title, summary and lesson body.'); return }
    const lesson: Lesson = { ...lessonDraft, id: lessonDraft.id ?? crypto.randomUUID(), title: lessonDraft.title.trim(), summary: lessonDraft.summary.trim(), body: lessonDraft.body.trim() }
    setBusy(true)
    try { await onSaveLesson(lesson); setNotice(`${lesson.status === 'published' ? 'Published' : 'Saved'} “${lesson.title}”.`); setLessonDialog(false) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the lesson. Check the subject/topic and your admin access.') }
    finally { setBusy(false) }
  }

  async function saveTopic(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!topicDraft.name.trim() || !topicSlug) { setError('Enter a topic name.'); return }
    if (topics.some((topic) => topic.id === topicSlug)) { setError('That topic ID already exists. Choose a different name.'); return }
    setBusy(true)
    try {
      await onSaveTopic({ id: topicSlug, subjectId: topicDraft.subjectId, name: topicDraft.name.trim(), description: topicDraft.description.trim(), isPublished: true })
      setNotice(`Topic “${topicDraft.name.trim()}” added to the syllabus map.`); setTopicDialog(false); setTopicDraft((current) => ({ ...current, name: '', description: '' }))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the topic. Check admin access.') }
    finally { setBusy(false) }
  }

  async function toggleStatus(lesson: Lesson) {
    const updated: Lesson = { ...lesson, status: lesson.status === 'published' ? 'draft' : 'published' }
    setBusy(true); setError('')
    try { await onSaveLesson(updated); setNotice(`${updated.status === 'published' ? 'Published' : 'Unpublished'} “${lesson.title}”.`) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update lesson status.') }
    finally { setBusy(false) }
  }

  return <div className="lesson-studio">
    {notice && <div className="form-success content-notice"><Check size={15} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
    {error && !lessonDialog && !topicDialog && <div className="form-error content-error">{error}</div>}
    <div className="lesson-studio-top-grid">
      <section className="panel curriculum-panel"><div className="curriculum-header"><div><span className="eyebrow">SYLLABUS MAP</span><h2>Topics give lessons a home.</h2><p>Organize concepts by subject first; questions and lessons connect to a topic ID.</p></div><button className="button button-outline" onClick={() => { setTopicDraft({ subjectId: 'english', name: '', description: '' }); setError(''); setTopicDialog(true) }}><Tag size={14} /> Add topic</button></div><div className="topic-pills">{topics.slice(0, 12).map((topic) => <span className="topic-pill" key={topic.id}><i />{topic.name}<small>{subjects.find((subject) => subject.id === topic.subjectId)?.short ?? topic.subjectId}</small></span>)}{topics.length > 12 && <span className="topic-more">+{topics.length - 12} more topics</span>}</div><div className="topic-panel-foot"><ShieldCheck size={14} /> IDs are stable slugs used by questions, lessons and revision analytics.</div></section>
      <section className="panel lesson-editor-promo"><span className="lesson-promo-icon"><FileText size={18} /></span><span className="eyebrow">LESSON EDITOR</span><h2>Teach the concept before the test.</h2><p>Write syllabus notes with Markdown-style headings, concise worked examples and a recall check.</p><button className="button button-primary" onClick={openNewLesson}><Plus size={15} /> Create a lesson</button></section>
    </div>
    <section className="panel lesson-library-admin"><div className="lesson-admin-header"><div><span className="eyebrow">LEARNING LIBRARY</span><h2>Lessons & syllabus materials</h2><p>{lessons.filter((lesson) => lesson.status === 'published').length} published <i>·</i> {lessons.filter((lesson) => lesson.status === 'draft').length} drafts <i>·</i> {lessons.length} total</p></div></div><div className="lesson-admin-toolbar"><label className="search-box"><Search size={14} /><input value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(8) }} placeholder="Search title, topic or summary" /></label><label className="filter-select"><BookOpen size={14} /><select value={subjectFilter} onChange={(event) => { setSubjectFilter(event.target.value); setVisibleCount(8) }}><option value="all">All subjects</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select><ChevronDown size={13} className="admin-filter-chevron" /></label></div><div className="lesson-admin-list">{visible.map((lesson) => <div className="lesson-admin-row" key={lesson.id}><span className={`lesson-admin-subject subject-${subjects.find((subject) => subject.id === lesson.subjectId)?.color ?? 'blue'}`}><BookOpen size={17} /></span><div className="lesson-admin-copy"><b>{lesson.title}</b><small>{subjects.find((subject) => subject.id === lesson.subjectId)?.name ?? lesson.subjectId} <i>·</i> {topics.find((topic) => topic.id === lesson.topicId)?.name ?? lesson.topicId} <i>·</i> {lesson.estimatedMinutes} min</small></div><span className={`lesson-status ${lesson.status}`}>{lesson.status}</span><button className="lesson-row-action" onClick={() => openEditLesson(lesson)} aria-label={`Edit ${lesson.title}`}><Pencil size={14} /></button><button className={`lesson-publish-action ${lesson.status}`} disabled={busy} onClick={() => void toggleStatus(lesson)}>{lesson.status === 'published' ? 'Unpublish' : 'Publish'}</button></div>)}{visible.length === 0 && <div className="bank-empty">No lessons match this filter yet.</div>}</div>{visibleCount < filtered.length && <button className="button button-outline lesson-load-more" onClick={() => setVisibleCount((count) => count + 8)}>Show more lessons</button>}</section>
    <div className="lesson-editor-note"><ShieldCheck size={14} /><span>Drafts stay private. Published lessons are readable to students; the same Supabase row-level policies protect lesson content.</span></div>

    {lessonDialog && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setLessonDialog(false) }}><section className="create-question-dialog lesson-dialog" role="dialog" aria-modal="true" aria-labelledby="lesson-dialog-title"><div className="dialog-title-row"><div><span className="eyebrow">CURRICULUM EDITOR</span><h2 id="lesson-dialog-title">{editingId ? 'Refine this lesson.' : 'Write a lesson students can use.'}</h2></div><button className="icon-button" onClick={() => setLessonDialog(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveLesson}><div className="form-grid"><label className="field"><span>Subject</span><select value={lessonDraft.subjectId} onChange={(event) => { const subjectId = event.target.value; setLessonDraft({ ...lessonDraft, subjectId, topicId: topics.find((topic) => topic.subjectId === subjectId)?.id ?? '' }) }}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label className="field"><span>Topic</span><select value={lessonDraft.topicId} onChange={(event) => setLessonDraft({ ...lessonDraft, topicId: event.target.value })}><option value="">Choose a topic</option>{currentTopics.map((topic) => <option value={topic.id} key={topic.id}>{topic.name} · {topic.id}</option>)}</select></label><label className="field full-field"><span>Lesson title</span><input value={lessonDraft.title} onChange={(event) => setLessonDraft({ ...lessonDraft, title: event.target.value })} placeholder="e.g. Osmosis and water potential" /></label><label className="field full-field"><span>Short summary <small>Up to 500 characters</small></span><textarea rows={2} maxLength={500} value={lessonDraft.summary} onChange={(event) => setLessonDraft({ ...lessonDraft, summary: event.target.value })} placeholder="What will students understand after this lesson?" /></label><label className="field"><span>Estimated minutes</span><input type="number" min={1} max={180} value={lessonDraft.estimatedMinutes} onChange={(event) => setLessonDraft({ ...lessonDraft, estimatedMinutes: Number(event.target.value) })} /></label><label className="field"><span>Learning level</span><select value={lessonDraft.level} onChange={(event) => setLessonDraft({ ...lessonDraft, level: event.target.value as Lesson['level'] })}><option value="beginner">Beginner foundations</option><option value="advanced">Advanced review</option><option value="all">All learners</option></select></label><label className="field"><span>Publishing status</span><select value={lessonDraft.status} onChange={(event) => setLessonDraft({ ...lessonDraft, status: event.target.value as Lesson['status'] })}><option value="draft">Draft</option><option value="published">Publish to students</option></select></label><label className="field full-field"><span>Lesson body <small>Markdown-style headings: start a line with ##</small></span><textarea className="lesson-body-input" rows={11} value={lessonDraft.body} onChange={(event) => setLessonDraft({ ...lessonDraft, body: event.target.value })} placeholder="## Core idea\n\nExplain the concept in clear language…" /></label></div>{preview && <div className="lesson-preview-panel"><span className="eyebrow">STUDENT PREVIEW</span><h3>{lessonDraft.title || 'Lesson title'}</h3><p>{lessonDraft.summary}</p><div>{lessonDraft.body.split('\n\n').filter(Boolean).slice(0, 6).map((line, index) => line.startsWith('## ') ? <h4 key={index}>{line.slice(3)}</h4> : <p key={index}>{line}</p>)}</div></div>}{error && <div className="form-error">{error}</div>}<div className="dialog-actions"><button className="button button-quiet" type="button" onClick={() => setPreview((value) => !value)}>{preview ? 'Hide preview' : 'Preview lesson'}</button><button className="button button-quiet" type="button" onClick={() => setLessonDialog(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : lessonDraft.status === 'published' ? 'Save & publish' : 'Save draft'} <Check size={15} /></button></div></form></section></div>}

    {topicDialog && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setTopicDialog(false) }}><section className="topic-dialog" role="dialog" aria-modal="true" aria-labelledby="topic-dialog-title"><div className="dialog-title-row"><div><span className="eyebrow">SYLLABUS TOPIC</span><h2 id="topic-dialog-title">Add a topic to the map.</h2></div><button className="icon-button" onClick={() => setTopicDialog(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveTopic}><label className="field"><span>Subject</span><select value={topicDraft.subjectId} onChange={(event) => setTopicDraft({ ...topicDraft, subjectId: event.target.value })}>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subject.name}</option>)}</select></label><label className="field topic-name-field"><span>Topic name</span><input value={topicDraft.name} onChange={(event) => setTopicDraft({ ...topicDraft, name: event.target.value })} placeholder="e.g. Properties of matter" /></label><label className="field topic-name-field"><span>Topic ID <small>generated from name</small></span><input value={topicSlug} readOnly placeholder="topic-id" /></label><label className="field topic-name-field"><span>Description <small>optional</small></span><textarea rows={3} value={topicDraft.description} onChange={(event) => setTopicDraft({ ...topicDraft, description: event.target.value })} placeholder="Short outline of the learning scope" /></label>{error && <div className="form-error">{error}</div>}<div className="dialog-actions"><button className="button button-quiet" type="button" onClick={() => setTopicDialog(false)}>Cancel</button><button className="button button-primary" disabled={busy}><CirclePlus size={15} /> {busy ? 'Saving…' : 'Add topic'}</button></div></form></section></div>}
  </div>
}

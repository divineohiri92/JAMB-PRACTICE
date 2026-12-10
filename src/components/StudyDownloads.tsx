import { useEffect, useState } from 'react'
import { ArrowDownToLine, CheckCircle2, Download, HardDriveDownload, WifiOff, X } from 'lucide-react'
import type { Lesson, Question, StudentProfile } from '../types'
import { cacheLesson, cacheQuestionSet, getCachedQuestions, getDownloadedLessons } from '../lib/offline'

interface Props { open: boolean; profile: StudentProfile; lessons: Lesson[]; questions: Question[]; onClose: () => void }

export function StudyDownloads({ open, profile, lessons, questions, onClose }: Props) {
  const [downloadedLessonIds, setDownloadedLessonIds] = useState<string[]>([])
  const [downloadedSubjects, setDownloadedSubjects] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const publishedLessons = lessons.filter((lesson) => lesson.status === 'published' && profile.subjects.includes(lesson.subjectId))
  useEffect(() => {
    if (!open) return
    Promise.all([getDownloadedLessons(profile.id), getCachedQuestions(profile.id)]).then(([savedLessons, savedQuestions]) => {
      setDownloadedLessonIds(savedLessons.map((lesson) => lesson.lessonId))
      setDownloadedSubjects([...new Set(savedQuestions.map((question) => question.subjectId))])
    }).catch(() => { setDownloadedLessonIds([]); setDownloadedSubjects([]) })
  }, [open, profile.id])
  if (!open) return null
  async function downloadAll() {
    setBusy(true); setMessage('')
    try {
      await Promise.all([
        ...publishedLessons.map((lesson) => cacheLesson(profile.id, lesson)),
        ...profile.subjects.map((subjectId) => cacheQuestionSet(profile.id, subjectId, questions.filter((question) => question.subjectId === subjectId && question.status === 'published'))),
      ])
      const savedLessons = await getDownloadedLessons(profile.id)
      setDownloadedLessonIds(savedLessons.map((lesson) => lesson.lessonId))
      setDownloadedSubjects([...profile.subjects])
      setMessage('Your selected lessons and question sets are saved on this device.')
    } catch { setMessage('This browser could not save the download. Check available device storage and try again.') }
    finally { setBusy(false) }
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="downloads-dialog" role="dialog" aria-modal="true" aria-labelledby="downloads-title"><button className="icon-button downloads-close" onClick={onClose} aria-label="Close"><X size={18} /></button><div className="downloads-icon"><HardDriveDownload size={22} /></div><span className="eyebrow">LEARN EVEN WHEN THE NETWORK DROPS</span><h2 id="downloads-title">Your offline study pack.</h2><p>Save published lessons and practice questions in this browser. Answers are kept privately in IndexedDB and sent only when you’re back online.</p><div className="download-inventory"><div><span className="download-check"><CheckCircle2 size={16} /></span><span><b>{publishedLessons.length} lessons</b><small>{downloadedLessonIds.length} already saved</small></span></div><div><span className="download-check"><CheckCircle2 size={16} /></span><span><b>{profile.subjects.length} subject question sets</b><small>{downloadedSubjects.length} already saved</small></span></div><div><span className="download-check"><WifiOff size={16} /></span><span><b>Your saved answers</b><small>Kept on this device until sync is available</small></span></div></div>{message && <div className="form-success"><CheckCircle2 size={15} />{message}</div>}<button className="button button-primary download-all-button" onClick={downloadAll} disabled={busy}>{busy ? 'Saving for offline…' : 'Download my study pack'} <ArrowDownToLine size={15} /></button><button className="text-button downloads-done" onClick={onClose}>Done <Download size={14} /></button></section></div>
}

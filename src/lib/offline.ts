import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { getUpcomingJambYear } from './examYear'
import type { Attempt, Lesson, Question, StudentProfile, Topic } from '../types'

interface SavedAnswer {
  id: string
  ownerId: string
  questionId: string
  selectedOption: number
  savedAt: string
}
interface QuestionSet {
  id: string
  ownerId: string
  subjectId: string
  questions: Question[]
  savedAt: string
}
interface LessonDownload extends Omit<Lesson, 'id'> {
  id: string
  lessonId: string
  ownerId: string
  savedAt: string
}
interface LessonCompletion {
  id: string
  ownerId: string
  lessonId: string
  completedAt: string
  syncedAt?: string
}
interface SyllabusProgressRecord {
  id: string
  ownerId: string
  examYear: number
  coveredUnitIds: string[]
  updatedAt: string
}
interface DraftQuestion extends Question {
  ownerId: string
  importedAt: string
}
interface LocalLesson extends Omit<Lesson, 'id'> {
  id: string
  lessonId: string
  ownerId: string
}
interface LocalTopic extends Omit<Topic, 'id'> {
  id: string
  topicId: string
  ownerId: string
  updatedAt: string
}

interface LearningDB extends DBSchema {
  profiles: { key: string; value: StudentProfile & { id: string } }
  savedAnswers: { key: string; value: SavedAnswer; indexes: { 'by-owner': string } }
  attempts: { key: string; value: Attempt; indexes: { 'by-owner': string; 'by-answered': string } }
  attemptQueue: { key: string; value: Attempt; indexes: { 'by-owner': string } }
  questionSets: { key: string; value: QuestionSet; indexes: { 'by-owner': string } }
  lessonDownloads: { key: string; value: LessonDownload; indexes: { 'by-owner': string } }
  lessonCompletions: { key: string; value: LessonCompletion; indexes: { 'by-owner': string } }
  syllabusProgress: { key: string; value: SyllabusProgressRecord; indexes: { 'by-owner': string } }
  localLessons: { key: string; value: LocalLesson; indexes: { 'by-owner': string } }
  localTopics: { key: string; value: LocalTopic; indexes: { 'by-owner': string } }
  draftQuestions: { key: string; value: DraftQuestion; indexes: { 'by-owner': string } }
}

let database: Promise<IDBPDatabase<LearningDB>> | undefined
function db() {
  database ??= openDB<LearningDB>('jamb-350-plus', 4, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('profiles')) database.createObjectStore('profiles', { keyPath: 'id' })
      if (!database.objectStoreNames.contains('savedAnswers')) {
        const answers = database.createObjectStore('savedAnswers', { keyPath: 'id' })
        answers.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('attempts')) {
        const attempts = database.createObjectStore('attempts', { keyPath: 'id' })
        attempts.createIndex('by-owner', 'ownerId')
        attempts.createIndex('by-answered', 'answeredAt')
      }
      if (!database.objectStoreNames.contains('attemptQueue')) {
        const queue = database.createObjectStore('attemptQueue', { keyPath: 'id' })
        queue.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('questionSets')) {
        const sets = database.createObjectStore('questionSets', { keyPath: 'id' })
        sets.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('lessonDownloads')) {
        const downloads = database.createObjectStore('lessonDownloads', { keyPath: 'id' })
        downloads.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('lessonCompletions')) {
        const completions = database.createObjectStore('lessonCompletions', { keyPath: 'id' })
        completions.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('syllabusProgress')) {
        const syllabusProgress = database.createObjectStore('syllabusProgress', { keyPath: 'id' })
        syllabusProgress.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('localLessons')) {
        const localLessons = database.createObjectStore('localLessons', { keyPath: 'id' })
        localLessons.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('localTopics')) {
        const localTopics = database.createObjectStore('localTopics', { keyPath: 'id' })
        localTopics.createIndex('by-owner', 'ownerId')
      }
      if (!database.objectStoreNames.contains('draftQuestions')) {
        const drafts = database.createObjectStore('draftQuestions', { keyPath: 'id' })
        drafts.createIndex('by-owner', 'ownerId')
      }
    },
  })
  return database
}

export async function getLocalProfile(ownerId: string) {
  const profile = await (await db()).get('profiles', ownerId)
  return profile ? { ...profile, examYear: Number(profile.examYear ?? getUpcomingJambYear()) } : undefined
}

export const saveLocalProfile = async (ownerId: string, profile: StudentProfile) =>
  (await db()).put('profiles', { ...profile, id: ownerId })

export async function recordAnswer(attempt: Attempt) {
  const database = await db()
  const tx = database.transaction(['attempts', 'attemptQueue', 'savedAnswers'], 'readwrite')
  await Promise.all([
    tx.objectStore('attempts').put(attempt),
    tx.objectStore('attemptQueue').put(attempt),
    tx.objectStore('savedAnswers').put({
      id: `${attempt.ownerId}:${attempt.questionId}`,
      ownerId: attempt.ownerId,
      questionId: attempt.questionId,
      selectedOption: attempt.selectedOption,
      savedAt: attempt.answeredAt,
    }),
    tx.done,
  ])
}

export const getLocalAttempts = async (ownerId: string) => (await db()).getAllFromIndex('attempts', 'by-owner', ownerId)
export const getSavedAnswers = async (ownerId: string) => (await db()).getAllFromIndex('savedAnswers', 'by-owner', ownerId)
export const getQueuedAttempts = async (ownerId: string) => (await db()).getAllFromIndex('attemptQueue', 'by-owner', ownerId)

export async function markAttemptSynced(attemptId: string) {
  const database = await db()
  const attempt = await database.get('attemptQueue', attemptId)
  if (!attempt) return
  const syncedAt = new Date().toISOString()
  const tx = database.transaction(['attempts', 'attemptQueue'], 'readwrite')
  await Promise.all([
    tx.objectStore('attempts').put({ ...attempt, syncedAt }),
    tx.objectStore('attemptQueue').delete(attemptId),
    tx.done,
  ])
}

export async function cacheQuestionSet(ownerId: string, subjectId: string, questions: Question[]) {
  const set: QuestionSet = { id: `${ownerId}:${subjectId}`, ownerId, subjectId, questions, savedAt: new Date().toISOString() }
  await (await db()).put('questionSets', set)
}

export async function getCachedQuestionSets(ownerId: string) {
  return (await db()).getAllFromIndex('questionSets', 'by-owner', ownerId)
}

export async function getCachedQuestions(ownerId: string, subjectIds?: string[]) {
  const sets = await (await db()).getAllFromIndex('questionSets', 'by-owner', ownerId)
  return sets.filter((set) => !subjectIds?.length || subjectIds.includes(set.subjectId)).flatMap((set) => set.questions)
}

export async function cacheLesson(ownerId: string, lesson: Lesson) {
  const { id: lessonId, ...lessonData } = lesson
  const downloaded: LessonDownload = { ...lessonData, id: `${ownerId}:${lessonId}`, lessonId, ownerId, savedAt: new Date().toISOString() }
  await (await db()).put('lessonDownloads', downloaded)
}

export async function getDownloadedLessons(ownerId: string) {
  return (await db()).getAllFromIndex('lessonDownloads', 'by-owner', ownerId)
}

export async function removeStaleDownloadedLessons(ownerId: string, publishedLessonIds: string[]) {
  const database = await db()
  const keep = new Set(publishedLessonIds)
  const saved = await database.getAllFromIndex('lessonDownloads', 'by-owner', ownerId)
  const staleIds = saved.filter((lesson) => !keep.has(lesson.lessonId)).map((lesson) => lesson.id)
  if (!staleIds.length) return
  const tx = database.transaction('lessonDownloads', 'readwrite')
  await Promise.all([...staleIds.map((id) => tx.store.delete(id)), tx.done])
}

export async function saveLocalLesson(ownerId: string, lesson: Lesson) {
  const { id: lessonId, ...lessonData } = lesson
  await (await db()).put('localLessons', { ...lessonData, id: `${ownerId}:${lessonId}`, lessonId, ownerId })
}

export async function getLocalLessons(ownerId: string): Promise<Lesson[]> {
  const items = await (await db()).getAllFromIndex('localLessons', 'by-owner', ownerId)
  return items.map(({ id: _key, lessonId, ownerId: _owner, ...lesson }) => ({ ...lesson, id: lessonId }))
}

export async function saveLocalTopic(ownerId: string, topic: Topic) {
  const { id: topicId, ...topicData } = topic
  await (await db()).put('localTopics', { ...topicData, id: `${ownerId}:${topicId}`, topicId, ownerId, updatedAt: new Date().toISOString() })
}

export async function getLocalTopics(ownerId: string): Promise<Topic[]> {
  const items = await (await db()).getAllFromIndex('localTopics', 'by-owner', ownerId)
  return items.map(({ id: _key, topicId, ownerId: _owner, updatedAt: _updated, ...topic }) => ({ ...topic, id: topicId }))
}

export async function completeLesson(ownerId: string, lessonId: string) {
  const completion: LessonCompletion = { id: `${ownerId}:${lessonId}`, ownerId, lessonId, completedAt: new Date().toISOString() }
  await (await db()).put('lessonCompletions', completion)
}

export async function getLocalLessonCompletions(ownerId: string) {
  return (await db()).getAllFromIndex('lessonCompletions', 'by-owner', ownerId)
}

export async function getPendingLessonCompletions(ownerId: string) {
  return (await getLocalLessonCompletions(ownerId)).filter((completion) => !completion.syncedAt)
}

export async function markLessonCompletionSynced(ownerId: string, lessonId: string) {
  const database = await db()
  const id = `${ownerId}:${lessonId}`
  const completion = await database.get('lessonCompletions', id)
  if (completion) await database.put('lessonCompletions', { ...completion, syncedAt: new Date().toISOString() })
}

export async function getCompletedLessons(ownerId: string) {
  const completed = await getLocalLessonCompletions(ownerId)
  return completed.map((item) => item.lessonId)
}

export async function getSyllabusProgress(ownerId: string, examYear: number) {
  const progress = await (await db()).get('syllabusProgress', `${ownerId}:${examYear}`)
  return progress?.coveredUnitIds ?? []
}

export async function saveSyllabusProgress(ownerId: string, examYear: number, coveredUnitIds: string[]) {
  const record: SyllabusProgressRecord = {
    id: `${ownerId}:${examYear}`, ownerId, examYear,
    coveredUnitIds: [...new Set(coveredUnitIds)], updatedAt: new Date().toISOString(),
  }
  await (await db()).put('syllabusProgress', record)
}

export async function migrateGuestData(ownerId: string) {
  const database = await db()
  const profile = await database.get('profiles', 'guest')
  const existingProfile = await database.get('profiles', ownerId)
  if (profile && !existingProfile) await database.put('profiles', { ...profile, id: ownerId })
  const guestAttempts = await database.getAllFromIndex('attempts', 'by-owner', 'guest')
  for (const attempt of guestAttempts) {
    const existing = await database.get('attempts', attempt.id)
    if (existing?.syncedAt) continue
    const migrated = { ...attempt, ownerId }
    await database.put('attempts', migrated)
    await database.put('attemptQueue', migrated)
    await database.put('savedAnswers', { id: `${ownerId}:${attempt.questionId}`, ownerId, questionId: attempt.questionId, selectedOption: attempt.selectedOption, savedAt: attempt.answeredAt })
  }
  const guestCompletions = await database.getAllFromIndex('lessonCompletions', 'by-owner', 'guest')
  for (const item of guestCompletions) {
    const id = `${ownerId}:${item.lessonId}`
    const existing = await database.get('lessonCompletions', id)
    if (!existing?.syncedAt) await database.put('lessonCompletions', { ...item, id, ownerId })
  }
  const guestSyllabusProgress = await database.getAllFromIndex('syllabusProgress', 'by-owner', 'guest')
  for (const item of guestSyllabusProgress) {
    const id = `${ownerId}:${item.examYear}`
    const existing = await database.get('syllabusProgress', id)
    if (!existing) await database.put('syllabusProgress', { ...item, id, ownerId })
  }
}

export async function saveImportedQuestions(ownerId: string, questions: Question[]) {
  const database = await db()
  const tx = database.transaction('draftQuestions', 'readwrite')
  const importedAt = new Date().toISOString()
  await Promise.all([
    ...questions.map((question) => tx.store.put({ ...question, ownerId, importedAt })),
    tx.done,
  ])
}

export async function getImportedQuestions(ownerId: string) {
  return (await db()).getAllFromIndex('draftQuestions', 'by-owner', ownerId)
}

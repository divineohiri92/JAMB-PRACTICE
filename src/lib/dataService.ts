import type { SupabaseClient, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { lessons as starterLessons, questions as starterQuestions, starterTopics } from '../data/learning'
import { getUpcomingJambYear } from './examYear'
import { cacheLesson, cacheQuestionSet, completeLesson, getCachedQuestions, getCompletedLessons, getDownloadedLessons, getImportedQuestions, getLocalAttempts, getLocalLessons, getLocalTopics, getPendingLessonCompletions, getQueuedAttempts, markAttemptSynced, markLessonCompletionSynced, recordAnswer, removeStaleDownloadedLessons, saveImportedQuestions, saveLocalLesson, saveLocalProfile, saveLocalTopic } from './offline'
import type { Attempt, Lesson, Question, StudentProfile, StudyStep, Topic } from '../types'

export type ContentOrigin = 'supabase' | 'starter' | 'offline'

type PageResult<T> = { data: T[] | null; error: { message: string } | null }

async function readAllPages<T>(fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>, pageSize = 500): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1)
    if (error) throw error
    const page = data ?? []
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}

function asQuestion(row: Record<string, unknown>): Question {
  const options = Array.isArray(row.options) ? row.options.map(String) : ['', '', '', '']
  return {
    id: String(row.id), subjectId: String(row.subject_id), topicId: String(row.topic_id), prompt: String(row.prompt),
    options: [options[0] ?? '', options[1] ?? '', options[2] ?? '', options[3] ?? ''],
    correctOption: Math.max(0, Math.min(3, Number(row.correct_option ?? 0))) as 0 | 1 | 2 | 3,
    explanation: String(row.explanation ?? ''), difficulty: row.difficulty as Question['difficulty'],
    examYear: row.exam_year ? Number(row.exam_year) : undefined,
    sourceClassification: row.source_classification as Question['sourceClassification'],
    verificationStatus: row.verification_status as Question['verificationStatus'],
    status: row.status as Question['status'], tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
  }
}

function asLesson(row: Record<string, unknown>): Lesson {
  return {
    id: String(row.id), subjectId: String(row.subject_id), topicId: String(row.topic_id), title: String(row.title),
    summary: String(row.summary ?? ''), body: String(row.body ?? ''), estimatedMinutes: Number(row.estimated_minutes ?? 5),
    level: (row.level as Lesson['level']) ?? 'all', status: row.status as Lesson['status'],
  }
}

function asTopic(row: Record<string, unknown>): Topic {
  return { id: String(row.id), subjectId: String(row.subject_id), name: String(row.name), description: String(row.description ?? ''), isPublished: Boolean(row.is_published) }
}

export async function loadLearningContent(ownerId: string, subjectIds: string[], includeDraftContent = false) {
  let cachedQuestions: Question[] = []
  let cachedLessons: Awaited<ReturnType<typeof getDownloadedLessons>> = []
  let localQuestions: Awaited<ReturnType<typeof getImportedQuestions>> = []
  let localLessons: Lesson[] = []
  let localTopics: Topic[] = []
  try {
    cachedQuestions = await getCachedQuestions(ownerId, subjectIds)
    cachedLessons = await getDownloadedLessons(ownerId)
    localQuestions = await getImportedQuestions(ownerId)
    localLessons = await getLocalLessons(ownerId)
    localTopics = await getLocalTopics(ownerId)
  } catch { /* IndexedDB can be disabled; seeded content still works. */ }

  const allFallbackQuestions = [...starterQuestions, ...cachedQuestions, ...localQuestions]
  const downloadedLessonData = cachedLessons.map(({ ownerId: _owner, savedAt: _saved, id: _key, lessonId, ...lesson }) => ({ ...lesson, id: lessonId }))
  const allFallbackLessons = [...starterLessons, ...downloadedLessonData, ...localLessons]
  const fallbackTopics = dedupeTopics([...starterTopics, ...localTopics])
  const hasOfflineContent = cachedQuestions.length > 0 || cachedLessons.length > 0 || localQuestions.length > 0 || localLessons.length > 0 || localTopics.length > 0
  const client = supabase
  if (!client) return {
    questions: dedupeQuestions(allFallbackQuestions), lessons: dedupeLessons(allFallbackLessons), topics: fallbackTopics,
    origin: hasOfflineContent ? 'offline' as ContentOrigin : 'starter' as ContentOrigin,
  }

  try {
    const [questionRows, lessonRows, topicRows] = await Promise.all([
      readAllPages((from, to) => {
        let query = client.from('questions').select('*').order('created_at', { ascending: false }).order('id', { ascending: true })
        if (!includeDraftContent) {
          query = query.eq('status', 'published')
          if (subjectIds.length) query = query.in('subject_id', subjectIds)
        }
        return query.range(from, to)
      }),
      readAllPages((from, to) => {
        let query = client.from('lessons').select('*').order('updated_at', { ascending: false }).order('id', { ascending: true })
        if (!includeDraftContent) {
          query = query.eq('status', 'published')
          if (subjectIds.length) query = query.in('subject_id', subjectIds)
        }
        return query.range(from, to)
      }),
      readAllPages((from, to) => {
        let query = client.from('topics').select('id,subject_id,name,description,is_published').order('subject_id').order('display_order').order('id')
        if (!includeDraftContent) {
          query = query.eq('is_published', true)
          if (subjectIds.length) query = query.in('subject_id', subjectIds)
        }
        return query.range(from, to)
      }),
    ])
    const remoteQuestions = questionRows.map((row) => asQuestion(row as Record<string, unknown>))
    const remoteLessons = lessonRows.map((row) => asLesson(row as Record<string, unknown>))
    const remoteTopics = topicRows.map((row) => asTopic(row as Record<string, unknown>))
    // A successful cloud response is authoritative. Do not merge stale bundled or cached
    // rows back into the published bank after an editor has unpublished content.
    const combinedQuestions = dedupeQuestions([...localQuestions, ...remoteQuestions])
    const combinedLessons = dedupeLessons([...localLessons, ...remoteLessons])
    const combinedTopics = dedupeTopics([...localTopics, ...remoteTopics])
    const publishedQuestions = dedupeQuestions([
      ...localQuestions.filter((question) => question.status === 'published'),
      ...remoteQuestions.filter((question) => question.status === 'published'),
    ])
    const publishedLessons = [
      ...localLessons.filter((lesson) => lesson.status === 'published'),
      ...remoteLessons.filter((lesson) => lesson.status === 'published'),
    ]
    try {
      await Promise.all(subjectIds.map((subjectId) => cacheQuestionSet(ownerId, subjectId, publishedQuestions.filter((question) => question.subjectId === subjectId))))
      await Promise.all(remoteLessons.filter((lesson) => lesson.status === 'published').map((lesson) => cacheLesson(ownerId, lesson)))
      await removeStaleDownloadedLessons(ownerId, publishedLessons.map((lesson) => lesson.id))
      await Promise.all(remoteTopics.filter((topic) => topic.isPublished).map((topic) => saveLocalTopic(ownerId, topic)))
    } catch { /* Cloud content remains usable if IndexedDB is full or unavailable. */ }
    return { questions: combinedQuestions, lessons: combinedLessons, topics: combinedTopics, origin: 'supabase' as ContentOrigin }
  } catch {
    return {
      questions: dedupeQuestions(allFallbackQuestions), lessons: dedupeLessons(allFallbackLessons), topics: fallbackTopics,
      origin: hasOfflineContent ? 'offline' as ContentOrigin : 'starter' as ContentOrigin,
    }
  }
}

function dedupeQuestions(items: Question[]) {
  const map = new Map<string, Question>()
  for (const item of items) map.set(item.id, item)
  return [...map.values()]
}
function dedupeLessons(items: Lesson[]) {
  const map = new Map<string, Lesson>()
  for (const item of items) map.set(item.id, item)
  return [...map.values()]
}
function dedupeTopics(items: Topic[]) {
  const map = new Map<string, Topic>()
  for (const item of items) map.set(item.id, item)
  return [...map.values()]
}

export async function loadStudentProfile(client: SupabaseClient, user: User) {
  const { data, error } = await client.from('student_profiles').select('*').eq('user_id', user.id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const profile: StudentProfile = {
    id: user.id, displayName: data.display_name ?? user.user_metadata?.name ?? '', course: data.course ?? '',
    institution: data.institution ?? '', subjects: data.subjects ?? [], examYear: Number(data.exam_year ?? getUpcomingJambYear()),
    targetScore: data.target_score ?? 350, dailyStudyMinutes: data.daily_study_minutes ?? 60,
    experienceLevel: data.experience_level ?? 'beginner',
    updatedAt: data.updated_at ?? new Date().toISOString(),
  }
  await saveLocalProfile(user.id, profile)
  return profile
}

export async function saveStudentProfile(profile: StudentProfile, client?: SupabaseClient | null) {
  await saveLocalProfile(profile.id, profile)
  if (!client) return
  const { error } = await client.from('student_profiles').upsert({
    user_id: profile.id, display_name: profile.displayName, course: profile.course, institution: profile.institution,
    subjects: profile.subjects, exam_year: profile.examYear, target_score: profile.targetScore,
    daily_study_minutes: profile.dailyStudyMinutes, experience_level: profile.experienceLevel,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' })
  if (error) throw error
}

export async function saveStudyPlan(client: SupabaseClient | null, userId: string, plan: StudyStep[]) {
  if (!client) return
  const today = new Date().toISOString().slice(0, 10)
  const { error } = await client.from('study_plans').upsert({ user_id: userId, plan_date: today, plan, updated_at: new Date().toISOString() }, { onConflict: 'user_id,plan_date' })
  if (error) throw error
}

export async function loadAttempts(client: SupabaseClient | null, ownerId: string): Promise<Attempt[]> {
  let local: Attempt[] = []
  try { local = await getLocalAttempts(ownerId) } catch { /* local storage is optional */ }
  if (!client || ownerId === 'guest') return local
  const { data, error } = await client.from('attempts').select('id,user_id,question_id,subject_id,topic_id,selected_option,is_correct,answered_at').eq('user_id', ownerId).order('answered_at', { ascending: false }).limit(500)
  if (error) return local
  const remote: Attempt[] = (data ?? []).map((row) => ({
    id: row.id, ownerId: row.user_id, questionId: row.question_id, subjectId: row.subject_id, topicId: row.topic_id,
    selectedOption: row.selected_option, isCorrect: row.is_correct, answeredAt: row.answered_at,
  }))
  const merged = new Map([...remote, ...local].map((attempt) => [attempt.id, attempt]))
  return [...merged.values()]
}

export async function storeAttempt(attempt: Attempt) {
  await recordAnswer(attempt)
}

export async function syncOfflineAttempts(client: SupabaseClient | null, ownerId: string) {
  if (!client || ownerId === 'guest' || !navigator.onLine) return { synced: 0, pending: 0 }
  const pending = await getQueuedAttempts(ownerId)
  let synced = 0
  for (const attempt of pending) {
    const { error } = await client.from('attempts').upsert({
      id: attempt.id, user_id: ownerId, question_id: attempt.questionId, subject_id: attempt.subjectId,
      topic_id: attempt.topicId, selected_option: attempt.selectedOption, is_correct: attempt.isCorrect, answered_at: attempt.answeredAt,
    }, { onConflict: 'id', ignoreDuplicates: true })
    if (error) break
    await markAttemptSynced(attempt.id)
    synced += 1
  }
  return { synced, pending: Math.max(0, pending.length - synced) }
}

export async function saveLessonCompletion(client: SupabaseClient | null, ownerId: string, lessonId: string) {
  await completeLesson(ownerId, lessonId)
  if (!client || ownerId === 'guest' || !navigator.onLine) return
  const { error } = await client.from('lesson_progress').upsert({ user_id: ownerId, lesson_id: lessonId, completed_at: new Date().toISOString() }, { onConflict: 'user_id,lesson_id' })
  if (error) throw error
  await markLessonCompletionSynced(ownerId, lessonId)
}

export async function loadCompletedLessonIds(client: SupabaseClient | null, ownerId: string) {
  let local: string[] = []
  try { local = await getCompletedLessons(ownerId) } catch { /* local progress remains optional */ }
  if (!client || ownerId === 'guest') return local
  const { data, error } = await client.from('lesson_progress').select('lesson_id').eq('user_id', ownerId)
  if (error) return local
  return [...new Set([...local, ...(data ?? []).map((row) => String(row.lesson_id))])]
}

export async function syncOfflineLessonCompletions(client: SupabaseClient | null, ownerId: string) {
  if (!client || ownerId === 'guest' || !navigator.onLine) return { synced: 0, pending: 0 }
  const pending = await getPendingLessonCompletions(ownerId)
  let synced = 0
  for (const completion of pending) {
    const { error } = await client.from('lesson_progress').upsert({
      user_id: ownerId, lesson_id: completion.lessonId, completed_at: completion.completedAt,
    }, { onConflict: 'user_id,lesson_id' })
    if (error) break
    await markLessonCompletionSynced(ownerId, completion.lessonId)
    synced += 1
  }
  return { synced, pending: Math.max(0, pending.length - synced) }
}

export async function upsertQuestion(client: SupabaseClient | null, ownerId: string, question: Question) {
  if (!client || ownerId === 'guest') {
    await saveImportedQuestions(ownerId, [question])
    return
  }
  const { error } = await client.from('questions').upsert({
    id: question.id, subject_id: question.subjectId, topic_id: question.topicId, prompt: question.prompt, options: question.options,
    correct_option: question.correctOption, explanation: question.explanation, difficulty: question.difficulty,
    exam_year: question.examYear ?? null, source_classification: question.sourceClassification,
    verification_status: question.verificationStatus, status: question.status, tags: question.tags ?? [], created_by: ownerId,
  }, { onConflict: 'id' })
  if (error) throw error
}

export async function upsertLesson(client: SupabaseClient | null, ownerId: string, lesson: Lesson) {
  if (!client || ownerId === 'guest') {
    await saveLocalLesson(ownerId, lesson)
    return
  }
  const { error } = await client.from('lessons').upsert({
    id: lesson.id, subject_id: lesson.subjectId, topic_id: lesson.topicId, title: lesson.title, summary: lesson.summary,
    body: lesson.body, estimated_minutes: lesson.estimatedMinutes, level: lesson.level, status: lesson.status, created_by: ownerId,
  }, { onConflict: 'id' })
  if (error) throw error
}

export async function upsertTopic(client: SupabaseClient | null, ownerId: string, topic: Topic) {
  if (!client || ownerId === 'guest') {
    await saveLocalTopic(ownerId, topic)
    return
  }
  const { error } = await client.from('topics').upsert({
    id: topic.id, subject_id: topic.subjectId, name: topic.name, description: topic.description, is_published: topic.isPublished,
  }, { onConflict: 'id' })
  if (error) throw error
}

export async function insertQuestions(client: SupabaseClient | null, ownerId: string, items: Question[], filename = 'manual-entry.csv') {
  if (!client || ownerId === 'guest') {
    await saveImportedQuestions(ownerId, items)
    return { inserted: items.length, localOnly: true }
  }
  const batchResult = await client.from('question_import_batches').insert({ created_by: ownerId, filename, rows_total: items.length, rows_imported: 0, errors: [] }).select('id').single()
  if (batchResult.error) throw batchResult.error
  let inserted = 0
  for (let index = 0; index < items.length; index += 100) {
    const chunk = items.slice(index, index + 100).map((question) => ({
      id: question.id, subject_id: question.subjectId, topic_id: question.topicId, prompt: question.prompt,
      options: question.options, correct_option: question.correctOption, explanation: question.explanation,
      difficulty: question.difficulty, exam_year: question.examYear ?? null, source_classification: question.sourceClassification,
      verification_status: question.verificationStatus, status: question.status, tags: question.tags ?? [],
      created_by: ownerId,
    }))
    const { data, error } = await client.from('questions').insert(chunk).select('id')
    if (error) {
      await client.from('question_import_batches').update({ rows_imported: inserted, errors: [{ message: error.message, failed_from_row: index + 1 }] }).eq('id', batchResult.data.id)
      throw new Error(`Imported ${inserted} rows before row ${index + 1} failed: ${error.message}`)
    }
    inserted += data?.length ?? chunk.length
  }
  await client.from('question_import_batches').update({ rows_imported: inserted }).eq('id', batchResult.data.id)
  return { inserted, localOnly: false }
}

export async function invokeTutor(client: SupabaseClient | null, payload: { question: string; subjectId?: string; topicId?: string; lessonId?: string }) {
  if (!client) throw new Error('AI tutor Edge Function is not configured.')
  const { data, error } = await client.functions.invoke('ai-tutor', { body: payload })
  if (error) throw error
  return data
}

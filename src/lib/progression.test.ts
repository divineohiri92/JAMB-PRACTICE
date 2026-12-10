import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { getTopicMastery, makeStudyPlan } from './progression'
import type { Attempt, StudentProfile } from '../types'

const profile: StudentProfile = {
  id: 'guest', displayName: 'Ayo', course: 'Engineering', institution: 'University of Lagos',
  subjects: ['english', 'mathematics', 'physics', 'chemistry'], examYear: 2027, targetScore: 350,
  dailyStudyMinutes: 60, experienceLevel: 'beginner', updatedAt: new Date().toISOString(),
}
const attempts: Attempt[] = [
  { id: '1', ownerId: 'guest', questionId: 'q-physics-motion-1', subjectId: 'physics', topicId: 'uniform-acceleration', selectedOption: 0, isCorrect: false, answeredAt: '2026-12-01T10:00:00Z' },
  { id: '2', ownerId: 'guest', questionId: 'q-physics-motion-1', subjectId: 'physics', topicId: 'uniform-acceleration', selectedOption: 0, isCorrect: false, answeredAt: '2026-12-02T10:00:00Z' },
  { id: '3', ownerId: 'guest', questionId: 'q-maths-linear-1', subjectId: 'mathematics', topicId: 'linear-equations', selectedOption: 1, isCorrect: true, answeredAt: '2026-12-03T10:00:00Z' },
]

test('topic mastery groups attempts and calculates accuracy', () => {
  const mastery = getTopicMastery(attempts)
  deepEqual(mastery[0], { subjectId: 'physics', topicId: 'uniform-acceleration', label: 'Uniform acceleration', attempts: 2, correct: 0, score: 0, lastAnswered: '2026-12-02T10:00:00Z' })
  equal(mastery.find((topic) => topic.topicId === 'linear-equations')?.score, 100)
})

test('a weak topic receives repair priority after two low-scoring attempts', () => {
  const plan = makeStudyPlan(profile, attempts)
  ok(plan[0].title.includes('Uniform acceleration'))
  ok(plan.some((step) => step.kind === 'practice' && step.subjectId === 'physics' && step.topicId === 'uniform-acceleration'))
})

test('beginner plans are lesson-led and advanced plans are practice-led', () => {
  const beginnerPlan = makeStudyPlan(profile, [])
  const advancedPlan = makeStudyPlan({ ...profile, experienceLevel: 'advanced' }, [])
  equal(beginnerPlan[0].kind, 'lesson')
  equal(advancedPlan[0].title, 'Warm up with a focused set')
  ok(advancedPlan.find((step) => step.kind === 'practice')!.minutes > beginnerPlan.find((step) => step.kind === 'practice')!.minutes)
})

test('study step durations always add up to the learner’s daily time', () => {
  for (const minutes of [15, 30, 60, 240]) {
    for (const experienceLevel of ['beginner', 'advanced'] as const) {
      const plan = makeStudyPlan({ ...profile, dailyStudyMinutes: minutes, experienceLevel }, [])
      equal(plan.reduce((sum, step) => sum + step.minutes, 0), minutes)
      ok(plan.every((step) => step.minutes >= 5))
    }
  }
})

test('beginner study plans never send students into a draft lesson', () => {
  const draftLesson = {
    id: 'draft-concord', subjectId: 'english', topicId: 'concord', title: 'Private draft', summary: '', body: 'Draft content',
    estimatedMinutes: 5, level: 'beginner' as const, status: 'draft' as const,
  }
  const plan = makeStudyPlan(profile, [], [], [draftLesson])
  equal(plan[0].kind, 'review')
  equal(plan[0].lessonId, undefined)
})

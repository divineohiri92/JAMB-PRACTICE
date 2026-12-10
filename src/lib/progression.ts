import { lessons, questions, subjects, topicNames } from '../data/learning'
import type { Attempt, Lesson, Question, StudentProfile, StudyStep } from '../types'

export interface TopicMastery {
  subjectId: string
  topicId: string
  label: string
  attempts: number
  correct: number
  score: number
  lastAnswered?: string
}

export function getTopicMastery(attempts: Attempt[], questionBank: Question[] = questions): TopicMastery[] {
  const lookup = new Map(questionBank.map((question) => [question.id, question]))
  const groups = new Map<string, TopicMastery>()
  for (const attempt of attempts) {
    const question = lookup.get(attempt.questionId)
    const subjectId = question?.subjectId ?? attempt.subjectId
    const topicId = question?.topicId ?? attempt.topicId
    if (!subjectId || !topicId) continue
    const key = `${subjectId}:${topicId}`
    const group = groups.get(key) ?? {
      subjectId, topicId, label: topicNames[topicId] ?? topicId.replaceAll('-', ' '), attempts: 0, correct: 0, score: 0,
    }
    group.attempts += 1
    group.correct += Number(attempt.isCorrect)
    if (!group.lastAnswered || attempt.answeredAt > group.lastAnswered) group.lastAnswered = attempt.answeredAt
    group.score = Math.round((group.correct / group.attempts) * 100)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.score - b.score || b.attempts - a.attempts)
}

function allocateStudyMinutes(total: number, shares: number[]) {
  const minimumPerStep = 5
  const distributable = Math.max(0, total - minimumPerStep * shares.length)
  const exact = shares.map((share) => distributable * share)
  const whole = exact.map((minutes) => Math.floor(minutes))
  let remainder = distributable - whole.reduce((sum, minutes) => sum + minutes, 0)
  const order = exact.map((minutes, index) => ({ index, fraction: minutes - Math.floor(minutes) }))
    .sort((left, right) => right.fraction - left.fraction)
  for (let index = 0; remainder > 0; index += 1, remainder -= 1) whole[order[index % order.length].index] += 1
  return whole.map((minutes) => minutes + minimumPerStep)
}

export function makeStudyPlan(profile: StudentProfile, attempts: Attempt[], questionBank: Question[] = questions, lessonBank: Lesson[] = lessons): StudyStep[] {
  const mastery = getTopicMastery(attempts, questionBank)
  const preferred = new Set(profile.subjects)
  const weak = mastery.filter((topic) => preferred.has(topic.subjectId) && topic.attempts >= 2 && topic.score < 70)
  const suggested = preferred.size ? [...preferred] : ['english', 'mathematics', 'biology']
  const studyMinutes = Math.max(15, Math.min(profile.dailyStudyMinutes, 240))
  const shares = profile.experienceLevel === 'beginner' ? [0.5, 0.3, 0.2] : [0.2, 0.6, 0.2]
  const [lessonMinutes, practiceMinutes, reviewMinutes] = allocateStudyMinutes(studyMinutes, shares)
  const weakTopic = weak[0]
  const subjectId = weakTopic?.subjectId ?? suggested[0] ?? 'english'
  const topicId = weakTopic?.topicId ?? questionBank.find((q) => q.subjectId === subjectId)?.topicId ?? 'concord'
  const lesson = lessonBank.find((item) => item.status === 'published' && item.subjectId === subjectId && item.topicId === topicId)
  const plan: StudyStep[] = []
  if (lesson && profile.experienceLevel === 'beginner') {
    plan.push({ id: 'step-learn', title: `Learn: ${lesson.title}`, detail: lesson.summary, kind: 'lesson', subjectId: lesson.subjectId, topicId: lesson.topicId, lessonId: lesson.id, minutes: lessonMinutes })
  } else {
    plan.push({ id: 'step-focus', title: weakTopic ? `Repair: ${weakTopic.label}` : 'Warm up with a focused set', detail: weakTopic ? `Your recent accuracy is ${weakTopic.score}%. Review the idea, then try it again.` : `Start with ${subjects.find((s) => s.id === subjectId)?.name ?? subjectId}.`, kind: 'review', subjectId, topicId, minutes: lessonMinutes })
  }
  plan.push({ id: 'step-practice', title: profile.experienceLevel === 'advanced' ? 'Timed CBT sprint' : 'Check your understanding', detail: profile.experienceLevel === 'advanced' ? 'A short, timed set at standard-to-advanced difficulty.' : 'Answer a few questions, then read every explanation.', kind: 'practice', subjectId, topicId, minutes: practiceMinutes })
  plan.push({ id: 'step-review', title: weakTopic ? `Revisit ${weakTopic.label}` : 'Close with active recall', detail: 'Try to explain the key idea without looking, then mark what still feels uncertain.', kind: 'review', subjectId, topicId, minutes: reviewMinutes })
  return plan
}

export function choosePracticeQuestions(profile: StudentProfile, questionBank: Question[], subjectId?: string, count = 10) {
  const selectedSubjects = subjectId ? [subjectId] : profile.subjects
  const candidates = questionBank.filter((question) => selectedSubjects.includes(question.subjectId) && question.status === 'published')
  const ranked = [...candidates].sort((a, b) => {
    if (profile.experienceLevel === 'beginner') {
      const rank = { foundation: 0, standard: 1, advanced: 2 }
      return rank[a.difficulty] - rank[b.difficulty]
    }
    const rank = { advanced: 0, standard: 1, foundation: 2 }
    return rank[a.difficulty] - rank[b.difficulty]
  })
  return ranked.slice(0, Math.min(count, ranked.length))
}

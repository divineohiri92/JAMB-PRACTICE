export type ExperienceLevel = 'beginner' | 'advanced'
export type Difficulty = 'foundation' | 'standard' | 'advanced'
export type QuestionSource = 'verified_past' | 'original_practice' | 'ai_generated'
export type VerificationStatus = 'pending' | 'verified' | 'rejected'
export type ContentStatus = 'draft' | 'published'

export interface StudentProfile {
  id: string
  displayName: string
  course: string
  institution: string
  subjects: string[]
  examYear: number
  targetScore: number
  dailyStudyMinutes: number
  experienceLevel: ExperienceLevel
  updatedAt: string
}

export interface Question {
  id: string
  subjectId: string
  topicId: string
  prompt: string
  options: [string, string, string, string]
  correctOption: 0 | 1 | 2 | 3
  explanation: string
  difficulty: Difficulty
  examYear?: number
  sourceClassification: QuestionSource
  verificationStatus: VerificationStatus
  status: ContentStatus
  tags?: string[]
}

export interface Topic {
  id: string
  subjectId: string
  name: string
  description: string
  isPublished: boolean
}

export interface Lesson {
  id: string
  subjectId: string
  topicId: string
  title: string
  summary: string
  body: string
  estimatedMinutes: number
  level: ExperienceLevel | 'all'
  status: ContentStatus
}

export interface Attempt {
  id: string
  ownerId: string
  questionId: string
  subjectId: string
  topicId: string
  selectedOption: number
  isCorrect: boolean
  answeredAt: string
  syncedAt?: string
}

export interface StudyStep {
  id: string
  title: string
  detail: string
  kind: 'lesson' | 'practice' | 'review'
  subjectId: string
  topicId: string
  minutes: number
  lessonId?: string
}

export interface TutorReply {
  answer: string
  steps: string[]
  checkQuestion: string
  sources: string[]
  mode: 'gemini' | 'fallback' | 'local'
}

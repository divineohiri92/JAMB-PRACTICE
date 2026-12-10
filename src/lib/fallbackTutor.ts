import type { TutorReply } from '../types'

export function localTutorFallback(question: string, lessonTitle?: string): TutorReply {
  const cleanQuestion = question.trim().replace(/\s+/g, ' ')
  return {
    answer: lessonTitle
      ? `Let's reason from “${lessonTitle}”. Break your question into the concept being tested, the information given, and the rule that connects them. I can offer a guided checklist while the tutor service is unavailable.`
      : 'The live tutor is unavailable right now. Use this structured approach: identify the topic, write down the known facts, choose the relevant rule, and check your answer against the original question.',
    steps: [
      `Restate the key idea in your own words: ${cleanQuestion.slice(0, 180)}${cleanQuestion.length > 180 ? '…' : ''}`,
      'Recall the definition, formula or rule that applies; keep units and key terms visible.',
      'Work through one step at a time, then substitute or reread to check the result.',
    ],
    checkQuestion: 'Can you explain why the tempting alternative answer is wrong?',
    sources: lessonTitle ? [lessonTitle] : ['General study method'],
    mode: 'local',
  }
}

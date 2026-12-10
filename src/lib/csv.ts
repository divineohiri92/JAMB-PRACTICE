import { subjects } from '../data/learning'
import type { Difficulty, Question, QuestionSource, VerificationStatus } from '../types'

export const CSV_COLUMNS = [
  'subject_id', 'topic_id', 'question_text', 'option_a', 'option_b', 'option_c', 'option_d',
  'correct_answer', 'explanation', 'difficulty', 'exam_year', 'source_classification', 'verification_status', 'status',
] as const

export interface ImportIssue { row: number; message: string }
export interface CsvImportResult { questions: Question[]; issues: ImportIssue[] }

function parseRows(csv: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const input = csv.replace(/^\uFEFF/, '')
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { field += '"'; index += 1 }
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field.trim()); field = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1
      row.push(field.trim()); field = ''
      if (row.some((cell) => cell.length)) rows.push(row)
      row = []
    } else field += char
  }
  row.push(field.trim())
  if (row.some((cell) => cell.length)) rows.push(row)
  if (quoted) throw new Error('The CSV has an opening quote without a matching closing quote.')
  return rows
}

const sourceValues: QuestionSource[] = ['verified_past', 'original_practice', 'ai_generated']
const verificationValues: VerificationStatus[] = ['pending', 'verified', 'rejected']
const difficultyValues: Difficulty[] = ['foundation', 'standard', 'advanced']

export function parseQuestionCsv(csv: string): CsvImportResult {
  const rows = parseRows(csv)
  if (rows.length < 2) return { questions: [], issues: [{ row: 1, message: 'Add a header row and at least one question.' }] }
  const headers = rows[0].map((header) => header.trim().toLowerCase())
  const missing = CSV_COLUMNS.filter((column) => !headers.includes(column))
  if (missing.length) return { questions: [], issues: [{ row: 1, message: `Missing required columns: ${missing.join(', ')}` }] }
  const positions = Object.fromEntries(headers.map((header, index) => [header, index])) as Record<string, number>
  const questions: Question[] = []
  const issues: ImportIssue[] = []
  rows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    const cell = (name: string) => cells[positions[name]]?.trim() ?? ''
    const subjectId = cell('subject_id')
    const correct = cell('correct_answer').toUpperCase()
    const source = cell('source_classification') as QuestionSource
    const verification = cell('verification_status') as VerificationStatus
    const difficulty = cell('difficulty') as Difficulty
    const status = cell('status')
    const yearText = cell('exam_year')
    const problems: string[] = []
    if (!subjects.some((subject) => subject.id === subjectId)) problems.push(`Unknown subject_id “${subjectId}”`)
    if (!cell('topic_id')) problems.push('topic_id is required')
    if (!cell('question_text')) problems.push('question_text is required')
    for (const option of ['option_a', 'option_b', 'option_c', 'option_d']) if (!cell(option)) problems.push(`${option} is required`)
    if (!['A', 'B', 'C', 'D'].includes(correct)) problems.push('correct_answer must be A, B, C or D')
    if (!cell('explanation')) problems.push('explanation is required')
    if (!difficultyValues.includes(difficulty)) problems.push('difficulty must be foundation, standard or advanced')
    if (yearText && (!/^\d{4}$/.test(yearText) || Number(yearText) < 1960 || Number(yearText) > new Date().getFullYear())) problems.push('exam_year must be a valid year or blank')
    if (!sourceValues.includes(source)) problems.push('source_classification must be verified_past, original_practice or ai_generated')
    if (!verificationValues.includes(verification)) problems.push('verification_status must be pending, verified or rejected')
    if (!['draft', 'published'].includes(status)) problems.push('status must be draft or published')
    if (status === 'published' && verification !== 'verified') problems.push('A question must be editor-verified before publishing')
    if (problems.length) { issues.push({ row: rowNumber, message: problems.join('; ') }); return }
    questions.push({
      id: crypto.randomUUID(), subjectId, topicId: cell('topic_id'), prompt: cell('question_text'),
      options: [cell('option_a'), cell('option_b'), cell('option_c'), cell('option_d')],
      correctOption: ['A', 'B', 'C', 'D'].indexOf(correct) as 0 | 1 | 2 | 3,
      explanation: cell('explanation'), difficulty, examYear: yearText ? Number(yearText) : undefined,
      sourceClassification: source, verificationStatus: verification, status: status as 'draft' | 'published',
      tags: [cell('topic_id')],
    })
  })
  return { questions, issues }
}

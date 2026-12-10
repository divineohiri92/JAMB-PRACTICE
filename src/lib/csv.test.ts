import { test } from 'node:test'
import { equal, match } from 'node:assert/strict'
import { parseQuestionCsv } from './csv'

const headers = 'subject_id,topic_id,question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,difficulty,exam_year,source_classification,verification_status,status'

test('CSV parser accepts a quoted question and preserves commas', () => {
  const csv = `${headers}\nphysics,uniform-acceleration,"A car, starting at rest, speeds up.",2 m/s²,3 m/s²,4 m/s²,6 m/s²,B,"Use a = (v − u) / t, then substitute.",standard,,original_practice,verified,published`
  const result = parseQuestionCsv(csv)
  equal(result.issues.length, 0)
  equal(result.questions.length, 1)
  match(result.questions[0].prompt, /A car, starting at rest/)
  equal(result.questions[0].correctOption, 1)
})

test('CSV parser handles escaped double quotes inside a field', () => {
  const csv = `${headers}\nenglish,concord,"Choose the sentence with a ""singular"" subject.",Each candidate has a card,The candidates has a card,Each candidates have a card,Candidates has cards,A,"Each is singular, so it takes has.",foundation,,original_practice,verified,published`
  const result = parseQuestionCsv(csv)
  equal(result.questions.length, 1)
  match(result.questions[0].prompt, /"singular"/)
})

test('CSV parser reports missing headers and invalid answer keys', () => {
  match(parseQuestionCsv('subject_id,question_text\nphysics,Question').issues[0].message, /Missing required columns/)
  const csv = `${headers}\nphysics,uniform-acceleration,Stem,A,B,C,D,E,Explanation,standard,,original_practice,verified,published`
  match(parseQuestionCsv(csv).issues[0].message, /correct_answer must be A, B, C or D/)
})

test('CSV parser refuses to publish any unverified question', () => {
  const pastQuestion = `${headers}\nphysics,uniform-acceleration,Stem,A,B,C,D,A,Explanation,standard,2024,verified_past,pending,published`
  const generatedQuestion = `${headers}\nphysics,uniform-acceleration,Stem,A,B,C,D,A,Explanation,standard,,ai_generated,pending,published`
  match(parseQuestionCsv(pastQuestion).issues[0].message, /editor-verified before publishing/)
  match(parseQuestionCsv(generatedQuestion).issues[0].message, /editor-verified before publishing/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { getExamYearOptions, getUpcomingJambYear, withSelectedExamYear } from './examYear'

test('the next JAMB cycle becomes the default after the usual first-half exam period', () => {
  assert.equal(getUpcomingJambYear(new Date('2026-12-10T12:00:00Z')), 2027)
  assert.equal(getUpcomingJambYear(new Date('2027-02-01T12:00:00Z')), 2027)
  assert.equal(getUpcomingJambYear(new Date('2027-06-01T12:00:00Z')), 2028)
})

test('year options move forward each cycle and include a saved year outside the current range', () => {
  assert.deepEqual(getExamYearOptions(new Date('2026-12-10T12:00:00Z'), 4), [2027, 2028, 2029, 2030])
  assert.deepEqual(withSelectedExamYear([2027, 2028, 2029], 2026), [2026, 2027, 2028, 2029])
  assert.deepEqual(withSelectedExamYear([2027, 2028, 2029], 2028), [2027, 2028, 2029])
})

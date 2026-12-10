import test from 'node:test'
import assert from 'node:assert/strict'
import { subjects } from '../data/learning'
import { syllabusCatalog, syllabusPlanningNote } from '../data/syllabus'

test('every supported JAMB subject has a detailed syllabus checklist', () => {
  for (const subject of subjects) {
    const units = syllabusCatalog[subject.id]
    assert.ok(units, `${subject.id} has a syllabus outline`)
    assert.ok(units.length >= 6, `${subject.id} has multiple study areas`)
    for (const unit of units) {
      assert.ok(unit.title.trim().length > 4, `${subject.id}/${unit.id} has a clear title`)
      assert.ok(unit.objectives.length >= 3, `${subject.id}/${unit.id} has learning objectives`)
      assert.ok(unit.objectives.every((objective) => objective.trim().length > 10), `${subject.id}/${unit.id} objectives are descriptive`)
    }
  }
})

test('syllabus outline is explicitly labeled as non-official and not year-verified', () => {
  assert.match(syllabusPlanningNote, /general study-planning outline/i)
  assert.match(syllabusPlanningNote, /shared across exam-year choices/i)
  assert.match(syllabusPlanningNote, /not been verified against JAMB’s official syllabus/i)
  assert.match(syllabusPlanningNote, /not complete official syllabus coverage/i)
})

test('syllabus unit IDs are unique within each subject', () => {
  for (const [subjectId, units] of Object.entries(syllabusCatalog)) {
    const ids = units.map((unit) => unit.id)
    assert.equal(new Set(ids).size, ids.length, `${subjectId} has unique unit IDs`)
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {snapshot} from '../src/cloud/statsSync.ts'

const store = (data) => ({...data, get length() { return Object.keys(data).length }, key: (i) => Object.keys(data)[i] ?? null, getItem: (k) => data[k] ?? null})
test('snapshot sums what the browser counts', () => {
  const now = new Date(2026, 11, 14, 10)
  const day = (d) => new Date(2026, 11, d, 9).getTime()
  const s = snapshot(store({
    'medquest.rewards.v1': JSON.stringify({xp: 8100, coins: 5, solved: []}),
    'medquest.bestiary.v1': JSON.stringify({staph: 3, phage: 1, bad: -2}),
    'medquest.answers.v1': JSON.stringify({total: 20, correct: 15}),
    'medquest.focus.sample.v1.a': JSON.stringify({id: 'a', subject: 'S', topic: 'T', minutes: 45, completedAt: day(14)}),
    'medquest.focus.sample.v1.b': JSON.stringify({id: 'b', subject: 'S', topic: 'T', minutes: 30, completedAt: day(13)}),
  }), now)
  assert.deepEqual(s, {day: '2026-12-14', xp: 8100, level: 17, study_minutes: 75, questions: 20, correct: 15, bosses: 4, streak: 2})
})
test('empty or damaged storage gives zeros', () => {
  const s = snapshot(store({'medquest.rewards.v1': '{bad', 'medquest.bestiary.v1': '[1]'}), new Date(2026, 0, 2))
  assert.equal(s.xp, 0); assert.equal(s.level, 1); assert.equal(s.bosses, 0); assert.equal(s.day, '2026-01-02')
})

test('XP from confirmed My Studies topics counts, as it does in the student level', () => {
  assert.equal(snapshot(store({'medquest.rewards.v1': '{"xp":100}', 'medquest.studytotals.v1': '{"xp":40}'}), new Date(2026, 0, 2)).xp, 140)
})

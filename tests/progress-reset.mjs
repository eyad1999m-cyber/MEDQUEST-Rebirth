import assert from 'node:assert/strict'
import test from 'node:test'
import {applyReset} from '../src/cloud/progressReset.ts'

const store = (data) => ({get length() { return Object.keys(data).length }, key: (i) => Object.keys(data)[i] ?? null,
  getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v) }, removeItem: (k) => { delete data[k] }, data})
test('clears progress once per epoch and keeps study content', () => {
  const s = store({'medquest.wallet.v1': '{}', 'medquest.room.held.v1': '[]', 'medquest.social.v1.me': '{}', 'medquest.flashcards.v1': 'cards', 'medquest.rewards.v1': '{"xp":9}', 'medquest.focus.sample.v1.a': '{}',
    'medquest.focus.sample.v1.b': '{}', 'medquest.hospital.v1.other-student': '{}', 'medquest.library.v1': 'books', 'medquest.card.v1': 'card', 'medquest.tour.v1': '{"step":3,"no":1}', 'other': 'x'})
  assert.equal(applyReset(s, null), false)
  assert.equal(applyReset(s, 'r1'), true)
  assert.deepEqual(Object.keys(s.data).sort(), ['medquest.card.v1', 'medquest.flashcards.v1', 'medquest.library.v1', 'medquest.reset.v1', 'medquest.tour.again', 'other'])
  s.setItem('medquest.wallet.v1', '{"spent":1}')
  assert.equal(applyReset(s, 'r1'), false)
  assert.equal(s.getItem('medquest.wallet.v1'), '{"spent":1}')
})

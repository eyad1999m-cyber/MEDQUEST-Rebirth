import assert from 'node:assert/strict'
import test from 'node:test'
import {applyReset} from '../src/cloud/progressReset.ts'

const store = (data) => ({get length() { return Object.keys(data).length }, key: (i) => Object.keys(data)[i] ?? null,
  getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v) }, removeItem: (k) => { delete data[k] }, data})
test('clears every medquest key once per epoch except language, rate-limit marks and the mark', async () => {
  const s = store({'medquest.wallet.v1': '{}', 'medquest.room.held.v1': '[]', 'medquest.social.v1.me': '{}', 'medquest.flashcards.v1': 'cards', 'medquest.rewards.v1': '{"xp":9}', 'medquest.focus.sample.v1.a': '{}',
    'medquest.focus.sample.v1.b': '{}', 'medquest.hospital.v1.other-student': '{}', 'medquest.library.v1': 'books', 'medquest.book.v1.f1': '{}', 'medquest.reader.state.v1.f1': '{}',
    'medquest.planner.v1': '{}', 'medquest.qbank.v5': '{}', 'medquest.flashcards.decks.v1': '[]', 'medquest.card.v1': 'card', 'medquest.lang': 'ar', 'medquest.share.books.v1': 'me',
    'medquest.reset.v1': 'r1', 'medquest.tour.v1': '{"step":3,"no":1}', 'medquest.theme': 'dark', 'medquest.feedback.sent': '1', 'medquest.ai.free-usage.v1': '{}', 'medquest.new.key.v9': '1', 'sb-x-auth-token': 't', 'other': 'x'})
  assert.equal(await applyReset(s, null, false), false)
  assert.equal(await applyReset(s, '', false), false)
  assert.equal(await applyReset(s, 'r1', false), true)
  assert.deepEqual(Object.keys(s.data).sort(), ['medquest.ai.free-usage.v1', 'medquest.feedback.sent', 'medquest.lang', 'medquest.reset.v2', 'other', 'sb-x-auth-token'])
  s.setItem('medquest.library.v1', 'new book')
  assert.equal(await applyReset(s, 'r1', false), false)
  assert.equal(s.getItem('medquest.library.v1'), 'new book')
})
test('a book store that fails to empty leaves everything for the next try', async () => {
  const s = store({'medquest.wallet.v1': '{}'}), real = globalThis.indexedDB
  globalThis.indexedDB = {open: () => { const q = {error: {name: 'UnknownError'}}; queueMicrotask(() => q.onerror()); return q }}
  await assert.rejects(async () => { await applyReset(s, 'r1', true) })
  globalThis.indexedDB = real
  assert.deepEqual(Object.keys(s.data), ['medquest.wallet.v1'])
})
test("one student's reset clears once and leaves other accounts on the device alone", async () => {
  const s = store({'medquest.reset.v2': 'reset-all', 'medquest.library.v1': 'old'})
  assert.equal(await applyReset(s, 'student-1', false), true)
  assert.deepEqual(s.data, {'medquest.reset.v2': 'reset-all', 'medquest.reset.student-1': 'student-1'})
  s.setItem('medquest.library.v1', 'new')
  for (const epoch of ['reset-all', 'student-1', 'reset-all']) assert.equal(await applyReset(s, epoch, false), false)
  assert.equal(await applyReset(s, 'student-2', false), true)
  assert.equal(s.getItem('medquest.library.v1'), null)
})

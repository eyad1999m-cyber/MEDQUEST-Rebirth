import assert from 'node:assert/strict'
import test from 'node:test'
import {phaseAt, clock} from '../src/cloud/roomTimer.ts'

const start = Date.parse('2026-12-14T10:00:00Z'), at = (min) => start + min * 60_000
const room = {focus_minutes: 50, break_minutes: 10, rounds: 4, timer_start: new Date(start).toISOString(), timer_paused: null}

test('shared pomodoro phases', () => {
  assert.equal(phaseAt({...room, timer_start: null}, at(5)).phase, 'idle')
  assert.deepEqual(phaseAt(room, at(7)), {phase: 'focus', round: 1, left: 43 * 60, length: 3000, paused: false})
  assert.deepEqual(phaseAt(room, at(55)), {phase: 'break', round: 1, left: 5 * 60, length: 600, paused: false})
  assert.equal(phaseAt(room, at(60 + 7.83)).round, 2)
  assert.equal(phaseAt(room, at(3 * 60 + 49)).phase, 'focus')
  assert.equal(phaseAt(room, at(3 * 60 + 50)).phase, 'done', 'no break after the last round')
  const paused = {...room, timer_paused: new Date(at(10)).toISOString()}
  assert.equal(phaseAt(paused, at(30)).left, 40 * 60, 'paused clock stands still')
  assert.equal(clock(42 * 60 + 10), '42:10')
})

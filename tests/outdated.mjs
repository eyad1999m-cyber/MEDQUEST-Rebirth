import assert from 'node:assert/strict'
import test from 'node:test'
import {outdated} from '../src/lazyRetry.ts'

test('a page reloads once only when the site serves another version', async () => {
  const kept = {}, ask = (html, entry = '/assets/index-OLD.js', now = 1e12) => {
    globalThis.fetch = async () => { if (html === null) throw new Error('offline'); return {ok: true, text: async () => html} }
    return outdated(entry, now)
  }
  globalThis.sessionStorage = {getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v }}
  assert.equal(await ask(null), false)
  assert.equal(await ask('<script src="/assets/index-OLD.js">'), false)
  assert.equal(await ask('<h1>Bad gateway</h1>'), false)
  assert.equal(await ask('<script src="/assets/index-NEW.js">', null), false)
  assert.equal(await ask('<script src="/assets/index-NEW.js">'), true)
  assert.equal(await ask('<script src="/assets/index-NEW.js">', undefined, 1e12 + 5000), false)
  assert.equal(await ask('<script src="/assets/index-NEW.js">', undefined, 1e12 + 61000), true)
})

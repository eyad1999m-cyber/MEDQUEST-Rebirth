import test from 'node:test'
import assert from 'node:assert/strict'
import {classify} from '../src/avatar/classify.ts'

test('classify finds hair, skin and nothing else', () => {
  // 10x10: hair block on top, skin block below, a blue coat pixel row at the bottom.
  const w = 10, h = 10, d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    d.set(y < 4 ? [110, 45, 55, 255] : y < 9 ? [255, 204, 162, 255] : [40, 90, 160, 255], i)
  }
  d.set([255, 204, 162, 255], (1 * w + 5) * 4) // a bright speck inside the hair stays hair
  const m = classify(d, w, h)
  assert.equal(m[0], 2)
  assert.equal(m[1 * w + 5], 2)
  assert.equal(m[7 * w + 5], 1)
  assert.equal(m[9 * w + 5], 0)
})

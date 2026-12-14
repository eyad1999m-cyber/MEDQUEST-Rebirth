import assert from 'node:assert/strict'
import test from 'node:test'
import {buy, coins, loadDesk, toggle} from '../src/cloud/roomArt.ts'

const store = (data = {}) => ({getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v }})

test('desk items cost coins; one study item and one lamp sit on the desk', () => {
  const s = store({'medquest.rewards.v1': JSON.stringify({xp: 5, coins: 500})})
  assert.equal(buy(s, 'laptop-premium'), false, 'too expensive')
  assert.equal(buy(s, 'laptop-basic'), true)
  assert.equal(buy(s, 'laptop-basic'), false, 'bought once')
  assert.equal(coins(s), 200)
  assert.equal(JSON.parse(s.getItem('medquest.rewards.v1')).xp, 5, 'rest of wallet kept')
  assert.deepEqual(toggle(s, 'lamp-basic'), [], 'not owned')
  buy(s, 'lamp-basic'); buy(s, 'books-basic')
  toggle(s, 'laptop-basic'); toggle(s, 'lamp-basic')
  assert.deepEqual(toggle(s, 'books-basic'), ['lamp-basic', 'books-basic'], 'books replace the laptop, lamp stays')
  assert.deepEqual(toggle(s, 'lamp-basic'), ['books-basic'], 'take off')
  assert.deepEqual(loadDesk(store({'medquest.desk.v1': '{"owned":["x","lamp-basic"],"placed":["lamp-basic","books-basic"]}'})).placed, ['lamp-basic'], 'only owned, known items')
})

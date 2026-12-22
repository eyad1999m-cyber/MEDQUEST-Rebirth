import assert from 'node:assert/strict'
import test from 'node:test'
import {buy, coins, loadDesk, toggle} from '../src/cloud/roomArt.ts'

const store = (data = {}) => ({getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v }, removeItem: (k) => { delete data[k] }, key: (i) => Object.keys(data)[i] ?? null, get length() { return Object.keys(data).length }})

test('desk items cost coins; one study item and one lamp sit on the desk', () => {
  const s = store({'medquest.rewards.v1': JSON.stringify({xp: 11000, coins: 500, solved: []})})
  assert.equal(buy(s, 'laptop-premium'), false, 'too expensive, and level 68')
  assert.equal(buy(store({'medquest.rewards.v1': JSON.stringify({xp: 0, coins: 500, solved: []})}), 'books-basic'), false, 'level 4 first')
  assert.equal(buy(s, 'laptop-basic'), true)
  assert.equal(buy(s, 'laptop-basic'), false, 'bought once')
  assert.equal(coins(s), 200)
  assert.equal(JSON.parse(s.getItem('medquest.rewards.v1')).xp, 11000, 'rest of wallet kept')
  assert.deepEqual(toggle(s, 'lamp-basic'), [], 'not owned')
  buy(s, 'lamp-basic'); buy(s, 'books-basic')
  toggle(s, 'laptop-basic'); toggle(s, 'lamp-basic')
  assert.deepEqual(toggle(s, 'books-basic'), ['lamp-basic', 'books-basic'], 'books replace the laptop, lamp stays')
  assert.deepEqual(toggle(s, 'lamp-basic'), ['books-basic'], 'take off')
  assert.equal(buy(s, 'night'), false, 'night owls is free and owned')
  s.setItem('medquest.rewards.v1', JSON.stringify({xp: 11000, coins: 1000, solved: []}))
  assert.equal(buy(s, 'cafe'), true)
  assert.deepEqual(loadDesk(s).themes, ['night', 'cafe'])
  assert.deepEqual(loadDesk(s).placed, ['books-basic'], 'buying a design keeps the desk')
  assert.deepEqual(loadDesk(store({'medquest.desk.v1': '{"owned":["x","lamp-basic"],"placed":["lamp-basic","books-basic"]}'})).placed, ['lamp-basic'], 'only owned, known items')
})

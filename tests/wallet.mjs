import assert from 'node:assert/strict'
import {readWallet,solve,addCoins,level} from '../src/wallet.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem();assert.deepEqual(readWallet(s),{xp:0,coins:0,solved:[],boostUntil:0})
assert.equal(solve(s,'Heart Sounds:sample-0'),10);assert.equal(solve(s,'Heart Sounds:sample-0'),0,'no farming the same question')
assert.equal(solve(s,'Heart Sounds:sample-1'),10);addCoins(s,15);addCoins(s,-5)
assert.deepEqual(readWallet(s),{xp:20,coins:15,solved:['Heart Sounds:sample-0','Heart Sounds:sample-1'],boostUntil:0})
s.setItem('medquest.rewards.v1','{"xp":-1,"coins":2,"solved":[]}');assert.deepEqual(readWallet(s),{xp:0,coins:0,solved:[],boostUntil:0})
s.setItem('medquest.rewards.v1','{bad');assert.equal(readWallet(s).xp,0)
assert.deepEqual([0,3999,4000,8100].map(level),[1,1,2,3])

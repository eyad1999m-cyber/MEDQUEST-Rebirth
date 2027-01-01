import assert from 'node:assert/strict'
import {readWallet,solve,addCoins,level,grant,drink,multiplier} from '../src/wallet.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem();assert.deepEqual(readWallet(s),{xp:0,coins:0,solved:[],boostUntil:0,pills:0,drinks:{},drink:null})
assert.deepEqual(solve(s,'Heart Sounds:sample-0'),{xp:4,coins:2});assert.equal(solve(s,'Heart Sounds:sample-0'),null,'no farming the same question')
assert.deepEqual(solve(s,'Heart Sounds:sample-1'),{xp:4,coins:2});addCoins(s,15);addCoins(s,-5)
assert.deepEqual(readWallet(s),{xp:8,coins:19,solved:['Heart Sounds:sample-0','Heart Sounds:sample-1'],boostUntil:0,pills:0,drinks:{},drink:null})
s.setItem('medquest.rewards.v1','{"xp":-1,"coins":2,"solved":[]}');assert.deepEqual(readWallet(s),{xp:0,coins:0,solved:[],boostUntil:0,pills:0,drinks:{},drink:null})
s.setItem('medquest.rewards.v1','{bad');assert.equal(readWallet(s).xp,0)
assert.deepEqual([0,199,200,8100].map(level),[1,1,2,17])
// Drinks: kept until drunk, one at a time, strongest boost wins, never stack.
const d=mem();grant(d,{xp:0,coins:0,drink:'tea'});grant(d,{xp:0,coins:0,drink:'redbull'})
assert.deepEqual(readWallet(d).drinks,{tea:1,redbull:1});assert.equal(drink(d,'monster',0),false,'not owned')
assert.equal(drink(d,'tea',0),true);assert.equal(drink(d,'redbull',1000),false,'one drink at a time')
assert.deepEqual(solve(d,'q1',1000),{xp:6,coins:2},'tea 1.5x XP');addCoins(d,5,1000);assert.equal(readWallet(d).coins,7,'tea does not boost coins')
assert.deepEqual(solve(d,'q2',60*60000),{xp:4,coins:2},'tea over after an hour');assert.equal(drink(d,'redbull',60*60000),true)
assert.deepEqual(solve(d,'q3',60*60000+1),{xp:4,coins:8},'red bull 4x question coins');addCoins(d,5,60*60000+1);assert.equal(readWallet(d).coins,37,'red bull 4x coins');assert.deepEqual(readWallet(d).drinks,{})
const w2=readWallet(d);w2.boostUntil=10**13;assert.equal(multiplier(w2,'xp',60*60000+1),2,'Double XP still applies, max not product')
d.setItem('medquest.rewards.v1',JSON.stringify({xp:0,coins:0,solved:[],drinks:{tea:2,beer:3,coffee:-1},drink:{id:'x',until:5}}));assert.deepEqual([readWallet(d).drinks,readWallet(d).drink],[{tea:2},null])
// Pills buy drinks in the Shop.
import {buy,prices} from '../src/wallet.ts'
const p=mem();grant(p,{xp:1000,coins:0,pills:10});assert.equal(buy(p,'nescafe'),false,'too expensive');assert.equal(buy(p,'coffee'),true)
assert.deepEqual([readWallet(p).pills,readWallet(p).drinks],[2,{coffee:1}]);assert.ok(prices.monster>prices.redbull&&prices.redbull>prices.nescafe)

{ // My Studies xp counts toward the total without being stored twice
  const m=new Map([['medquest.studytotals.v1',JSON.stringify({coins:5,xp:30})]]);const t={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}
  assert.equal(readWallet(t).xp,30);grant(t,{xp:4,coins:0});assert.equal(readWallet(t).xp,34)
  assert.equal(JSON.parse([...m].find(([k])=>k!=='medquest.studytotals.v1')[1]).xp,4)
}

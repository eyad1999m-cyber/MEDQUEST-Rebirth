import assert from 'node:assert/strict'
import {readRecord,recordWin,achievements,claim,rewards} from '../src/battle/achievements.ts'
import {readWallet,grant,solve} from '../src/wallet.ts'
import {monsters} from '../src/battle/fight.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem()
recordWin(s,{monster:'staph',questions:3,damage:0,usedItems:false});assert.deepEqual(readRecord(s).wins,{},'short fights do not count')
recordWin(s,{monster:'staph',questions:5,damage:0,usedItems:false})
recordWin(s,{monster:'staph',questions:10,damage:1,usedItems:true})
recordWin(s,{monster:'staph',questions:10,damage:2,usedItems:false})
const r=readRecord(s);assert.deepEqual([r.wins.staph,r.noHelp,r.flawless,r.oneHit],[3,2,1,2]);assert.deepEqual([r.flawlessBy.staph,r.soloBy.staph],[1,2])
const a=Object.fromEntries(achievements(r,monsters).map(x=>[x.id,x]));assert.equal(a['defeat-staph'].stars,1);assert.equal(a['defeat-phage'].stars,0);assert.equal(a['no-help'].stars,1)
assert.deepEqual(claim(s,'defeat-staph',monsters),rewards[0]);assert.equal(claim(s,'defeat-staph',monsters),null,'each star is claimed once');assert.equal(claim(s,'defeat-phage',monsters),null)
for(let i=0;i<9;i++)recordWin(s,{monster:'knight',questions:70,damage:0,usedItems:false})
assert.equal(achievements(readRecord(s),monsters).find(x=>x.id==='flawless').stars,2)
assert.deepEqual(claim(s,'flawless',monsters),rewards[0]);assert.deepEqual(claim(s,'flawless',monsters),rewards[1]);assert.equal(claim(s,'flawless',monsters),null)
s.setItem('medquest.battle.record.v1','{bad');assert.deepEqual(readRecord(s),{wins:{},noHelp:0,flawless:0,oneHit:0,restored:0,flawlessBy:{},soloBy:{},claimed:{}})
// rewards and Double XP
const w=mem();grant(w,{xp:400,coins:200,boost:true},1000);let x=readWallet(w);assert.deepEqual([x.xp,x.coins,x.boostUntil],[400,200,1000+30*60000])
assert.equal(solve(w,'q1',2000).xp,8,'double XP while boosted');assert.equal(solve(w,'q2',1000+30*60000).xp,4,'normal after it ends')
grant(w,{xp:0,coins:0,boost:true},5000);assert.equal(readWallet(w).boostUntil,1000+60*60000,'a second boost extends the first')

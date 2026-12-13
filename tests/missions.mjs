import assert from 'node:assert/strict'
import {missions,pick,claim,rollDrink,drops,weekStart,nextReset,bonusId,readClaimed,dayKey,sizes} from '../src/missions/missions.ts'
import {logActivity,readLog,recordAnswer} from '../src/stats.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
// Sunday 13 Dec 2026, 10:30; week started Saturday 12 Dec.
const now=new Date(2026,11,13,10,30)
assert.equal(dayKey(weekStart(now)),'2026-12-12')
assert.equal(dayKey(weekStart(new Date(2026,11,12,0,0))),'2026-12-12','Saturday starts its own week')
assert.equal(dayKey(weekStart(new Date(2026,11,11,23,0))),'2026-12-05')
assert.equal(nextReset('daily',now),new Date(2026,11,14).getTime())
assert.equal(nextReset('weekly',now),new Date(2026,11,19).getTime())
// Random but stable per period, right sizes, one per kind.
for(const p of ['daily','weekly'])for(const k of ['2026-12-13','2026-12-14','2027-01-02']){
  const a=pick(p,k);assert.equal(a.length,sizes[p]);assert.deepEqual(a,pick(p,k));assert.equal(new Set(a.map(m=>m.kind)).size,a.length)}
assert.notDeepEqual(pick('daily','2026-12-13').map(m=>m.id),pick('daily','2026-12-14').map(m=>m.id))
// Activity counts toward the right period only.
const s=mem()
for(let i=0;i<30;i++)recordAnswer(s,i%2===0)
logActivity(s,['wins','defused','restored'],now)
const today=dayKey(new Date());assert.deepEqual(readLog(s)[today],{answers:30,correct:15,wins:1,defused:1,restored:1})
const log={'2026-12-13':{answers:30,correct:25,wins:1,defused:1,restored:1},'2026-12-11':{answers:400,correct:300,wins:9,defused:9,restored:9}}
const samples=[{minutes:25,completedAt:new Date(2026,11,13,9).getTime()},{minutes:25,completedAt:new Date(2026,11,13,10).getTime()},{minutes:400,completedAt:new Date(2026,11,12,20).getTime()},{minutes:999,completedAt:new Date(2026,11,11,20).getTime()}]
const daily=missions('daily',log,samples,[],now)
assert.ok(daily.every(m=>m.done),'every daily goal is met by today alone: '+daily.map(m=>m.key))
const weekly=missions('weekly',log,samples,[],now)
for(const m of weekly){if(m.key==='focus-360')assert.ok(m.done);if(m.key==='correct-100')assert.ok(!m.done,'Friday is last week')}
// Claim once, unfinished never, bonus only after all.
const c=mem(),[m0,...rest]=daily
assert.deepEqual(claim(c,daily,m0.id,now),{xp:30,coins:15});assert.equal(claim(c,daily,m0.id,now),null,'no double claim')
assert.equal(claim(c,daily,bonusId('daily',now),now),null,'bonus waits for the whole set')
const open=missions('weekly',{},[],[],now);assert.equal(claim(c,open,open[0].id,now),null,'unfinished')
for(const m of rest)claim(c,daily,m.id,now)
assert.deepEqual(claim(c,daily,bonusId('daily',now),now,()=>0.5),{xp:0,coins:20,drink:'tea'})
assert.ok(missions('daily',log,samples,readClaimed(c),now).every(m=>m.claimed))
c.setItem('medquest.missions.v1','{bad');assert.deepEqual(readClaimed(c),[])
s.setItem('medquest.activity.v1','[1]');assert.deepEqual(readLog(s),{})
// Drop tables: 100% each, tea 80% daily, coffee 80% weekly, monster the rarest.
for(const p of ['daily','weekly'])assert.equal(drops[p].reduce((a,[,n])=>a+n,0),100)
assert.deepEqual([0,0.79,0.8,0.919,0.92,0.96,0.98,0.995,0.999999].map(r=>rollDrink('daily',r)),['tea','tea','coffee','coffee','nescafe','nescafe','redbull','monster','monster'])
assert.deepEqual([0,0.79,0.8,0.9,0.96,0.999].map(r=>rollDrink('weekly',r)),['coffee','coffee','nescafe','redbull','monster','monster'])
// Plan day gift: odds climb with hours, once per day.
import {planDrops,planTable,claimPlanDay} from '../src/missions/missions.ts'
for(const p of planDrops)assert.equal(p.table.reduce((a,[,n])=>a+n,0),100)
assert.equal(planTable(90),planDrops[0].table);assert.equal(planTable(120),planDrops[1].table);assert.equal(planTable(9*60),planDrops[3].table)
const chance=(m,id)=>planTable(m).find(([d])=>d===id)[1];assert.ok(chance(60,'monster')<chance(300,'monster')&&chance(300,'monster')<chance(480,'monster'))
const pd=mem();assert.equal(claimPlanDay(pd,'2026-12-13',300,()=>0.999),'monster');assert.equal(claimPlanDay(pd,'2026-12-13',300),null,'one gift per day')

import assert from 'node:assert/strict'
import {level} from "../src/wallet.ts"
import {bump,bumpMax,rows,claimStar,readRec,rewards} from '../src/achievements/engine.ts'
const mem=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem(),by=()=>Object.fromEntries(rows(s).map(r=>[r.id,r]))
for(let i=0;i<10;i++)bump(s,'bomb.defused')
for(let i=0;i<20;i++)bump(s,'bomb.clean')
assert.equal(by()['bomb-defuse'].stars,2)
assert.equal(by()['bomb-clean'].stars,3)
assert.equal(claimStar(s,'nope'),null)
assert.equal(claimStar(s,'rush-right'),null,'nothing to claim')
assert.deepEqual(claimStar(s,'bomb-clean'),{reward:rewards[0],title:undefined})
claimStar(s,'bomb-clean')
assert.deepEqual(claimStar(s,'bomb-clean'),{reward:rewards[2],title:'Bomb Squad'},'third star gives the title')
assert.equal(claimStar(s,'bomb-clean'),null,'each star once')
assert.deepEqual(readRec(s).titles,['Bomb Squad'])
bumpMax(s,'x',5);bumpMax(s,'x',3);assert.equal(readRec(s).counts.x,5)
s.setItem('medquest.ach.v1','{bad');assert.deepEqual(readRec(s),{counts:{},claimed:{},titles:[]})
// derived progress
const d=mem();d.setItem('medquest.hospital.history.v1',JSON.stringify([{patient:1,since:1,end:2,died:false},{patient:2,since:1,end:2,died:true}]))
d.setItem('medquest.rewards.v1',JSON.stringify({xp:4000*5,coins:0,solved:[]}))
const q=Object.fromEntries(rows(d).map(r=>[r.id,r]));assert.equal(q.patients.progress,1,'deaths do not count');assert.equal(q.level.progress,level(4000*5),"level comes from the game XP curve")

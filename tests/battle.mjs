import assert from 'node:assert/strict'
import {monsters,startFight,answer} from '../src/battle/fight.ts'
const staph=monsters[0]
let f=startFight(staph);assert.deepEqual(f,{monsterHp:3,hearts:3,answered:0,result:null})
f=answer(answer(answer(f,true),false),true);assert.deepEqual(f,{monsterHp:1,hearts:2,answered:3,result:null})
f=answer(f,true);assert.equal(f.result,'won')
assert.equal(answer(f,false),f,'a finished fight ignores more answers')
let g=startFight(staph);for(let i=0;i<3;i++)g=answer(g,false);assert.equal(g.result,'lost');assert.equal(g.monsterHp,3)
import {readDefeats,recordDefeat,medal,nextMedal} from '../src/battle/fight.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem();assert.deepEqual(readDefeats(s),{})
assert.equal(recordDefeat(s,'staph'),1);assert.equal(recordDefeat(s,'staph'),2);assert.deepEqual(readDefeats(s),{staph:2})
s.setItem('medquest.bestiary.v1','{bad');assert.deepEqual(readDefeats(s),{},'damaged record resets')
s.setItem('medquest.bestiary.v1','{"staph":-3,"x":"a","y":4}');assert.deepEqual(readDefeats(s),{y:4})
assert.deepEqual([0,1,4,5,14,15,99].map(medal),[null,'Bronze','Bronze','Silver','Silver','Gold','Gold'])
assert.deepEqual(nextMedal(0),['Bronze',1]);assert.deepEqual(nextMedal(5),['Gold',15]);assert.equal(nextMedal(15),null)
import {score} from '../src/battle/fight.ts'
let w=startFight(staph);for(const ok of [true,true,true])w=answer(w,ok);assert.deepEqual(score(w,staph),{correct:3,answered:3,accuracy:1,stars:3})
w=startFight(staph);for(const ok of [true,false,true,true])w=answer(w,ok);assert.equal(score(w,staph).stars,2)
w=startFight(staph);for(const ok of [false,true,false,true,true])w=answer(w,ok);assert.equal(score(w,staph).stars,1)
assert.equal(score(g,staph).stars,0)

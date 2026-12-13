import assert from 'node:assert/strict'
import {monsters,startFight,answer} from '../src/battle/fight.ts'
const staph=monsters[0]
let f=startFight(staph);assert.deepEqual(f,{monsterHp:3,hearts:3,answered:0,result:null})
f=answer(answer(answer(f,true),false),true);assert.deepEqual(f,{monsterHp:1,hearts:2,answered:3,result:null})
f=answer(f,true);assert.equal(f.result,'won')
assert.equal(answer(f,false),f,'a finished fight ignores more answers')
let g=startFight(staph);for(let i=0;i<3;i++)g=answer(g,false);assert.equal(g.result,'lost');assert.equal(g.monsterHp,3)

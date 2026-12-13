import assert from 'node:assert/strict'
import {arm,tick,answer,clock,goalFor} from '../src/defuse/bomb.ts'
let b=arm(2,0);assert.equal(b.endsAt,120000);assert.equal(b.fuseAt,45000);assert.equal(b.goal,6);assert.deepEqual([2,4,5].map(goalFor),[6,12,15])
assert.equal(tick(b,44999).result,null);assert.deepEqual([tick(b,45000).result,tick(b,45000).cause],['boom','fuse'],'45 s fuse per question')
b=answer(b,true,10000);assert.equal(b.fuseAt,55000,'a new question gets a fresh 45 s');assert.equal(b.right,1)
b=answer(b,false,20000);assert.equal(b.endsAt,110000,'a wrong answer burns 10 s');assert.equal(b.wrong,1)
let c=arm(2,0);for(let t=1;t<=6;t++)c=answer(c,true,t*1000);assert.equal(c.result,'defused');assert.equal(answer(c,false,7000),c,'finished bomb ignores answers')
let d=arm(2,0);d={...d,fuseAt:200000};assert.equal(tick(d,120000).cause,'bomb','bomb timer ends the round')
let e=arm(2,0);for(let i=1;i<=10;i++)e=answer(e,false,i*1000);assert.equal(e.endsAt,20000);assert.equal(e.fuseAt,20000,'fuse never outlives the bomb')
let f=arm(2,0);for(let i=1;i<=12;i++)f=answer(f,false,i*1000);assert.equal(f.result,'boom','penalties can blow the bomb')
assert.equal(answer(arm(2,0),true,45000).result,'boom','an answer after the fuse is too late')
assert.deepEqual([clock(120000),clock(59001),clock(-5)],['02:00','01:00','00:00'])
assert.equal(c.stoppedAt,6000,'the clock freezes when defused')

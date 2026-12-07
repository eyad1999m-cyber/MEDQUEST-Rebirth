import assert from 'node:assert/strict'
import {grid,Playback,states,slot} from '../src/sprites/engine.ts'
const img={naturalWidth:96,naturalHeight:64}
const clip=grid(img,'fixture',32,32,5)
assert.equal(states.length,13)
assert.deepEqual(clip.frames[4],{x:32,y:32,offset:{x:0,y:0}})
assert.throws(()=>grid(img,'bad',31,32,4))
assert.throws(()=>grid(img,'bad',32,32,7))
const v={character:'Female',skin:'base',outfit:'resident'}
assert.notEqual(slot(v,'Idle'),slot({...v,outfit:'scrubs'},'Idle'))
const p=new Playback()
p.playing=true
p.advance(60,clip)
p.playing=false
p.advance(900,clip)
p.playing=true
p.advance(65,clip)
assert.equal(p.frame,1)
p.advance(1250,clip)
assert.equal(p.frame,1)
p.advance(1250,{...clip,loop:false})
assert.equal(p.frame,4)
assert.equal(p.playing,false)
console.log('Sprite engine checks passed')
import {rearStates, movement, initialLives} from '../src/sprites/deskRush.ts'
assert.equal(rearStates.length,12)
assert.equal(initialLives,3)
assert.equal(movement.low,'Rear Jump')
assert.equal(movement.high,'Rear Slide')
assert.notEqual(slot(v,'Victory'),slot(v,'Victory','Desk Rush'))


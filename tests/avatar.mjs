import assert from 'node:assert/strict'
import {gradientMap,loadLook,saveLook,original} from '../src/avatar/colors.ts'
// dark, mid, light opaque pixels plus one transparent pixel
const px=new Uint8ClampedArray([0,0,0,255, 128,128,128,255, 255,255,255,255, 9,9,9,0])
gradientMap(px,['#000010','#808090','#ffffff'])
assert.deepEqual([...px.slice(0,3)],[0,0,16])
assert.deepEqual([...px.slice(8,11)],[255,255,255])
assert.ok(px[6]>px[4],'mid pixel takes the ramp tint')
assert.deepEqual([...px.slice(12)],[9,9,9,0],'transparent pixels untouched')
const mem=new Map();const st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}
assert.deepEqual(loadLook(st),original)
saveLook(st,{skin:'Deep',iris:'Blue',hair:'Nope'})
assert.deepEqual(loadLook(st),{skin:'Deep',iris:'Blue',hair:'Brown'},'unknown names fall back')
mem.set('medquest.avatar.v1','{bad');assert.deepEqual(loadLook(st),original)
console.log('avatar ok')

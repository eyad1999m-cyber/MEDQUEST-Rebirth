import assert from 'node:assert/strict'
import {gradientMap,loadLook,saveLook,saveGender,outfitsFor,original,playerLook,studentLook} from '../src/avatar/colors.ts'
// dark, mid, light opaque pixels plus one transparent pixel
const px=new Uint8ClampedArray([0,0,0,255, 128,128,128,255, 255,255,255,255, 9,9,9,0])
gradientMap(px,['#000010','#808090','#ffffff'])
assert.deepEqual([...px.slice(0,3)],[0,0,16])
assert.deepEqual([...px.slice(8,11)],[255,255,255])
assert.ok(px[6]>px[4],'mid pixel takes the ramp tint')
assert.deepEqual([...px.slice(12)],[9,9,9,0],'transparent pixels untouched')
const mem=new Map();const st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}
assert.deepEqual(loadLook(st),original)
saveLook(st,{style:'bun',beard:'goatee',skin:'Deep',iris:'Blue',hair:'Nope'})
assert.deepEqual(loadLook(st),{gender:'male',outfit:'student',style:'bun',beard:'goatee',mustache:'none',skin:'Deep',iris:'Blue',hair:'Brown',facial:'Brown',girlHair:'ponytail',glasses:'none',makeup:'none'},'unknown names fall back')
saveLook(st,{outfit:'legendary'});assert.equal(loadLook(st).outfit,'student','locked outfits are never restored')
saveLook(st,{hair:'Red'});assert.equal(loadLook(st).facial,'Red','older saves: facial hair keeps following the hair color')
saveLook(st,{hair:'Red',facial:'Black'});assert.equal(loadLook(st).facial,'Black')
saveLook(st,{beard:'mutton'});assert.equal(loadLook(st).beard,'none')
saveLook(st,{beard:'handlebar'});assert.deepEqual([loadLook(st).beard,loadLook(st).mustache],['none','handlebar'],'old mustache picks move to the mustache row')
saveLook(st,{style:'mohawk'});assert.equal(loadLook(st).style,'classic')
const all={getItem:k=>k==='medquest.cosmetics.v1'?JSON.stringify({owned:['outfit:burgundy']}):mem.get(k)??null}
saveLook(st,{outfit:'burgundy'});assert.equal(loadLook(all).outfit,'student','women-only outfit is not worn by the male doctor')
saveGender(st,'female');assert.deepEqual([loadLook(all).gender,loadLook(all).outfit],['female','student'],'a coming-soon outfit is not worn, even if bought')
assert.ok(!outfitsFor('male').includes('burgundy'))
mem.set('medquest.avatar.v1','{bad');assert.deepEqual(loadLook(st),original)
console.log('avatar ok')
import {existsSync,readFileSync} from 'node:fs'
import {styles,views,frontOnly,beards,mustaches,facialArt,outfitArt,girlHair,glasses,makeup} from '../src/avatar/colors.ts'
const art=n=>assert.ok(existsSync(new URL(`../public/avatar/${n}.webp`,import.meta.url)),n)
art('body-mask');for(const [id,o] of Object.entries(outfitArt)){art(`f-${id}`);if(o.ownHead)art(`outfit-${id}-head`);if(o.body)art(`outfit-${id}`);if(o.gear)art(`outfit-${id}-gear`)}
for(const [b,f] of Object.entries(facialArt))if(f.shaved)art(`beard-${b}-shaved`)
for(const b in {...beards,...mustaches})if(b!=='none')assert.ok(existsSync(new URL(`../public/avatar/beard-${b}.webp`,import.meta.url)),`${b} art`)
for(const s in styles)for(const v in views)if(v==='front'||!frontOnly.includes(s))assert.ok(existsSync(new URL(`../public/avatar/${s}-${v}.webp`,import.meta.url)),`${s}-${v} art`)
for(const id in outfitArt)if(id!=='surgeon')art(`f-body-${id}`)
for(const s in girlHair)if(s!=='ponytail'){art(`f-hair-${s}`);art(`f-game/${s}-back`);art(`f-game/${s}-side`)}
for(const id in {...glasses,...makeup})if(id!=='none')art(`f-face-${id}`)
art('f-gear-researcher')
const heads=JSON.parse(readFileSync(new URL('../src/avatar/heads.json',import.meta.url),'utf8'))
for(const [sheet,frames] of Object.entries(heads.frames)){art(`f-game/${sheet}`);assert.equal(frames.length,sheet.startsWith('rear')?10:sheet.endsWith('hurt')?2:4,sheet)}
saveLook(st,{gender:'female',girlHair:'hijab',glasses:'round',makeup:'lipstick'});assert.deepEqual([loadLook(st).girlHair,loadLook(st).glasses,loadLook(st).makeup],['hijab','round','lipstick'])
console.log('avatar art ok')
// Another student's bought outfit shows as saved, though it is not bought on this device; and a new student's card decides the doctor.
assert.equal(studentLook({outfit:'navy'}).outfit,'navy')
assert.equal(studentLook({outfit:'legendary'}).outfit,'student')
assert.deepEqual([studentLook({outfit:'burgundy'},'female').outfit,studentLook({outfit:'burgundy'},'male').outfit],['student','student'])
globalThis.localStorage??={getItem:()=>null}
assert.equal(playerLook({avatar:{},gender:'female'}).gender,'female')

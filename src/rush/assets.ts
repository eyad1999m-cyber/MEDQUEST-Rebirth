import {type Character,type Clip} from '../sprites/engine'
import {rearStates,type RearState} from '../sprites/deskRush'
import {catalog,preload} from '../sprites/registry'
import {urls,prefix,key,image,builtin} from './bundled'
import {loadLook} from '../avatar/colors'
import {recolored} from '../avatar/recolor'
export {bundled,builtin} from './bundled'
// The bundled runner wears the white coat, which is the Resident outfit; the rest wear the student sheet (same layout).
// Women have their own white coat sheet too (scripts/female-poses.py).
// shortcut: only the student and coat sheets exist, so every other outfit runs in the student sheet until its own is drawn.
const outfitSheet=(g:Character,outfit:string,coat:HTMLImageElement)=>g==='Female'?image(`characters/female/rear-${outfit==='resident'?'resident':'student'}.png`):outfit==='resident'?Promise.resolve(coat):image('characters/male/rear-student.png')
export type Art={images:Record<string,HTMLImageElement>;actors:Record<Character,Record<RearState,Clip>>}
export async function loadArt():Promise<Art>{
 const look=loadLook(localStorage)
 // Wear the player's skin tone and hair color from the Profile editor.
 const dress=async(clip:Clip)=>{const url=await recolored(clip.image.src,look.gender==='female'?{...look,style:'classic'}:look,[clip.width,clip.height]);if(url===clip.image.src)return clip;const im=new Image();im.src=url;await im.decode();return {...clip,image:im}}
 const local=new Set((await catalog().catch(()=>[])).map(e=>e.id))
 const art:Art={images:{},actors:{Male:{} as Record<RearState,Clip>,Female:{} as Record<RearState,Clip>}}
 await Promise.all(Object.keys(urls).filter(p=>!p.includes('/characters/')).map(async p=>{art.images[p.split('/').pop()!.split('.')[0]]=await image(p.slice(prefix.length))}))
 for(const g of ['Male','Female'] as const)for(const state of rearStates){
 const id=key(g,state)
 const clip=(await (local.has(id)?preload(id):builtin(id))).clip
 art.actors[g][state]=await dress(!local.has(id)?{...clip,image:await outfitSheet(g,look.outfit,clip.image)}:clip)
 }
 return art
}

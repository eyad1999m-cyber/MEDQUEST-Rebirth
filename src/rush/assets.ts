import {type Character,type Clip} from '../sprites/engine'
import {rearStates,type RearState} from '../sprites/deskRush'
import {catalog,preload} from '../sprites/registry'
import {urls,prefix,key,image,builtin} from './bundled'
import {loadLook} from '../avatar/colors'
import {recolored} from '../avatar/recolor'
export {bundled,builtin} from './bundled'
// The bundled runner wears the white coat, which is the Resident outfit; the rest wear the student sheet (same layout).
// shortcut: only the student sheet exists, so every other outfit runs in it until its own sheet is drawn.
const outfitSheet=(outfit:string,coat:HTMLImageElement)=>outfit==='resident'?Promise.resolve(coat):image('characters/male/rear-student.png')
export type Art={images:Record<string,HTMLImageElement>;actors:Record<Character,Record<RearState,Clip>>}
export async function loadArt():Promise<Art>{
 const look=loadLook(localStorage)
 // Wear the player's skin tone and hair color from the Profile editor.
 // shortcut: the female runner only has the white coat sheet so far, whatever outfit is worn.
 const dress=async(clip:Clip)=>{const url=await recolored(clip.image.src,look.gender==='female'?{...look,style:'classic'}:look,[clip.width,clip.height]);if(url===clip.image.src)return clip;const im=new Image();im.src=url;await im.decode();return {...clip,image:im}}
 const local=new Set((await catalog().catch(()=>[])).map(e=>e.id))
 const art:Art={images:{},actors:{Male:{} as Record<RearState,Clip>,Female:{} as Record<RearState,Clip>}}
 await Promise.all(Object.keys(urls).filter(p=>!p.includes('/characters/')).map(async p=>{art.images[p.split('/').pop()!.split('.')[0]]=await image(p.slice(prefix.length))}))
 for(const g of ['Male','Female'] as const)for(const state of rearStates){
 const id=key(g,state)
 const clip=(await (local.has(id)?preload(id):builtin(id))).clip
 art.actors[g][state]=await dress(g==='Male'&&!local.has(id)?{...clip,image:await outfitSheet(look.outfit,clip.image)}:clip)
 }
 return art
}

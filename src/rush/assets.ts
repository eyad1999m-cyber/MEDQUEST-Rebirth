import {type Character,type Clip} from '../sprites/engine'
import {rearStates,type RearState} from '../sprites/deskRush'
import {catalog,preload} from '../sprites/registry'
import {urls,prefix,key,image,builtin} from './bundled'
import {loadLook} from '../avatar/colors'
import {recolored} from '../avatar/recolor'
export {bundled,builtin} from './bundled'
export type Art={images:Record<string,HTMLImageElement>;actors:Record<Character,Record<RearState,Clip>>}
export async function loadArt():Promise<Art>{
 const look=loadLook(localStorage)
 // Wear the player's skin tone and hair color from the Profile editor.
 const dress=async(clip:Clip)=>{const url=await recolored(clip.image.src,look,[clip.width,clip.height]);if(url===clip.image.src)return clip;const im=new Image();im.src=url;await im.decode();return {...clip,image:im}}
 const local=new Set((await catalog().catch(()=>[])).map(e=>e.id))
 const art:Art={images:{},actors:{Male:{} as Record<RearState,Clip>,Female:{} as Record<RearState,Clip>}}
 await Promise.all(Object.keys(urls).filter(p=>!p.includes('/characters/')).map(async p=>{art.images[p.split('/').pop()!.split('.')[0]]=await image(p.slice(prefix.length))}))
 for(const g of ['Male','Female'] as const)for(const state of rearStates){
 const id=key(g,state)
 art.actors[g][state]=await dress((await (local.has(id)?preload(id):builtin(id))).clip)
 }
 return art
}

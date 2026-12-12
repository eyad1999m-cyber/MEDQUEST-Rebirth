import {type Character,type Clip} from '../sprites/engine'
import {rearStates,type RearState} from '../sprites/deskRush'
import {catalog,preload} from '../sprites/registry'
import {urls,prefix,key,image,builtin} from './bundled'
export {bundled,builtin} from './bundled'
export type Art={images:Record<string,HTMLImageElement>;actors:Record<Character,Record<RearState,Clip>>}
export async function loadArt():Promise<Art>{
 const local=new Set((await catalog().catch(()=>[])).map(e=>e.id))
 const art:Art={images:{},actors:{Male:{} as Record<RearState,Clip>,Female:{} as Record<RearState,Clip>}}
 await Promise.all(Object.keys(urls).filter(p=>!p.includes('/characters/')).map(async p=>{art.images[p.split('/').pop()!.split('.')[0]]=await image(p.slice(prefix.length))}))
 for(const g of ['Male','Female'] as const)for(const state of rearStates){
 const id=key(g,state)
 art.actors[g][state]=(await (local.has(id)?preload(id):builtin(id))).clip
 }
 return art
}

import manifest from '../../assets/manifests/ANIMATION_MANIFEST.json'
import {slot,type Character,type Clip} from '../sprites/engine'
import {rearStates,type RearState} from '../sprites/deskRush'
import {catalog,preload,type Metadata} from '../sprites/registry'
const urls=import.meta.glob('../../assets/processed/**/*.png',{eager:true,import:'default',query:'?url'}) as Record<string,string>
const prefix='../../assets/processed/'
function key(character:Character,state:RearState){return slot({character,skin:'default',outfit:'resident'},state,'Desk Rush')}
export const bundled:Record<string,Metadata&{atlas:string}>={}
for(const a of Object.values(manifest)){
 bundled[key(a.gender as Character,a.animation as RearState)]={...a,name:'Temporary · '+a.animation}
}
const cache=new Map<string,Promise<HTMLImageElement>>()
function image(path:string){
 if(!cache.has(path)){
 const im=new Image();im.src=urls[prefix+path]
 cache.set(path,im.decode().then(()=>im).catch(e=>{cache.delete(path);throw e}))
 }
 return cache.get(path)!
}
export async function builtin(id:string){
 const meta=bundled[id]
 return {clip:{...meta,image:await image(meta.atlas)},version:'bundled'}
}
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

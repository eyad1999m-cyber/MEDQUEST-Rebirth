// Bundled temporary Desk Rush sheets. Kept free of registry imports so the
// registry can depend on it statically without an import cycle.
import manifest from '../../assets/manifests/ANIMATION_MANIFEST.json'
import {slot,type Character} from '../sprites/engine'
import type {RearState} from '../sprites/deskRush'
import type {Metadata} from '../sprites/registry'
export const urls=import.meta.glob('../../assets/processed/**/*.png',{eager:true,import:'default',query:'?url'}) as Record<string,string>
export const prefix='../../assets/processed/'
export function key(character:Character,state:RearState){return slot({character,skin:'default',outfit:'resident'},state,'Desk Rush')}
export const bundled:Record<string,Metadata&{atlas:string}>={}
for(const a of Object.values(manifest)){
 bundled[key(a.gender as Character,a.animation as RearState)]={...a,name:'Temporary · '+a.animation}
}
const cache=new Map<string,Promise<HTMLImageElement>>()
export function image(path:string){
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

import {volumes} from '../sound'
const tones:Record<string,number[]>={count:[440],go:[660,880],step:[78],jump:[240,480],land:[110],slide:[160,90],dodge:[310,220],hit:[125,60],correct:[523,659,784],wrong:[330,262],coin:[988,1318],xp:[660,990],heart:[392,523,659],shield:[294,587,880],break:[880,294,147],boost:[330,660],victory:[523,659,784,1046],defeat:[392,330,294,262]}
export class AudioBus{
 ctx?:AudioContext
 get sfx(){return .45*volumes().effects}
 get music(){return .15*volumes().music}
 unlock(){try{this.ctx??=new AudioContext();void this.ctx.resume()}catch{}}
 pause(){void this.ctx?.suspend()}
 dispose(){void this.ctx?.close()}
 play(name:string,beat=0){
 const c=this.ctx;if(!c)return
 const bg=name==='music',vol=bg?this.music:this.sfx
 if(!vol)return
 const notes=bg?[[146,220,294,349,131,196,262,330][beat%8]]:tones[name]??[]
 notes.forEach((f,i)=>{
 const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+i*.09,d=bg?.4:name==='step'?.06:.18
 o.type=bg?'sine':'triangle';o.frequency.value=f
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11*vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d);o.onended=()=>{o.disconnect();g.disconnect()}
 })
 }
}

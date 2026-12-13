import {volumes} from '../sound'
// Desk Rush (and My Hospital) sounds, synthesized: layered oscillators and filtered noise, no files.
type Voice={f:number,to?:number,type?:OscillatorType,d:number,v?:number,at?:number}
type Hiss={f:number,d:number,v?:number,at?:number,q?:number,type?:BiquadFilterType}
const fx:Record<string,{tones?:Voice[],noise?:Hiss[]}>={
 count:{tones:[{f:660,d:.12,type:'square',v:.5},{f:1320,d:.08,v:.3}]},
 go:{tones:[{f:523,d:.12,type:'square',v:.5},{f:784,d:.14,type:'square',v:.5,at:.1},{f:1047,d:.35,type:'triangle',at:.2}]},
 step:{noise:[{f:180,d:.05,v:.35,type:'lowpass'}]},
 jump:{tones:[{f:220,to:660,d:.18,type:'triangle'}],noise:[{f:2500,d:.15,v:.25,q:.5}]},
 land:{tones:[{f:120,to:50,d:.12,v:.9}],noise:[{f:300,d:.08,v:.4,type:'lowpass'}]},
 slide:{noise:[{f:1200,d:.3,v:.4,q:.4},{f:500,d:.3,v:.3,type:'lowpass'}],tones:[{f:300,to:140,d:.25,type:'triangle',v:.4}]},
 dodge:{noise:[{f:3000,d:.14,v:.35,q:.6}],tones:[{f:500,to:900,d:.1,type:'sine',v:.4}]},
 hit:{tones:[{f:160,to:40,d:.35,v:1},{f:420,to:120,d:.18,type:'square',v:.35}],noise:[{f:900,d:.25,v:.8}]},
 correct:{tones:[{f:784,d:.12,type:'triangle'},{f:988,d:.12,type:'triangle',at:.07},{f:1319,d:.4,type:'sine',at:.14},{f:2637,d:.25,v:.25,at:.14}]},
 wrong:{tones:[{f:220,to:180,d:.22,type:'sawtooth',v:.5},{f:165,to:120,d:.35,type:'square',v:.4,at:.12}],noise:[{f:200,d:.2,v:.3,type:'lowpass'}]},
 coin:{tones:[{f:1319,d:.07,type:'square',v:.35},{f:1976,d:.3,type:'square',v:.35,at:.06},{f:3951,d:.25,v:.15,at:.06}]},
 xp:{tones:[{f:660,to:1320,d:.25,type:'triangle'},{f:1760,d:.3,v:.3,at:.12}]},
 heart:{tones:[{f:392,d:.15,type:'triangle'},{f:523,d:.15,type:'triangle',at:.1},{f:659,d:.5,type:'sine',at:.2},{f:131,d:.12,v:.8},{f:110,d:.14,v:.8,at:.18}]},
 // Shield up: a rising power-on hum with a bright shimmer.
 shield:{tones:[{f:150,to:600,d:.45,type:'sawtooth',v:.35},{f:600,to:1200,d:.5,type:'sine',v:.5,at:.15},{f:2400,d:.6,v:.2,at:.3},{f:3200,d:.5,v:.15,at:.38}],noise:[{f:5000,d:.5,v:.15,q:2,at:.2}]},
 // Shield broken: a glassy crack, a falling zap and scattered sparkles.
 break:{noise:[{f:4500,d:.12,v:.8,q:.7},{f:1500,d:.4,v:.4}],tones:[{f:1200,to:150,d:.4,type:'sawtooth',v:.4},{f:2800,d:.15,v:.25,at:.08},{f:3600,d:.12,v:.2,at:.16},{f:2200,d:.2,v:.2,at:.22}]},
 boost:{tones:[{f:330,to:990,d:.35,type:'sawtooth',v:.35},{f:660,to:1980,d:.35,type:'triangle',at:.08}],noise:[{f:2000,d:.4,v:.3,q:.4}]},
 combo:{tones:[{f:1047,d:.1,type:'square',v:.3},{f:1319,d:.1,type:'square',v:.3,at:.06},{f:1568,d:.1,type:'square',v:.3,at:.12},{f:2093,d:.35,type:'triangle',at:.18}]},
 victory:{tones:[523,659,784,1047].map((f,i)=>({f,d:i===3?.7:.18,type:'square' as OscillatorType,v:.4,at:i*.13})).concat([{f:262,d:.9,type:'triangle',v:.6,at:.39}])},
 defeat:{tones:[392,330,294,196].map((f,i)=>({f,to:f*.97,d:i===3?.8:.25,type:'triangle' as OscillatorType,at:i*.2}))},
}
// Background groove, one call per beat (2 per second at 120 bpm): kick, hat, bass and a pluck over Am-F-C-G.
const chords=[[220,262,330],[175,220,262],[262,330,392],[196,247,294]]
export class AudioBus{
 ctx?:AudioContext
 get sfx(){return .45*volumes().effects}
 get music(){return .15*volumes().music}
 unlock(){try{this.ctx??=new AudioContext();void this.ctx.resume()}catch{}}
 pause(){void this.ctx?.suspend()}
 dispose(){void this.ctx?.close()}
 private tone(c:AudioContext,{f,to,type='sine',d,v=1,at=0}:Voice,vol:number){
  const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at
  o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11*vol*v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.02);o.onended=()=>{o.disconnect();g.disconnect()}
 }
 private hiss(c:AudioContext,{f,d,v=1,at=0,q=1,type='bandpass'}:Hiss,vol:number){
  const b=c.createBuffer(1,Math.ceil(c.sampleRate*d),c.sampleRate),x=b.getChannelData(0)
  for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1
  const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+at
  s.buffer=b;fl.type=type;fl.frequency.value=f;fl.Q.value=q
  g.gain.setValueAtTime(.2*vol*v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d)
  s.connect(fl).connect(g).connect(c.destination);s.start(t);s.onended=()=>{s.disconnect();g.disconnect()}
 }
 play(name:string,beat=0){
  const c=this.ctx;if(!c)return
  if(name==='music'){
   const vol=this.music;if(!vol)return
   const chord=chords[Math.floor(beat/8)%4],b=beat%8
   if(b%2===0)this.tone(c,{f:110,to:40,d:.25,v:2.2},vol)
   else this.hiss(c,{f:8000,d:.05,v:.6,type:'highpass'},vol)
   if(b===2||b===6)this.hiss(c,{f:1800,d:.12,v:1.4},vol)
   this.tone(c,{f:chord[0]/2,d:.45,type:'triangle',v:1.4},vol)
   this.tone(c,{f:chord[b%3]*2,d:.22,type:'square',v:.35,at:.25},vol)
   return
  }
  const vol=this.sfx,s=fx[name];if(!vol||!s)return
  s.tones?.forEach(t=>this.tone(c,t,vol));s.noise?.forEach(n=>this.hiss(c,n,vol))
 }
}

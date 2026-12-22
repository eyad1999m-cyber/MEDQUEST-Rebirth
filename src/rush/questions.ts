import type {LectureMCQ} from '../sprites/deskRush'
import {bySubject,QBANK_EVENT,readBank,toRow} from '../qbook/bank.ts'
export const subjects:Record<string,string[]>={Cardiology:['Cardiac Cycle','Heart Sounds'],Anatomy:['Heart Valves']}
type Row=[string,string,string,string,string,string]
const bank:Record<string,Row[]>={
'Cardiac Cycle':[
['Which valve opens as left ventricular ejection begins?','Aortic','Pulmonary','Tricuspid','Mitral','The aortic valve opens when left ventricular pressure exceeds aortic pressure.'],
['During left ventricular ejection, ventricular volume…','Falls','Rises','Stays constant','Doubles','Blood exits through the open aortic valve, reducing chamber volume.'],
['Pressure rises after mitral closure but before aortic opening. Why is volume unchanged?','Both valves are closed','Both valves are open','Blood enters the atrium from the ventricle','The ventricle is relaxed','Neither inlet nor outlet allows flow during isovolumetric contraction.'],
['A tracing shows rising LV pressure at fixed volume. Which event ends this interval?','Aortic opening','Mitral opening','Aortic closure','Mitral closure','Once LV pressure exceeds aortic pressure the outlet opens and ejection begins.']],
'Heart Sounds':[
['Which sound accompanies closure of the atrioventricular valves?','S1','S2','S3','S4','Mitral and tricuspid closure is associated with S1.'],
['S1 occurs near the start of which phase?','Ventricular systole','Ventricular diastole','Passive filling','Atrial systole','The AV valves close near the onset of ventricular contraction.'],
['A student hears S1. Which pair of valves has just closed?','Mitral and tricuspid','Aortic and pulmonary','Mitral and pulmonary','Tricuspid and aortic','S1 is associated with closure of both atrioventricular valves.']],
'Heart Valves':[
['Which valve separates the left atrium and left ventricle?','Mitral','Tricuspid','Pulmonary','Aortic','The mitral valve is the left atrioventricular valve.'],
['Which valve guards the right ventricular outlet?','Pulmonary','Aortic','Tricuspid','Mitral','The pulmonary valve opens into the pulmonary trunk.'],
['Trace flow from the right atrium toward the lungs. Which valves are crossed in order?','Tricuspid then pulmonary','Pulmonary then tricuspid','Mitral then aortic','Tricuspid then aortic','Blood enters the right ventricle through the tricuspid valve and exits through the pulmonary valve.'],
['Which valve prevents backflow from the aorta into the left ventricle?','Aortic','Mitral','Pulmonary','Tricuspid','The aortic valve closes at the left ventricular outlet.']]}
const demoSubjects={...subjects},demoBank={...bank}
/** Adds Library question-book chapters (with answered 4+ choice questions) to the demo lectures, in place so open games see them. */
export function loadBooks(){
for(const k of Object.keys(subjects))delete subjects[k]
for(const k of Object.keys(bank))delete bank[k]
Object.assign(subjects,demoSubjects);Object.assign(bank,demoBank)
for(const [subject,chs] of Object.entries(bySubject(readBank()))){
const names=Object.entries(chs).flatMap(([name,qs])=>{const rows=qs.flatMap(q=>{const r=toRow(q);return r?[r]:[]});if(!rows.length)return[];bank[name]=rows;return[name]})
if(names.length)subjects[subject]=[...(subjects[subject]??[]).filter(n=>!names.includes(n)),...names]
}}
if(typeof window!=='undefined'){loadBooks();window.addEventListener(QBANK_EVENT,loadBooks)}
// One bank question by its "lecture:sample-N" id (the id answers are logged under), choices shuffled.
export function question(id:string):(LectureMCQ&{cue?:string})|null{
const [lecture,passage]=id.split(':'),j=Number(passage?.replace('sample-','')),row=bank[lecture]?.[j]
if(!row)return null
const [stem,a,b,c,d,explanation]=row,correct=Math.floor(Math.random()*4) as LectureMCQ['correct'],choices:[string,string,string,string]=[a,b,c,d]
;[choices[correct],choices[0]]=[choices[0],choices[correct]]
return {stem,choices,correct,explanation,cue:cues[stem],citations:[{lectureId:lecture,passageId:passage,page:1}]}
}
// The words in each stem that unlock the answer (highlighted in Revenge Mode's review).
const cues:Record<string,string>={"Which valve opens as left ventricular ejection begins?": "ejection begins", "During left ventricular ejection, ventricular volume…": "ejection", "Pressure rises after mitral closure but before aortic opening. Why is volume unchanged?": "after mitral closure but before aortic opening", "A tracing shows rising LV pressure at fixed volume. Which event ends this interval?": "rising LV pressure at fixed volume", "Which sound accompanies closure of the atrioventricular valves?": "atrioventricular valves", "S1 occurs near the start of which phase?": "S1", "A student hears S1. Which pair of valves has just closed?": "hears S1", "Which valve separates the left atrium and left ventricle?": "left atrium and left ventricle", "Which valve guards the right ventricular outlet?": "right ventricular outlet", "Trace flow from the right atrium toward the lungs. Which valves are crossed in order?": "right atrium toward the lungs", "Which valve prevents backflow from the aorta into the left ventricle?": "backflow from the aorta"}
/** book: lecture after lecture, as printed. random: all shuffled. Left out: lectures take turns, long books start at a random spot. */
export type Order='book'|'random'
export interface SessionProvider {deck(lectures:string[],count:number,order?:Order):LectureMCQ[]}
export const demo:SessionProvider={deck(ids,count,order){
const at=(id:string,j:number)=>bank[id]?.[j]?[{id,j,row:bank[id][j]}]:[]
const printed=Object.values(subjects).flat().filter(id=>ids.includes(id)) // the book's lecture order, not the order they were ticked
const rows=order?printed.flatMap(id=>(bank[id]??[]).flatMap((_,j)=>at(id,j))):Array.from({length:Math.max(4,...ids.map(id=>bank[id]?.length??0))},(_,i)=>ids.flatMap(id=>at(id,i))).flat()
if(order==='random')for(let i=rows.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[rows[i],rows[k]]=[rows[k],rows[i]]}
if(!order&&rows.length>16)rows.push(...rows.splice(0,Math.floor(Math.random()*rows.length)))
return Array.from({length:count},(_,i)=>{
const {id,j,row:[stem,a,b,c,d,explanation]}=rows[i%rows.length]
const correct=Math.floor(Math.random()*4) as LectureMCQ['correct'],choices:[string,string,string,string]=[a,b,c,d]
;[choices[correct],choices[0]]=[choices[0],choices[correct]]
return {stem,choices,correct,explanation,citations:[{lectureId:id,passageId:'sample-'+j,page:id==='Cardiac Cycle'?4:id==='Heart Sounds'?2:1}]}
})
}}

import type {LectureMCQ} from '../sprites/deskRush'
import {bySubject,QBANK_EVENT,readBank,toRow} from '../qbook/bank.ts'
/** Filled only from the student's own question books: subject -> lectures, lecture -> its questions. Empty until one is uploaded. */
export const subjects:Record<string,string[]>={}
const bank:Record<string,NonNullable<ReturnType<typeof toRow>>[]>={}
/** Adds Library question-book chapters (with answered 4+ choice questions) in place, so open games see them. */
export function loadBooks(){
for(const k of Object.keys(subjects))delete subjects[k]
for(const k of Object.keys(bank))delete bank[k]
for(const [subject,chs] of Object.entries(bySubject(readBank()))){
const names=Object.entries(chs).flatMap(([name,qs])=>{const rows=qs.flatMap(q=>{const r=toRow(q);return r?[r]:[]});if(!rows.length)return[];bank[name]=rows;return[name]})
if(names.length)subjects[subject]=[...(subjects[subject]??[]).filter(n=>!names.includes(n)),...names]
}}
if(typeof window!=='undefined'){loadBooks();window.addEventListener(QBANK_EVENT,loadBooks)}
// One bank question by its "lecture:sample-N" id (the id answers are logged under), choices shuffled.
export function question(id:string):LectureMCQ|null{
const [lecture,passage]=id.split(':'),j=Number(passage?.replace('sample-','')),row=bank[lecture]?.[j]
if(!row)return null
const [stem,a,b,c,d,explanation,mark]=row,correct=Math.floor(Math.random()*4) as LectureMCQ['correct'],choices:[string,string,string,string]=[a,b,c,d]
;[choices[correct],choices[0]]=[choices[0],choices[correct]]
return {stem,choices,correct,explanation,mark,citations:[{lectureId:lecture,passageId:passage}]}
}
/** book: lecture after lecture, as printed. random: all shuffled. Left out: lectures take turns, long books start at a random spot. */
export type Order='book'|'random'
export interface SessionProvider {deck(lectures:string[],count:number,order?:Order):LectureMCQ[]}
export const provider:SessionProvider={deck(ids,count,order){
const at=(id:string,j:number)=>bank[id]?.[j]?[{id,j,row:bank[id][j]}]:[]
const printed=Object.values(subjects).flat().filter(id=>ids.includes(id)) // the book's lecture order, not the order they were ticked
const rows=order?printed.flatMap(id=>(bank[id]??[]).flatMap((_,j)=>at(id,j))):Array.from({length:Math.max(4,...ids.map(id=>bank[id]?.length??0))},(_,i)=>ids.flatMap(id=>at(id,i))).flat()
if(order==='random')for(let i=rows.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[rows[i],rows[k]]=[rows[k],rows[i]]}
if(!order&&rows.length>16)rows.push(...rows.splice(0,Math.floor(Math.random()*rows.length)))
if(!rows.length)return []
return Array.from({length:count},(_,i)=>{
const {id,j,row:[stem,a,b,c,d,explanation,mark]}=rows[i%rows.length]
const correct=Math.floor(Math.random()*4) as LectureMCQ['correct'],choices:[string,string,string,string]=[a,b,c,d]
;[choices[correct],choices[0]]=[choices[0],choices[correct]]
return {stem,choices,correct,explanation,mark,citations:[{lectureId:id,passageId:'sample-'+j}]}
})
}}

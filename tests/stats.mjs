import assert from 'node:assert/strict'
import {studyStats,recordAnswer,readAnswers,hours} from '../src/stats.ts'
const at=(d,h)=>new Date(2026,11,d,h).getTime()
const s=studyStats([{minutes:30,completedAt:at(1,9)},{minutes:90,completedAt:at(1,20)},{minutes:60,completedAt:at(3,8)}],{total:4,correct:3})
assert.deepEqual(s,{minutes:180,days:2,longest:90,dailyAverage:90,questions:4,correct:3,accuracy:0.75})
assert.equal(studyStats([],{total:0,correct:0}).accuracy,null,'no questions: no accuracy')
const mem=new Map();const st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}
recordAnswer(st,true);recordAnswer(st,false);recordAnswer(undefined,true)
assert.deepEqual(readAnswers(st),{total:2,correct:1})
mem.set('medquest.answers.v1','{"total":1,"correct":5}');assert.deepEqual(readAnswers(st),{total:0,correct:0},'impossible record ignored')
assert.equal(hours(45),'45 min');assert.equal(hours(150),'2 h 30 min')

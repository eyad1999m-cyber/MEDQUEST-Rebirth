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
import {studyAnalytics} from '../src/stats.ts'
// Sessions end at completedAt; they count on their start day/hour.
const end=(d,h,m)=>new Date(2026,11,d,h,m).getTime()
const a=studyAnalytics([{minutes:60,completedAt:end(13,10,0)},{minutes:30,completedAt:end(12,21,30)},{minutes:10,completedAt:end(11,0,20)},{minutes:20,completedAt:end(8,9,20)},{minutes:40,completedAt:end(7,9,40)}],new Date(2026,11,13,15))
assert.equal(a.current,3,'13th, 12th, 11th')
assert.equal(a.longest,3)
assert.deepEqual(a.week.map(d=>d.minutes),[40,20,0,0,10,30,60])
assert.equal(a.year.at(-1).minutes,160);assert.equal(a.year.length,12)
assert.equal(a.heatmap.length,371);assert.equal(a.heatmap.at(-1).minutes,null,'future days are empty');assert.equal(a.heatmap.filter(c=>c.minutes).length,5)
assert.equal(a.bestHour,9);assert.equal(a.bestDay,0,'Sunday 13th has 60')
const none=studyAnalytics([],new Date(2026,11,13));assert.equal(none.current,0);assert.equal(none.bestDay,null)
const y=studyAnalytics([{minutes:30,completedAt:end(12,9,0)}],new Date(2026,11,13,8));assert.equal(y.current,1,'yesterday keeps the streak until today ends')
const late=studyAnalytics([{minutes:30,completedAt:end(11,0,10)}],new Date(2026,11,13));assert.equal(late.week[3].minutes,30,'a 23:40 start counts on the 10th')
assert.equal(a.month.length,30);assert.equal(a.month.at(-1).minutes,60);assert.equal(a.month.reduce((m,d)=>m+d.minutes,0),160)
{
  const {motivation}=await import('../src/stats.ts')
  const wk=(t)=>Array.from({length:7},(_,i)=>({minutes:i===6?t:30}))
  assert.equal(motivation({week:wk(0),prevWeek:0,current:0,longest:0},null).title,'Your journey starts with one sample')
  assert.equal(motivation({week:wk(30),prevWeek:100,current:5,longest:5},null).title,'New record: 5 days in a row!')
  assert.equal(motivation({week:wk(30),prevWeek:105,current:5,longest:5},null).line,'You studied 100% more than last week.')
  assert.equal(motivation({week:wk(0),prevWeek:0,current:4,longest:9},null).title,'Your 4-day streak needs you today')
  assert.match(motivation({week:wk(0),prevWeek:300,current:0,longest:9},null).line,/to match last week/)
  assert.equal(a.prevWeek,0);assert.equal(studyAnalytics([{minutes:30,completedAt:end(6,9,0)}],new Date(2026,11,13,15)).prevWeek,30)
}

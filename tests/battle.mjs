import assert from 'node:assert/strict'
import {monsters,monsterFor,startFight,answer,score,readDefeats,recordDefeat,medal,nextMedal,readItems,spendItem,applyItem,hiddenChoices} from '../src/battle/fight.ts'
// monster by question count
assert.deepEqual([1,20,21,40,41,60,61,80,81,100].map(n=>monsterFor(n).id),['staph','staph','phage','phage','wraith','wraith','knight','knight','cyst','cyst'])
// 70% to win, hearts = allowed wrong + 1
let f=startFight(10);assert.equal(f.hp,7);assert.equal(f.hearts,4)
assert.deepEqual([3,5,20,100].map(n=>[startFight(n).hp,startFight(n).hearts]),[[3,1],[4,2],[14,7],[70,31]])
for(let i=0;i<7;i++)f=answer(f,true);assert.equal(f.result,'won');assert.equal(answer(f,false),f,'finished fight ignores answers')
let g=startFight(10);for(let i=0;i<4;i++)g=answer(g,false);assert.equal(g.result,'lost')
// a fight never runs past its question count: worst case ends exactly on the last question
let h=startFight(10);for(let i=0;i<3;i++)h=answer(h,false);for(let i=0;i<7;i++)h=answer(h,true);assert.equal(h.result,'won');assert.equal(h.answered,10)
// stars
assert.equal(score(f).stars,3);assert.equal(score(g).stars,0);assert.equal(score(h).stars,2)
let low=startFight(20);for(let i=0;i<6;i++)low=answer(low,false);for(let i=0;i<14;i++)low=answer(low,true);assert.equal(score(low).stars,2)
// items
let s=startFight(5);s=applyItem(s,'shield');s=answer(s,false);assert.equal(s.hearts,2);assert.equal(s.shield,false)
s=applyItem(s,'heart');assert.equal(s.hearts,3);assert.equal(s.maxHearts,3)
assert.deepEqual(hiddenChoices(2,2),[0,1]);assert.deepEqual(hiddenChoices(0,1),[1])
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const st=mem();assert.deepEqual(readItems(st),{hint:0,fifty:0,shield:0,heart:0});assert.equal(spendItem(st,'hint'),false)
st.setItem('medquest.items.v1','{"hint":2,"heart":-1}');assert.equal(spendItem(st,'hint'),true);assert.deepEqual(readItems(st),{hint:1,fifty:0,shield:0,heart:0})
// bestiary
const b=mem();assert.deepEqual(readDefeats(b),{})
assert.equal(recordDefeat(b,'staph'),1);assert.equal(recordDefeat(b,'staph'),2);assert.deepEqual(readDefeats(b),{staph:2})
b.setItem('medquest.bestiary.v1','{bad');assert.deepEqual(readDefeats(b),{})
b.setItem('medquest.bestiary.v1','{"staph":-3,"x":"a","y":4}');assert.deepEqual(readDefeats(b),{y:4})
assert.deepEqual([0,1,4,5,14,15,99].map(medal),[null,'Bronze','Bronze','Silver','Silver','Gold','Gold'])
assert.deepEqual(nextMedal(0),['Bronze',1]);assert.deepEqual(nextMedal(5),['Gold',15]);assert.equal(nextMedal(15),null)
assert.equal(monsters.length,5)

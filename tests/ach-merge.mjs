import assert from 'node:assert/strict'
import {mergeMax} from '../src/achievements/merge.ts'
const a={counts:{x:5,y:2},claimed:{x:1},titles:['A']}
const m=mergeMax(a,{counts:{x:3,z:7},claimed:{x:2,w:1},titles:['B','A',5]})
assert.deepEqual(m,{counts:{x:5,y:2,z:7},claimed:{x:2,w:1},titles:['A','B']},'larger counts, larger claims, titles joined')
assert.deepEqual(mergeMax(a,null),a);assert.deepEqual(mergeMax(a,'bad'),a)
const evil=JSON.parse('{"counts":{"__proto__":{"polluted":9},"q":-3,"r":"x"}}')
const e=mergeMax(a,evil);assert.equal({}.polluted,undefined);assert.equal(e.counts.q,undefined);assert.equal(e.counts.r,undefined)
assert.deepEqual(mergeMax({wins:{a:1},noHelp:0},{wins:{a:4},noHelp:2}),{wins:{a:4},noHelp:2},'battle record')

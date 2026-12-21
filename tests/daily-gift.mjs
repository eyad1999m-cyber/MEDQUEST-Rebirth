import assert from 'node:assert/strict'
import {readGift,tickGift,claimGift,giftSeconds,giftCoins,luckyCoins} from '../src/dailyGift.ts'
import {readWallet} from '../src/wallet.ts'
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const s=mem(),t=new Date(2026,11,21,9)
assert.equal(claimGift(s,t,0.9),0,'not ready')
for(let i=0;i<giftSeconds-1;i++)tickGift(s,t)
assert.equal(claimGift(s,t,0.9),0,'one second short')
tickGift(s,t);tickGift(s,t);assert.equal(readGift(s,t).secs,giftSeconds,'capped')
assert.equal(claimGift(s,t,0.9),giftCoins);assert.equal(readWallet(s).coins,giftCoins)
assert.equal(claimGift(s,t,0.9),0,'once a day')
const next=new Date(2026,11,22,9);assert.equal(readGift(s,next).secs,0,'new day starts again');assert.equal(readGift(s,next).claimed,false)
const l=mem();for(let i=0;i<giftSeconds;i++)tickGift(l,t);assert.equal(claimGift(l,t,0.05),giftCoins+luckyCoins,'lucky bonus')
s.setItem('medquest.gift.v1','{bad');assert.equal(readGift(s,t).secs,0)

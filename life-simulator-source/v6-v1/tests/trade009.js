import {game,log} from "./helpers009.js"
import assert from "node:assert/strict"
for(const id of ["T031","L003"]){
 const g=await game(id,8),off=await game(id,8,false)
 assert(!off.opts().length)
 const initial=g.get().accounts
 const deal=async n=>{
 const before=g.get().accounts.personal
 await g.step("invest");await g.step("deliver",String(n))
 assert(g.get().accounts.personal<before)
 const r=await g.step("collect")
 assert.equal(g.get().accounts.personal,Math.round((before+r.detail.profit)*100)/100)
 assert.equal(g.get().journal.at(-1).receipt,r.id)
 await assert.rejects(g.step("collect"))
 }
 await g.step("survey");await deal(20)
 assert.equal(g.get().accounts.personal,initial.personal+1.8)
 if(id==="L003"){
 await g.to(12);await g.step("partner");await g.to(16);await g.step("validate");await g.to(18);await deal(4);await deal(3)
 }else{await g.to(9);await deal(2)}
 const sum=a=>Math.round(Object.values(a).reduce((a,b)=>a+b)*100)
 assert.equal(sum(initial),sum(g.get().accounts));log(g)
 const h=await game(id,8)
 await h.step("survey");await h.step("invest");await h.step("deliver","0")
 assert.equal(h.get().accounts.personal,initial.personal-.2)
 assert.equal(h.get().journal.at(-1).amount,.2)
 const f=await game(id,8)
 await f.step("survey");await f.step("help")
 assert.deepEqual(f.get().accounts,initial)
 const j=await game(id,8)
 j.set(s=>s.world009.school.permit=false)
 await assert.rejects(j.step("survey"))
 console.log(id,"PASS failed order retained cost, free assistance, school refusal")
}
const lost=await game("L003",8)
for(const k of ["survey","invest","deliver","collect"])await lost.step(k,"20")
await lost.to(12);await lost.step("partner");await lost.to(15)
assert.equal((await lost.step("validate")).detail.outcome,"refused")
console.log("PASS age 15 lost counterparty independently")

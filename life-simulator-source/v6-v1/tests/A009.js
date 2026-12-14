import {deals,randomLife} from "../domain/base.js"
import {ts,active,price} from "../domain/atlas.js"
import {LifeCoordinator} from "../engine/life.js"
import assert from "node:assert/strict"
for(let i=0;i<100;i++){
 const cards=[0,1,2].flatMap(k=>{
 const c=deals(i,k)
 assert.deepEqual(c,deals(i,k));assert.equal(c.filter(t=>t.rank==="common").length,5);assert.equal(c.filter(t=>t.rank==="uncommon").length,1)
 assert(c.every(t=>!t.id.startsWith("L")&&ts[t.id].kind!=="acquired"))
 return c})
 assert.equal(new Set(cards.map(c=>c.id)).size,18)
}
console.log("PASS 300 deterministic groups")
for(const t of Object.values(ts)){
 const s={year:0,person:{birthYear:0,talents:[t]}}
 for(const [y,ok] of [[t.age[0]-1,false],[t.age[0],true],...(t.age[1]==null?[]:[[t.age[1],true],[t.age[1]+1,false]])]){
 s.year=y;assert.equal(!!active(s,t.id),ok)}
 console.log(t.id,"PASS",t.age,t.legacy)
}
const data={},engine=new LifeCoordinator({load:async k=>structuredClone(data[k]),save:async s=>{if(fail)throw Error("IO");data[s.lifeId]=structuredClone(s)}})
let fail=false
const call=(type,lifeId,payload)=>engine.dispatch({type,lifeId,payload,expectedRevision:0,commandId:"c"})
await call("CREATE","a",{...randomLife(15),birthYear:1980,startAge:8})
const a=data.a
assert(a.person.talents.every(c=>c.rank))
delete a.talentVersion;a.person.talents[0].rank=null;a.person.talents[1].hidden=true
const old=structuredClone(a),upgrade=()=>call("UPGRADE009","b",{parent:"a",revision:1})
fail=true;await assert.rejects(upgrade(),/IO/);assert(!data.b)
fail=false;await upgrade()
assert.deepEqual(a,old);assert.deepEqual(data.b.person,old.person);assert.deepEqual(data.b.accounts,a.accounts);assert.equal(data.b.receipts.length,a.receipts.length+1)
console.log("PASS upgrade rollback, independent copy",data.b.upgrade009)
const s={year:8,person:{birthYear:0,talents:[{id:"T001",rank:"common"},{id:"T002",rank:"legendary"}]}}
assert.equal(price(s,["T001","T002"],3).time,.6);assert.throws(()=>price(s,[],-1))

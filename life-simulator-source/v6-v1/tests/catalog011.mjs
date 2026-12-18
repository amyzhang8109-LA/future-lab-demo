import assert from "node:assert/strict";
import catalog from "../config/annual-actions.json" with { type: "json" };
import candidates from "../config/annual-candidates.json" with { type: "json" };
import { annualEntries, annualQuote } from "../domain/annual-catalog.js";
import { choices } from "../domain/activity.js";
import { game } from "./helpers009.js";
import { trial } from "../lab/cases.js";

assert.equal(new Set(catalog.static.map(x=>x.id)).size,31);
assert.equal(new Set(candidates.actions.map(x=>x.action_id)).size,72);
assert.equal(candidates.actions.filter(x=>x.semantic_reference).length,10);
assert(candidates.actions.every(x=>x.execution_enabled===false));
assert.equal(new Set(candidates.contracts.map(x=>x.id)).size,11);
assert(candidates.contract_references.every(x=>x.execution_enabled===false && candidates.contracts.some(c=>c.id===x.contract)));
const observed=new Set();
const proof=async g=>{
  const old=g.get();
  const rows=annualEntries(old);
  assert.deepEqual(rows.map(({category,...choice})=>choice),choices(old));
  assert.deepEqual(old,g.get());
  for(const row of rows){
    assert(catalog.static.some(x=>x.id===row.id));
    assert(annualQuote(row).includes(row.category));
    if(row.reason)continue;
    observed.add(row.id);
    console.log(row.id, "quote", row.time,row.cash);
  }
};
for(const age of [0,1,2,3,4,5,6,8,12,15,17]){
  const g=await game("T001",age);
  await proof(g);
}
for(const track of ["school","job"]){
  const g=await game("T001",18);
  const o=await trial(g,track);
  await g.call("ACCEPT",{id:o.id});await g.call("REPORT",{id:o.id});
  await proof(g);
}
assert.deepEqual([...observed].sort(),catalog.static.map(x=>x.id).sort());
const g=await game("T001",8);
for(const row of candidates.actions){
  const before=g.get();
  await assert.rejects(g.call("ACTIVITY",{period:before.year,id:row.action_id}));
  assert.deepEqual(g.get(),before);
}
const market=await game("T001",18);
await assert.rejects(g.call("BUY",{period:1988}));
await assert.rejects(market.call("BUY",{period:1997}));
const year=market.get().year;
await market.call("BUY",{period:year});
await assert.rejects(market.call("BUY",{period:year}));
await market.call("SELL",{period:year,id:market.get().exchange.lots[0].id});
await market.call("TICKET",{period:year});
assert.equal(market.get().journal.filter(j=>j.from==="exchange"||j.to==="exchange").length,3);
console.log("PASS observed 31 static quotes, 72 denied; simulated trade eligibility and ledger");
const child=await game("T001",0);
child.set(s=>{s.household.members.father.available=false;});
const denied=child.get();
assert(annualEntries(denied).every(row=>row.reason));
await assert.rejects(child.call("ACTIVITY",{period:denied.year,id:"home-0-0"}));
assert.deepEqual(child.get(),denied);
const ready=await game("T001",0);
const prior=ready.get();
const receipt=await ready.call("ACTIVITY",{period:prior.year,id:"home-0-1"});
assert.equal(receipt.detail.actor,"father");
assert.deepEqual(ready.get().reservations,prior.reservations);
const old=g.get();
await assert.rejects(g.call("ACTIVITY",{period:old.year-1,id:"draw"}),/STALE_PERIOD/);
await assert.rejects(g.call("START",{track:"school"}));
assert.deepEqual(g.get(),old);
const noTime=await game("T001",8);
noTime.set(s=>s.reservations.push({period:s.year,start:0,end:s.rules["TIME-TOTAL"]}));
const crowded=noTime.get();
assert(annualEntries(crowded).find(row=>row.id==="draw").reason);
await assert.rejects(noTime.call("ACTIVITY",{period:crowded.year,id:"draw"}));
assert.deepEqual(noTime.get(),crowded);
console.log("PASS guardian availability, zero player time for household care, stale year, eligibility, time conflict");

const {readFileSync}=await import("node:fs");
const commandsFrom=file=>[...readFileSync(new URL(file,import.meta.url),"utf8").matchAll(/case "([A-Z0-9_]+)":/g)].map(hit=>hit[1]);
const commandRows=[...new Set(catalog.static.map(row=>row.command)),...catalog.dynamic.map(row=>row.command),...catalog.controls.map(row=>row.command)];
assert.deepEqual(commandRows.sort(),[...new Set([...commandsFrom("../engine/life.js"),...commandsFrom("../domain/path.js")])].sort());
assert.equal(catalog.dynamic.filter(row=>row.realm==="qa008_only").length,6);
assert(catalog.controls.some(row=>row.command==="QUIT"&&row.realm==="ordinary_conditional"));
console.log("PASS exact dispatcher coverage, including QUIT and six QA-only commands");

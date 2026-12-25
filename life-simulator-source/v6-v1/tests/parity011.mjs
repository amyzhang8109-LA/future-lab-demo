import assert from "node:assert/strict";
import { LifeCoordinator } from "../engine/life.js";
import { deals, randomLife } from "../domain/base.js";
import { choices } from "../domain/activity.js";
import { readFileSync } from "node:fs";

let state = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],"utf8")) : undefined;
const e=new LifeCoordinator({
  load:async()=>structuredClone(state),
  save:async s=>{state=structuredClone(s);}
});
async function act(type,payload,commandId=type){
  return e.dispatch({type,payload,commandId,lifeId:"parity011",expectedRevision:state?.revision??0});
}
if(!state){
  const p=randomLife(52);
  await act("CREATE",{...p,birthYear:1960,startAge:8,talents:deals(52,0).slice(0,3).map(c=>c.id)});
  console.log(JSON.stringify(state));
} else {
  const year=state.year;
  const {annualEntries}=await import("../domain/annual-catalog.js").catch(e=>{
    if(e.code==="ERR_MODULE_NOT_FOUND")return {};
    throw e;
  });
  const before=structuredClone(state);
  if(annualEntries)annualEntries(state);
  assert.deepEqual(state,before);
  await act("PLAN",{period:year,text:"去学画画"});
  for(const k of ["accounts","reservations","journal","person"])assert.deepEqual(state[k],before[k]);
  for(const id of ["homework","draw"])assert(choices(state).some(x=>x.id===id&&!x.reason));
  await act("ACTIVITY",{period:year,id:"homework"},"homework");
  await act("ACTIVITY",{period:year,id:"draw"},"draw");
  await act("YEAR",{period:year});
  console.log(JSON.stringify(state));
}

import {game,log} from "./helpers009.js"
import assert from "node:assert/strict"
for(const [id,age,steps] of [
 ["T024",6,[["meet","科学"],["invite"],["lesson"],["share","星座"]]],
 ["T041",4,[["group"],["assign","底座"]]],
 ["T085",7,[["ask"],["teach","4"],["feedback"]]],
 ["L009",6,[["meet","历史"],["invite"],["lesson"],[12],["return","社区史"],[15],["refer"],[18],["propose"],[23],["publish","口述历史"]]]
]){
 const g=await game(id,age),off=await game(id,age,false)
 await off.step(...steps[0]);assert(!off.opts().length)
 for(const [k,a] of steps)if(typeof k==="number")await g.to(k);else await g.step(k,a)
 const s=g.get(),w=s.world009
 assert.equal(w.episodes[id].step,"complete",id)
 if(id==="T085")assert.equal(w.npcs.peer.skills.group,2)
 if(id==="L009")assert.equal(w.works.at(-1).partner,w.npcs.coach.id)
 assert(!s.job&&!s.degree)
 log(g)
 const rejected=await game(id,age)
 await rejected.step(...steps[0]);rejected.set(s=>s.world009.npcs[id==="T024"||id==="L009"?"coach":"peer"].available=false)
 await assert.rejects(rejected.step(...steps[1]))
}
const f=await game("T041",4);await f.step("group");await f.step("assign","塔尖")
assert(!f.get().world009.episodes.T041.role.active)
console.log("PASS withdrawal")
const refused=await game("T085",6)
assert.equal((await refused.step("ask")).detail.outcome,"refused")
assert(!refused.get().world009.npcs.peer.skills.group)
console.log("PASS seed 24 age 6 autonomous refusal")

import { game, log } from "./helpers009.js";
import { starts } from "../lab/run009.js";
import { price, ranks } from "../domain/atlas.js";
import assert from "node:assert/strict";
for (const [id, a] of Object.entries({ ...starts, T085: 7 })) {
  const h = await game(id, a),
    o = h.opts()[0];
  const answer =
    { meet: "自然", count: "8", learn: "2", qualify: "0" }[o.key] || "1";
  const before = h.get(),
    p = { period: before.year, id, token: o.token, answer };
  const run = () => h.call("STORY009", p, "same", before.revision);
  h.fail = true;
  await assert.rejects(run(), /IO/);
  assert.deepEqual(h.get(), before);
  h.fail = false;
  h.set((s) =>
    s.reservations.push({
      start: 0,
      end: s.rules["TIME-TOTAL"],
      period: s.year,
    }),
  );
  await assert.rejects(run());
  h.set((s) => s.reservations.pop());
  const r = await run(),
    after = h.get();
  assert.deepEqual(await run(), r);
  await assert.rejects(h.call("STORY009", p, "another"));
  assert.deepEqual(after, h.get());
  const d = await game(id, a);
  await d.step("decline");
  assert(!d.opts().length);
  assert.deepEqual(d.get().accounts, before.accounts);
  const until = after.world009.episodes[id].until;
  await h.to(until - 1980 + 1);
  assert(h.get().world009.episodes[id].expired, id);
  console.log(
    id,
    "PASS IO, budget, repeat, stale, decline, expiry",
    o.key,
    r.id,
    until,
  );
}
const g = await game("T001", 3);
await g.step("count", "3");
const r = await g.step("extra", "6");
await g.to(8);
assert.equal(g.opts()[0].source, r.id);
await g.step("count", "8");
for (const [i, rank] of ranks.entries()) {
  const h = await game("T001", 8);
  h.set((s) => (s.person.talents.find((t) => t.id === "T001").rank = rank));
  const x = await h.step("count", "8");
  assert.equal(x.detail.time, [2.1, 1.5, 1.2, 1, 0.6][i]);
  console.log(rank, x.detail.time);
}
const t = await game("T011", 6);
await t.step("qualify", "0");
await t.step("review");
await t.step("retry", "72");
assert(t.get().world009.skills.纠错能力);
log(t);
await t.to(68);
console.log("PASS YEAR", t.get().year, t.get().world009.npcs.coach.available);
for (const [id, age, steps] of [
  ["T011", 4, [["balance", "脚下"], ["practice"], ["ride", "停车"]]],
  [
    "T051",
    5,
    [
      ["toy", "3"],
      ["wheel", "同尺寸"],
    ],
  ],
  [
    "T024",
    3,
    [["meet", "积木"], ["invite"], ["lesson"], ["share", "一起观察"]],
  ],
  ["L009", 3, [["meet", "积木"], ["invite"], ["lesson"]]],
]) {
  const h = await game(id, age);
  for (const args of steps) {
    const r = await h.step(...args);
    if (r.detail.outcome === "refused") {
      log(h);
      break;
    }
  }
  if (h.get().world009.episodes[id].step === "refused") {
    assert.equal(id, "T024");
    continue;
  }
  assert(h.get().world009.skills);
  assert(
    ["complete", "return"].includes(h.get().world009.episodes[id].step),
    id,
  );
  log(h);
}
for (const [id, age, steps] of [
  ["T001", 8, [["count", "1"]]],
  ["T011", 6, [["qualify", "0"], ["review"], ["retry", "0"]]],
  ["T051", 6, [["learn", "0"]]],
  ["T061", 3, [["listen"], ["beat", "3"]]],
  ["T071", 4, [["run"], ["drill"], ["rest"], ["record", "冲刺"]]],
  ["T085", 7, [["ask"], ["teach", "5"]]],
  ["T024", 6, [["meet", "音乐"]]],
  ["L009", 6, [["meet", "音乐"]]],
  ["T091", 12, [["news"]]],
]) {
  const h = await game(id, age);
  for (const args of steps) await h.step(...args);
  if (id === "T091") {
    h.set((s) => (s.person.region = "异地"));
    await assert.rejects(h.step("survey"));
    assert(!h.get().historyOpportunityEnabled);
  } else if (["T024", "L009"].includes(id)) {
    h.set((s) => (s.world009.npcs.coach.slots = 2));
    assert.equal((await h.step("invite")).detail.outcome, "refused");
  } else assert.equal(h.get().world009.episodes[id].step, "failed");
  console.log(id, "PASS negative");
}
const overlap = await game("T031", 8);
overlap.set((s) => s.person.talents.push({ id: "L003", rank: "legendary" }));
await overlap.step("survey");
const { options } = await import("../domain/story/core.js");
const other = options(overlap.get(), "L003").find((x) => x.key === "survey");
assert(other.reason);
await assert.rejects(
  overlap.call("STORY009", { id: "L003", token: other.token, period: 1988 }),
);
console.log("PASS one demand across T031/L003");
for (const [id, age] of Object.entries(starts)) {
  const h = await game(id, age);
  const { ts } = await import("../domain/atlas.js");
  h.set((s) => (s.year = s.person.birthYear + ts[id].age[0] - 1));
  assert.equal(h.opts().length, 0);
  h.set((s) => s.year++);
  assert(h.opts().length, id);
  h.set((s) => (s.year = s.person.birthYear + 70));
  assert(!h.opts().length);
  console.log(id, "PASS min-1, min, 70 no invented episode");
}
const {trainingFor}=await import('../domain/links.js')
for(const id of ['T001','T002','T006','T062']){
 const h=await game(id,8)
 const a=trainingFor({id}),c=h.get().person.talents.find(t=>t.id===id)
 const x=await h.call("ACTIVITY",{id:a.id,period:1988})
 const slot=h.get().reservations.at(-1),time=Math.round(100*(slot.end-slot.start))/100
 const factor=c.rank==='common'?.7:.5
 assert.equal(time,id==='T062'?a.time:Math.round(a.time*factor*100)/100)
 assert.equal(x.detail.growth.bonus,c.rank==='common'?.1:.2)
 console.log(id,c.rank,a.id,a.time,time,x.detail.growth.after)
}
const hid=await game('T001',6)
hid.set(s=>s.person.talents=[{id:'T001',hidden:true,rank:'common'}])
await hid.step('count','8')
for(let n=2;n<=4;n++){
 const period=hid.get().year,rev=hid.get().revision,args={id:'homework',period}
 const r=await hid.call('ACTIVITY',args,'repeat'+n)
 await hid.call('ACTIVITY',args,'repeat'+n,rev)
 const c=hid.get().person.talents[0]
 assert.equal(c.growthEvidence.length,Math.min(n,3));assert.equal(r.detail.growth.bonus,n===4?.1:0)
 console.log('hidden T001',n,c.growthEvidence,r.detail.growth.bonus)
 await hid.year()
}

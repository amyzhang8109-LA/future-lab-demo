import { game } from "./helpers009.js";
import assert from "node:assert/strict";
import { claim } from "../domain/story/business.js";
import { allocate } from "../domain/links.js";
import { price } from "../domain/atlas.js";
const start = async () => {
  const g = await game("T031", 8, true, { birthYear: 1960 });
  await g.step("survey");
  return g;
};
const ready = async () => {
  const g = await start();
  const r = await g.step("invest");
  assert(r.detail.permission.consent);
  console.log(r.detail.permission);
  await g.step("deliver", "20");
  return g;
};
const g = await ready();
g.set((s) => {
  const n = s.world009.npcs.buyer;
  n.used = n.slots;
  s.world009.school.permit = false;
});
assert(!g.opts()[0].reason);
await assert.rejects(g.step("decline"));
await g.year();
g.set((s) => {
  s.world009.npcs.buyer.available = false;
  for (const n of Object.values(s.household.members)) n.available = false;
});
const before = g.get(),
  rev = before.revision,
  x = g.opts()[0],
  p = { id: g.id, period: 1969, token: x.token };
assert.equal(x.key, "collect");
assert.equal(x.until, null);
const pay = () => g.call("STORY009", p, "payment", rev);
g.fail = true;
await assert.rejects(pay(), /IO/);
assert.deepEqual(g.get(), before);
g.fail = false;
const r = await pay(),
  s = g.get();
assert.deepEqual(await pay(), r);
await assert.rejects(g.call("STORY009", p, "again"));
assert.deepEqual(g.get(), s);
assert.equal(s.accounts.personal, 11.8);
assert.equal(before.accounts.customer - s.accounts.customer, 2);
assert.equal(s.journal.at(-1).receipt, r.id);
assert(
  s.edges.some(
    (e) =>
      e.sourceReceiptId === r.detail.delivery && e.effectReceiptId === r.id,
  ),
);
console.log(
  "PASS cross-year, permissions, time, rollback, idempotency",
  before.accounts,
  s.accounts,
  r.detail,
  s.journal.at(-1),
);
for (const status of ["已过期", "已取消"]) {
  const h = await ready();
  await h.year();
  h.set((s) => {
    const w = s.world009;
    w.orders[0].state = status;
    Object.assign(w.episodes.T031, {
      closed: true,
      step: status === "已过期" ? "collect" : "declined",
      until: 1968,
    });
  });
  await h.step("collect");
  assert.equal(h.get().accounts.personal, 11.8);
  console.log("PASS recovered", status);
}
const low = await ready();
low.set((s) => (s.accounts.customer = 1));
await low.year();
assert.match(claim(low.get(), low.id).reason, /不足/);
await assert.rejects(low.step("collect"));
assert.equal(low.get().accounts.personal, 9.8);
low.set((s) => (s.world009.orders[0].delivery = "missing"));
assert.match(claim(low.get(), low.id).reason, /争议/);
await assert.rejects(low.step("collect"));
const no = await start();
no.set((s) => (s.household.members.mother.residenceId = "away"));
const denied = await no.step("invest");
assert.equal(denied.detail.permission.consent, false);
assert.equal(no.get().accounts.personal, 10);
console.log(
  "PASS insufficient, disputed and refusal",
  denied.detail.permission,
);
const late = await ready();
for (let i = 0; i < 6; i++) await late.year();
await late.step("collect");
assert.equal(late.get().accounts.personal, 11.8);
assert(!late.opts().length);
const list = [
  { group: "a", rate: 0.5 },
  { group: "a", rate: 0.8 },
  { group: "b", rate: 0.35 },
];
assert.equal(allocate(list, 1), 1);
assert.deepEqual(
  list.map((x) => x.bonus),
  [0, 0.8, 0.2],
);
assert.equal(
  price(
    {
      person: {
        birthYear: 1960,
        talents: [
          { id: "T001", rank: "common" },
          { id: "T002", rank: "uncommon" },
        ],
      },
      year: 1968,
    },
    ["T001", "T002"],
    3,
  ).time,
  1.5,
);
console.log("PASS late collection, M01 highest, M02 group cap");
import { trial } from "../lab/cases.js";
for (const terminal of ["decline", "failed", "expiry"]) {
  const h = await game("T011", 6);
  if (terminal === "decline") await h.step("decline");
  else {
    await h.step("qualify", "0");
    if (terminal === "failed") {
      await h.step("review");
      await h.step("retry", "0");
    }
  }
  const old = h.get().world009.episodes.T011.last;
  await h.to(18);
  assert(!h.opts().length);
  const lost = await trial(h, "job", 0);
  const option = h.opts().find((x) => x.key === "review");
  assert.equal(option.source, lost.id);
  const rr = await h.step("review");
  assert.equal(h.opts()[0].until, rr.detail.until);
  assert.equal(h.get().world009.archive.at(-1).last, old);
  await h.step("retry", "0");
  assert(!h.opts().length);
  console.log("PASS", terminal, old, lost.id, rr.id);
}

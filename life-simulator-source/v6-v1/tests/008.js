import assert from "node:assert/strict";
import { ts, follow, active } from "../domain/atlas.js";
import { routes } from "../domain/routes.js";
import { run, compare, defaults } from "../lab/run008.js";
import { choices } from "../domain/activity.js";
const end = Number(process.argv[2] || 110);
for (const id of Object.keys(ts).slice(0, end)) {
  const g = await run(id),
    s = g.get();
  assert.equal(s.historyOpportunityEnabled, false);
  const wrong = await run(id, { ...defaults(id), age: 0 });
  assert(!active(wrong.get(), id));
  if (!routes[id]) {
    const [off, on] = await compare(id, { ...defaults(id), crisis: true });
    assert.equal(off.balance, on.balance);
    assert(on.time === 1 && off.time === 0);
    console.log(id, "PARTIAL", JSON.stringify({ off, on, crisis: true }));
    continue;
  }
  const [off, on] = await compare(id);
  assert(!off.track.length && on.track.includes(id), id);
  assert(on.time <= off.time);
  await g.do();
  await assert.rejects(g.do());
  await g.year();
  const prev = follow(g.get(), id);
  assert.equal(prev.status, "待选择", id);
  const p = { period: s.year + 1, source: prev.source, talent: id };
  await g.call("DECLINE_PATH", p);
  await assert.rejects(g.call("DECLINE_PATH", p));
  assert.equal(follow(g.get(), id).status, "已放弃");
  console.log(id, "PARTIAL", JSON.stringify({ off, on, decline: prev.source }));
}
const g = await run("T001");
g.fail = true;
const orig = g.get();
await assert.rejects(g.do(), /IO_FAILURE/);
assert.deepEqual(g.get(), orig);
g.fail = false;
const p = { id: "homework", period: orig.year };
const r = await g.call("ACTIVITY", p, "same");
assert.equal(r.detail.time, 1.5);
assert.deepEqual(await g.call("ACTIVITY", p, "same", orig.revision), r);
await g.do("draw");
await g.year();
await g.do("talent-math");
assert.equal(follow(g.get(), "T001").status, "已履行");
const h = await run("T001");
await h.do();
await h.year();
await h.year();
assert.equal(follow(h.get(), "T001").status, "过期");
console.log("PASS rollback replay reinvestment follow expiry");

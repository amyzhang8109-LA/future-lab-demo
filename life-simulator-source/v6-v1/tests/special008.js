import { run, defaults } from "../lab/run008.js";
import { reviewable, progress } from "../domain/recovery.js";
import { active } from "../domain/atlas.js";
import assert from "node:assert/strict";
for (const id of ["T094", "L007"]) {
  const g = await run(id, { ...defaults(id), age: 39 });
  assert(!active(g.get(), id));
  await g.year();
  assert(active(g.get(), id));
  console.log(id, "39 blocked, 40 eligible");
}
const g = await run("L006", { ...defaults("L006"), age: 18 });
assert(!reviewable(g.get()).length);
for (let i = 0; i < 12; i++) {
  const s = g.get(),
    lot = s.exchange.lots.find((l) => !l.sale && l.cost > s.exchange.price);
  if (lot) {
    const sale = await g.call("SELL", { period: s.year, id: lot.id });
    const p = { period: s.year, source: sale.id, direction: "talent-math" },
      amount = g.get().accounts.personal;
    const r = await g.call("REVIEW008", p);
    await assert.rejects(g.call("REVIEW008", p));
    assert.equal(g.get().accounts.personal, amount);
    const next = await g.do("talent-math");
    assert.equal(next.detail.improvedFrom, r.id);
    console.log("loss", sale.detail.gain, "once", r.id, next.id);
    break;
  }
  if (s.accounts.personal >= s.exchange.price)
    await g.call("BUY", { period: s.year });
  await g.year();
}
assert.equal(progress(g.get(), "L006").filter((x) => x.proof).length, 1);
import { compare, recovery } from "../lab/run008.js";
for (const id of recovery) {
  const [off, on] = await compare(id, { ...defaults(id), crisis: true });
  assert.equal(off.balance, on.balance);
  assert.equal(off.time, 0);
  assert.equal(on.time, 1);
  console.log(id, "review", JSON.stringify({ off, on }));
}

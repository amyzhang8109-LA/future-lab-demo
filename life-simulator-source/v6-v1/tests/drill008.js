import { run, defaults } from "../lab/run008.js";
import { practice } from "../domain/practice.js";
import assert from "node:assert/strict";
for (const id of [
  "T071",
  "T072",
  "T073",
  "T074",
  "T075",
  "T076",
  "T077",
  "T078",
  "T079",
  "T080",
  "T084",
]) {
  const g = await run(id);
  const drill = () =>
    g.call("DRILL008", {
      period: g.get().year,
      source: practice(g.get())?.src,
      rest: practice(g.get())?.rest,
    });
  await assert.rejects(drill());
  await g.do();
  const r = await drill();
  if (id === "T084") assert(r.detail.npcId);
  else assert.equal(r.detail.after, 1);
  await assert.rejects(drill());
  if (id !== "T084" && id !== "T080") {
    await g.year();
    await g.do();
    assert(practice(g.get()).rest);
    await drill();
    await drill();
    assert.equal(g.get().person.drills[id], 2);
  }
  const h = await run(id, { ...defaults(id), ready: false, consent: false });
  await h.do();
  assert(practice(h.get()).reason);
  console.log(id, r.id, "PASS QA", r.text);
}

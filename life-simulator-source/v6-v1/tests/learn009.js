import { game, log } from "./helpers009.js";
import { trial } from "../lab/cases.js";
import assert from "node:assert/strict";
for (const [id, age, steps] of [
  [
    "T001",
    3,
    [
      ["count", "3"],
      ["extra", "6"],
    ],
  ],
  [
    "T001",
    8,
    [
      ["count", "8"],
      ["extra", "6"],
    ],
  ],
  ["T011", 18, [["review"], ["retry", "42"]]],
  [
    "T051",
    6,
    [
      ["learn", "2"],
      ["make", "齿轮车"],
      ["test", "5"],
      ["test", "6"],
      ["reduce", "2"],
    ],
  ],
  ["T061", 3, [["listen"], ["beat", "6"], ["show", "1353"]]],
  ["T071", 4, [["run"], ["drill"], ["rest"], ["record", "匀速"], ["race"]]],
  ["T091", 12, [["news"], ["survey"], ["apply"]]],
]) {
  const h = await game(id, age),
    off = await game(id, age, false);
  if (id === "T011") {
    for (const g of [h, off]) {
      await trial(g, "job", 0);
      assert.equal(g.get().offers.at(-1).status, "未通过");
    }
  }
  for (const [k, a] of steps) await h.step(k, a);
  if (off.opts().length) await off.step(...steps[0]);
  assert(!off.opts().length);

  if (id === "T001") {
    assert(h.get().reservations.at(-2).end < off.get().reservations.at(-1).end);
    if (age === 8) await h.call("ACTIVITY", { period: 1988, id: "draw" });
  }
  if (id === "T051") assert.equal(h.get().world009.works.length, 2);
  if (id === "T061") assert.equal(h.get().world009.works[0].title, "1353");
  if (id === "T071") assert(h.get().world009.records[0].laps >= 2);
  if (id === "T001" && age === 8) {
    assert.equal(h.get().world009.episodes[id].step, "contest");
    await h.year();
    await h.step("contest", "20");
  }
  assert.equal(h.get().world009.episodes[id].step, "complete");
  log(h);
}

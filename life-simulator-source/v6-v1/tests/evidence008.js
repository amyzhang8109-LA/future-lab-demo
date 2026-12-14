import { run, defaults } from "../lab/run008.js";
import { archives } from "../domain/profiles.js";
import { project } from "../domain/project.js";
import { follow, quote } from "../domain/atlas.js";
import { track } from "../domain/atlas.js";
import { progress } from "../domain/recovery.js";
import assert from "node:assert/strict";
const all = Array(8).fill(0);
for (const id of [
  "L003",
  "T041",
  "T053",
  "T062",
  "T071",
  "T084",
  "T001",
  "L004",
  "L010",
]) {
  const g = await run(id);
  await g.do();
  if (project(g.get())) {
    const act = () => {
      const s = g.get(),
        v = project(s);
      return g.call("PROJECT008", {
        period: s.year,
        source: v.source,
        stage: v.stage,
        title: "未来的家",
        answer: 6,
      });
    };
    await act();
    await act();
    if (project(g.get())) await act();
  }
  if (id.startsWith("L"))
    assert.equal(progress(g.get(), id).filter((x) => x.proof).length, 1);
  const s = g.get();
  for (const [i, items] of archives(s).entries())
    for (const x of items) {
      assert(s.receipts.some((r) => r.id === x.source && r.year === x.year));
      all[i]++;
      console.log("UI0" + (i + 1), id, JSON.stringify(x));
    }
}
assert(all.every(Boolean));
const g = await run("T001"),
  s = g.get();
s.person.talents.push({ id: "T007", rank: "common" });
await g.do();
const r = g.get().receipts.at(-1);
track(s, { actor: "self", id: "homework" }, r);
assert.deepEqual(r.detail.track, ["T001", "T007"]);
s.receipts.push(r);
s.year++;
s.receipts.push({
  year: s.year,
  detail: { link008: [r.id], resolvedTalents: ["T001"], decision: "已放弃" },
});
assert.equal(follow(s, "T007").status, "待选择");
assert.equal(follow(s, "T001").status, "已放弃");
console.log("PASS shared-source independent advice unit");
for (const [i, rank] of [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
].entries()) {
  const game = await run("T001", { ...defaults("T001"), rank });
  const move = await game.do();
  assert.equal(move.detail.time, [2.1, 1.5, 1.2, 1, 0.6][i]);
  assert.equal(move.detail.growth.bonus, [0.1, 0.2, 0.35, 0.5, 0.8][i]);
  console.log(rank, move.detail.time, move.detail.growth.bonus);
}

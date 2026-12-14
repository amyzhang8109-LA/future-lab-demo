import test from "node:test";
import assert from "node:assert/strict";
import { graded } from "../lab/graded.js";
import { trial } from "../lab/cases.js";
import { LifeCoordinator } from "../engine/life.js";
import { allocate, actions, trainingFor, talents } from "../domain/links.js";
import { deals } from "../domain/base.js";
import { writeFileSync } from "node:fs";
const eq = assert.deepStrictEqual,
  records = [];
async function player(cards, age = 8) {
  let state = await graded(cards, age);
  const engine = new LifeCoordinator({
    load: async () => structuredClone(state),
    save: async (s, old) => {
      if (g.fail) throw Error("IO_FAILURE");
      eq(old.revision, state.revision);
      state = JSON.parse(JSON.stringify(s));
    },
  });
  const g = {
    get: () => structuredClone(state),
    call: (
      type,
      payload = {},
      commandId = "t" + state.revision,
      expectedRevision = state.revision,
    ) =>
      engine.dispatch({
        type,
        payload,
        commandId,
        expectedRevision,
        lifeId: state.lifeId,
      }),
    do: (id) => g.call("ACTIVITY", { id, period: state.year }),
    year: () => g.call("YEAR", { period: state.year }),
  };
  return g;
}
async function paired(t, rank) {
  const a = trainingFor(t);
  async function run(cards) {
    const g = await player(
      cards,
      ["research", "craft"].includes(a.id) ? 18 : 8,
    );
    if (["research", "craft"].includes(a.id)) {
      const { id } = await trial(g, a.id === "craft" ? "job" : "school");
      await g.call("ACCEPT", { id });
      await g.call("REPORT", { id });
    }
    const old = g.get(),
      r = await g.do(a.id),
      s = g.get();
    for (const k of [
      "accounts",
      "journal",
      "degree",
      "job",
      "offers",
      "enrolled",
      "historyOpportunityEnabled",
      "rngState",
    ])
      eq(old[k], s[k]);
    eq(s.reservations.at(-1).end - s.reservations.at(-1).start, a.time);
    const growth = r.detail.growth;
    eq(growth.base, 1);
    eq(growth.after, r.detail.change.after[growth.label]);
    return growth;
  }
  const off = await run([]),
    on = await run([[t.id, rank]]);
  eq(off.before, on.before);
  eq(off.bonus, 0);
  eq(
    on.bonus,
    { common: 0.1, uncommon: 0.2, rare: 0.35, epic: 0.5, legendary: 0.8 }[
      t.rarity_fixed || rank
    ],
  );
  eq(on.after, Number((off.after + on.bonus).toFixed(2)));
  records.push({ id: t.id, rank: t.rarity_fixed || rank, off, on });
}
for (const t of talents.filter(trainingFor))
  test("paired " + t.id, () => paired(t, "common"));
for (const rank of ["uncommon", "rare", "epic", "legendary"])
  test("paired " + rank, () => paired({ id: "T062" }, rank));
test("same group, no arbitrary grant; cap unit test", async () => {
  const g = await player([
    ["T001", "common"],
    ["L001", "legendary"],
  ]);
  const r = await g.do("homework");
  eq(
    r.detail.talentChecks.map((x) => x.bonus),
    [0, 0.8],
  );
  eq(r.detail.growth.bonus, 0.8);
  const candidates = [
    { group: "A", rate: 0.35 },
    { group: "A", rate: 0.8 },
    { group: "B", rate: 0.5 },
  ];
  eq(allocate(candidates, 1), 1);
  eq(
    candidates.map((x) => x.bonus),
    [0, 0.8, 0.2],
  );
});
test("age, tag, no rank, resources, locked 1977", async () => {
  const child = await player([["T003", "common"]], 5);
  await assert.rejects(child.do("talent-math"));
  const g = await player([
    ["T062", null],
    ["T003", "epic"],
  ]);
  eq((await g.do("draw")).detail.growth.bonus, 0);
  for (const id of [
    "run",
    "chores",
    "play",
    "talent-reading",
    "talent-language",
  ])
    await g.do(id);
  const old = g.get();
  await assert.rejects(g.do("talent-math"));
  await assert.rejects(g.call("START", { track: "OP_CN_1977_01" }));
  eq(g.get(), old);
  assert(!deals(15, 0).some((x) => x.rank !== null));
});
test("hidden evidence, IO failure, replay, different command, no retroactive awards", async () => {
  const g = await player([["T003", "rare", true]]);
  const old = g.get();
  g.fail = true;
  await assert.rejects(g.do("talent-math"), /IO_FAILURE/);
  eq(g.get(), old);
  g.fail = false;
  await g.do("draw");
  assert(!g.get().person.talents[0].growthEvidence);
  for (let i = 1; i <= 4; i++) {
    const rev = g.get().revision,
      p = { period: g.get().year, id: "talent-math" };
    const r = await g.call("ACTIVITY", p, "math" + i);
    const s = g.get();
    await g.call("ACTIVITY", p, "math" + i, rev);
    await assert.rejects(g.do("talent-math"));
    eq(s, g.get());
    eq(r.detail.growth.bonus, i === 4 ? 0.35 : 0);
    eq(r.detail.growth.awakened, i === 3 ? ["T003"] : []);
    eq(new Set(s.person.talents[0].growthEvidence).size, Math.min(i, 3));
    console.log(
      "awakening",
      s.year,
      r.id,
      s.person.talents[0].growthEvidence,
      s.person.training.math,
    );
    await g.year();
  }
  eq(g.get().person.training.math, 4.35);
});
test("ten fractional years and plan", async () => {
  const g = await player([["T062", "common"]]);
  const p = await g.call("PLAN", { text: "学画画", period: 1988 });
  await g.call("EXEC_PLAN", {
    source: p.id,
    period: 1988,
    match: "draw",
    previous: "学画画",
  });
  for (let i = 0; i < 9; i++) {
    await g.year();
    await g.do("draw");
  }
  eq(g.get().household.art, 11);
});
test.after(() =>
  writeFileSync(
    "../audit/v6-d05-01-007/paired.json",
    JSON.stringify(records, null, 2) + "\n",
  ),
);

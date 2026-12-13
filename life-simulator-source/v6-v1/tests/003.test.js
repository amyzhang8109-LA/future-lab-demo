import test from "node:test";
import assert from "node:assert/strict";
import { game } from "./core.test.js";
import { statement } from "../ui/details.js";
import { suggest } from "../domain/activity.js";

test("UX215 预览无写入，双击家务仅一次", async () => {
  const g = await game();
  for (let period = 1960; period < 1966; period++)
    await g.act("YEAR", { period });
  const before = structuredClone(g.state());
  assert.equal(suggest(g.state(), "打工").type, "PLAN");
  const intent = suggest(g.state(), "帮妈妈做家务");
  assert.deepEqual(g.state(), before);
  const c = {
    type: intent.type,
    lifeId: "one",
    commandId: "confirm",
    expectedRevision: before.revision,
    payload: { period: 1966, id: intent.id },
  };
  assert.deepEqual(await g.run.dispatch(c), await g.run.dispatch(c));
  await assert.rejects(g.act(c.type, c.payload));
  assert.equal(g.state().household.familyRelations.mother, 1);
  assert.equal(g.state().reservations.length, 1);
});
test("UX218 雇主和家庭分户，流水回执可追溯，明细只读", async () => {
  const g = await game();
  await g.act("ACTIVITY", { period: 1960, id: "home-0-0" });
  const s = g.state(),
    before = structuredClone(s);
  const home = statement(s, "family"),
    employer = statement(s, "employer");
  assert.equal(home.balance, 66);
  assert.equal(employer.balance, 994);
  assert.equal(home.income, 6);
  assert.equal(employer.spent, 6);
  assert.equal(home.lines[0].ref, employer.lines[0].ref);
  assert.match(home.lines[0].source, /夜班/);
  assert.equal(statement(s, "personal").lines.length, 0);
  assert.deepEqual(s, before);
});

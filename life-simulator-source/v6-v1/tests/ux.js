import test from "node:test";
import assert from "node:assert/strict";
import { game } from "./core.test.js";
import { choices, suggest } from "../domain/activity.js";
const next = (g) => g.act("YEAR", { period: g.state().year });
const doIt = (g, id) => g.act("ACTIVITY", { id, period: g.state().year });
test("UX102 103 111 六年家庭和分叉", async () => {
  const g = await game();
  await g.run.dispatch({
    type: "FORK",
    lifeId: "two",
    commandId: "branch",
    expectedRevision: 0,
    payload: { parent: "one", revision: 1 },
  });
  await g.run.dispatch({
    type: "ACTIVITY",
    lifeId: "two",
    commandId: "b",
    expectedRevision: 2,
    payload: { id: "home-0-1", period: 1960 },
  });
  const names = new Set();
  for (let i = 0; i < 6; i++) {
    const list = choices(g.state());
    assert.equal(list.length, 2);
    for (const item of list) names.add(item.name);
    await assert.rejects(g.act("PRACTICE"));
    await assert.rejects(g.act("WORK"));
    const r = await doIt(g, list[0].id);
    assert.notEqual(r.actor, "self");
    await assert.rejects(doIt(g, list[1].id));
    if (i === 0) assert.equal(g.state().accounts.family, 66);
    await next(g);
    await g.run.dispatch({
      type: "YEAR",
      lifeId: "two",
      commandId: "year" + i,
      expectedRevision: 3 + i,
      payload: { period: 1960 + i },
    });
  }
  assert.equal(names.size, 12);
  const s = g.state(),
    t = await g.store.load("two");
  assert.equal(t.household.traits.安全感, 1);
  assert.ok(s.household.traits.适应力);
  assert.notEqual(t.accounts.family, s.accounts.family);
  for (const x of s.household.earlyExperience)
    assert.ok(
      s.edges.some(
        (e) => e.sourceReceiptId === x.source && e.effectReceiptId === x.effect,
      ),
    );
  console.log(s.accounts, t.accounts, s.household.traits, t.household.traits);
});
test("UX104 105 年龄、意图、支出和计划", async () => {
  const g = await game();
  assert.equal(suggest(g.state(), "想去打工").type, "PLAN");
  assert.equal(suggest(g.state(), "希望陪爸爸多待一会儿").actor, "father");
  for (let i = 0; i < 6; i++) await next(g);
  for (const [txt, id] of [
    ["帮妈妈做家务", "chores"],
    ["想学画画", "draw"],
    ["想给家里买点东西", "shop"],
  ]) {
    assert.equal(suggest(g.state(), txt).id, id);
    await doIt(g, id);
    await assert.rejects(doIt(g, id));
  }
  assert.equal(g.state().accounts.personal, 8);
  assert.equal(g.state().household.art, 1);
  assert.equal(g.state().household.familyRelations.mother, 2);
  const plan = { text: "去月球", period: 1966 };
  await g.act("PLAN", plan);
  await assert.rejects(g.act("PLAN", plan));
  assert.equal(g.state().accounts.personal, 8);
  assert.throws(() => suggest(g.state(), "<script>"));
  await assert.rejects(doIt(g, "craft"));
});
test("UX107 109 旧版投影、同命令重试、阶段切换", async () => {
  const g = await game();
  delete g.state().household;
  delete g.state().opening;
  g.state().accounts.family = 17;
  const c = {
    type: "ACTIVITY",
    lifeId: "one",
    commandId: "t",
    expectedRevision: 1,
    payload: { period: 1960, id: "home-0-0" },
  };
  assert.deepEqual(await g.run.dispatch(c), await g.run.dispatch(c));
  assert.equal(g.state().accounts.family, 23);
  const {
    detail: { change },
  } = await g.act("NEXT");
  assert.deepEqual(change.before, change.after);
  assert.notEqual(change.from, change.to);
  assert.equal((await next(g)).detail.annual.before.家庭, 17);
});

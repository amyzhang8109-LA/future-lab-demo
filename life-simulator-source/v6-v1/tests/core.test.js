import test from "node:test";
import assert from "node:assert/strict";
import { LifeCoordinator } from "../engine/life.js";
import { draw } from "../domain/draw.js";
export const origin = {
  name: "小梅",
  gender: "女",
  region: "山东兖州",
  birthYear: 1960,
  family: "工人家庭",
  seed: 54,
  talents: draw(54)
    .slice(0, 3)
    .map((t) => t.id),
  profile: "B",
  wish: "",
};
export async function game() {
  const db = new Map();
  const store = {
    load: async (id) => structuredClone(db.get(id)),
    save: async (s) => db.set(s.lifeId, structuredClone(s)),
  };
  const run = new LifeCoordinator(store);
  const state = () => db.get("one");
  const act = (type, payload = {}) =>
    run.dispatch({
      lifeId: "one",
      commandId: crypto.randomUUID(),
      expectedRevision: state()?.revision || 0,
      type,
      payload,
    });
  await act("CREATE", origin);
  return { run, store, state, act };
}
test("七步起点和年度恢复", async () => {
  const { state, act, store } = await game();
  assert.equal(state().person.talents.length, 3);
  for (let i = 0; i < 8; i++) await act("NEXT");
  assert.equal((await store.load("one")).year, 1961);
});
test("重放与冲突", async () => {
  const { run, state } = await game();
  const c = {
    lifeId: "one",
    expectedRevision: 1,
    commandId: "next",
    type: "NEXT",
  };
  assert.deepEqual(await run.dispatch(c), await run.dispatch(c));
  await assert.rejects(
    run.dispatch({ ...c, payload: { x: 1 } }),
    /CONFLICTING/,
  );
  assert.equal(state().revision, 2);
});
test("PAY-QA / PAY-QB · 受信分期和跨年重放", async () => {
  const { state, act } = await game();
  await assert.rejects(act("WORK"));
  const s = state();
  s.job = { id: "qa", start: "1-1" };
  s.rules["WAGE-DUE"] = 100;
  await act("WORK");
  const [a, b] = state().installments.map((i) => ({
    paymentInstanceId: i.paymentInstanceId,
  }));
  const receipt = await act("PAY", a);
  for (let i = 0; i < 8; i++) await act("NEXT");
  const before = structuredClone(state());
  assert.deepEqual(await act("PAY", a), receipt);
  assert.deepEqual(state(), before);
  await assert.rejects(act("PAY", { ...b, amount: 60 }));
  await assert.rejects(act("PAY", { paymentInstanceId: "fake" }));
  await act("PAY", b);
  assert.equal(state().obligations[0].amountPaid, 80);
  assert.equal(state().accounts.personal, 90);
  assert.equal(state().accounts.employer, 920);
  state().payrollMode = "legacy_annual";
  await assert.rejects(act("NEXT"), /UNKNOWN_VERSION/);
});
import { lock } from "../domain/opportunity.js";
async function adult() {
  const g = await game();
  g.state().year = 1977;
  return g;
}
async function challenge(g, track, hits = 10) {
  await g.act("START", { track });
  const c = g.state().challenge;
  for (const [index, q] of c.questions.entries())
    await g.act("ANSWER", {
      id: c.id,
      index,
      value: index < hits ? q.correct : q.choices.find((x) => x !== q.correct),
    });
  return g.state().offers.at(-1);
}
test("同一保障席仅一位持有者", () => {
  const holders = [],
    terms = { eligible: true, capacity: 1, mode: "GUARANTEED_CONDITIONAL" };
  lock(terms, holders, "a");
  assert.throws(() => lock(terms, holders, "b"), /NO_CAPACITY/);
});
test("达线候补、条件录取与历史隔离", async () => {
  const g = await adult();
  await assert.rejects(g.act("START", { track: "OP_CN_1977_01" }));
  assert.equal((await challenge(g, "rank", 8)).status, "候补");
  assert.equal((await challenge(g, "school")).status, "待接受");
  assert.ok(!g.state().degree && !g.state().job);
});
test("毕业需四学年和跨年", async () => {
  const g = await adult();
  const { id } = await challenge(g, "school");
  await g.act("ACCEPT", { id });
  await g.act("REPORT", { id });
  await assert.rejects(g.act("GRADUATE"));
  for (let i = 0; i < 4; i++) {
    await g.act("STUDY");
    await g.act("YEAR", { period: g.state().year });
  }
  await g.act("GRADUATE");
  assert.ok(g.state().degree && !g.state().job);
});
test("NPC拒绝、时间互斥和独立分支", async () => {
  const g = await adult();
  const { id } = await challenge(g, "job");
  await g.act("ACCEPT", { id });
  await g.act("REPORT", { id });
  await g.act("ASK");
  await assert.rejects(
    g.act("SUPPORT", {
      id: g.state().requests[0].id,
      amount: 10,
      purpose: "学习",
    }),
  );
  await g.act("WORK");
  await g.act("PRACTICE");
  await assert.rejects(g.act("CARE"), /TIME_CONFLICT/);
  const rev = g.state().revision;
  await g.run.dispatch({
    lifeId: "two",
    commandId: "fork",
    type: "FORK",
    expectedRevision: 0,
    payload: { parent: "one", revision: rev },
  });
  await g.act("PAY", {
    paymentInstanceId: g.state().installments[0].paymentInstanceId,
  });
  assert.equal((await g.store.load("two")).accounts.personal, 10);
});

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
  const act = (
    type,
    payload = ["WORK", "STUDY"].includes(type) ? { period: state().year } : {},
  ) =>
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
  await assert.rejects(g.act("START", { track: "school" }), /本轮/);
  await year(g);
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
async function year(g) {
  await g.act("YEAR", { period: g.state().year });
}
async function youth() {
  const g = await game();
  while (g.state().year < 1977) {
    if (g.state().year === 1966) await g.act("PRACTICE");
    await year(g);
  }
  return g;
}
async function enter(g, track) {
  const { id } = await challenge(g, track);
  assert.ok(!g.state().job && !g.state().enrolled);
  await g.act("ACCEPT", { id });
  assert.ok(!g.state().job && !g.state().enrolled);
  await g.act("REPORT", { id });
}
test("S01 S02 S06 · 1960→1981毕业再就业，跨局及旧年拒绝", async () => {
  const g = await youth();
  const fork = {
    lifeId: "parallel",
    commandId: "fork",
    type: "FORK",
    expectedRevision: 0,
    payload: { parent: "one", revision: g.state().revision },
  };
  const first = await g.run.dispatch(fork);
  const copy = await g.store.load("parallel");
  await enter(g, "school");
  for (let i = 0; i < 4; i++) {
    await g.act("STUDY");
    await year(g);
    await assert.rejects(
      g.act("STUDY", { period: g.state().year - 1 }),
      /STALE_PERIOD/,
    );
  }
  await g.act("GRADUATE");
  await enter(g, "job");
  await g.act("WORK");
  await g.act("PAY", {
    paymentInstanceId: g.state().installments[0].paymentInstanceId,
  });
  await year(g);
  await assert.rejects(g.act("GRADUATE"));
  assert.deepEqual(await g.run.dispatch(fork), first);
  assert.deepEqual(await g.store.load("parallel"), copy);
  assert.notEqual(copy.rngState, g.state().rngState);
  assert.equal(g.state().accounts.personal, 18);
  console.log(
    g.state().year,
    g.state().degree,
    g.state().job.name,
    g.state().journal,
  );
});
test("S03 S05 · 同分候补、拒绝、培训转岗、冲突后次年陪诊", async () => {
  const g = await youth();
  const result = await challenge(g, "rank", 8);
  assert.equal(result.rank, 5);
  assert.equal(result.status, "候补");
  await g.act("ASK");
  assert.equal(g.state().requests[0].status, "拒绝");
  await assert.rejects(g.act("START", { track: "job" }), /本轮/);
  await year(g);
  await g.act("PRACTICE");
  await enter(g, "job");
  await g.act("WORK");
  const before = structuredClone(g.state());
  await assert.rejects(g.act("CARE"), /TIME_CONFLICT/);
  assert.deepEqual(g.state(), before);
  await year(g);
  await g.act("CARE");
  assert.equal(g.state().npc.bond, 1);
});
test("S04 · 真实直聘，夹具100/40/重试/40/欠20", async () => {
  const g = await youth();
  await enter(g, "job");
  g.state().rules["WAGE-DUE"] = 100;
  await g.act("WORK");
  const [a, b] = g
    .state()
    .installments.map((i) => ({ paymentInstanceId: i.paymentInstanceId }));
  await g.act("PAY", a);
  await year(g);
  const before = structuredClone(g.state());
  await g.act("PAY", a);
  await assert.rejects(g.act("WORK", { period: 1977 }), /STALE_PERIOD/);
  assert.deepEqual(before, g.state());
  await g.act("PAY", b);
  const o = g.state().obligations[0];
  assert.equal(o.amountDue - o.amountPaid, 20);
  assert.equal(g.state().accounts.personal, 90);
  assert.equal(g.state().accounts.employer, 920);
  console.log(o, g.state().journal);
});
test("家庭用途、限额、期限和转账守恒", async () => {
  const g = await youth();
  for (let i = 0; i < 2; i++) {
    await g.act("PRACTICE");
    await g.act("ASK");
    const { id, amountLimit: amount } = g.state().requests.at(-1);
    const p = { id, amount, purpose: "学习" };
    await assert.rejects(g.act("SUPPORT", { ...p, amount: amount + 1 }));
    await assert.rejects(g.act("SUPPORT", { ...p, purpose: "旅游" }));
    if (i === 0) await g.act("SUPPORT", p);
    await year(g);
    await assert.rejects(g.act("SUPPORT", p));
  }
  assert.equal(g.state().journal.length, 1);
  assert.equal(g.state().accounts.family + g.state().accounts.personal, 70);
});
test("保存失败回滚、种子重现、退出释放、过期失效", async () => {
  const g = await youth(),
    h = await youth();
  const save = g.store.save,
    before = structuredClone(g.state());
  g.store.save = async () => {
    throw Error("IO_FAILURE");
  };
  await assert.rejects(g.act("START", { track: "school" }), /IO_FAILURE/);
  assert.deepEqual(before, g.state());
  g.store.save = save;
  for (const x of [g, h]) await x.act("START", { track: "school" });
  assert.deepEqual(g.state().challenge, h.state().challenge);
  await g.act("QUIT");
  assert.deepEqual(g.state().capacityLocks, {});
  await assert.rejects(g.act("START", { track: "job" }), /本轮/);
  await year(g);
  assert.deepEqual(g.state().capacityLocks, {});
  const { id } = await challenge(g, "job");
  await year(g);
  await assert.rejects(g.act("ACCEPT", { id }), /EXPIRED_TERMS/);
  assert.deepEqual(g.state().capacityLocks, {});
});

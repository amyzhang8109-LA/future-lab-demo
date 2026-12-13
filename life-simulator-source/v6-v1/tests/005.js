import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync } from "node:fs";
import { sandbox } from "../engine/sandbox.js";
import { LifeCoordinator } from "../engine/life.js";
import { publish, roundLock } from "../domain/opportunity.js";
import { stats } from "../domain/activity.js";
import { payload, trial } from "../lab/cases.js";
import { explainTalent, talents, bindings } from "../domain/links.js";
import { demo, overlay } from "../lab/talent.js";
import { deals } from "../domain/base.js";
const tracks = ["school", "rank", "job"],
  eq = assert.deepStrictEqual;
async function create(p = {}) {
  const g = sandbox();
  await g.call("CREATE", { ...payload(0), startAge: 18, ...p });
  return g;
}
const period = 1978;
for (const track of tracks)
  for (const end of ["成功", "失败", "退出", "放弃"]) {
    test(track + " " + end, async () => {
      const g = await create();
      if (end === "退出") {
        await g.call("START", { track });
        await g.call("QUIT");
      } else {
        const o = await trial(g, track, end === "失败" ? 0 : 10);
        eq(o.status, end === "失败" ? "未通过" : "待接受");
        if (end === "放弃") await g.call("DECLINE", { id: o.id });
      }
      const old = g.get();
      eq(roundLock(old).track, track);
      for (const t of tracks) {
        assert(!publish(old, t).eligible);
        await assert.rejects(g.call("START", { track: t }));
      }
      eq(old, g.get());
      const saved = JSON.parse(JSON.stringify(old));
      for (const legacyMode of [false, true]) {
        if (legacyMode) delete saved.roundLocks;
        const legacy = new LifeCoordinator({
          load: async () => structuredClone(saved),
          save: async () => assert.fail("legacy write"),
        });
        assert(roundLock(saved));
        for (const t of tracks.filter((k) => k !== track))
          await assert.rejects(
            legacy.dispatch({
              type: "START",
              payload: { track: t },
              lifeId: saved.lifeId,
              expectedRevision: saved.revision,
              commandId: "legacy",
            }),
            /本轮/,
          );
      }
      await g.call("YEAR", { period });
      await g.call("START", { track: tracks.find((t) => t !== track) });
    });
  }
test("time budget", async () => {
  const g = await create();
  for (const id of ["draw", "run", "community", "chores", "prepare", "father"])
    await g.call("ACTIVITY", { period, id });
  const s = g.get();
  eq(stats(s).剩余时间, 0);
  await assert.rejects(g.call("PRACTICE"), /TIME_CONFLICT/);
  eq(g.get(), s);
  await g.call("YEAR", { period });
  eq(stats(g.get()).剩余时间, 12);
});
test("plan edit run retry and cancel", async () => {
  const g = await create(),
    text = "登月";
  const { id: source } = await g.call("PLAN", { period, text });
  const a = { source, period, previous: text, match: "draw" };
  await assert.rejects(g.call("EXEC_PLAN", a));
  await g.call("EDIT_PLAN", { ...a, text: "画画" });
  await assert.rejects(g.call("EXEC_PLAN", a));
  a.previous = "画画";
  const rev = g.get().revision;
  const r = await g.call("EXEC_PLAN", a, "exec", rev);
  const s = g.get();
  eq(s.household.art, 1);
  assert(
    s.edges.some(
      (e) => e.sourceReceiptId === source && e.effectReceiptId === r.id,
    ),
  );
  await g.call("EXEC_PLAN", a, "exec", rev);
  await assert.rejects(g.call("EXEC_PLAN", a));
  eq(g.get(), s);
  const b = await g.call("PLAN", { period, text });
  const args = { ...a, source: b.id, previous: text };
  await g.call("CANCEL_PLAN", args);
  await assert.rejects(g.call("EDIT_PLAN", { ...args, text: "跑步" }));
  eq(g.get().household.plans[1].status, "已取消");
});
test("120 records + QA controls", async () => {
  eq(talents, JSON.parse(readFileSync("../data/talents.json")));
  eq(talents.length, 120);
  const rows = await demo();
  console.log(rows);
  eq(
    rows.map((x) => [x.before, x.actual, x.fixture]),
    [
      [0, 1, 1],
      [0, 1, 2],
    ],
  );
  const ids = deals(15, 0)
    .map((x) => x.id)
    .filter((x) => x !== "T062");
  const g = await create({ seed: 15, talents: ["T062", ...ids.slice(0, 2)] });
  const wrong = await g.call("ACTIVITY", { period, id: "run" });
  assert(!overlay(new Map(), g.get(), wrong));
  const r = await g.call("ACTIVITY", { period, id: "draw" });
  const h = g.get(),
    card = h.person.talents.find((t) => t.id === "T062");
  card.hidden = true;
  assert(!overlay(new Map(), h, r));
  eq(explainTalent(card, 18, "draw").reason, "尚未觉醒");
  card.hidden = false;
  h.person.birthYear = 1976;
  assert(!overlay(new Map(), h, r));
  eq(explainTalent(card, 2, "draw").reason, "年龄不符");
  const data = talents.map((t) => [
    t.id,
    t.name,
    t.min_age,
    t.max_age,
    t.activity_tag,
    t.effect_channel,
    t.effect_scope,
    t.stack_group,
    t.balance_status,
    bindings[t.activity_tag]?.[0] || "无明确子类型",
    t.id === "T062" ? "仅绘画夹具" : "未启用",
    "倍率与叠加未批" +
      (t.draw_eligible && t.kind !== "acquired" && !t.rarity_fixed
        ? ""
        : "；非免费出生候选"),
  ]);
  writeFileSync(
    "../audit/v6-d05-01-005/talents.csv",
    "ID,名称,最小年龄,最大年龄,标签,通道,范围,叠加组,数值状态,可能关联的ACTIVITY,验证,阻塞\n" +
      data.map((r) => r.join(",")).join("\n") +
      "\n",
  );
});

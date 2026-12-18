import design from "./design.json" with { type: "json" };
import { sandbox } from "../engine/sandbox.js";
import { randomLife, deals, era } from "../domain/base.js";
import { check } from "../engine/life.js";
import { transfer } from "../domain/economy.js";
import { fixture, atomic, adapter } from "./adapters.js";
export function payload(index) {
  const c = design.cases[index],
    seed = 400 + index;
  return {
    ...randomLife(seed),
    name: c.name,
    birthYear: c.birth,
    startAge: c.start,
    gender: index === 1 ? "女" : "男",
    siblings: "auto",
    region: ["农村", "二线城市", "一线城市"][index],
    family: ["低收入", "普通", "富裕"][index],
    occupation: ["BG001", "BG002", "BG010"][index],
    talents: deals(seed, 0)
      .slice(0, 3)
      .map((x) => x.id),
  };
}
export async function trial(g, track, hits = 10) {
  await g.call("START", { track });
  const c = g.get().challenge;
  for (const [i, q] of c.questions.entries())
    await g.call("ANSWER", {
      id: c.id,
      index: i,
      value: i < hits ? q.correct : q.choices.find((v) => v !== q.correct),
    });
  return g.get().offers.at(-1);
}
export function arithmetic(id, year = 2000) {
  const s = fixture();
  s.year = year;
  s.accounts = {
    personal: id === "A" ? 12000 : id === "B" ? 180000 : 100000,
    enterprise: 0,
    external: 0,
  };
  if (id === "B") {
    try {
      transfer(s, "personal", "external", 200000, { id: "over" });
    } catch (e) {
      check(e.message === "INSUFFICIENT_FUNDS");
      s.overLimitRejected = true;
    }
    atomic(s, "home", (x) => {
      transfer(x, "personal", "external", 150000, { id: "deposit" });
      x.debt = 350000;
      x.value = 500000;
    });
    check(
      s.overLimitRejected &&
        s.accounts.personal === 30000 &&
        s.accounts.personal + s.value - s.debt === 180000,
    );
  } else {
    atomic(s, "invest", (x) =>
      transfer(x, "personal", "enterprise", id === "A" ? 6000 : 100000, {
        id: "capital",
      }),
    );
    if (id === "C")
      atomic(s, "loss", (x) =>
        transfer(x, "enterprise", "external", 80000, { id: "loss" }),
      );
    check(
      id === "A"
        ? s.accounts.personal === 6000 && s.accounts.enterprise === 6000
        : s.accounts.enterprise === 20000 && !s.debt,
    );
  }
  return s;
}
export async function runCase(index) {
  const c = design.cases[index],
    g = sandbox(c.id),
    input = payload(index);
  await g.call("CREATE", input);
  const timeline = [];
  let financeFixture;
  for (const e of c.events) {
    while (g.get().year < e.year) {
      const { year, enrolled, study } = g.get();
      if (enrolled && study < 4) await g.call("STUDY", { period: year });
      await g.call("YEAR", { period: year });
    }
    const prior = g.get(),
      start = prior.receipts.length;
    let note = "下游处理器待审，未执行剧情",
      status = "NOT TESTED";
    if (e.age === 0) {
      check(!prior.job && !prior.degree);
      note = "出生回执与家庭记录";
      status = "PASS";
    }
    if (e.id === "A02") {
      await g.call("PRACTICE");
      note = "练习回执";
      status = "PASS";
    }
    if (e.id === "A03") {
      await g.call("ACTIVITY", { id: "chores", period: e.year });
      note = "实际家务；父亲受伤和收入冲击未执行";
      status = "PARTIAL";
    }
    if (e.id === "A04") {
      check(
        adapter("IF-D05-06", {
          qualification_id: "exam",
          action_id: "study",
          evidence_id: "unknown",
          era: e.year,
        }).eligibility_result === "blocked",
      );
      note = "未知历史资格拒绝（接口夹具）";
      status = "FIXTURE";
    }
    if (e.id === "A05") {
      await g.call("PRACTICE");
      note = "真实培训；师徒关系未创建";
      status = "PARTIAL";
    }
    if (e.id === "C02") {
      await g.call("ACTIVITY", { id: "draw", period: e.year });
      note = "实际绘画；未启用天赋数值";
      status = "PARTIAL";
    }
    if (["B07", "C03"].includes(e.id)) {
      const o = await trial(g, "school");
      check(!g.get().degree && !g.get().enrolled);
      await g.call("ACCEPT", { id: o.id });
      await g.call("REPORT", { id: o.id });
      note = "模拟挑战、接受、报到；未授予学历";
      status = "PARTIAL";
    }
    if (["B08", "C04"].includes(e.id)) {
      await g.call("GRADUATE");
      check(g.get().degree && !g.get().job);
      note = "已完成四年就读和毕业，选择创业准备；未发生家庭资助";
      status = "PARTIAL";
    }
    if (["A06", "B10", "C05"].includes(e.id)) {
      financeFixture = arithmetic(c.id, e.year);
      financeFixture.lifeId = prior.lifeId;
      financeFixture.instance = e.id;
      note = "独立资金夹具，不影响游戏余额；实际准入、审批和合同待审";
      status = "FIXTURE";
    }
    if (e.id === "B08" || e.id === "C06") {
      if (e.id === "C06")
        check(
          financeFixture.lifeId === prior.lifeId &&
            financeFixture.seen.includes("loss") &&
            !prior.job,
        );
      const o = await trial(g, "job");
      check(!g.get().job);
      await g.call("ACCEPT", { id: o.id });
      await g.call("REPORT", { id: o.id });
      await g.call("WORK", { period: e.year });
      const s = g.get();
      await g.call("PAY", {
        paymentInstanceId: s.installments[0].paymentInstanceId,
      });
      check(g.get().accounts.personal > s.accounts.personal);
      note =
        "四年就读、毕业、面试、入职、实际工作及首笔工资到账；不模拟家庭资助";
      status = index === 1 ? "PASS" : "PARTIAL";
      if (e.id === "C06") {
        note = "企业亏损夹具后，重新独立面试、录用、入职及实付。非正式企业账本";
        financeFixture.recovery = {
          offer: o.id,
          job: g.get().job,
          afterLoss: financeFixture.accounts.enterprise,
        };
      }
    }
    if (e.id === "B13" || e.id === "C08") {
      await g.call("WISH", {
        period: e.year,
        id: prior.base.wish === "WISH001" ? "WISH002" : "WISH001",
        previous: prior.base.wish,
      });
      note = "真实愿望变更，其他家庭剧情待审";
      status = "PARTIAL";
    }
    const state = g.get();
    const receipts =
      e.year < input.birthYear + input.startAge || !e.age
        ? state.receipts.filter((x) => x.year === e.year)
        : state.receipts.slice(start);
    timeline.push({
      ...e,
      status,
      note,
      mode: era(e.year).name,
      receipts: receipts.map((r) => r.id),
    });
  }
  const state = g.get();
  check(
    state.base.years.length === state.year - input.birthYear &&
      !state.historyOpportunityEnabled,
  );
  return { input, state, timeline, financeFixture };
}

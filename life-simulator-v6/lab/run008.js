import { LifeCoordinator } from "../engine/life.js";
import { randomLife } from "../domain/base.js";
import { trial } from "./cases.js";
import { ts, ranks, active } from "../domain/atlas.js";
import { routes } from "../domain/routes.js";
import { choices } from "../domain/activity.js";
import { reviewable } from "../domain/recovery.js";
export const recovery = ["T011", "T020", "T093", "L006"];
export async function prepareReview(g, id) {
  const s = g.get();
  if (s.year - s.person.birthYear < 18 || s.year < 1977)
    throw Error("复盘示例需要成年且达到虚构申请年份");
  if (id !== "L006") {
    await trial(g, "job", 0);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const x = g.get(),
      period = x.year;
    const lot = x.exchange.lots.find(
      (l) => !l.sale && l.cost > x.exchange.price,
    );
    if (lot) {
      await g.call("SELL", { period, id: lot.id });
      return;
    }
    if (period < 1990 || period >= 2030) break;
    if (x.accounts.personal >= x.exchange.price)
      await g.call("BUY", { period });
    await g.year();
  }
  throw Error("本次无真实交易亏损，请用默认年份");
}
export function defaults(id) {
  const t = ts[id],
    a = routes[id]?.action;
  const age = Math.max(
    recovery.includes(id) ? 18 : 0,
    /^T03|^T040|^T04|^L00[346]/.test(id) ? 18 : 0,
    t.age[0],
    t.legacy[0],
    ["craft", "research"].includes(a) ? 18 : a === "prepare" ? 16 : 8,
  );
  return { age, birth: 1980, rank: "uncommon" };
}
export async function run(
  id,
  options = defaults(id),
  on = true,
  key = "trial",
) {
  const t = ts[id],
    { age, birth, rank } = options;
  if (
    !t ||
    !Number.isInteger(age) ||
    age < 0 ||
    age > 75 ||
    !ranks.includes(rank) ||
    birth + age > 2030
  )
    throw Error("请核对年龄、等级和年份，试玩上限为2030年");
  let state;
  const g = { get: () => structuredClone(state) };
  const engine = new LifeCoordinator({
    load: async () => g.get(),
    save: async (s) => {
      if (g.fail) throw Error("IO_FAILURE");
      state = structuredClone(s);
    },
  });
  g.call = (
    type,
    payload = {},
    commandId = "run" + (state?.revision || 0),
    expectedRevision = state?.revision || 0,
  ) =>
    engine.dispatch({
      type,
      payload,
      lifeId: key,
      commandId,
      expectedRevision,
    });
  await g.call("CREATE", {
    ...randomLife(15),
    birthYear: birth,
    startAge: Math.min(18, age),
    name: "小禾",
  });
  state.person.talents = [];
  while (state.year < birth + age) await g.call("YEAR", { period: state.year });
  if (
    age === 18 &&
    (["research", "craft"].includes(routes[id]?.action) ||
      ["T041", "T045", "T049", "L004"].includes(id))
  ) {
    const offer = await trial(
      g,
      routes[id].action === "research" ? "school" : "job",
    );
    await g.call("ACCEPT", { id: offer.id });
    await g.call("REPORT", { id: offer.id });
  }
  state.qaOnly = true;
  state.lab008 = id;
  state.practiceContext = {
    ready: options.ready !== false,
    guardian: options.guardian !== false,
    consent: options.consent !== false,
    need: true,
  };
  if (["T028", "T047", "T097"].includes(id))
    state.partnerFixture = {
      role: "sibling",
      available: options.consent !== false,
      allow: id === "T028" ? "介绍" : id === "T047" ? "考察" : "合作",
      goal: "参加社区劳动",
      scope: "community",
    };
  const kind = ["T031", "T035", "T039", "T040", "L003"].includes(id)
    ? "order"
    : ["T041", "T045", "T049", "L004"].includes(id)
      ? "team"
      : /^T05[1-9]|^T060|^L005|^L010|^L007|^L008/.test(id)
        ? "tech"
        : /^T06|^T070|^T082$/.test(id)
          ? "art"
          : null;
  if (kind)
    state.testIssuer = {
      id: "QA-workshop",
      kind,
      scope: state.job?.id,
      consent: options.consent !== false,
      guardian: options.guardian !== false,
      units: 3,
      sets: 2,
      budget: 3,
    };
  const level = id.startsWith("L") ? "legendary" : rank;
  state.person.talents = on
    ? [
        {
          id,
          name: t.name,
          rank: level,
          grade:
            "测试 · " +
            ["普通", "优质", "稀有", "史诗", "传奇"][ranks.indexOf(level)],
        },
      ]
    : [];
  g.do = (action = routes[id]?.action) =>
    g.call("ACTIVITY", { id: action, period: state.year });
  g.year = () => g.call("YEAR", { period: state.year });
  if (recovery.includes(id) && options.crisis) await prepareReview(g, id);
  return g;
}
export async function compare(id, opt) {
  const rows = [];
  for (const on of [false, true]) {
    const g = await run(id, opt, on),
      s = g.get(),
      x = choices(s).find((x) => x.id === routes[id]?.action);
    if (recovery.includes(id) && opt.crisis) {
      const source = s.receipts.at(-1),
        item = reviewable(s)[0];
      if (item)
        await g.call("REVIEW008", {
          period: s.year,
          source: item.id,
          direction: "talent-math",
        });
      rows.push({
        year: s.year,
        id: g.get().receipts.at(-1).id,
        action: source.text,
        time: item ? 1 : 0,
        track: item ? [id + " 可复盘"] : [],
        balance: g.get().accounts.personal,
      });
      continue;
    }
    if (on && (!s.person.talents[0] || !active(s, id)))
      throw Error("当前年龄不符合旧资格或新表现窗口");
    if (!x || x.reason) throw Error(x?.reason || "该档没有匹配的基础行动");
    const r = await g.do();
    rows.push({
      life: s.lifeId,
      year: s.year,
      id: r.id,
      action: x.name,
      time: r.detail.time,
      base: r.detail.growth?.base,
      extra: r.detail.growth?.bonus,
      track: r.detail.track || [],
      before: r.detail.change.before,
      after: r.detail.change.after,
    });
  }
  return rows;
}

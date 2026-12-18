import { ts, active, price, fits, samples, ranks } from "../atlas.js";
import { reserve, check } from "../../engine/life.js";
import { stats } from "../activity.js";
import { learning } from "./learning.js";
import { people } from "./people.js";
import { business, claim } from "./business.js";
import { definition } from "../links.js";
import config from "../../config/atlas.json" with { type: "json" };
export function makeWorld(s) {
  const y = s.person.birthYear;
  return {
    school: {
      region: s.base.residence,
      place: s.person.region,
      permit: true,
      stall: true,
    },
    episodes: {},
    skills: {},
    works: [],
    records: [],
    contacts: {},
    orders: [],
    version: "009.sim1",
    npcs: Object.fromEntries(
      [
        ["coach", "林老师", "社区辅导员", 27, 4],
        ["peer", "小宁", "同伴", 0, 3],
        ["buyer", "周同学", "社区顾客", 0, 3],
      ].map(([key, name, job, gap, slots]) => [
        key,
        {
          id: s.lifeId + "/" + key,
          name,
          job,
          born: y - gap,
          age: gap,
          place: s.person.region,
          available: true,
          slots,
          used: 0,
          trust: 0,
          skills: {},
          history: [],
        },
      ]),
    ),
  };
}
export function tick(s, emit) {
  if (!s.world009) return;
  for (const n of Object.values(s.world009.npcs)) {
    n.age = s.year - n.born;
    n.used = 0;
    if (n.age >= 70) n.available = false;
  }
  for (const [id, b] of Object.entries(s.world009.episodes)) {
    if (
      ["T001", "T011", "T051"].includes(id) &&
      s.year - s.person.birthYear === 6 &&
      b.step === "complete" &&
      b.node.endsWith("E001")
    ) {
      (s.world009.prior ??= {})[id] = b.last;
      delete s.world009.episodes[id];
      continue;
    }
    if (b.role && b.until < s.year) b.role.active = false;
    if (!claim(s, id) && !b.closed && b.until != null && b.until < s.year) {
      const r = emit(ts[id].name + " · 本次窗口已过，保留经历", [b.last], {
        expired: b.node,
        stage: b.step,
      });
      b.closed = true;
      b.expired = r.id;
      if (b.role) b.role.active = false;
      const order = s.world009.orders.find((x) => x.id === b.order);
      if (order && !order.paid) order.state = "已过期";
    }
  }
}
function can(s, id) {
  const t = ts[id],
    age = s.year - s.person.birthYear;
  return (
    t &&
    fits(age, t.age) &&
    s.world009 &&
    !s.challenge &&
    s.year >= 1950 &&
    !!s.person.region
  );
}
export function options(s, id) {
  if (!samples.includes(id) || !can(s, id)) return [];
  const age = s.year - s.person.birthYear,
    w = s.world009,
    t = ts[id],
    event = t.events.find((e) => fits(age, e.age));
  if (!event) return [];
  const card = active(s, id),
    held = s.person.talents.find((c) => c.id === id);
  const prior = w.episodes[id];
  const due = claim(s, id);
  // A different failed recruitment is fresh evidence, never reopen its predecessor.
  const loss =
    id === "T011" &&
    age >= 17 &&
    age <= 22 &&
    card &&
    s.offers.findLast((o) => o.status === "未通过" && o.terms.era === s.year);
  const fresh =
    prior?.closed &&
    loss &&
    s.receipts.findIndex((r) => r.id === loss.id) >
      s.receipts.findIndex((r) => r.id === prior.last);
  if (
    !due &&
    !fresh &&
    (prior?.closed || (prior?.until != null && prior.until < s.year))
  )
    return [];
  const b = fresh
    ? { step: "start", visits: 0, previous: prior.last, last: loss.id }
    : due
      ? { ...prior, step: "collect" }
      : prior || { step: "start", visits: 0 };
  const list = [];
  const add = (key, label, cost, settle, opts = {}) => {
    const { question, reason, source, efficient = false } = opts;
    const { time, efficiency } = price(s, efficient ? [id] : [], cost);
    const until = due
      ? null
      : loss && b.step === "start"
        ? s.year
        : (b.until ??
          Math.min(
            s.person.birthYear + (event.age[1] ?? age),
            opts.until ?? Infinity,
          ));
    const blocked =
      reason ||
      (!due &&
      !s.household.members.mother?.available &&
      !s.household.members.father?.available &&
      age < 18
        ? "监护人不在"
        : stats(s).剩余时间 < time
          ? "本年时间不足"
          : "");
    list.push({
      draft: b,
      id,
      key,
      label,
      cost,
      time,
      efficiency,
      question,
      reason: blocked,
      source: source || b.last || w.prior?.[id] || null,
      node: due?.node ?? event.id,
      until,
      step: b.step,
      settle,
      token: [event.id, b.last || "new", s.year, key].join("/"),
    });
  };
  const ctx = { s, b, w, age, id, card, event, add, held };
  learning(ctx);
  people(ctx);
  business(ctx);
  if (!due && list.length && held)
    add("decline", "放弃本次机会", 0, ({ end, b }) => {
      if (b.role) b.role.active = false;
      const order = s.world009.orders.find((x) => x.id === b.order);
      if (order && !order.paid) order.state = "已取消";
      end("declined", "不再继续，已投入的成本保留");
    });
  return list;
}
export function perform(s, p, emit) {
  check(p.period === s.year, "STALE_PERIOD");
  const x = options(s, p.id).find((o) => o.token === p.token);
  check(x, "阶段已变化或机会已失效");
  check(!x.reason, x.reason);
  const { id } = x,
    w = s.world009,
    t = ts[id],
    card = active(s, id);
  const answer = typeof p.answer === "string" ? p.answer.trim() : "";
  if (x.question)
    check(
      answer && answer.length <= 120 && !/[<>]/.test(answer),
      "请填写有效答案",
    );
  if (x.draft.previous && w.episodes[id]?.closed) {
    (w.archive ??= []).push({ id, ...w.episodes[id] });
    w.episodes[id] = x.draft;
  }
  const b = (w.episodes[id] ??= x.draft);
  const detail = {
    story: id,
    node: x.node,
    action: x.key,
    token: x.token,
    actor: "self",
    time: x.time,
    baseline: x.cost,
    offeredUntil: x.until,
    efficiency: x.efficiency,
    outcome: "progress",
    year: s.year,
  };
  const r = emit(
    t.name + " · " + x.label,
    [...new Set([b.last, x.source].filter(Boolean))],
    detail,
  );
  if (x.time) reserve(s, x.label, x.time, r.id);
  const advance = (step, until, text, result = "progress") => {
    check(
      (step === "collect" && until === null) ||
        (Number.isInteger(until) && until >= s.year),
    );
    b.step = step;
    b.until = until;
    detail.outcome = result;
    detail.next = step;
    detail.until = until;
    r.text += " · " + text;
  };
  const end = (result, text) => {
    advance(result, s.year, text, result);
    b.closed = true;
  };
  const gain = (key, base = 1) => {
    const units =
      t.channel === "growth_multiplier" && card
        ? config.time.growth_rates[ranks.indexOf(card.rank)] || 0
        : 0;
    const before = w.skills[key] || 0,
      bonus = Math.round(base * units * 100) / 100;
    const after = (w.skills[key] =
      Math.round((before + base + bonus) * 100) / 100);
    detail.growth = {
      label: key,
      field: "world009.skills." + key,
      before,
      base,
      bonus,
      after,
      source: r.id,
      awakened: [],
    };
  };
  const work = (kind, title, status) => {
    const item = {
      id: s.lifeId + "/" + r.id,
      kind,
      title,
      status,
      author: s.person.id,
      created: s.year,
      source: r.id,
      rights: "未认定",
      history: [r.id],
    };
    w.works.push(item);
    detail.work = item.id;
    return item;
  };
  const interact = (n, trust = 0) => {
    check(
      n.available && n.used < n.slots && n.place === s.person.region,
      "对方已离开或没有时间",
    );
    n.used++;
    n.trust += trust;
    n.history.push(r.id);
    detail.npcId = n.id;
  };
  const was = b.step;
  x.settle({ s, b, r, detail, answer, advance, end, gain, work, interact });
  check(
    (detail.next && was !== b.step) || (detail.next && b.until >= s.year),
    "缺少后继",
  );
  b.last = r.id;
  b.node = x.node;
  b.visits++;
  const c = s.person.talents.find((v) => v.id === id),
    rule = c && definition(c)?.awakening;
  if (
    c?.hidden &&
    !c.awakened &&
    definition(c)?.hidden_eligible &&
    rule &&
    detail.growth &&
    rule.activity_tag === definition(c).activity_tag &&
    s.year - s.person.birthYear >= rule.min_age
  ) {
    const evidence = (c.growthEvidence ??= []);
    if (!evidence.includes(r.id)) evidence.push(r.id);
    if (evidence.length >= rule.successful_distinct_actions) {
      c.awakened = true;
      c.awakenedAt = r.id;
      detail.growth.awakened.push(id);
    }
  }
  return r;
}

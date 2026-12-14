import {ts,fits} from "./atlas.js";
import tables from "../config/base.json" with { type: "json" };
import config from "../config/growth.json" with { type: "json" };
export const talents = tables["BASE-07"].records;
export const actions = config.actions;
export const labels = {
  skill: "能力",
  art: "绘画",
  health: "体能",
  math: "数学",
  reading: "阅读",
  language: "语言",
  music: "音乐",
  writing: "写作",
  memory: "记忆",
  sports: "运动",
};
export const fieldOf = (a) =>
  a.status === "minimal_proposed" ? a.tag : a.target;
export const bindings = Object.fromEntries(
  actions.map((a) => [a.tag, [a.id, a.name, labels[fieldOf(a)]]]),
);
export const definition = (card) => talents.find((t) => t.id === card.id);
export const trainingFor = (card) =>
  actions.find((a) => a.id === config.ids[card.id]);
export function explainTalent(card, age, id) {
  const t = definition(card);
  if (!t) return { reason: "旧版记录待核对" };
  const a = trainingFor(card),
    rank = t.rarity_fixed || card.rank;
  const rate = Object.hasOwn(config.rates, rank) ? config.rates[rank] : 0;
  const reason =
    !fits(age,ts[t.id]?.age??[t.min_age,t.max_age])
      ? "年龄不符"
      : !a
        ? "后续行动或效果渠道待绑定"
        : age < a.min_age
          ? "未到培养年龄"
          : card.hidden && !card.awakened
            ? "尚未觉醒"
            : id && a.id !== id
              ? "行动不匹配"
              : !rate
                ? "分档待批"
                : "可生效";
  return {
    reason,
    condition:
      Math.max(ts[t.id]?.age[0]??t.min_age, a?.min_age || 0) +
      "岁起 · " +
      (a?.name || t.activity_tag),
    field: a && labels[fieldOf(a)],
    tag: t.activity_tag,
    group: t.stack_group,
    rank,
    rate: reason === "可生效" ? rate : 0,
  };
}
// Units are hundredths. Stable input order breaks equal-rate ties.
export function allocate(checks, base) {
  const best = new Map();
  for (const x of checks) {
    x.bonus = 0;
    if (x.rate > 0 && (!best.has(x.group) || best.get(x.group).rate < x.rate))
      best.set(x.group, x);
  }
  let left = Math.max(0, Math.round(base * 100 * config.cap)),
    total = 0;
  for (const x of best.values()) {
    const units = Math.min(left, Math.round(base * 100 * x.rate));
    x.bonus = units / 100;
    left -= units;
    total += units;
  }
  return total / 100;
}
export function recordLinks(s, id, r, before, after) {
  const a = actions.find((v) => v.id === id);
  const age = r.year - s.person.birthYear;
  const checks = (r.detail.talentChecks = s.person.talents.map((card) => {
    const info = explainTalent(card, age, id);
    return {
      ...info,
      id: card.id,
      action: id,
      source: r.id,
      bonus: 0,
      before: before[info.field],
      after: after[info.field],
    };
  }));
  if (
    !a ||
    r.status !== "completed" ||
    !s.household.activities.some(
      (x) => x.source === r.id && x.id === id && x.period === s.year,
    )
  )
    return;
  const field = fieldOf(a),
    label = labels[field],
    base = Number((after[label] - before[label]).toFixed(2));
  if (!(base > 0)) return;
  const bonus = allocate(checks, base);
  const value =
    (Math.round(after[label] * 100) + Math.round(bonus * 100)) / 100;
  if (a.status === "minimal_proposed") s.person.training[field] = value;
  else if (field === "skill") s.person.skill = value;
  else s.household[field] = value;
  const awakened = [];
  for (const [i, x] of checks.entries()) {
    if (x.field === label) x.after = value;
    if (x.rate) x.reason = x.bonus ? "已生效" : "同组取最高或达到上限";
    const card = s.person.talents[i],
      t = definition(card),
      rule = t?.awakening;
    if (
      !card.hidden ||
      card.awakened ||
      !t?.hidden_eligible ||
      trainingFor(card) !== a ||
      rule?.activity_tag !== a.tag ||
      age < Math.max(rule.min_age, t.min_age) ||
      (t.max_age != null && age > t.max_age)
    )
      continue;
    const evidence = (card.growthEvidence ??= []);
    if (!evidence.includes(r.id)) evidence.push(r.id);
    x.progress = [evidence.length, rule.successful_distinct_actions];
    if (evidence.length >= rule.successful_distinct_actions) {
      card.awakened = true;
      card.awakenedAt = r.id;
      awakened.push(card.id);
    }
  }
  r.detail.growth = {
    version: "D05-01/1.1",
    id,
    tag: a.tag,
    label,
    base,
    bonus,
    before: before[label],
    after: value,
    awakened,
    source: r.id,
    qa: a.status === "minimal_proposed",
  };
  r.detail.future =
    "这次" +
    label +
    "成长已留档。后续相关机会开放时，仍需复核年龄、资源和资格。";
}

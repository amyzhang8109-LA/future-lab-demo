import data from "../config/atlas.json" with { type: "json" };
import { routes } from "./routes.js";
import { check } from "../engine/life.js";
export const { ts, m, u } = data;
export const ranks = ["common", "uncommon", "rare", "epic", "legendary"];
export function fits(age, [lo, hi]) {
  return age >= lo && (hi == null || age <= hi);
}
export function active(s, id) {
  const t = ts[id],
    c = s.person.talents.find((x) => x.id === id),
    age = s.year - s.person.birthYear;
  return c &&
    t &&
    (!c.hidden || c.awakened) &&
    fits(age, t.age) &&
    fits(age, t.legacy)
    ? c
    : null;
}
export function quote(s, id, time) {
  if (!s.qaOnly || !s.lab008) return { time };
  const c = active(s, s.lab008),
    i = ranks.indexOf(c?.rank);
  if (
    i < 0 ||
    routes[c.id]?.action !== id ||
    !["T001", "T002", "T006", "T042"].includes(c.id)
  )
    return { time };
  const cost = Math.round(time * data.time.multipliers[i] * 100) / 100;
  return {
    time: cost,
    efficiency: {
      source: c.id,
      original: time,
      saved: Math.round((time - cost) * 100) / 100,
      qa: true,
    },
  };
}
export function follow(s, id) {
  if (!Object.hasOwn(ts, id)) return null;
  const prior = s.receipts.findLast(
    (r) => r.detail.track?.includes(id) && r.year < s.year,
  );
  if (!prior) return null;
  const consumed = s.receipts.find(
    (r) =>
      r.detail.link008?.includes(prior.id) &&
      r.detail.resolvedTalents?.includes(id),
  );
  return {
    source: prior.id,
    year: prior.year,
    status: consumed
      ? consumed.detail.decision || "已履行"
      : s.year > prior.year + 1
        ? "过期"
        : !active(s, id)
          ? "失效"
          : "待选择",
  };
}
export function track(s, x, r, emit) {
  if (r.detail.simulation || x.actor !== "self") return;
  const review = s.receipts.findLast(
    (v) =>
      v.detail.direction === x.id &&
      v.year >= s.year - 1 &&
      !s.receipts.some((z) => z.detail.improvedFrom === v.id),
  );
  if (review) r.detail.improvedFrom = review.id;
  if (x.efficiency) r.detail.efficiency = x.efficiency;
  const ids = [],
    links = [],
    resolved = [];
  for (const c of s.person.talents) {
    const route = routes[c.id];
    if (!route || !active(s, c.id)) continue;
    if (route.action === x.id) ids.push(c.id);
    const prev = follow(s, c.id);
    if (route.next === x.id && prev?.status === "待选择") {
      links.push(prev.source);
      resolved.push(c.id);
    }
  }
  if (ids.length) r.detail.track = ids;
  if (links.length) {
    r.detail.resolvedTalents = resolved;
    r.detail.link008 = [...new Set(links)];
    for (const source of r.detail.link008)
      s.edges.push({
        id: source + ">" + r.id,
        sourceReceiptId: source,
        effectReceiptId: r.id,
        sourceType: "ACTIVITY",
        lifeId: s.lifeId,
        ruleVersion: s.rulesVersion,
      });
  }
}
export function decision(s, p, emit) {
  const prev = follow(s, p.talent);
  check(
    p.period === s.year &&
      prev?.status === "待选择" &&
      prev.source === p.source,
    "机会已失效",
  );
  return emit("放弃本次培养建议，无额外支出", [prev.source], {
    decision: "已放弃",
    resolvedTalents: [p.talent],
    link008: [prev.source],
  });
}

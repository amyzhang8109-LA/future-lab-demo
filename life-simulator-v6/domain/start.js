import { validateBase, era } from "./base.js";
import { choices, age } from "./activity.js";
import { check } from "../engine/life.js";
export const regions = [
  "一线城市",
  "二线城市",
  "三四线城市",
  "县城/乡镇",
  "农村",
];
export const backgrounds = {
  贫困: [30, "生活拮据"],
  小康: [60, "工薪家庭"],
  中产: [90, "稳定积蓄"],
  富裕: [140, "家境宽裕"],
  巨富: [220, "家资丰厚"],
};
export const wishes = [
  "",
  "事业有成",
  "珍惜家人",
  "自由生活",
  "持续成长",
  "帮助他人",
  "平静健康",
];
export function validate(p) {
  check(
    Number.isInteger(p.birthYear) &&
      p.birthYear >= 1950 &&
      p.birthYear <= 2030 &&
      Number.isInteger(p.startAge) &&
      p.startAge >= 0 &&
      p.startAge <= 18 &&
      p.birthYear + p.startAge <= 2030,
    "试玩年份为1950—2030年，起始年龄为0—18岁",
  );
  if (p.creationVersion === 3) {
    validateBase(p);
    check(
      typeof p.city === "string" &&
        p.city.length <= 50 &&
        p.profile === "B" &&
        ["auto", "older", "only"].includes(p.siblings),
    );
    return;
  }
  check(
    regions.includes(p.region) &&
      typeof p.city === "string" &&
      p.city.length <= 50 &&
      Object.hasOwn(backgrounds, p.family) &&
      wishes.includes(p.wish) &&
      p.profile === "B" &&
      ["auto", "older", "only"].includes(p.siblings),
    "请检查家庭及地域资料",
  );
}
function sibling(s, older, emit) {
  const h = s.household;
  check(!h.members.sibling);
  const name = older
    ? s.rngState % 2
      ? "姐姐"
      : "哥哥"
    : s.rngState % 2
      ? "妹妹"
      : "弟弟";
  const r = emit(older ? "家里已有" + name : "家里迎来了" + name, [], {
    actor: "family",
  });
  r.actor = "family";
  h.members.sibling = {
    id: "sibling",
    name,
    birthYear: older ? s.person.birthYear - 2 : s.year,
    available: true,
    source: r.id,
  };
  h.familyRelations.sibling = 0;
}
export function familyYear(s, emit) {
  if (
    s.start &&
    age(s) === 3 &&
    s.start.siblings === "auto" &&
    !s.household.members.sibling
  )
    sibling(s, false, emit);
}
// Local simulation context only. No entitlement, official status or job grant.
function context(p) {
  const era =
    p.birthYear < 1978
      ? "计划经济时期"
      : p.birthYear < 1992
        ? "改革初期"
        : "市场发展时期";
  const locality = {
    一线城市: "大城市街区",
    二线城市: "城市社区",
    三四线城市: "小城街坊",
    "县城/乡镇": "乡镇邻里",
    农村: "村庄邻里",
  }[p.region];
  return { era, locality, place: p.city || p.region };
}
export function initFamily(s, p, emit) {
  const h = s.household;
  h.origin = context(p);
  if (s.base) {
    h.origin.era = era(p.birthYear).name;
    h.origin.locality = p.region;
  }
  const r = emit("家庭起点 · " + s.family + " · " + s.person.region, [], {
    familyBalance: s.accounts.family,
    ...h.origin,
  });
  for (const [role, gap] of [
    ["mother", 25 + (p.seed % 5)],
    ["father", 27 + (p.seed % 6)],
  ]) {
    Object.assign(h.members[role], {
      id: role,
      birthYear: s.year - gap,
      source: r.id,
      background: backgrounds[p.family]?.[1] ?? p.family,
    });
  }
  if (p.siblings === "older" || (p.siblings === "auto" && p.seed % 2))
    sibling(s, true, emit);
}
export function simulate(s, apply, emit) {
  const until = s.person.birthYear + s.start.startAge;
  const prior = (text, sources, detail = {}) =>
    emit(text, sources, { ...detail, simulation: "PREHISTORY" });
  while (s.year < until) {
    const period = s.year,
      a = age(s);
    if (a < 6) {
      const options = choices(s).filter((x) => !x.reason);
      const choice = options[(s.start.seed >>> a) % options.length];
      if (choice) apply(s, "ACTIVITY", { period, id: choice.id }, prior);
    } else if (a < 17) {
      apply(s, "PRACTICE", {}, prior);
      if (a % 2 === 0) apply(s, "ACTIVITY", { id: "chores", period }, prior);
    }
    apply(s, "YEAR", { period }, prior);
  }
  return emit(
    "模拟前史结束 · " + s.start.startAge + " 岁，未授予学历或岗位",
    s.preparation ? [s.preparation] : [],
  );
}

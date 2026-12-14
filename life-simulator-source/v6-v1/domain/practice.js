import { active } from "./atlas.js";
import { check, reserve } from "../engine/life.js";
const drills = {
  T071: "耐力",
  T072: "爆发力",
  T073: "协调",
  T074: "反应",
  T075: "平衡",
  T076: "力量",
  T077: "柔韧",
  T078: "动作学习",
  T079: "户外实践",
  T080: "作息记录",
  T084: "家庭协助",
};
export function practice(s) {
  const id = s.lab008,
    q = s.practiceContext;
  if (!s.qaOnly || !q || !drills[id] || !active(s, id) || s.challenge) return;
  const src = s.receipts.findLast((r) => r.detail.track?.includes(id));
  if (
    !src ||
    src.year !== s.year ||
    s.receipts.some((r) => r.detail.practiceSource === src.id)
  )
    return;
  const care = id === "T084",
    target = s.household.members.mother;
  const reason = care
    ? !q.need || !target?.available || !q.consent || !target.id
      ? "缺少需求、本人或同意"
      : ""
    : !q.ready || !q.guardian
      ? "未满足身体或安全条件"
      : "";
  return {
    id,
    src: src.id,
    name: drills[id],
    care,
    reason,
    rest: !care && !!s.load008,
  };
}
export function train(s, p, emit) {
  const d = practice(s);
  check(
    d && !d.reason && p.period === s.year && d.src === p.source,
    "资格或时间已失效",
  );
  const cost = d.rest ? 1 : 2;
  check(p.rest === d.rest, "请复核恢复状态");
  const r = emit(d.rest ? "安排恢复" : d.name + " · 完成专项实践", [d.src], {
    time: cost,
    qa: true,
    discipline: d.name,
  });
  reserve(s, r.text, cost, r.id);
  if (d.rest) {
    s.load008 = 0;
    return r;
  }
  r.detail.practiceSource = d.src;
  if (d.care) {
    const m = s.household.members.mother;
    r.detail.npcId = m.id;
    m.history.push(r.id);
    s.practiceContext.need = false;
    s.household.familyRelations.mother++;
  } else {
    const ability = (s.person.drills ??= {});
    r.detail.before = ability[d.id] || 0;
    r.detail.after = ability[d.id] = r.detail.before + 1;
    if (d.id !== "T080") s.load008 = 1;
  }
  return r;
}

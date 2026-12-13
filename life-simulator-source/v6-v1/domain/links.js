import tables from "../config/base.json" with { type: "json" };
export const talents = tables["BASE-07"].records;
export const bindings = {
  painting: ["draw", "学画画", "绘画"],
  craft: ["craft", "跟师傅练手艺", "能力"],
  research: ["research", "参加读书研讨", "能力"],
  study: ["homework", "完成课后练习", "能力"],
};
export function explainTalent(card, age, id) {
  const t = talents.find((x) => x.id === card.id);
  if (!t) return { reason: "旧版记录待核对" };
  const binding = bindings[t.activity_tag];
  const reason =
    age < t.min_age || (t.max_age != null && age > t.max_age)
      ? "年龄不符"
      : card.hidden && !card.awakened
        ? "尚未觉醒"
        : !binding
          ? "暂无对应处理器"
          : binding[0] !== id
            ? "行动不匹配"
            : "匹配，倍率待批";
  return {
    reason,
    condition:
      t.min_age +
      "岁起" +
      (t.max_age != null ? "至" + t.max_age + "岁" : "") +
      " · " +
      (binding?.[1] || t.activity_tag),
    field: binding?.[2],
    tag: t.activity_tag,
  };
}
export function recordLinks(s, id, r, before, after) {
  if (!s.base) return;
  r.detail.talentChecks = s.person.talents.map((card) => {
    const info = explainTalent(card, s.year - s.person.birthYear, id);
    return {
      ...info,
      id: card.id,
      action: id,
      source: r.id,
      bonus: 0,
      before: before[info.field],
      after: after[info.field],
    };
  });
}

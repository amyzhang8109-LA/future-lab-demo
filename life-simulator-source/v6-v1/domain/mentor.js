import { active } from "./atlas.js";
import { check, reserve } from "../engine/life.js";
// QA willingness belongs to the mentor. The command has no consent argument.
export function guidance(s) {
  const id = s.lab008,
    f = s.household.members.father;
  if (
    !s.qaOnly ||
    !["L009", "T027", "T024"].includes(id) ||
    !active(s, id) ||
    !f?.id ||
    !s.practiceContext ||
    s.challenge
  )
    return;
  const src = s.receipts.findLast(
    (r) => r.detail.track?.includes(id) && r.detail.npcId === f.id,
  );
  if (!src || s.receipts.some((r) => r.detail.guidedBy === src.id)) return;
  return {
    source: src.id,
    npc: f.id,
    reason:
      !s.practiceContext.consent || !f.available
        ? "对方不愿或无法指导"
        : s.year === src.year
          ? "下一年再联系"
          : s.year !== src.year + 1
            ? "指导窗口已结束"
            : "",
  };
}
export function mentor(s, p, emit) {
  const v = guidance(s);
  check(
    v && !v.reason && v.source === p.source && p.period === s.year,
    "无法安排指导",
  );
  const f = s.household.members.father;
  const r = emit("父亲陪你复习 · 已完成一次指导", [v.source, f.source], {
    time: 1,
    guidedBy: v.source,
    npcId: f.id,
    qa: true,
  });
  reserve(s, r.text, 1, r.id);
  f.history.push(r.id);
  return r;
}
export function candidate(s) {
  const q = s.partnerFixture,
    npc = s.household.members.sibling;
  if (!s.qaOnly || !q || !npc?.id || !active(s, s.lab008) || s.challenge)
    return;
  const r = s.receipts.findLast(
    (r) => r.detail.track?.includes(s.lab008) && r.detail.npcId === npc.id,
  );
  if (!r || s.receipts.some((x) => x.detail.partnerSource === r.id)) return;
  return {
    source: r.id,
    name: npc.name,
    scope: q.allow,
    reason:
      !npc.available || !q.available || q.role !== npc.id
        ? "对方拒绝或不可用"
        : r.year !== s.year
          ? "本次窗口已过期"
          : "",
  };
}
export function approach(s, p, emit) {
  const q = candidate(s);
  check(
    q && !q.reason && p.source === q.source && p.period === s.year,
    "无有效同意",
  );
  const npc = s.household.members.sibling;
  const r = emit(
    q.name + "同意" + q.scope + " · 仅限社区劳动，不授予岗位",
    [q.source, npc.source],
    {
      partnerSource: q.source,
      scope: q.scope,
      npcId: npc.id,
      qa: true,
      time: 1,
    },
  );
  reserve(s, r.text, 1, r.id);
  npc.history.push(r.id);
  return r;
}

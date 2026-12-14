import { active, ts } from "./atlas.js";
import { check, reserve } from "../engine/life.js";
// Only actual dated losses, or failed assessments. A refusal is never a crisis.
export function reviewable(s) {
  if (s.challenge) return [];
  const used = new Set(s.receipts.map((r) => r.detail.reviewOf));
  return s.receipts
    .filter(
      (r) =>
        !used.has(r.id) &&
        r.year >= s.year - 1 &&
        ((r.sourceHandler === "SELL" &&
          r.detail.gain < 0 &&
          s.exchange?.lots.some((l) => l.sale === r.id)) ||
          s.offers.some((o) => o.id === r.id && o.status === "未通过") ||
          (r.sourceHandler === "PROJECT008" && r.detail.status === "failed")),
    )
    .map((r) => ({
      id: r.id,
      text: r.text,
      talent: ["L006", "T093", "T020", "T011"].find(
        (k) => active(s, k) && (k !== "L006" || r.detail.gain < 0),
      ),
    }))
    .filter((x) => x.talent);
}
export function review(s, p, emit) {
  const item = reviewable(s).find((x) => x.id === p.source);
  check(
    item && s.year === p.period && s.qaOnly && s.lab008,
    "缺少可复盘的真实记录",
  );
  check(
    ["talent-math", "talent-reading"].includes(p.direction),
    "请选调整方向",
  );
  const r = emit("失败复盘 · 保留原损失", [item.id], {
    qa: true,
    time: 1,
    reviewOf: item.id,
    direction: p.direction,
    talent: item.talent,
  });
  reserve(s, r.text, 1, r.id);
  return r;
}
export function progress(s, id) {
  const stages = ts[id]?.stages || [];
  const records = s.receipts.filter((r) => r.detail.track?.includes(id));
  const paid = s.receipts.find(
    (r) =>
      r.detail.kind === "order" &&
      r.detail.status === "paid" &&
      s.journal.some((j) => j.receipt === r.id && j.to === "personal"),
  );
  const work = s.receipts.find(
    (r) => r.detail.kind === "tech" && r.detail.status === "complete",
  );
  const first = {
    L009: s.receipts.find((r) => r.detail.guidedBy),
    L003: paid,
    L004: records.find((r) => r.detail.actionName === "参加社区劳动"),
    L006: s.receipts.find((r) => r.detail.talent === id && r.detail.reviewOf),
    L010: work,
  };
  const seen = new Set();
  return stages.map((stage, i) => {
    const proof = i === 0 && first[id];
    if (
      proof &&
      !seen.has(proof.id) &&
      active(s, id) &&
      s.qaOnly &&
      s.lab008 === id
    ) {
      seen.add(proof.id);
      return { ...stage, proof: proof.id };
    }
    return stage;
  });
}

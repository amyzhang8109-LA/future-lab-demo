// All issuer, consent, fee and validation fixtures live only in the isolated workbench.
import { check, reserve } from "../engine/life.js";
import { active } from "./atlas.js";
import { transfer } from "./economy.js";
export function project(s) {
  const q = s.testIssuer,
    id = s.lab008;
  if (!s.qaOnly || !q || !active(s, id) || s.challenge) return null;
  const source = s.receipts.findLast((r) => r.detail.track?.includes(id));
  const a = s.year - s.person.birthYear;
  if (!source || source.year + 1 < s.year || a < 6 || !s.person.region)
    return null;
  const row = s.projects008?.[source.id];
  if (row && ["declined", "paid", "complete", "failed"].includes(row.status))
    return null;
  const kind = q.kind;
  const reason = !q.consent
    ? "对方未同意"
    : a < 18 && !q.guardian
      ? "未获监护许可"
      : kind === "team" && (!s.job || q.scope !== s.job.id)
        ? "没有当前岗位的授权"
        : kind === "order" &&
            (a < 18 || q.budget > s.accounts.employer || q.used)
          ? "买方预算或成年资格不足"
          : "";
  return { kind, reason, source: source.id, stage: row?.status || "open", row };
}
export function advance(s, p, emit) {
  const v = project(s),
    q = s.testIssuer;
  check(
    v &&
      !v.reason &&
      v.source === p.source &&
      p.period === s.year &&
      v.stage === p.stage,
    "候选已变更或资格不足",
  );
  const { source, kind, stage } = v;
  const rows = (s.projects008 ??= {});
  const row = (rows[source] ??= {
    id: s.lifeId + "/work/" + source,
    kind,
    creator: s.person.id,
    custodian: s.person.id,
    rights: "未审定",
    history: [],
  });
  const ref = row.history.at(-1) || source;
  const log = (status, title, time, extra = {}) => {
    const r = emit(title, [ref], {
      workId: row.id,
      status,
      time,
      kind,
      issuer: q.id,
      qa: true,
      ...extra,
    });
    if (time) reserve(s, title, time, r.id);
    row.status = status;
    row.history.push(r.id);
    return r;
  };
  if (p.mode === "decline") return log("declined", "放弃后续，已付成本保留", 0);
  if (stage === "open") {
    check(
      typeof p.title === "string" &&
        p.title.trim().length >= 2 &&
        p.title.length <= 60 &&
        !/[<>]/.test(p.title),
      "请填写作品名或方案",
    );
    row.title = p.title.trim();
    const r = log("draft", "提交初稿 · " + row.title, 1, {
      cost: kind === "order" ? 1 : 0,
    });
    if (kind === "order") transfer(s, "personal", "market", 1, r);
    return r;
  }
  if (stage === "draft") {
    if (p.mode === "adjust") {
      check(
        !row.revision &&
          typeof p.title === "string" &&
          p.title.trim().length >= 2 &&
          p.title !== row.title &&
          p.title.length <= 60 &&
          !/[<>]/.test(p.title),
        "请重新填写，仅可修订一次",
      );
      row.revision = row.title;
      row.title = p.title;
      return log("draft", "已修订 · " + row.title, 1);
    }
    check(Number.isInteger(p.answer), "请核对数量");
    if (p.answer !== q.units * q.sets)
      return log("failed", "数量核对失败，保留投入", 1);
    return log(
      kind === "order" ? "delivered" : "complete",
      kind === "order" ? "已交货，尚未到账" : "数量核验通过 · " + row.title,
      1,
    );
  }
  check(kind === "order" && stage === "delivered" && q.budget > 0);
  const r = log("paid", "订单到账 " + q.budget, 0, {
    received: q.budget,
    profit: q.budget - 1,
  });
  transfer(s, "employer", "personal", q.budget, r);
  q.used = r.id;
  return r;
}

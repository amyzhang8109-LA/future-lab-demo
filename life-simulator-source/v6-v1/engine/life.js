import {makeWorld,tick,perform} from "../domain/story/core.js";
import { mentor, approach } from "../domain/mentor.js";
import { submit } from "../domain/lesson.js";
import { review } from "../domain/recovery.js";
import { train } from "../domain/practice.js";
import { advance } from "../domain/project.js";
import { decision } from "../domain/atlas.js";
import { recordLinks } from "../domain/links.js";
import {
  deals,
  initial,
  changeWish,
  remember,
  syncFamily,
  trace,
  era,
} from "../domain/base.js";
import { freeDraw } from "../domain/draw.js";
import {
  validate,
  backgrounds,
  initFamily,
  simulate,
  familyYear,
} from "../domain/start.js";
import { trade, closeMarket, marketRules } from "../domain/market.js";
import {
  household,
  activity,
  stats,
  mature,
  planChange,
} from "../domain/activity.js";
import { path } from "../domain/path.js";
import { start, answer, roundLock } from "../domain/opportunity.js";
import { work, pay } from "../domain/economy.js";
import { draw } from "../domain/draw.js";
import { digest } from "../storage/db.js";
import config from "../config/balancing.qa.json" with { type: "json" };
export const schema = "v6-v1-simulation-1";
export const phases = [
  "年度开启",
  "人生规划",
  "主动行动",
  "世界变化",
  "重大决策",
  "行动结算",
  "年度回顾",
  "未来伏笔",
];
export function check(ok, code = "INVALID_STATE") {
  if (!ok) throw Error(code);
}
export function random(s) {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 2 ** 32;
}
function birth(lifeId, p) {
  const {
    birthYear,
    region,
    name,
    gender,
    family,
    talents,
    wish,
    seed,
    profile,
  } = p;
  const base = p.creationVersion === 3,
    modern = base || p.creationVersion === 2;
  if (modern) validate(p);
  check(
    (modern || (birthYear === 1960 && region === "山东兖州")) &&
      name?.trim() &&
      gender?.trim() &&
      family?.trim() &&
      Number.isInteger(seed) &&
      seed >= 0 &&
      seed < 2 ** 32 &&
      ["A", "B", "C"].includes(profile),
  );
  const cards = (
    base ? deals(seed, p.round) : modern ? freeDraw(seed, p.round) : draw(seed)
  ).filter((t) => talents.includes(t.id));
  check(cards.length === 3 && talents.length === 3);
  const rules = config.profiles[profile];
  return {
    lifeId,
    rootLifeId: lifeId,
    ...(base ? { base: initial(p),talentVersion:"009.1" } : {}),
    ...(modern
      ? {
          start: {
            seed,
            startAge: p.startAge,
            round: p.round,
            siblings: p.siblings,
          },
          exchange: {
            lots: [],
            tickets: [],
            profit: 0,
            price: marketRules.price,
          },
        }
      : {}),
    schemaVersion: schema,
    rulesVersion: "V1-BALANCING-1",
    mode: config.mode,
    historyOpportunityEnabled: false,
    revision: 0,
    year: birthYear,
    rngState: seed,
    phase: 0,
    profile,
    rules,
    person: {
      id: "self",
      birthYear,
      region,
      city: modern ? p.city : "",
      name,
      gender,
      talents: cards,
      wish,
      skill: 0,
    },
    family,
    npc: { id: "mother", reserve: 20, bond: 0, goal: "保留家用，支持实际学习" },
    accounts: {
      personal: rules["PERSON-OPEN"],
      ...(base?{customer:rules["PERSON-OPEN"]}:{}),
      family: modern
        ? (backgrounds[family]?.[0] ?? rules["FAMILY-OPEN"])
        : rules["FAMILY-OPEN"],
      ...(modern ? { exchange: marketRules.reserve } : {}),
      employer: 1000,
      market: 0,
    },
    payrollMode: "verified_payment",
    commands: {},
    receipts: [],
    outbox: [],
    edges: [],
    reservations: [],
    journal: [],
    obligations: [],
    installments: [],
    offers: [],
    capacityLocks: {},
    requests: [],
    study: 0,
  };
}
export function reserve(s, kind, cost, ref) {
  check(Number.isFinite(cost)&&cost>=0,"INVALID_COST");const start = s.reservations
    .filter((r) => r.period === s.year)
    .reduce((n,r)=>n+Math.round((r.end-r.start)*100),0)/100;
  const end=Math.round((start+cost)*100)/100;check(end<=s.rules["TIME-TOTAL"],"TIME_CONFLICT");
  s.reservations.push({
    actor: "self",
    kind,
    start,
    end,
    period: s.year,
    ref,
    status: "fulfilled",
  });
}
function apply(s, type, p, emit) {
  if (["WORK", "STUDY"].includes(type))
    check(p.period === s.year, "STALE_PERIOD");
  switch (type) {
    case "WISH":
      return changeWish(s, p, emit);
    case "EDIT_PLAN":
    case "CANCEL_PLAN":
    case "EXEC_PLAN":
      return planChange(s, type, p, emit, (t, x, e) => apply(s, t, x, e));
    case "PARTNER008":
      return approach(s, p, emit);
    case "MENTOR008":
      return mentor(s, p, emit);
    case "LESSON008":
      return submit(s, p, emit);
    case "REVIEW008":
      return review(s, p, emit);
    case "DRILL008":
      return train(s, p, emit);
    case "PROJECT008":
      return advance(s, p, emit);
    case "STORY009":return perform(s,p,emit);
    case "DECLINE_PATH":
      return decision(s, p, emit);
    case "ACTIVITY": {
      const snapshot = stats(s);
      const r = activity(s, type, p, emit);
      remember(s, p, r);
      recordLinks(s, p.id, r, snapshot, stats(s));
      return r;
    }
    case "PLAN":
      return activity(s, type, p, emit);
    case "BUY":
    case "SELL":
    case "TICKET":
      return trade(s, type, p, emit);
    case "UPGRADE009": return emit("已创建升级副本",[],{...s.upgrade009});
    case "FORK":
      return emit("从此刻开启平行人生", [], s.parentBranchRef);
    case "START":
      return start(s, p, emit);
    case "ANSWER":
      return answer(s, p, emit);
    case "QUIT": {
      check(s.challenge);
      const id = s.challenge.id;
      delete s.capacityLocks[s.challenge.reservationId];
      s.challenge = null;
      return emit("退出挑战，释放名额 · 本轮其他机会仍关闭", [id]);
    }
    case "WORK":
      return work(s, emit);
    case "PAY":
      return pay(s, p, emit);
    case "CREATE":
      return emit("开启人生", [], {
        seed: s.rngState,
        profile: s.profile,
        opening: { ...s.accounts },
      });
    case "YEAR": {
      check(!s.challenge && p.period === s.year);
      check(s.year - s.person.birthYear < 100, "已到人生终章");
      let result;
      do {
        result = apply(s, "NEXT", {}, emit);
      } while (s.phase !== 0);
      return result;
    }
    case "NEXT":
      check(!s.challenge);
      check(s.year - s.person.birthYear < 100, "已到人生终章");
      if (s.phase === 7) {
        for (const o of s.offers)
          if (["待接受", "待报到"].includes(o.status)) {
            o.status = "已过期";
            delete s.capacityLocks[o.reservationId];
          }
        closeMarket(s, emit);
        const delta = s.journal
          .filter((j) => j.period === s.year)
          .reduce(
            (sum, j) =>
              sum +
              (j.to === "personal"
                ? j.amount
                : j.from === "personal"
                  ? -j.amount
                  : 0),
            0,
          );
        const sources = s.receipts
          .filter(
            (r) =>
              r.year === s.year &&
              !phases.includes(r.text) &&
              !r.text.startsWith("完成第 "),
          )
          .map((r) => r.id);
        emit(
          s.year +
            " 回顾 · 现金变化 " +
            (delta >= 0 ? "+" : "") +
            delta +
            " · 能力 " +
            s.person.skill +
            " · 完成学年 " +
            s.study,
          sources,
          { delta, accounts: { ...s.accounts } },
        );
        if (s.base)
          s.base.years.push({
            year: s.year,
            era: era(s.year).id,
            age: s.year - s.person.birthYear,
            opening: s.opening,
            end: stats(s),
            sources,
            summary: s.receipts.at(-1).id,
          });
        s.year++;
        tick(s,emit);
        familyYear(s, emit);
        syncFamily(s);
        mature(s, emit);
        s.lastYear = { year: s.year - 1, before: s.opening, after: stats(s) };
        s.opening = stats(s);
        s.phase = 0;
      } else s.phase++;
      return emit(phases[s.phase]);
    default:
      return path(s, type, p, emit);
  }
}
export class LifeCoordinator {
  constructor(store) {
    this.store = store;
  }
  async dispatch({ lifeId, commandId, expectedRevision, type, payload = {} }) {
    check(lifeId && commandId && typeof type === "string");
    check(
      !JSON.stringify([type, payload]).includes("OP_CN_1977_01"),
      "HISTORICAL_OPPORTUNITY_DISABLED",
    );
    const old = await this.store.load(lifeId);
    const hash = await digest({ type, payload, expectedRevision });
    const prior = old?.commands["cmd:" + commandId];
    if (prior) {
      check(hash === prior.hash, "CONFLICTING_RETRY");
      return prior.receipt;
    }
    let branch;
    if (type === "FORK"||type==="UPGRADE009") {
      check(!old);
      const parent = await this.store.load(payload.parent);
      check(parent && parent.revision === payload.revision, "STALE_REVISION");
      branch = structuredClone(parent);
      branch.lifeId = lifeId;
      branch.parentBranchRef = {
        id: parent.lifeId,
        revision: parent.revision,
        sha: await digest(parent),
      };
      if(type==="UPGRADE009"){
 check(!parent.talentVersion&&parent.base&&!parent.qaOnly,"此存档不适用")
 branch.talentVersion="009.1"
 branch.world009=makeWorld(branch)
 branch.upgrade009={...branch.parentBranchRef,policy:"保留原等级及未定级状态，不追补"}
 }
 branch.commands = {};
      for (const row of [...branch.receipts, ...branch.edges])
        row.lifeId = lifeId;
    }
    check(type === "CREATE" ? !old : old || branch);
    if (type === "PAY") {
      check(
        Object.keys(payload).length === 1 &&
          typeof payload.paymentInstanceId === "string",
        "UNTRUSTED_PAYMENT",
      );
      const paid = old.installments.find(
        (i) =>
          i.paymentInstanceId === payload.paymentInstanceId &&
          i.status === "paid",
      );
      if (paid) return old.receipts.find((r) => r.id === paid.receiptRef);
    }
    check((old?.revision ?? 0) === expectedRevision, "STALE_REVISION");
    const s = branch ?? (old ? structuredClone(old) : birth(lifeId, payload));
    check(
      s.schemaVersion === schema &&
        s.mode === config.mode &&
        !s.historyOpportunityEnabled &&
        s.payrollMode === "verified_payment",
      "UNKNOWN_VERSION",
    );
    const current = roundLock(s);
    if (current) {
      (s.roundLocks ??= {})[s.year] = current;
      if (type === "ACCEPT" || type === "REPORT")
        check(
          s.offers.find((o) => o.id === payload.id)?.terms.issuer ===
            current.issuer,
          "本轮其他机会已关闭",
        );
    }
    s.household ??= household(s);
    const before = stats(s),
      from = phases[s.phase];
    s.opening ??= before;
    const offsets = {
      r: s.receipts.length,
      t: s.reservations.length,
      j: s.journal.length,
      e: s.edges.length,
    };
    s.revision++;
    let seq = 0;
    function emit(text, sources = [], detail = {}) {
      const id = s.revision + "-" + ++seq;
      for (const source of new Set(sources)) {
        check(
          s.receipts.some((r) => r.id === source && r.lifeId === lifeId),
          "BAD_SOURCE",
        );
        s.edges.push({
          id: source + ">" + id,
          sourceReceiptId: source,
          effectReceiptId: id,
          sourceType: type,
          ruleVersion: s.rulesVersion,
          lifeId,
        });
      }
      const receipt = {
        id,
        lifeId,
        actor: "self",
        sourceHandler: type,
        ruleVersion: s.rulesVersion,
        commitRevision: s.revision,
        receiptSeq: seq,
        year: s.year,
        text,
        detail,
        status: "completed",
      };
      s.receipts.push(receipt);
      s.outbox.push(id);
      return receipt;
    }
    if(type==="CREATE"&&s.talentVersion)s.world009=makeWorld(s)
    let receipt = apply(s, type, payload, emit);
    if (type === "CREATE" && s.start) {
      initFamily(s, payload, emit);
      syncFamily(s);
      if (s.start.startAge) receipt = simulate(s, apply, emit);
    }
    receipt.detail.change = {
      before,
      after: stats(s),
      from,
      to: phases[s.phase],
    };
    if (
      s.lastYear?.year === s.year - 1 &&
      before &&
      ["NEXT", "YEAR"].includes(type) &&
      s.phase === 0
    )
      receipt.detail.annual = s.lastYear;
    trace(s, commandId, expectedRevision, receipt, offsets);
    s.commands["cmd:" + commandId] = { hash, receipt };
    await this.store.save(s, old);
    return receipt;
  }
}

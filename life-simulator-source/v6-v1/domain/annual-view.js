import { age, choices, household, suggest } from "./activity.js";

export function agePrompt(s) {
  const a = age(s);
  if (a >= 100) return "人生终章";
  if (a < 3) return "家里怎么安排？";
  if (a < 6) return "我想试试什么？";
  if (a < 10) return "今年想自己探索什么？";
  if (a < 13) return "今年想完成什么计划？";
  if (a < 16) return "今年想培养什么兴趣，或和谁一起活动？";
  if (a < 18) return "想先了解升学还是就业方向？";
  if (a >= 60)
    return s.job
      ? "想继续工作，还是安排自己的时间？"
      : "想怎样安排这一年的生活？";
  if (s.enrolled) return "今年想怎样安排学习？";
  if (s.job) return "工作之外，今年还有什么想做的？";
  return Object.values(household(s).members).some((member) => member.available)
    ? "今年想怎样安排自己和家人的生活？"
    : "今年想怎样安排自己的生活？";
}

export function annualView(s) {
  const a = age(s);
  const h = household(s);
  const rows =
    a >= 100
      ? []
      : choices(s).map((x) => ({
          ...x,
          command: "ACTIVITY",
          payload: { id: x.id, period: s.year },
          available: !x.reason,
          exclusive: a < 6,
        }));
  const receipts = new Map(
    s.receipts.filter((r) => r.lifeId === s.lifeId).map((r) => [r.id, r]),
  );
  const last = h.earlyExperience.find((x) => x.year === s.year - 1);
  const annual = h.plans.flatMap((plan) => {
    const created = receipts.get(plan.source);
    if (!created) return [];
    const latest = receipts.get(plan.result || plan.edit) || created;
    if (plan.status && latest.year !== s.year) return [];
    const match = !plan.status && a < 100 ? suggest(s, plan.text) : null;
    return [
      { ...plan, year: created.year, current: latest.year === s.year, match },
    ];
  });
  const ledgerYear = s.year - 1;
  const settled = s.base?.years?.find((x) => x.year === ledgerYear);
  const legacy = s.lastYear?.year === ledgerYear ? s.lastYear : null;
  const event =
    (last && receipts.get(last.source)) ||
    (
      settled?.sources?.map((id) => receipts.get(id)) ??
      [...receipts.values()].filter((r) => r.year === ledgerYear)
    ).find((r) => r?.detail?.actionName || r?.detail?.story);
  const before = settled?.opening ?? legacy?.before;
  const after = settled?.end ?? legacy?.after;
  const changes = ["个人", "家庭", "亲情"].flatMap((key) => {
    const delta = after?.[key] - before?.[key];
    return Number.isFinite(delta) && delta ? [{ key, delta }] : [];
  });
  let next = null;
  const pending = annual.find(
    (plan) =>
      plan.year < s.year &&
      plan.match &&
      plan.match.type !== "PLAN" &&
      !plan.match.reason,
  );
  if (pending)
    next = {
      text: "继续计划 · " + pending.text,
      target: "plan",
      source: pending.source,
    };
  if (!next && a === 4 && event && last) {
    const id =
      last.trait === "表达力"
        ? "home-4-0"
        : last.trait === "专注力"
          ? "home-4-1"
          : "";
    const option = rows.find((row) => row.id === id);
    if (option?.available) {
      next = {
        text:
          id === "home-4-0"
            ? "去年看图讲了故事。今年想试试集体托育吗？"
            : "去年一起搭了积木。今年想请家人陪你和邻居玩吗？",
        target: option.id,
        source: event.id,
        recheck: "家庭确认时复核照护者与家庭资源",
      };
    } else if (option?.reason) {
      next = {
        text: option.name + "暂不可选 · " + option.reason,
        target: "choices",
        source: event.id,
      };
    }
  }
  if (!next && event?.detail?.actionName) {
    const related = rows.find((row) => row.name === event.detail.actionName);
    if (related)
      next = {
        text: related.available
          ? "去年做过" + related.name + "。今年还想继续吗？"
          : related.name + "暂不可选 · " + related.reason,
        target: related.available ? related.id : "choices",
        source: event.id,
        recheck: "提交时复核当前年度、资格和资源",
      };
  }
  return {
    lifeId: s.lifeId,
    year: s.year,
    age: a,
    wish: s.person.wish || "自由探索",
    direction: null,
    annual,
    actor: a < 3 ? "家庭" : a < 6 ? "共同" : "本人",
    choices: rows,
    question: agePrompt(s),
    recap: {
      year: ledgerYear,
      receipt: event?.id,
      text: event?.detail?.actionName || event?.text,
      changes,
    },
    next: next ?? { text: "自由探索，从当前可用行动开始。", target: "choices" },
  };
}

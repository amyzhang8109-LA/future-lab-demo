import { quote, track } from "./atlas.js";
import { actions, labels } from "./links.js";
import cfg from "../config/childhood.json" with { type: "json" };
import { check, reserve } from "../engine/life.js";
import { transfer } from "./economy.js";

export const age = (s) => s.year - s.person.birthYear;
export function household(s) {
  return (
    s.household ?? {
      version: cfg.version,
      members: {
        mother: { name: "母亲", available: true },
        father: { name: "父亲", available: true },
      },
      familyRelations: { mother: 0, father: 0 },
      careEnvironment: "家庭照料",
      earlyExperience: [],
      traits: {},
      activities: [],
      plans: [],
      health: 0,
      art: 0,
      community: 0,
    }
  );
}
export function stats(s) {
  const h = household(s);
  return {
    ...Object.fromEntries(
      actions
        .filter((a) => a.status === "minimal_proposed")
        .map((a) => [labels[a.tag], s.person.training?.[a.tag] ?? 0]),
    ),
    个人: s.accounts.personal,
    家庭: s.accounts.family,
    照护: h.careEnvironment,
    亲情:
      h.familyRelations.father +
      h.familyRelations.mother +
      (h.familyRelations.sibling || 0) +
      s.npc.bond,
    早期经历: h.earlyExperience.length,
    成长: Object.values(h.traits).reduce((a, b) => a + b, 0),
    能力: s.person.skill,
    体能: h.health,
    绘画: h.art,
    邻里: h.community,
    剩余时间:
      (s.rules["TIME-TOTAL"]*100 - s.reservations
        .filter((x) => x.period === s.year)
        .reduce((a,x)=>a+Math.round((x.end-x.start)*100),0))/100,
  };
}
export function choices(s) {
  const h = household(s),
    a = age(s);
  if (a < 6) {
    if (h.earlyExperience.some((x) => x.year === s.year)) return [];
    return cfg.years[a].map(([name, actor, cash, bond, env, trait], index) => ({
      id: "home-" + a + "-" + index,
      name,
      actor,
      cash,
      bond,
      env,
      trait,
      time: 0,
      reason: !h.members[actor]?.available
        ? "家长暂时无法安排"
        : cash < 0 && s.accounts.family + cash < s.npc.reserve
          ? "家里要留足日常开支，请选另一安排"
          : cash > 0 && s.accounts.employer < cash
            ? "单位无力支付，请选陪伴"
            : "",
    }));
  }
  const pool = [
    ["chores", "帮妈妈做家务", 2, "mother"],
    ["father", "陪爸爸散步", 1, "father"],
    ["draw", "学画画", 2, "art"],
    ["run", "去操场跑步", 2, "health"],
    ["shop", "给家里买日用品", 1, "mother", -cfg.shop],
    [
      a < 12 ? "play" : "community",
      a < 12 ? "和邻居小伙伴跳绳" : "参加社区劳动",
      2,
      "community",
    ],
    [
      s.job
        ? "craft"
        : s.enrolled
          ? "research"
          : a < 15
            ? "homework"
            : "prepare",
      s.job
        ? "跟师傅练手艺"
        : s.enrolled
          ? "参加读书研讨"
          : a < 15
            ? "完成课后练习"
            : "学习求职技巧",
      3,
      "skill",
    ],
  ];
  if (h.members.sibling)
    pool.push(["siblings", "陪" + h.members.sibling.name + "玩", 1, "sibling"]);
  for (const action of actions) {
    if (
      action.status === "minimal_proposed" &&
      a >= action.min_age &&
      s.year >= 1950
    )
      pool.push([action.id, action.name, action.time, action.tag]);
  }
  return pool
    .filter(
      ([id]) => !h.activities.some((x) => x.period === s.year && x.id === id),
    )
    .map(([id, name, base, field, cash = 0]) => {
      const { time, efficiency } = quote(s, id, base);
      return {
        efficiency,
        id,
        name,
        time,
        field,
        cash,
        actor: "self",
        reason:
          stats(s).剩余时间 < time
            ? "时间不够了，明年再试"
            : s.accounts.personal + cash < 0
              ? "个人余额不足"
              : "",
      };
    });
}
export function sanitize(raw) {
  check(
    typeof raw === "string" &&
      raw.trim() &&
      raw.length <= 120 &&
      !/[<>\x00-\x1f]|身份证|密码|1[3-9]\d{9}/.test(raw),
    "请输入不含隐私信息的简短计划（1—120字）",
  );
  return raw.trim();
}
export function suggest(s, raw) {
  const t = sanitize(raw),
    a = age(s);
  const plan = { type: "PLAN", name: "仅记入计划，尚未执行", text: t };
  if (/不想|不要|或者|还是|不去|不打算|不愿|不学|不做/.test(t)) return plan;
  if (/打工|工作|赚钱/.test(t)) {
    if (s.job && s.obligations.some((o) => o.originalPeriod === s.year))
      return { ...plan, reason: "本期工作已经完成" };
    if (s.job && stats(s).剩余时间 < s.rules["TIME-FULL"])
      return { ...plan, reason: "本年剩余时间不足" };
    if (a < 17 || !s.job)
      return {
        ...plan,
        reason: a < 17 ? "未达到工作年龄" : "需要先应聘并正式报到",
      };
    return {
      type: "WORK",
      name: "完成本期工作，只产生应付工资",
      time: s.rules["TIME-FULL"],
      actor: "self",
    };
  }
  if (a < 6 && /投资|合同|借钱|报名/.test(t))
    return { ...plan, reason: "幼儿不能独立办理" };
  const matches = choices(s).filter((x) =>
    a < 6
      ? t.includes(x.name) ||
        (/陪爸爸|爸爸陪|父亲陪/.test(t) &&
          x.actor === "father" &&
          x.bond > 0) ||
        (/妈妈|母亲/.test(t) && x.actor === "mother" && x.bond === 2)
      : {
          chores: /家务|帮妈妈干活/,
          father: /陪爸爸|陪父亲/,
          draw: /画画|绘画/,
          run: /跑步/,
          shop: /给家里买|买日用品/,
        }[x.id]?.test(t) || t.includes(x.name),
  );
  return matches.length === 1 ? { type: "ACTIVITY", ...matches[0] } : plan;
}
export function activity(s, type, p, emit) {
  check(p.period === s.year, "STALE_PERIOD");
  const h = s.household;
  if (type === "PLAN") {
    const text = sanitize(p.text);
    check(!h.plans.some((x) => !x.status && x.text === text), "已经记入计划");
    const r = emit("已记入计划，尚未执行 · " + text, [], {
      status: "PLAN_ONLY",
    });
    h.plans.push({ text, source: r.id });
    return r;
  }
  const x = choices(s).find((v) => v.id === p.id);
  check(x, "当前没有这项安排，或今年已完成");
  check(!x.reason, x.reason);
  const parent = x.actor !== "self";
  const r = emit(x.name, [], {
    actionName: x.name,
    npcId: h.members[x.field]?.id ?? h.members[x.actor]?.id ?? null,
    actor: x.actor,
    beneficiary: "self",
    time: x.time,
    cash: x.cash,
    account: parent ? "家庭" : "个人",
    future: parent ? "六岁时复核成长倾向 · " + x.trait : "保留为成长记录",
  });
  r.actor = x.actor;
  if (parent) {
    if (x.cash > 0) transfer(s, "employer", "family", x.cash, r);
    if (x.cash < 0) transfer(s, "family", "market", -x.cash, r);
    h.familyRelations[x.actor] += x.bond;
    h.careEnvironment = x.env;
    h.earlyExperience.push({
      year: s.year,
      source: r.id,
      actor: x.actor,
      trait: x.trait,
      due: s.person.birthYear + 6,
    });
  } else {
    reserve(s, x.name, x.time, r.id);
    if (x.cash) transfer(s, "personal", "market", -x.cash, r);
    if (x.id.startsWith("talent-")) {
      const skills = (s.person.training ??= {});
      skills[x.field] = (skills[x.field] ?? 0) + 1;
    } else if (x.field === "skill") s.person.skill++;
    else if (["mother", "father", "sibling"].includes(x.field))
      h.familyRelations[x.field]++;
    else h[x.field]++;
    h.activities.push({ period: s.year, id: x.id, source: r.id });
    track(s, x, r, emit);
  }
  return r;
}
export function mature(s, emit) {
  const h = s.household;
  for (const x of h.earlyExperience) {
    if (
      x.due !== s.year ||
      x.effect ||
      !h.members[x.actor]?.available ||
      !s.receipts.some(
        (r) => r.id === x.source && r.actor === x.actor && r.year === x.year,
      )
    )
      continue;
    h.traits[x.trait] = (h.traits[x.trait] || 0) + 1;
    x.effect = emit(x.year + " 年的家庭选择 · " + x.trait + " +1", [
      x.source,
    ]).id;
  }
}

export function planChange(s, type, p, emit, execute) {
  const list = s.household.plans;
  const item = list.find((x) => x.source === p.source);
  check(
    item && !item.status && s.year === p.period && item.text === p.previous,
    "计划已变更，请重新查看",
  );
  const refs = [item.source, item.edit].filter(Boolean);
  if (type === "EDIT_PLAN") {
    const text = sanitize(p.text);
    check(
      text !== item.text && !list.some((x) => !x.status && x.text === text),
      "计划未改变或已存在",
    );
    const r = emit("修改计划 · " + item.text + " → " + text, refs);
    item.text = text;
    item.edit = r.id;
    return r;
  }
  if (type === "CANCEL_PLAN") {
    const r = emit("取消计划 · " + item.text, refs);
    item.status = "已取消";
    item.result = r.id;
    return r;
  }
  const x = suggest(s, item.text);
  check(
    !s.challenge &&
      !x.reason &&
      ["ACTIVITY", "WORK"].includes(x.type) &&
      p.match === (x.id || x.type),
    x.reason || "无法匹配当前合法行动",
  );
  const r = execute(
    x.type,
    { period: s.year, id: x.id },
    (label, sources = [], detail) => emit(label, [...refs, ...sources], detail),
  );
  item.status = "已执行";
  item.result = r.id;
  return r;
}

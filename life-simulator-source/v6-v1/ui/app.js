import { annualView } from "../domain/annual-view.js";
import { claim } from "../domain/story/business.js";
import { samples } from "../domain/atlas.js";
import { options } from "../domain/story/core.js";
function stories(root, full) {
  if (!s.world009 || s.challenge || qa8 || (qa && !qa9)) return;
  const ids = qa9
    ? [s.focus009]
    : s.person.talents.map((c) => c.id).filter((k) => samples.includes(k));
  if (qa9)
    button("重选样板 · 110 项", () => (location.href = "./lab/009.html"), root);
  for (const id of ids) {
    const list = options(s, id),
      b = s.world009.episodes[id],
      talent = ts[id];
    if (!talent || (!list.length && !full)) continue;
    const box = card(
      talent.name +
        " · " +
        (s.person.talents.find((c) => c.id === id)?.grade ||
          (s.person.talents.some((c) => c.id === id)
            ? "未定级"
            : "无天赋对照")),
      root,
    );
    box.classList.add("path009");
    box.dataset.talent = id;
    const event = talent.events.find((e) => fits(age(s), e.age));
    add(
      "small",
      "游戏模拟 · " +
        (event?.action || "未到适用阶段") +
        " · 余 " +
        stats(s).剩余时间 +
        " 点",
      box,
    );
    if (b) {
      const r = s.receipts.find((x) => x.id === b.last);
      add(
        "p",
        (r?.text || "") +
          " #" +
          b.last +
          (claim(s, id)
            ? " · 已验收，待收款"
            : b.expired
              ? " · 已过期"
              : b.closed
                ? " · 已结束"
                : " · 有效至 " + b.until + " 年"),
        box,
      );
    }
    if (!list.length && !b)
      add(
        "p",
        !fits(age(s), talent.age)
          ? "表现年龄 " + talent.age.join("–") + " 岁"
          : "本年龄尚无可执行节点，或缺前序经历、天赋及必要资格",
        box,
      );
    for (const x of list) {
      const area = add("section", "", box);
      let field;
      if (x.question) {
        const label = add("label", x.question, area);
        field = add("input", "", label);
        field.placeholder = "输入内容";
        field.maxLength = 120;
      }
      const btn = button(
        x.label + " · " + x.time + " 点",
        async () => {
          if (
            x.key === "decline" &&
            !(await decide(
              "放弃这次机会？",
              "已发生的投入不会退回。",
              "确认放弃",
            ))
          )
            return;
          await act("STORY009", {
            id,
            period: s.year,
            token: x.token,
            answer: field?.value || "",
          });
        },
        area,
      );
      btn.disabled = !!x.reason;
      if (x.reason) add("small", x.reason, area);
      if (x.efficiency)
        add(
          "small",
          "原 " +
            x.cost +
            " 点 · " +
            x.efficiency.source +
            " 节省 " +
            x.efficiency.saved +
            " 点",
          area,
        );
    }
    if (full) {
      const history = add("details", "", box);
      add("summary", "节点与实际回执", history);
      for (const r of s.receipts.filter((r) => r.detail.story === id).reverse())
        add(
          "p",
          r.year +
            " · " +
            r.detail.node +
            " #" +
            r.id +
            " · " +
            r.text +
            " · 用时 " +
            r.detail.time,
          history,
        );
      for (const n of Object.values(s.world009.npcs))
        if (
          n.history.some((key) =>
            s.receipts.some((r) => r.id === key && r.detail.story === id),
          )
        )
          add(
            "small",
            n.name +
              " · " +
              n.age +
              " 岁 · " +
              n.job +
              " · 信任 " +
              n.trust +
              " · " +
              (n.available ? "在当地" : "已离开"),
            history,
          );
      if (id.startsWith("L"))
        for (const stage of talent.stages) {
          const proof =
            id === "L003"
              ? [b?.first, b?.project]
              : [b?.first, b?.letter, b?.cooperation];
          add(
            "p",
            stage.name +
              " · " +
              (proof[stage.stage - 1]
                ? "凭证 #" + proof[stage.stage - 1]
                : "尚无有效凭证"),
            history,
          );
        }
    }
  }
}
import { guidance, candidate } from "../domain/mentor.js";
import { lesson } from "../domain/lesson.js";
import { ts, follow, active, fits } from "../domain/atlas.js";
import { routes } from "../domain/routes.js";
import { project } from "../domain/project.js";
import { practice } from "../domain/practice.js";
import { reviewable, progress } from "../domain/recovery.js";
import { archives, profileTitles } from "../domain/profiles.js";
function paths008(root, full = false) {
  stories(root, full);
  const ids = qa8
    ? [s.lab008]
    : s.person.talents.map((t) => t.id).filter((id) => ts[id]);
  if (!ids.length) return;
  const box = card(qa8 ? "天赋实验 · 独立存档" : "天赋与行动", root);
  box.classList.add("paths008");
  if (qa8)
    button("重选天赋 · 110 项", () => (location.href = "./lab/008.html"), box);
  const period = s.year;
  function recommend(id, prefix) {
    const x = choices(s).find((v) => v.id === id);
    if (!x || x.reason) {
      add("small", x?.reason || "当前阶段不适用或本年已做", box);
      return;
    }
    action(
      box,
      prefix +
        " · " +
        x.name +
        " · " +
        x.time +
        " 点" +
        (x.efficiency ? "（原 " + x.efficiency.original + " 点）" : ""),
      "ACTIVITY",
      { period, id },
    );
  }
  for (const id of ids) {
    const t = ts[id];
    if (!t || (s.world009 && !qa8 && samples.includes(id))) continue;
    const focus = active(s, id),
      route = routes[id],
      prev = follow(s, id);
    add(
      "p",
      t.name +
        " · " +
        (focus
          ? /^[a-z_]+$/.test(t.effect)
            ? t.channel === "opportunity_weight"
              ? "机会方向"
              : "成长方向"
            : t.effect
          : !s.person.talents.length
            ? "无天赋对照"
            : "年龄或觉醒条件未满足"),
      box,
    );
    if (prev) {
      add(
        "small",
        prev.year + " 年的行动 " + prev.source + " · " + prev.status,
        box,
      );
      if (prev.status === "待选择") {
        recommend(route.next, "延续行动");
        action(box, "放弃这条建议", "DECLINE_PATH", {
          period,
          source: prev.source,
          talent: id,
        });
      }
    }
    if (route && (focus || qa8)) recommend(route.action, "基础行动");
    if (qa8 && focus && !trainingFor(focus))
      add("small", "本项未绑定等级成长倍率，优先看建议、资格和后续回执。", box);
    if (full) {
      const n = t.events.filter((e) => fits(age(s), e.age));
      add(
        "small",
        (n.map((e) => e.action).join("、") || "本年龄暂无节点") +
          " · 剧情待绑定，基础行动独立结算",
        box,
      );
      for (const stage of progress(s, id))
        add("p", stage.name + " · " + (stage.proof || "缺少成果凭证"), box);
    }
  }
  if (qa8) {
    const partner = candidate(s);
    if (partner) {
      if (partner.reason) add("p", partner.reason, box);
      else
        action(
          box,
          partner.name + " · 社区劳动" + partner.scope + "（测试许可）1 点",
          "PARTNER008",
          { period, source: partner.source },
        );
    }
    const guide = guidance(s);
    if (guide) {
      if (guide.reason) add("p", "父亲指导 · " + guide.reason, box);
      else
        action(box, "请父亲指导复习 · 1 点", "MENTOR008", {
          period,
          source: guide.source,
        });
    }
    const task = lesson(s);
    if (task) {
      add("h3", task.event.action + " · 练习 1 点", box);
      add("p", task.prompt, box);
      const field = add("input", "", box);
      field.placeholder = "输入练习内容";
      button(
        "提交练习",
        () =>
          act("LESSON008", { source: task.source, period, value: field.value }),
        box,
      );
      action(box, "放弃练习", "LESSON008", {
        source: task.source,
        period,
        mode: "decline",
      });
    }
    const v = project(s);
    if (v) {
      const payload = { period, source: v.source, stage: v.stage };
      add(
        "h3",
        {
          order: "工坊订单",
          art: "作品草稿",
          tech: "技术方案",
          team: "团队排期",
        }[v.kind] + " · 测试条件",
        box,
      );
      if (v.reason) add("p", v.reason, box);
      else {
        add(
          "p",
          "提交、修订和核验各耗 1 点。" +
            (v.kind === "order"
              ? "提交付 1，交货后可收 3。"
              : "不授予版权或职位。"),
          box,
        );
        if (v.stage !== "delivered") {
          const title = add("input", "", box);
          title.placeholder = "作品或方案名（至少两字）";
          button(
            v.stage === "draft" ? "调整方案" : "提交初稿",
            () =>
              act("PROJECT008", {
                ...payload,
                mode: "adjust",
                title: title.value,
              }),
            box,
          );
        }
        if (v.stage === "draft") {
          add(
            "p",
            v.row.title + " · 3 组，每组 2 件，合计多少？答错将结束本次尝试。",
            box,
          );
          const amount = add("input", "", box);
          amount.type = "number";
          amount.placeholder = "数量";
          button(
            "核验数量",
            () =>
              act("PROJECT008", { ...payload, answer: amount.valueAsNumber }),
            box,
          );
        }
        if (v.stage === "delivered")
          action(box, "确认收款", "PROJECT008", payload);
        action(box, "放弃后续", "PROJECT008", { ...payload, mode: "decline" });
      }
    }
    const d = practice(s);
    if (d) {
      if (d.reason) add("p", d.reason, box);
      else
        action(
          box,
          d.rest ? "恢复 · 1 点" : d.name + "专项 · 2 点",
          "DRILL008",
          { period, rest: d.rest, source: d.src },
        );
    }
    for (const loss of reviewable(s))
      for (const direction of ["talent-math", "talent-reading"])
        action(
          box,
          loss.text +
            " · 复盘后改学" +
            (direction === "talent-math" ? "数学" : "阅读") +
            " · 1 点",
          "REVIEW008",
          { period, direction, source: loss.id },
        );
  }
  if (full) {
    const panel = add("details", "", box);
    add("summary", "八类成长档案 · 查看真实回执", panel);
    archives(s).forEach((items, i) => {
      const part = add("details", "", panel);
      add("summary", profileTitles[i] + " · " + items.length + " 条", part);
      for (const x of items.reverse())
        add("p", x.year + " · " + x.text + " #" + x.source, part);
    });
  }
}
import {
  explainTalent,
  trainingFor,
  definition,
  actions,
  labels,
  fieldOf,
} from "../domain/links.js";
import {
  deals,
  families,
  jobs,
  places,
  goals,
  era,
  dimensions,
  randomLife,
} from "../domain/base.js";
import { sandbox } from "../engine/sandbox.js";
import { newName } from "./names.js";
import { accounts, statement } from "./details.js";
import { age, household, choices, suggest, stats } from "../domain/activity.js";
import { publish, roundLock } from "../domain/opportunity.js";
import { LifeCoordinator, phases } from "../engine/life.js";
import { BrowserStore } from "../storage/db.js";
import { regions, backgrounds, wishes, validate } from "../domain/start.js";
import { allowed } from "../domain/market.js";
import { freeDraw } from "../domain/draw.js";
const qa9 = new URLSearchParams(location.search).get("profile") === "qa009";
const qa8 = new URLSearchParams(location.search).get("profile") === "qa008";
const qa =
  qa9 || qa8 || new URLSearchParams(location.search).get("profile") === "qa007";
const lastKey = qa9
  ? "qa009-last"
  : qa8
    ? "qa008-last"
    : qa
      ? "qa007-last"
      : "v6-v1-last";
const db = await new BrowserStore().open(qa9 ? "009" : qa8 ? "008" : qa),
  engine = new LifeCoordinator(db),
  main = document.querySelector("main");
const draftKey = qa9
  ? "qa009-draft"
  : qa8
    ? "qa008-draft"
    : qa
      ? "qa007-draft"
      : "v6-v1-creation-2";
function persist() {
  sessionStorage.setItem(draftKey, JSON.stringify({ step, draft }));
}
let density = Number(localStorage.getItem("v6-v1-density")) || 5;
let s,
  draft,
  step = 0,
  tab = "人生",
  busy = false;
function add(tag, text = "", parent = main) {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
}
function button(label, fn, parent = main) {
  const e = add("button", label, parent);
  e.onclick = async () => {
    try {
      await fn();
    } catch (err) {
      feedback(err.name === "QuotaExceededError" ? err.name : err.message);
    }
  };
  return e;
}
function decide(title, message, accept) {
  const modal = add("dialog", "", document.body);
  modal.className = "decision006";
  modal.setAttribute("aria-labelledby", "decision-title");
  modal.setAttribute("aria-describedby", "decision-body");
  add("small", s.year + " 年 · 虚构模拟", modal);
  add("h2", title, modal).id = "decision-title";
  add("p", message, modal).id = "decision-body";
  const back = button("取消，返回选择", () => modal.close("cancel"), modal);
  back.autofocus = true;
  button(accept, () => modal.close("accept"), modal).className = "proceed";
  try {
    modal.showModal();
  } catch (err) {
    modal.remove();
    throw err;
  }
  return new Promise((resolve) =>
    modal.addEventListener(
      "close",
      () => {
        modal.remove();
        resolve(modal.returnValue === "accept");
      },
      { once: true },
    ),
  );
}
async function act(type, payload = {}) {
  if (busy) return feedback("正在处理上一项操作，请稍候。");
  busy = true;
  try {
    if (type === "START") {
      const terms = publish(s, payload.track);
      if (!terms.eligible) throw Error("UNKNOWN_ELIGIBILITY");
      if (
        !(await decide(
          "申请" + terms.issuer + "？",
          "本轮只能选一家。确认后，另外两项将关闭，即使落选、候补、退出或放弃也不能改报。取消不占名额。",
          "确认申请，进入考核",
        ))
      )
        return;
    }
    if (
      (type === "YEAR" || (type === "NEXT" && s.phase === 7)) &&
      s.offers.some((o) => ["待接受", "待报到"].includes(o.status)) &&
      !(await decide(
        "进入下一年？",
        "尚未接受或报到的机会将过期。",
        "确认跨年",
      ))
    )
      return;
    const lifeId = s?.lifeId || crypto.randomUUID();
    await engine.dispatch({
      type,
      payload,
      lifeId,
      commandId: crypto.randomUUID(),
      expectedRevision: s?.revision || 0,
    });
    if (type === "CREATE") sessionStorage.removeItem(draftKey);
    s = await db.load(lifeId);
    render();
    const box = s.challenge
      ? main.querySelector(".exam006")
      : main.querySelector(".outcome");
    if (box) {
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "center" });
    }
  } finally {
    busy = false;
  }
}
async function home() {
  stopVoice();
  s = null;
  tab = "人生";
  main.className = "home";
  main.replaceChildren();
  const img = add("img");
  img.src = "./ui/images/cover.jpg";
  img.alt = "人生模拟器封面";
  img.className = "chapter-cover";
  const panel = add("div");
  panel.className = "chapter-home-body";
  add("h1", "人生模拟器", panel);
  add("p", "真实的时代，不同的选择，无限种人生。", panel);
  button(
    "开启新的人生",
    () => {
      step = 0;
      draft = {
        birthYear: 1960,
        region: "县城",
        birthMonth: 1,
        occupation: "BG012",
        city: "",
        startAge: 0,
        creationVersion: 3,
        round: 0,
        siblings: "auto",
        name: newName(),
        gender: "",
        family: "小康",
        profile: "B",
        wish: "自由探索人生",
        seed: crypto.getRandomValues(new Uint32Array(1))[0],
        talents: [],
      };
      wizard();
    },
    panel,
  ).className = "chapter-home-primary";
  button(
    "随机人生 · 先看前史",
    () => {
      draft = randomLife(crypto.getRandomValues(new Uint32Array(1))[0]);
      step = 6;
      wizard();
    },
    panel,
  ).className = "chapter-home-continue-random";
  const links = add("div", "", panel);
  links.inert = true;
  links.className = "chapter-home-links";
  const list = [];
  function sheet(title) {
    main.replaceChildren();
    main.className = "wizard";
    add("h2", title);
    button("返回首页", home);
  }
  async function resume(id) {
    s = await db.load(id);
    render();
  }
  button(
    "人生档案",
    () => {
      sheet("人生档案");
      if (!list.length) add("p", "还没有新人生存档。");
      for (const x of list) button("继续 · " + x.label, () => resume(x.id));
    },
    links,
  );
  button(
    "游戏设置",
    () => {
      sheet("游戏设置");
      add("p", "年度回顾详略 · 只影响显示");
      for (const [n, label] of [
        [2, "轻松"],
        [5, "标准"],
        [999, "深度经营"],
      ])
        button((density === n ? "✓ " : "") + label, () => {
          density = n;
          localStorage.setItem("v6-v1-density", n);
          home();
        });
    },
    links,
  );
  for (const id of await db.read()) {
    try {
      const x = await db.load(id);
      list.push({
        id,
        label: x.person.name + " · " + x.year + "年 · " + id.slice(0, 5),
      });
    } catch {
      add("small", "存档校验失败，已保留原件。", panel);
    }
  }
  links.inert = false;
  const chosen =
    list.find((x) => x.id === localStorage.getItem(lastKey)) || list[0];
  if (chosen) {
    const btn = button("继续我的人生", () => resume(chosen.id), panel);
    btn.className = "chapter-home-continue";
    add("span", chosen.label, btn).id = "continuePreview";
    panel.insertBefore(btn, links);
  }
}
function wizard() {
  const base = draft.creationVersion === 3;
  persist();
  main.className = "wizard";
  main.replaceChildren();
  add("small", "第 " + (step + 1) + " / 7 步");
  add(
    "h2",
    [
      "出生年代",
      "出生地域",
      "你是谁？",
      "家庭起点",
      "六选三 · 你的天赋",
      "人生愿望（选填）",
      "准备出发",
    ][step],
  );
  function input(key, label) {
    const field = add("input");
    field.placeholder = label;
    field.value = draft[key];
    field.maxLength = 50;
    field.oninput = () => {
      draft[key] = field.value.trim();
      persist();
    };
    field.ariaLabel = label;
    return field;
  }
  function select(key, label, items) {
    const box = add("label", label),
      sel = add("select", "", box);
    sel.id = key;
    sel.ariaLabel = label;
    for (const item of items) {
      const [v, t] = Array.isArray(item) ? item : [item, item];
      add("option", t || "由经历决定", sel).value = v;
    }
    sel.value = draft[key];
    sel.onchange = () => {
      draft[key] = typeof items[0] === "number" ? Number(sel.value) : sel.value;
      persist();
      wizard();
    };
  }
  if (step === 0) {
    select(
      "birthYear",
      "出生年份",
      Array.from({ length: 81 }, (_, i) => 1950 + i),
    );
    if (base)
      select(
        "birthMonth",
        "出生月份",
        Array.from({ length: 12 }, (_, i) => i + 1),
      );
    select(
      "startAge",
      "从几岁开始",
      Array.from({ length: 19 }, (_, i) => i),
    );
    add(
      "p",
      "从 " +
        (draft.birthYear + draft.startAge) +
        " 年开始 · " +
        (draft.startAge
          ? "按虚构规则推演此前的家庭与学习经历，不补发学历或工作。"
          : "从出生体验家庭故事。"),
    );
  }
  if (step === 1) {
    select("region", "地域类型", base ? places.map((x) => x.name) : regions);
    input("city", "具体城市（选填）");
    add("small", "留空按地域类型和时代模拟。");
  }
  if (step === 2) {
    add("small", "系统已为你取名，也可以直接输入自己的名字。");
    const field = input("name", "姓名");
    button("随机换名", () => {
      draft.name = newName(draft.name, draft.gender);
      field.value = draft.name;
      persist();
      field.focus();
      field.select();
    });
    input("gender", "性别或称呼");
  }
  if (step === 3) {
    select(
      "family",
      "家庭经济档",
      base ? families.map((f) => f.name) : Object.keys(backgrounds),
    );
    if (base) {
      select(
        "occupation",
        "家庭职业背景（模拟意向）",
        jobs.map((j) => [j.id, j.name]),
      );
      button("随机家庭", () => {
        const x = randomLife(crypto.getRandomValues(new Uint32Array(1))[0]);
        draft.family = x.family;
        draft.occupation = x.occupation;
        wizard();
      });
      add(
        "small",
        "职业背景不授予实际职位或资源。缺少对应金额的档位沿用试玩基础余额。",
      );
    }
    select("siblings", "兄弟姐妹", [
      ["auto", "随家庭生成"],
      ["older", "已有哥哥或姐姐"],
      ["only", "独生子女"],
    ]);
    add(
      "p",
      (backgrounds[draft.family]?.[1] ?? draft.family) +
        " · 模拟家庭余额 " +
        (backgrounds[draft.family]?.[0] ?? 60),
    );
  }
  if (step === 4) {
    add(
      "p",
      "第 " + (draft.round + 1) + " 组 · 已选 " + draft.talents.length + " / 3",
    );
    for (const t of (base ? deals : freeDraw)(draft.seed, draft.round)) {
      const ids = draft.talents,
        on = ids.includes(t.id);
      button((on ? "✓ " : "") + t.name + " · " + t.grade, () => {
        if (on) ids.splice(ids.indexOf(t.id), 1);
        else if (ids.length < 3) ids.push(t.id);
        wizard();
      });
    }
    if (draft.round < 2)
      button("免费刷新 · 剩余 " + (2 - draft.round) + " 次（重新选择）", () => {
        draft.round++;
        draft.talents = [];
        wizard();
      });
    add(
      "small",
      base
        ? "每组六张，五张普通、一张优质。选择三张，刷新将更换整组。"
        : "本次仅开放普通与优质天赋，高级天赋暂未开放。",
    );
  }
  if (step === 5)
    select(
      "wish",
      "人生愿望（选填）",
      base ? goals.map((g) => g.name) : wishes,
    );
  if (step === 6)
    add(
      "p",
      [
        draft.name,
        draft.birthYear + "年出生",
        draft.startAge + "岁开局",
        draft.region,
        draft.city,
        draft.family,
        draft.wish,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  let preview;
  if (step === 6 && base) {
    const area = add("section");
    const copy = structuredClone(draft);
    preview = async (btn) => {
      try {
        const g = sandbox();
        await g.call("CREATE", copy);
        const x = g.get();
        add("h2", x.year + " · " + era(x.year).name + " · 模拟前史", area);
        add(
          "p",
          jobs.find((j) => j.id === x.base.background).name +
            "背景 · 家庭余额 " +
            x.accounts.family +
            " · 个人余额 " +
            x.accounts.personal,
          area,
        );
        add("p", x.person.talents.map((t) => t.name).join(" · "), area);
        add("small", "模拟经历不授予历史资格、学历或职位。确认后接管。", area);
        for (const y of x.base.years) {
          const row = add("details", "", area);
          add(
            "summary",
            y.year +
              " 年 · " +
              y.age +
              "岁 · " +
              era(y.year).name +
              " · 家庭 " +
              y.end.家庭,
            row,
          );
          for (const r of x.receipts.filter((r) => y.sources.includes(r.id)))
            add("p", r.text, row);
        }
        btn.disabled = false;
      } catch (e) {
        add("p", e.message, area);
      }
    };
  }
  button("取消", () => {
    sessionStorage.removeItem(draftKey);
    home();
  });
  if (step)
    button("上一步", () => {
      step--;
      wizard();
    });
  const forward = button(step === 6 ? "开启这一生" : "下一步", () => {
    if (
      (step === 2 && (!draft.name || !draft.gender)) ||
      (step === 3 && !draft.family) ||
      (step === 4 && draft.talents.length !== 3)
    )
      throw Error("请完成本步选择");
    validate(draft);
    if (step === 6) return act("CREATE", draft);
    step++;
    wizard();
  });
  if (preview) {
    forward.disabled = true;
    preview(forward);
  }
}
function feedback(code) {
  const messages = {
    UNKNOWN_ELIGIBILITY: "资格不符合或本轮已有申请，请核对本年报名记录。",
    NO_CAPACITY: "名额已满，申请未提交。",
    InvalidStateError: "页面或存储暂不可用，请刷新后继续原有存档。",
    AbortError: "保存中断，请刷新后核对原存档。",
    TIME_CONFLICT: "时间不够了。可以保留已完成的安排，明年再行动。",
    STALE_REVISION: "其他页面已更新存档，请刷新后再试。",
    INVALID_STATE: "当前条件不满足",
    QuotaExceededError:
      "存储空间不足，本次未保存。保留本站数据，释放设备空间后重试。",
  };
  main.querySelector(".error")?.remove();
  const bar = add(
    "div",
    messages[code] || code || "操作未完成，请刷新后核对存档。",
  );
  bar.className = "error";
  bar.role = "alert";
  bar.onclick = () => bar.remove();
  setTimeout(() => bar.remove(), 4500);
}
function card(title, parent = main) {
  const e = add("section", "", parent);
  add("h2", title, e);
  return e;
}
function action(parent, label, type, payload = {}) {
  if (["WORK", "STUDY"].includes(type)) payload = { period: s.year };
  return button(label, () => act(type, payload), parent);
}
function opportunities(root) {
  const c = s.challenge;
  if (c) {
    const q = c.questions[c.answers.length];
    const block = card(
      c.terms.issuer + " · 第 " + (c.answers.length + 1) + " 题",
      root,
    );
    block.classList.add("exam006");
    block.tabIndex = -1;
    add("p", "找出规律，选择下一个数。", block);
    add("h2", q.series.join("　·　") + "　·　？", block);
    for (const value of q.choices)
      action(block, String(value), "ANSWER", {
        index: c.answers.length,
        id: c.id,
        value,
      });
    action(block, "退出挑战", "QUIT");
    return;
  }
  const locked = roundLock(s);
  if (locked)
    add(
      "p",
      s.year +
        " 年已选择虚构机构 " +
        locked.issuer +
        "（报名或机会记录 #" +
        locked.source +
        "）" +
        "。本轮其他申请已关闭，下一年度重新审核资格。",
      root,
    );
  for (const o of s.offers.filter((o) => o.terms.era === s.year)) {
    const block = card(o.terms.issuer + " · " + o.status, root);
    add(
      "p",
      o.score +
        " 分" +
        (o.terms.rivals.length
          ? "，排名第 " + o.rank + "，共 " + o.terms.capacity + " 席"
          : ""),
      block,
    );
    if (locked && locked.issuer !== o.terms.issuer) {
      add("small", "历史记录 · 本轮已关闭", block);
      continue;
    }
    if (
      o.status === "待接受" &&
      !s.job &&
      !s.enrolled &&
      !s.offers.some((x) => x.status === "待报到")
    ) {
      action(block, "接受机会", "ACCEPT", { id: o.id });
      action(block, "放弃", "DECLINE", { id: o.id });
    }
    if (o.status === "待报到")
      action(block, "正式报到", "REPORT", { id: o.id });
  }
  if (s.job || s.enrolled || s.offers.some((o) => o.status === "待报到"))
    return;
  for (const track of ["school", "rank", "job"]) {
    const t = publish(s, track);
    if (
      !t.eligible ||
      s.offers.some((o) => o.terms.era === s.year && o.terms.track === track)
    )
      continue;
    const b = card(
      t.issuer + " · " + (t.rivals.length ? "竞争" : "保障"),
      root,
    );
    add(
      "p",
      "虚构模拟 · 本地满17岁，符合条件。" +
        t.capacity +
        " 席，" +
        t.count +
        " 道数字题，门槛 " +
        t.threshold +
        " 分。" +
        (t.rivals.length
          ? "按分数排名，超额候补。" +
            t.tie +
            "，对手成绩 " +
            t.rivals.join(" / ") +
            "。"
          : "达线取得条件机会。") +
        "交卷公布，当年报到有效。本轮限选一项，退出或落选也不能改报。",
      b,
    );
    action(
      b,
      track === "school"
        ? "申请保障名额"
        : track === "rank"
          ? "参加排名挑战"
          : "应聘机械厂",
      "START",
      { track },
    );
  }
}
let listening;
function stopVoice() {
  const current = listening;
  listening = null;
  current?.abort();
}
window.visualViewport?.addEventListener("resize", () => {
  if (document.activeElement?.tagName === "TEXTAREA")
    document.activeElement.scrollIntoView({ block: "center" });
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopVoice();
});
function explain(x) {
  const who = x.actor === "self" ? "本人" : household(s).members[x.actor]?.name;
  if (x.type === "PLAN")
    return (
      (x.reason || "没有找到确定的行动，请改写或选择上面的安排") +
      "。仅记录计划，不产生奖励。"
    );
  if (x.type === "WORK")
    return (
      "本人 · 工作耗时 " +
      x.time +
      " 点，完成后产生应付 " +
      s.rules["WAGE-DUE"] +
      "，不会直接到账。"
    );
  const effect = {
    ...labels,
    art: "绘画",
    mother: "亲情",
    father: "亲情",
    sibling: "亲情",
    community: "邻里",
    health: "体能",
    skill: "能力",
  }[x.field];
  return (
    (x.time ? who + " · " : "") +
    x.name +
    "　" +
    (x.time
      ? x.time + " 点时间 · " + effect + " 基础 +1"
      : "亲情 +" + x.bond + " · " + x.env + " · 六岁复核" + x.trait) +
    (x.cash
      ? " · " + (x.time ? "个人" : "家庭") + (x.cash > 0 ? " +" : " ") + x.cash
      : "")
  );
}
function ideas(root) {
  const b = card("你想做什么？", root);
  b.id = "intent";
  add("small", "本地识别 · 未接入大模型。先预览，确认后才执行。", b);
  const field = add("textarea", "", b);
  field.onfocus = () => field.scrollIntoView({ block: "center" });
  field.maxLength = 120;
  field.rows = 2;
  field.ariaLabel = "你想做什么？";
  field.placeholder =
    age(s) < 6
      ? "给家人一个建议，比如陪爸爸多待一会儿"
      : "比如帮妈妈做家务、学画画、去打工";
  const note = add("small", "", b);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    add("small", "语音可能由浏览器提供者处理，仅回填文字。", b);
    const mic = button(
      "语音输入",
      () => {
        if (listening) {
          listening.stop();
          return;
        }
        const rec = new SR();
        rec.lang = "zh-CN";
        rec.onresult = (e) => {
          if (listening !== rec) return;
          field.value = e.results[0][0].transcript.slice(0, 120);
          field.oninput();
          note.textContent = "请检查识别的文字，再预览。";
        };
        rec.onerror = () => {
          note.textContent = "无法识别或麦克风未授权，请打字。";
          reset();
        };
        function reset() {
          if (listening === rec) listening = null;
          mic.textContent = "语音输入";
        }
        rec.onend = reset;
        try {
          listening = rec;
          rec.start();
          mic.textContent = "停止语音";
        } catch {
          rec.onerror();
        }
      },
      b,
    );
  } else note.textContent = "浏览器不支持语音，请直接打字。";
  const preview = add("div", "", b);
  preview.className = "intentResult";
  preview.role = "status";
  preview.tabIndex = -1;
  function show(text) {
    preview.replaceChildren();
    add("p", text, preview);
  }
  function reveal() {
    preview.focus({ preventScroll: true });
    preview.scrollIntoView({ block: "center" });
  }
  field.oninput = () => {
    preview.replaceChildren();
    if (field.value.trim()) add("small", "待预览 · 尚未执行", preview);
  };
  button(
    "预览行动",
    () => {
      stopVoice();
      try {
        const x = suggest(s, field.value);
        show((x.type === "PLAN" ? "仅可作为计划　" : "已识别　") + explain(x));
        if (x.reason && x.type !== "PLAN") show("暂时无法执行 · " + x.reason);
        else {
          const period = s.year;
          const payload =
            x.type === "PLAN"
              ? { period, text: x.text }
              : x.type === "WORK"
                ? { period }
                : { period, id: x.id };
          button(
            x.type === "PLAN" ? "仅记入计划" : "确认行动",
            async () => {
              try {
                await act(x.type, payload);
              } catch (err) {
                show(
                  "未完成 · " +
                    ({
                      STALE_REVISION: "请刷新，其他页面已更新进度",
                      UNKNOWN_ELIGIBILITY:
                        "资格不符合或本轮已有申请，请核对本年报名记录。",
                      NO_CAPACITY: "名额已满，申请未提交。",
                      InvalidStateError:
                        "页面或存储暂不可用，请刷新后继续原有存档。",
                      AbortError: "保存中断，请刷新后核对原存档。",
                      TIME_CONFLICT: "今年剩余时间不足",
                      INVALID_STATE: "此行动已完成或不符合条件",
                    }[err.message] || err.message),
                );
                reveal();
              }
            },
            preview,
          ).className = "primary";
        }
      } catch (err) {
        show(err.message);
      }
      button(
        "取消预览",
        () => {
          show("已取消 · 未执行，输入内容已保留。");
          reveal();
        },
        preview,
      );
      reveal();
    },
    b,
  );
  field.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      preview.previousElementSibling.click();
    }
  };
  b.append(preview);
  const plans = household(s).plans;
  const pending = plans.filter((x) => !x.status);
  if (pending.length) add("p", "待办愿望 · " + pending.at(-1).text, b);
}
function compare(parent, change, all = false) {
  if (!change) return;
  const { before, after } = change;
  const keys = Object.keys(before).filter((k) => all || before[k] !== after[k]);
  add(
    "p",
    keys.map((k) => k + " " + before[k] + " → " + after[k]).join("　") ||
      "本阶段尚无结算变化",
    parent,
  );
}
function outcome(root) {
  const r = s.receipts.at(-1),
    d = r.detail;
  if (!d?.change || r.sourceHandler === "CREATE") return;
  const b = card("刚刚发生了什么", root);
  b.className = "outcome";
  b.tabIndex = -1;
  b.role = "status";
  const phase = ["NEXT", "YEAR"].includes(r.sourceHandler);
  add(
    "strong",
    phase ? d.change.from + " → 进入" + d.change.to + "阶段" : r.text,
    b,
  );
  if (d.story)
    add(
      "p",
      d.node +
        " · 回执 " +
        r.id +
        " · 耗时 " +
        d.time +
        " · 余 " +
        d.change.after.剩余时间 +
        " 点" +
        (d.cash ? " · 现金 " + d.cash : ""),
      b,
    );
  if (d.efficiency)
    add(
      "p",
      "实际用时 " +
        d.time +
        " 点 · 节省 " +
        d.efficiency.saved +
        " 点，留在本年可用时间中",
      b,
    );
  if (d.track?.length)
    add("p", "下一年可查看延续建议 · " + d.track.join("、"), b);
  if (d.growth) {
    const g = d.growth;
    add(
      "p",
      g.label +
        " " +
        g.before +
        " → " +
        g.after +
        " · 基础 +" +
        g.base +
        " · 天赋额外 +" +
        g.bonus,
      b,
    ).className = "growthResult";
    for (const x of d.talentChecks || [])
      add(
        "small",
        x.id +
          " " +
          (definition(x)?.name || "") +
          " · " +
          x.reason +
          " · +" +
          x.bonus,
        b,
      );
    for (const id of g.awakened)
      add("strong", id + " 已觉醒，下次符合条件时生效", b);
  }
  if (d.annual) add("p", d.annual.year + " 年度结算 · 新一年时间已重置", b);
  compare(b, d.annual || d.change, !!d.annual);
  if (phase && s.phase === 1)
    add(
      "p",
      "已进入人生规划。展开下方规划可查看安排和剩余时间，查看不会过年。",
      b,
    );
  if (d.actionName)
    add(
      "small",
      (d.actor === "self" ? "本人" : household(s).members[d.actor].name) +
        " → " +
        s.person.name +
        " · 耗时 " +
        d.time +
        " 点 · " +
        d.account +
        "现金变化 " +
        d.cash +
        " · " +
        d.future +
        " · 回执 " +
        r.id,
      b,
    );
  if (d.annual)
    for (const x of household(s).earlyExperience.filter(
      (x) => x.due === s.year && x.effect,
    ))
      add(
        "p",
        x.year +
          " 年 · " +
          s.receipts.find((v) => v.id === x.source).text +
          " → " +
          x.trait +
          " +1",
        b,
      );
}

function life(root) {
  if (s.year === 1977)
    add(
      "p",
      "广播里传来恢复高考的消息。下方为虚构学校与岗位，独立于真实招生。",
      root,
    );
  if (s.challenge) return opportunities(root);
  const view = annualView(s);
  const opening = card(view.question, root);
  const region = s.person.city || s.person.region;
  add("p", view.year + " 年 · " + view.age + " 岁 · " + region + " · " + view.actor, opening);
  if (view.recap.text || view.recap.changes.length) {
    const recap = add("p", view.recap.year + " 年 · " + (view.recap.text || "年度结果"), opening);
    if (view.recap.receipt) recap.dataset.receipt = view.recap.receipt;
    for (const { key, delta } of view.recap.changes)
      add("small", key + " " + (delta > 0 ? "+" : "") + delta, opening);
  } else add("small", "上一年尚无可展示的经历记录。", opening);
  if (view.age >= 100) {
    add("p", "这一生的年度推进已结束。可在回忆与资产页查看记录。", opening);
    return;
  }
  add("p", "人生愿望 · " + view.wish, opening);
  if (s.base) button("查看或调整人生愿望", () => { tab = "成长"; render(); }, opening);
  add("p", view.next.text, opening);
  const showPlans = () => {
    plan.open = true;
    plan.scrollIntoView({ block: "start" });
  };
  if (view.next.target === "plan") button("查看待续计划", showPlans, opening);
  else if (view.next.source && view.choices.some(x => x.id === view.next.target))
    button("查看建议行动", () => document.getElementById("annual-" + view.next.target)?.focus(), opening);
  const direction = add("label", "近期方向 · 本次选择不保存", opening);
  const pick = add("select", "", direction);
  for (const value of ["自由探索", "学习与事业", "家庭与伙伴", "健康与兴趣", "资金安排"])
    add("option", value, pick).value = value;
  const hint = add("p", "", opening);
  pick.onchange = () => {
    const matches = view.choices.filter(row => row.available && (
      pick.value === "学习与事业" ? row.field === "skill" || row.id.startsWith("talent-") :
      pick.value === "家庭与伙伴" ? row.actor !== "self" || ["mother","father","sibling","community"].includes(row.field) :
      pick.value === "健康与兴趣" ? ["art","health"].includes(row.field) :
      pick.value === "资金安排" && row.cash
    ));
    hint.textContent = matches.length ? matches.map(x => x.name).join("、") :
      pick.value === "自由探索" ? "" : "当前没有对应的可选日常行动，可调整方向或自由探索。";
  };
  button("查看今年计划", showPlans, opening);
  outcome(root);
  paths008(root);
  const plan = add("details", "", root);
  plan.className = "planner";
  plan.open =
    s.phase === 1 ||
    ["PLAN", "EDIT_PLAN", "CANCEL_PLAN", "EXEC_PLAN"].includes(
      s.receipts.at(-1)?.sourceHandler,
    );
  add("summary", s.year + " 年人生规划 · 查看安排", plan);
  add(
    "p",
    "本年可用 " + stats(s).剩余时间 + " 点时间 · 查看规划不会推进阶段。",
    plan,
  );
  const entry = add("input", "", plan);
  entry.placeholder = "新计划，如学画画";
  entry.maxLength = 120;
  button(
    "保存计划",
    () => act("PLAN", { period: s.year, text: entry.value }),
    plan,
  );
  for (const x of view.annual.slice().reverse()) {
    const row = add("section", "", plan);
    row.className = "goalRow";
    add("strong", (x.status || (x.current ? "待办" : "往年待续")) + " · " + x.text, row);
    add(
      "small",
      "创建回执 " +
        x.source +
        (x.result
          ? " · 结果 " +
            x.result +
            " " +
            s.receipts.find((r) => r.id === x.result)?.text
          : ""),
      row,
    );
    if (x.status) continue;
    const params = { source: x.source, period: s.year, previous: x.text };
    const field = add("input", "", row);
    field.value = x.text;
    field.ariaLabel = "编辑计划";
    field.maxLength = 120;
    button(
      "保存修改",
      () => act("EDIT_PLAN", { ...params, text: field.value }),
      row,
    );
    action(row, "取消计划", "CANCEL_PLAN", params);
    const match = suggest(s, x.text);
    add("p", match.reason || explain(match), row);
    if (match.type !== "PLAN" && !match.reason) {
      const go = action(row, "执行计划 · " + match.name, "EXEC_PLAN", {
        ...params,
        match: match.id || match.type,
      });
      field.oninput = () => (go.disabled = field.value !== x.text);
    }
  }
  const options = choices(s).filter((x) => !x.reason);
  add(
    "p",
    options.length
      ? "可选安排 · " + options.map((x) => x.name).join("、")
      : "暂无更多日常安排，可查看本年度决策与后果。",
    plan,
  );
  button(
    "写下我的想法",
    () => document.querySelector("#intent textarea").focus(),
    plan,
  );
  const b = card(
    age(s) < 6
      ? "这一年，家里发生了什么？"
      : s.job?.name || s.enrolled?.name || "今年，你想怎么过？",
    root,
  );
  if (age(s) < 6) {
    const stories = [
      "孩子刚出生，夜班和陪伴怎么选？",
      "一岁了，妈妈的晚上怎么安排？",
      "两岁了，饭桌和院子里都有新发现。",
      "三岁，听故事还是搭积木？",
      "四岁，试着走进小集体。",
      "五岁，为入学做准备。",
    ];
    add("p", stories[age(s)], b);
    add(
      "small",
      (view.actor === "共同" ? "孩子提出偏好，家里确认 · 家庭余额 " : "家里安排 · 家庭余额 ") +
        s.accounts.family +
        " · " +
        household(s).careEnvironment,
      b,
    );
    if (!choices(s).length)
      add("p", "家里已作决定，年度结算后可看下一年的故事。", b);
  }
  const recommended = new Set(
    s.person.talents.map((t) => trainingFor(t)?.id).filter(Boolean),
  );
  const extras = add("details", "", b);
  extras.hidden = age(s) < 6;
  add("summary", "更多训练 · 试玩时间参数", extras);
  for (const x of choices(s).filter((v) => recommended.has(v.id) && !v.reason))
    trainingButton(b, x, "天赋推荐 · ");
  for (const x of view.choices) {
    if (x.id.startsWith("talent-")) {
      if (x.reason) add("small", x.name + " · " + x.reason, extras);
      else trainingButton(extras, x, "练习 · ");
      continue;
    }
    if (x.reason) {
      add("small", x.name + " · " + x.reason, b);
      continue;
    }
    const label = explain(x);
    const control = view.actor === "共同"
      ? button("我想试试 · " + label, async () => {
          const yes = await decide("家里确认", label + (x.cash ? "" : "，不支出家庭资金") + "。玩家耗时 0 点，本年只能选一项照护安排。", "确认安排");
          if (yes) await act(x.command, x.payload);
        }, b)
      : action(b, label, x.command, x.payload);
    control.id = "annual-" + x.id;
  }
  ideas(root);
  if (age(s) >= 6 && s.preparedYear !== s.year)
    action(
      b,
      (age(s) < 17 ? "去图书室读书" : "参加技能培训") +
        " · " +
        s.rules["TIME-PRACTICE"] +
        "点",
      "PRACTICE",
    );
  if (s.enrolled) {
    add("p", "已完成 " + s.study + " / " + s.rules["STUDY-YEARS"] + " 学年", b);
    if (s.studyYear !== s.year) {
      if (s.study === s.rules["STUDY-YEARS"])
        action(b, "领取毕业证", "GRADUATE");
      else action(b, "完成本学年 · " + s.rules["TIME-FULL"] + "点", "STUDY");
    }
  }
  if (s.job && !s.obligations.some((o) => o.originalPeriod === s.year))
    action(b, "完成本期工作 · " + s.rules["TIME-FULL"] + "点", "WORK");
  if (s.installments.some((i) => i.status === "pending"))
    button(
      "查看待领工资",
      () => {
        tab = "资产";
        render();
      },
      b,
    );
  if (s.year >= 1977 && age(s) >= 17) opportunities(root);
  const summary = card("本年度决策与后果", root);
  const drawResult = s.exchange?.tickets.find(
    (x) => x.year === s.year - 1 && x.result,
  );
  if (drawResult)
    add(
      "p",
      drawResult.year +
        " 年模拟开奖 · " +
        (drawResult.prize ? "到账 " + drawResult.prize : "未中奖"),
      summary,
    );
  if (s.offers.some((o) => ["待接受", "待报到"].includes(o.status)))
    add("p", "跨年时，尚未接受或报到的机会将过期。", summary);
  if (age(s) < 6 && choices(s).length)
    add("p", "尚未决定家庭安排，跨年将跳过本次选择。", summary);
  if (s.lastYear) {
    const detail = add("details", "", summary);
    add("summary", s.lastYear.year + " 年度对照", detail);
    compare(detail, s.lastYear, true);
  }
  const last = s.receipts.find((r) => r.text.startsWith(s.year - 1 + " 回顾"));
  if (last) add("small", last.text, summary);
  const pace = add("select", "", summary);
  pace.ariaLabel = "回顾详略";
  for (const [v, label] of [
    [2, "轻松"],
    [5, "标准"],
    [999, "深度经营"],
  ])
    add("option", label, pace).value = v;
  pace.value = density;
  pace.onchange = () => {
    density = Number(pace.value);
    render();
  };
  for (const r of s.receipts
    .filter(
      (r) =>
        r.year === s.year &&
        (!phases.includes(r.text) || r.text === "年度开启"),
    )
    .slice(-density)) {
    add("p", r.text, summary);
    if (r.detail?.actionName) compare(summary, r.detail.change);
  }
  action(summary, "下一阶段 · " + phases[(s.phase + 1) % 8], "NEXT");
  action(summary, "结算并进入 " + (s.year + 1) + " 年", "YEAR", {
    period: s.year,
  }).className = "primary";
}
function social(root) {
  const net = card("我的社交网络", root);
  const h = household(s);
  if (h.origin)
    add(
      "p",
      [h.origin.place, h.origin.era, h.origin.locality, s.family].join(" · "),
      net,
    );
  for (const [id, m] of Object.entries(h.members)) {
    const row = add("details", "", net);
    row.className = "personRow";
    add(
      "summary",
      m.name +
        (m.birthYear ? " · " + (s.year - m.birthYear) + "岁" : "") +
        " · 亲情 " +
        (h.familyRelations[id] + (id === "mother" ? s.npc.bond : 0)) +
        "　查看详情",
      row,
    );
    add(
      "small",
      [m.background, s.person.city || s.person.region]
        .filter(Boolean)
        .join(" · "),
      row,
    );
    const records = s.receipts.filter(
      (r) =>
        r.actor === id ||
        r.detail?.npcId === id ||
        (id === "mother" &&
          ["CARE", "ASK", "SUPPORT"].includes(r.sourceHandler)) ||
        m.source === r.id,
    );
    add("h3", "共同经历", row);
    if (!records.length) add("small", "暂无共同经历记录", row);
    for (const r of records.slice().reverse())
      add("p", r.year + " · " + r.text + "  #" + r.id, row);
    add("h3", "现在可以做什么", row);
    if (id === "mother")
      button(
        "查看资助与照护",
        () => {
          b.tabIndex = -1;
          b.focus();
          b.scrollIntoView({ block: "center" });
        },
        row,
      );
    if (id !== "mother" && !choices(s).some((x) => x.field === id && !x.reason))
      add("small", "今年暂无可用互动", row);
    for (const x of choices(s).filter((x) => x.field === id && !x.reason))
      action(row, x.name, "ACTIVITY", { period: s.year, id: x.id });
  }
  const b = card("家人 · 共同生活", root);
  const rel = household(s).familyRelations;
  add(
    "p",
    "父亲 · 亲情 " + rel.father + "　母亲 · 亲情 " + (rel.mother + s.npc.bond),
    b,
  );
  add(
    "p",
    s.npc.goal + "。先完成读书或培训，再申请资助。陪诊 " + s.npc.bond + " 次。",
    b,
  );
  if (age(s) >= 10 && s.npc.careYear !== s.year)
    action(b, "陪母亲复诊 · " + s.rules["TIME-CARE"] + "点", "CARE");
  const r = s.requests.find((x) => x.year === s.year);
  if (age(s) < 6) add("p", "六岁起可以申请学习资助。", b);
  else if (!r) action(b, "申请学习资助", "ASK");
  else {
    add("p", "母亲的回复 · " + r.status, b);
    if (r.status === "同意")
      action(b, "领取资助 " + r.amountLimit, "SUPPORT", {
        id: r.id,
        amount: r.amountLimit,
        purpose: r.purpose,
      });
  }
}
function assets(root) {
  for (const o of s.world009?.orders || []) {
    if (!o.delivery || o.actual !== o.units) continue;
    const due = claim(s, o.issuer);
    const box = card(
      o.paid ? "已到账 " + o.amount : "待收款 " + o.amount + " · 未计入现金",
      root,
    );
    add(
      "p",
      o.year +
        " 年 · " +
        o.issuer +
        " · 订单 #" +
        o.id +
        " · 验收 #" +
        o.delivery +
        (o.paid ? " · 到账 #" + o.paid : ""),
      box,
    );
    if (o.paid) continue;
    const x = options(s, o.issuer).find((v) => v.key === "collect");
    if (due?.reason || !x)
      add("small", due?.reason || "当前无法办理，保留待收记录", box);
    else
      action(box, x.label, "STORY009", {
        id: o.issuer,
        period: s.year,
        token: x.token,
      });
  }

  const ledger = card("资产详情与收支账本", root);
  ledger.className = "ledger";
  add("small", "按账户查看收支。企业为雇主账户，不计入个人资产。", ledger);
  for (const id of Object.keys(accounts).filter((k) =>
    Object.hasOwn(s.accounts, k),
  )) {
    const x = statement(s, id),
      row = add("details", "", ledger);
    row.dataset.account = id;
    add("summary", accounts[id] + " · 余额 " + x.balance + "　查看明细", row);
    add("strong", "累计收入 " + x.income + "　支出 " + x.spent, row);
    if (!x.lines.length) add("p", "暂无收支记录", row);
    for (const line of x.lines) {
      add(
        "p",
        line.period +
          " 年 · " +
          line.counterparty +
          "　" +
          (line.delta > 0 ? "+" : "") +
          line.delta,
        row,
      );
      add("small", line.source + " · 回执 #" + line.ref, row);
    }
  }
  function goto(label, target) {
    button(
      label,
      () => {
        target.tabIndex = -1;
        target.focus();
        target.scrollIntoView({ block: "center" });
      },
      ledger,
    );
  }

  const b = card(
    "个人余额 " + s.accounts.personal + " · 家庭 " + s.accounts.family,
    root,
  );
  goto("工资与欠薪", b);
  add("h3", "工资与欠薪", b);
  if (!s.obligations.length)
    add(
      "small",
      s.job
        ? "完成本期工作后产生应付工资。"
        : "尚无工资记录。先在人生页应聘、报到并履约。",
      b,
    );
  const m = s.exchange;
  if (m) {
    const stocks = card("股票 · 模拟练习", root);
    if (s.receipts.at(-1).sourceHandler === "SELL")
      add("small", s.receipts.at(-1).text, stocks);
    goto("股票持仓", stocks);
    const held = m.lots.filter((x) => !x.sale);
    add("p", "持仓 " + held.length + " 股 · 已实现盈亏 " + m.profit, stocks);
    if (allowed(s, "stock")) {
      add(
        "small",
        "虚构企业 · 每股 " + m.price + " 点 · 每年限购一股，年末更新价格。",
        stocks,
      );
      if (!m.lots.some((x) => x.year === s.year))
        action(stocks, "买入一股", "BUY", { period: s.year });
      for (const lot of held)
        action(
          stocks,
          "卖出 " + lot.year + " 年持仓 · 浮动盈亏 " + (m.price - lot.cost),
          "SELL",
          { period: s.year, id: lot.id },
        );
    } else add("small", "模拟条件 · 1990 年起，年满18岁。", stocks);
    const ticket = card("彩票 · 模拟体验", root);
    goto("彩票记录", ticket);
    add(
      "small",
      "仅限虚构点数，无充值或兑换。每年一张，年末开奖。测试值：2点一张，四分之一机会返6点。",
      ticket,
    );
    if (!allowed(s, "ticket"))
      add("p", "模拟条件 · 1987 年起，年满18岁。", ticket);
    else if (!m.tickets.some((t) => t.year === s.year))
      action(ticket, "购买彩票 · 2点", "TICKET", { period: s.year });
    for (const t of m.tickets.slice(-5))
      add(
        "p",
        t.year +
          " 年 · " +
          (!t.result ? "等待开奖" : t.prize ? "到账 " + t.prize : "未中奖"),
        ticket,
      );
  } else add("small", "此旧局未初始化模拟市场，请新建人生体验。", b);
  for (const o of s.obligations.slice().reverse()) {
    add(
      "p",
      o.originalPeriod +
        " 年　应付 " +
        o.amountDue +
        "　已付 " +
        o.amountPaid +
        "　欠薪 " +
        (o.amountDue - o.amountPaid),
      b,
    );
    for (const i of s.installments.filter(
      (i) => i.obligationId === o.obligationId && i.status === "pending",
    ))
      action(b, "领取分期 " + i.amount, "PAY", {
        paymentInstanceId: i.paymentInstanceId,
      });
  }
  if (s.journal.length) {
    const all = add("details", "", b);
    add("summary", "全部资金流水", all);
    for (const j of s.journal.slice().reverse())
      add(
        "p",
        j.period +
          " · " +
          accounts[j.from] +
          " → " +
          accounts[j.to] +
          " " +
          j.amount +
          " · #" +
          j.receipt,
        all,
      );
  }
}
async function memories(root) {
  const b = card("平行人生", root);
  if (!qa && s.base && !s.talentVersion)
    button(
      "创建升级副本",
      async () => {
        if (
          !(await decide(
            "升级到 009 副本？",
            "保留原件、已有等级和历史记录。未定级卡保持未定级，冻结倍率。不会补发收益。",
            "确认复制",
          ))
        )
          return;
        const lifeId = crypto.randomUUID();
        await engine.dispatch({
          type: "UPGRADE009",
          lifeId,
          commandId: crypto.randomUUID(),
          expectedRevision: 0,
          payload: { parent: s.lifeId, revision: s.revision },
        });
        s = await db.load(lifeId);
        render();
      },
      b,
    );
  button(
    "从此刻分叉",
    async () => {
      const lifeId = crypto.randomUUID();
      await engine.dispatch({
        type: "FORK",
        lifeId,
        commandId: crypto.randomUUID(),
        expectedRevision: 0,
        payload: { parent: s.lifeId, revision: s.revision },
      });
      s = await db.load(lifeId);
      render();
    },
    b,
  );
  for (const id of await db.read()) {
    const x = await db.load(id);
    if (x.rootLifeId === s.rootLifeId)
      add(
        "p",
        (id === s.lifeId ? "当前 " : "") +
          id.slice(0, 5) +
          " · " +
          x.year +
          " · " +
          (x.job?.name || x.degree || "成长中") +
          " · 现金 " +
          x.accounts.personal +
          " · 能力 " +
          x.person.skill,
        b,
      );
  }
  const history = card("私人回忆", root);
  for (const r of s.receipts
    .slice()
    .reverse()
    .filter((r) => !phases.includes(r.text) && !r.text.startsWith("完成第 "))) {
    add(
      "p",
      (r.detail?.simulation === "PREHISTORY" ? "模拟前史 · " : "") +
        r.year +
        "　" +
        r.text,
      history,
    );
    if (r.detail?.actionName) compare(history, r.detail.change);
    for (const edge of s.edges.filter((e) => e.effectReceiptId === r.id)) {
      const source = s.receipts.find((x) => x.id === edge.sourceReceiptId);
      add("small", "源自 " + source.year + " · " + source.text, history);
    }
  }
}
function cultivation(root) {
  const panel = card("天赋培养", root);
  panel.className = "cultivate";
  if (qa && !qa8 && !qa9)
    button(
      "重新选择天赋 · 19 项",
      () => (location.href = "./lab/?version=007b#train"),
      panel,
    );
  add(
    "small",
    "同一行动每年一次。当前可用 " +
      stats(s).剩余时间 +
      " 点时间。未定级卡只积累基础成长。",
    panel,
  );
  const rows = choices(s);
  for (const t of s.person.talents) {
    if (s.world009 && !qa8 && samples.includes(t.id) && !trainingFor(t))
      continue;
    const rule = trainingFor(t),
      info = explainTalent(t, age(s));
    const row = add("section", "", panel);
    add("strong", t.name + " · " + (t.rank ? t.grade : "未定级"), row);
    add(
      "p",
      (info.condition || "") +
        "　" +
        (info.rate
          ? "匹配成长 +" + Math.round(info.rate * 100) + "%"
          : info.reason),
      row,
    );
    if (!rule) continue;
    if (t.hidden)
      add(
        "small",
        t.awakened
          ? "已觉醒 · 来源 #" + t.awakenedAt
          : "觉醒进度 " +
              (t.growthEvidence?.length || 0) +
              " / " +
              definition(t).awakening.successful_distinct_actions +
              " · 觉醒后下次匹配生效",
        row,
      );
    const x = rows.find((v) => v.id === rule.id);
    if (!x || x.reason) {
      const done = s.household.activities.some(
        (a) => a.period === s.year && a.id === rule.id,
      );
      add(
        "small",
        x?.reason ||
          (done
            ? "本年已练习，下一年可再尝试"
            : age(s) < rule.min_age
              ? "未到训练年龄"
              : rule.id === "craft"
                ? "需要实际任职"
                : rule.id === "research"
                  ? "需要在读"
                  : "当前阶段没有课后练习"),
        row,
      );
    } else trainingButton(row, x, "培养 · ");
  }
  const practice = add("details", "", panel);
  add("summary", "全部可用训练与能力记录", practice);
  for (const rule of actions) {
    const label = labels[fieldOf(rule)];
    const x = rows.find((v) => v.id === rule.id);
    add(
      "small",
      rule.name +
        " · " +
        label +
        " " +
        stats(s)[label] +
        (x?.reason ? " · " + x.reason : ""),
      practice,
    );
    if (x && !x.reason) trainingButton(practice, x, "练习 · ");
  }
}
function trainingButton(parent, x, prefix) {
  const b = action(
    parent,
    prefix +
      x.name +
      " · " +
      x.time +
      " 点" +
      (x.id.startsWith("talent-") ? "（QA）" : ""),
    "ACTIVITY",
    { id: x.id, period: s.year },
  );
  b.dataset.training = x.id;
}

function render() {
  stopVoice();
  localStorage.setItem(lastKey, s.lifeId);
  main.className = "game";
  main.replaceChildren();
  const top = add("header");
  add("strong", "人生模拟器　 /　" + s.year + " 年", top);
  button("存档与首页", home, top);
  const hero = add("article");
  hero.style.backgroundImage =
    "linear-gradient(90deg,#132c2acc,transparent),url(./ui/images/" +
    (s.job
      ? "office"
      : s.enrolled
        ? "campus"
        : age(s) < 6
          ? "home"
          : "street") +
    ".jpg)";
  add(
    "small",
    [s.person.city, s.person.region].filter(Boolean).join(" · ") +
      "　 /　" +
      (s.phase + 1) +
      " / 8　" +
      phases[s.phase],
    hero,
  );
  add("h1", s.person.name + "，" + age(s) + " 岁", hero);
  const used = s.reservations
    .filter((r) => r.period === s.year)
    .reduce((v, r) => v + r.end - r.start, 0);
  add(
    "div",
    "现金 " +
      s.accounts.personal +
      "　能力 " +
      s.person.skill +
      "　可用时间 " +
      (s.rules["TIME-TOTAL"] - used),
    hero,
  );
  add(
    "small",
    era(s.year).name + (s.year >= 2027 ? " · 虚构未来" : " · 时代背景"),
    hero,
  );
  const timer = add("details", "", hero);
  timer.className = "timeLedger";
  add(
    "summary",
    "时间明细 · 已用 " + used + " / " + s.rules["TIME-TOTAL"] + " 点",
    timer,
  );
  add(
    "p",
    "试玩参数 balancing.qa.json · " +
      s.profile +
      " 档 TIME-TOTAL。每年刷新，不跨年累积。家长代理不占个人时间。",
    timer,
  );
  for (const r of s.reservations.filter((r) => r.period === s.year)) {
    const receipt = s.receipts.find((a) => a.id === r.ref);
    add(
      "p",
      (receipt?.text || r.kind) +
        "　−" +
        (r.end - r.start) +
        " 点 · 回执 " +
        r.ref,
      timer,
    );
  }
  add("strong", "剩余 " + (s.rules["TIME-TOTAL"] - used) + " 点", timer);
  const nav = add("nav");
  nav.ariaLabel = "主要页面";
  for (const name of ["人生", "社交", "资产", "成长", "回忆"]) {
    const link = button(
      name,
      () => {
        window.scrollTo(0, 0);
        tab = name;
        render();
      },
      nav,
    );
    if (name === tab) {
      link.className = "active";
      link.setAttribute("aria-current", "page");
    }
  }
  const root = add("div");
  root.className = "grid";
  if (tab === "人生") life(root);
  if (tab === "社交") social(root);
  if (tab === "资产") assets(root);
  if (tab === "成长") {
    if (Object.keys(s.world009?.skills || {}).length) {
      const panel = card("专项能力 · 独立记录", root);
      for (const [key, val] of Object.entries(s.world009.skills)) {
        const rows = s.receipts.filter(
          (r) => r.detail.story && r.detail.growth?.label === key,
        );
        add(
          "p",
          key +
            " " +
            val +
            " · " +
            rows
              .map(
                (r) =>
                  r.year +
                  " #" +
                  r.id +
                  " +" +
                  (r.detail.growth.base + r.detail.growth.bonus),
              )
              .join("、"),
          panel,
        );
      }
    }
    if (
      qa8 ||
      s.receipts.at(-1)?.detail.story ||
      s.receipts.at(-1)?.detail.growth
    )
      outcome(root);
    paths008(root, true);
    cultivation(root);
    if (s.base) {
      const panel = card("人生愿望", root),
        sel = add("select", "", panel);
      sel.ariaLabel = "主要愿望";
      for (const x of goals) add("option", x.name, sel).value = x.id;
      sel.value = s.base.wish;
      button(
        "确认修改愿望",
        () =>
          act("WISH", { id: sel.value, previous: s.base.wish, period: s.year }),
        panel,
      );
      for (const x of s.base.wishHistory)
        add(
          "small",
          x.year + " · " + s.receipts.find((r) => r.id === x.receipt).text,
          panel,
        );
      const traits = card("性格轨迹", root);
      add("small", "试玩演示刻度，仅记录经历，不影响能力或奖励。", traits);
      for (const x of dimensions)
        add("p", x.name + "　" + s.base.personality[x.id], traits);
      for (const x of s.base.changes.slice(-4))
        add(
          "small",
          x.year +
            " · " +
            s.receipts.find((r) => r.id === x.source).text +
            " → " +
            dimensions.find((v) => v.id === x.id).name +
            " " +
            x.before +
            " → " +
            x.after,
          traits,
        );
    }
    const b = card(s.degree ? "毕业 · " + s.degree : "成长档案", root);
    const h = household(s);
    add(
      "p",
      "体能 " + h.health + " · 邻里 " + h.community + " · 绘画 " + h.art,
      b,
    );
    for (const [name, v] of Object.entries(h.traits))
      add("p", name + " " + v, b);
    if (s.start)
      add(
        "p",
        "开局 " +
          s.start.startAge +
          " 岁 · 免费刷新 " +
          s.start.round +
          " 次 · " +
          (s.start.startAge ? "前史为模拟经历，无真实资格" : "出生开局"),
        b,
      );
    add("p", s.family + " · " + (s.person.wish || "随心生活"), b);
    for (const t of s.person.talents) {
      const info = explainTalent(t, age(s));
      const row = add("details", "", b);
      add("summary", t.name + " · " + t.grade, row);
      add(
        "p",
        (info.condition || info.reason) +
          " · " +
          (info.rate
            ? "匹配成长 +" + Math.round(info.rate * 100) + "%"
            : info.reason),
        row,
      );
      const checks = s.receipts.flatMap((r) =>
        (r.detail.talentChecks || [])
          .filter((x) => x.id === t.id)
          .map((x) => ({ r, x })),
      );
      if (!checks.length) add("small", "尚无验证回执 · " + info.reason, row);
      for (const { r, x } of checks.reverse())
        add(
          "p",
          r.year +
            " · " +
            r.text +
            " #" +
            r.id +
            " · " +
            x.reason +
            (x.field
              ? " · " + x.field + " " + x.before + " → " + x.after
              : "") +
            " · 天赋额外 +" +
            x.bonus,
          row,
        );
    }
    for (const r of s.reservations.slice().reverse())
      add("p", r.period + " · " + r.kind + " · " + (r.end - r.start) + "点", b);
  }
  if (tab === "回忆") memories(root);
  add("footer", "虚构游戏模拟" + "　·　自动保存 " + s.revision);
}
if (qa)
  add(
    "aside",
    qa9
      ? "009 · 独立样板档"
      : qa8
        ? "008 · 虚构测试参数 · 独立存储"
        : "007 显式等级测试档 · 独立存储",
    document.body,
  ).className = "qaBanner";
const saved = sessionStorage.getItem(draftKey);
if (saved) {
  ({ step, draft } = JSON.parse(saved));
  wizard();
} else if (
  qa &&
  (s = await db.load(localStorage.getItem(lastKey) || "missing"))
) {
  if (new URLSearchParams(location.search).get("view") === "train")
    tab = "成长";
  render();
} else home();

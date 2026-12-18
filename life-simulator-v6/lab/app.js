import { launch } from "./graded.js?v=007b";
import { talents, trainingFor } from "../domain/links.js";
import { demo } from "./talent.js";
import d from "./design.json" with { type: "json" };
import tables from "../config/base.json" with { type: "json" };
import results from "./results.json" with { type: "json" };
import { runCase } from "./cases.js";
const root = document.querySelector("main");
function add(tag, text = "", parent = root) {
  const n = document.createElement(tag);
  n.textContent = text;
  parent.append(n);
  return n;
}
function btn(label, fn, parent) {
  const n = add("button", label, parent);
  n.onclick = fn;
  return n;
}
function show(obj, parent) {
  add("pre", JSON.stringify(obj, null, 2), parent);
}
function more(label, obj, parent) {
  const n = add("details", "", parent);
  add("summary", label, n);
  show(obj, n);
}
function select(items, fn, parent) {
  const n = add("select", "", parent);
  items.forEach((x) => add("option", x, n));
  n.onchange = () => fn(n.selectedIndex);
  return n;
}
function query() {
  const data = { ...tables, 跨库接口: d.interfaces, 产品决策: d.decisions };
  const bar = add("section"),
    keys = Object.keys(data),
    sel = select(["全部表", ...keys], render, bar),
    q = add("input", "", bar),
    list = add("div");
  q.placeholder = "查 ID、名称或字段";
  q.oninput = render;
  function render() {
    list.replaceChildren();
    const search = q.value.toLowerCase();
    for (const k of sel.selectedIndex ? [sel.value] : keys) {
      const obj = data[k],
        entries = Array.isArray(obj) ? [["", obj]] : Object.entries(obj);
      for (const [field, values] of entries) {
        const rows = (Array.isArray(values) ? values : [values]).filter((x) =>
          [k, field, JSON.stringify(x)]
            .join(" ")
            .toLowerCase()
            .includes(search),
        );
        if (rows.length)
          more(k + "　" + field + " · " + rows.length, rows, list);
      }
    }
    if (!list.children.length) add("p", "没有匹配记录", list);
  }
  render();
}
function graph() {
  select(
    d.chains.map((c) => c.id + " · " + c.source),
    draw,
  );
  const panel = add("article");
  function draw(i) {
    panel.replaceChildren();
    const c = d.chains[i];
    add("h2", c.source + " · " + c.base_table, panel);
    add("p", c.trigger + "　→　" + c.eligibility, panel);
    const flow = add("section", "", panel),
      detail = add("div", "", panel);
    for (const [name, x] of [
      ["触发", c.trigger],
      ["资格", c.eligibility],
      ["选择与成本", [c.choices, c.costs]],
      ["即时结果", c.outcomes],
      ["延迟影响", c.delayed],
      ["失效", c.cancel],
    ]) {
      if (flow.children.length) add("b", "→", flow);
      btn(
        name,
        () => {
          detail.replaceChildren();
          add("b", name, detail);
          show(x, detail);
        },
        flow,
      );
    }
    flow.querySelectorAll("button")[3].click();
    more("边与下游绑定 · 待审", c.downstream, panel);
    for (const edge of tables["BASE-12"].links)
      more(edge.from + " → " + edge.to, edge, panel);
  }
  draw(0);
}
function cases() {
  const bar = add("section"),
    panel = add("div");
  d.cases.forEach((x, i) =>
    btn(
      x.id + " · " + x.name,
      async () => {
        panel.replaceChildren();
        add("p", "逐年执行中…", panel);
        for (const n of bar.children) n.disabled = true;
        try {
          const {
            input,
            state: s,
            timeline,
            financeFixture,
          } = await runCase(i);
          panel.replaceChildren();
          add("h2", x.id + " · " + s.year + " 年　种子 " + input.seed, panel);
          add(
            "p",
            "已推进 " +
              s.base.years.length +
              " 年 · " +
              s.receipts.length +
              " 份回执 · " +
              s.edges.length +
              " 条因果边。剧情标题来自设计，执行范围以记录为准。",
            panel,
          );
          const box = add("article", "", panel);
          const pick = select(
              s.base.years.map((y) => y.year + " 年 · " + y.age + " 岁"),
              year,
              box,
            ),
            diff = add("div", "", box);
          function year(j) {
            diff.replaceChildren();
            const y = s.base.years[j];
            for (const [k, v] of Object.entries(y.end))
              if (v !== y.opening[k])
                add("p", k + "　" + y.opening[k] + " → " + v, diff);
            const edges = s.edges.filter(
              (e) =>
                e.effectReceiptId === y.summary ||
                y.sources.includes(e.effectReceiptId),
            );
            const lookup = (id) => s.receipts.find((r) => r.id === id);
            for (const e of edges)
              more(
                lookup(e.sourceReceiptId).text +
                  " → " +
                  lookup(e.effectReceiptId).text,
                {
                  edge: e,
                  source: lookup(e.sourceReceiptId),
                  result: lookup(e.effectReceiptId),
                },
                diff,
              );
            more("年初、年末及来源", y, diff);
          }
          pick.selectedIndex = Math.max(
            0,
            s.base.years.findLastIndex((y) => y.sources.length),
          );
          year(pick.selectedIndex);
          for (const e of timeline)
            more(
              e.year + " · " + e.title + "　" + e.status + "　" + e.note,
              {
                ...e,
                actual: s.receipts.filter((r) => e.receipts.includes(r.id)),
              },
              panel,
            );
          more("独立财务夹具 · 不计入人生余额", financeFixture, panel);
          more(
            "事务及资金流水",
            { input, transactions: s.base.transactions, journal: s.journal },
            panel,
          );
        } catch (e) {
          add("p", "执行失败 · " + e.message, panel);
          throw e;
        } finally {
          for (const n of bar.children) n.disabled = false;
        }
      },
      bar,
    ),
  );
}
function report() {
  add("p", "上次自动化记录 · GAME 为真实引擎内存运行，FIXTURE 仅验证接口。");
  const sel = select(
      ["全部", "GAME", "FIXTURE", "PARTIAL", "FAIL", "NOT TESTED"],
      render,
    ),
    list = add("div");
  function render() {
    const rows = results.filter(
      (r) => !sel.selectedIndex || [r.status, r.mode].includes(sel.value),
    );
    list.replaceChildren();
    add(
      "h2",
      rows.length +
        " 项 · 通过 " +
        rows.filter((r) => r.status === "PASS").length,
      list,
    );
    for (const r of rows)
      more(
        r.id + " · " + r.mode + " · " + r.status + "　" + r.expected,
        r,
        list,
      );
  }
  render();
}
const nav = document.querySelector("nav");
for (const [label, fn] of Object.entries({
  数据查询: query,
  因果图谱: graph,
  人生案例: cases,
  契约报告: report,
  培养试玩: () => {
    add("h2", "选择天赋 · 19 项");
    add(
      "small",
      "点选一项直接进入培养。每次新建独立测试档，不影响普通人生。18 岁档自动完成模拟考核和报到。",
    );
    const bar = add("section");
    add("label", "测试等级", bar).htmlFor = "rank";
    const rank = select(
      ["普通 +10%", "优质 +20%", "稀有 +35%", "史诗 +50%", "传奇 +80%"],
      () => {},
      bar,
    );
    rank.id = "rank";
    add("small", "传奇天赋固定 +80%。", bar);
    const msg = add("p");
    msg.role = "alert";
    let busy = false;
    async function start(card) {
      if (busy) return;
      busy = true;
      msg.textContent = "正在准备独立人生…";
      try {
        await launch(card);
      } catch (e) {
        busy = false;
        msg.textContent = "开启失败：" + e.message;
        msg.scrollIntoView();
      }
    }
    const list = add("div");
    list.className = "picker";
    for (const t of talents.filter(trainingFor)) {
      const a = trainingFor(t);
      const n = btn(
        "",
        () =>
          start([
            t.id,
            t.rarity_fixed ||
              ["common", "uncommon", "rare", "epic", "legendary"][
                rank.selectedIndex
              ],
          ]),
        list,
      );
      n.dataset.id = t.id;
      add("b", t.name + " · " + t.id, n);
      add(
        "small",
        ({ craft: "18 岁上岗", research: "18 岁在读" }[a.id] || "8 岁") +
          " · " +
          a.name +
          (t.rarity_fixed ? " · 传奇" : ""),
        n,
      );
    }
    add("h2", "组合测试 · 隐藏觉醒");
    add(
      "p",
      "8岁 · 普通学习、优质绘画、隐藏稀有数学。数学连续练习三年后觉醒，第四次开始加成。",
    );
    btn("开启独立测试档", () => start());
  },
  天赋验证: () => {
    add("h2", "绘画天赋 · 仅限隔离夹具");
    add(
      "p",
      "同种子、同年龄，执行学画画。夹具额外 1 个演示单位，仅验证接口，不写入游戏。",
    );
    const box = add("article");
    btn("运行对照", async () => {
      box.replaceChildren();
      for (const r of await demo())
        add(
          "p",
          (r.matched ? "已选 T062" : "未选 T062") +
            " · 种子 " +
            r.seed +
            " · 回执 " +
            r.receipt +
            " · 实际绘画 " +
            r.before +
            " → " +
            r.actual +
            " · 夹具结果 " +
            r.fixture,
          box,
        );
    });
  },
})) {
  const button = btn(
    label,
    () => {
      root.replaceChildren();
      for (const n of nav.children) n.classList.toggle("active", n === button);
      fn();
    },
    nav,
  );
}
if (location.hash === "#train") {
  document.querySelector("header").hidden = true;
  nav.style.display = "none";
  Array.from(nav.children)
    .find((n) => n.textContent === "培养试玩")
    .click();
} else nav.firstChild.click();

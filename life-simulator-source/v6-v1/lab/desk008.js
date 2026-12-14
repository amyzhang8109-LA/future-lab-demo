import { starts, experiment } from "./run009.js";
const latest = location.pathname.endsWith("/009.html");
import { questions } from "../domain/lesson.js";
import { run, compare, defaults, recovery } from "./run008.js";
import { ts, ranks, m } from "../domain/atlas.js";
import { routes } from "../domain/routes.js";
import { BrowserStore } from "../storage/db.js";
const el = (id) => document.getElementById(id);
const node = (parent, tag, text) => {
  const n = document.createElement(tag);
  n.textContent = text;
  parent.append(n);
  return n;
};
let id = "T001",
  busy = false;
function draw() {
  const matches = Object.values(ts).filter((t) =>
    (t.id + t.name).includes(el("q").value.trim().toUpperCase()),
  );
  el("list").replaceChildren();
  for (const t of matches) {
    const b = node(
      el("list"),
      "button",
      t.id + " " + t.name + (latest && starts[t.id] ? " ★" : ""),
    );
    b.setAttribute("aria-pressed", String(t.id === id));
    b.onclick = () => {
      choose(t.id);
      el("name").scrollIntoView({ block: "center" });
    };
  }
  if (!matches.length) node(el("list"), "p", "未找到，请检查名称或编号");
}
function choose(k) {
  id = k;
  const t = ts[k],
    opt = defaults(k);
  el("pair").textContent = "";
  const sample = latest && starts[k];
  el("consent").parentElement.hidden = !!sample;
  el("age").value = sample || opt.age;
  el("birth").value = opt.birth;
  el("rank").disabled = id.startsWith("L");
  el("rank").selectedIndex = id.startsWith("L") ? 4 : 1;
  el("name").textContent = id + " · " + t.name;
  el("intro").textContent =
    (/^[a-z_]+$/.test(t.effect)
      ? t.channel === "opportunity_weight"
        ? "机会方向"
        : "成长方向"
      : t.effect) +
    " · 表现年龄 " +
    t.age[0] +
    " 岁起 · 原资格 " +
    t.legacy[0] +
    " 岁起。" +
    (recovery.includes(id)
      ? id === "L006"
        ? "隔离档将自动模拟买入、跨年和亏损卖出，保留实际损失。"
        : "隔离档将自动模拟一次未通过的求职考核。"
      : routes[id]
        ? "可对照基础行动和下一年建议，不代表完成全部剧情。"
        : "暂无直接练习映射，需真实前因或下游接口。");
  if (sample)
    el("intro").textContent =
      "样板 · " +
      t.age[0] +
      " 岁起 · 建议从 " +
      sample +
      " 岁开始，跨年不会补造过往经历。";
  el("chart").replaceChildren();
  for (const ref of t.refs)
    node(el("chart"), "small", ref + " " + (m[ref]?.name || m[ref]) + " ");
  for (const e of t.events) {
    const d = node(el("chart"), "details", "");
    node(
      d,
      "summary",
      e.age[0] +
        (e.age[1] === null ? " 以上" : "–" + e.age[1]) +
        " 岁 · " +
        e.action +
        "　→ " +
        (e.next?.split("-").at(-1) || "结束"),
    );
    node(
      d,
      "p",
      e.id +
        (sample
          ? " · 样板按当前年龄和凭证核对，未覆盖全生命周期"
          : questions[k]?.[0] === t.events.indexOf(e) + 1
            ? " · 隔离练习可测，正式剧情仍关闭"
            : " · BLOCKED · 正式行动、成本及资格待绑定"),
    );
    node(d, "p", JSON.stringify(e.guard));
    node(d, "small", JSON.stringify(e.cost) + " · " + e.expiry);
  }
  draw();
}
async function execute(mode) {
  if (busy) return;
  busy = true;
  try {
    const yes = el("consent").selectedIndex === 0;
    const opt = {
      crisis: recovery.includes(id),
      age: el("age").valueAsNumber,
      birth: el("birth").valueAsNumber,
      rank: ranks[el("rank").selectedIndex],
      consent: yes,
      guardian: yes,
      ready: yes,
    };
    if (latest && starts[id]) {
      el("pair").textContent = (await experiment(id, opt, mode)) || "进入中";
      return;
    }
    if (mode === "compare") {
      const result = await compare(id, opt);
      el("pair").textContent = result
        .map(
          (r, i) =>
            (i ? "有" : "无") +
            "天赋 · " +
            r.action +
            " · " +
            r.time +
            " 点 · 基础 " +
            (r.base ?? "—") +
            " · 额外 " +
            (r.extra ?? 0) +
            (recovery.includes(id) ? " · 复盘条件 " : " · 下年建议 ") +
            (r.track.join() || "无") +
            " · 回执 " +
            r.id,
        )
        .join("\n");
      return;
    }
    const g = await run(id, opt, mode !== "off", crypto.randomUUID()),
      s = g.get();
    const db = await new BrowserStore().open("008");
    await db.save(s, null);
    localStorage.setItem("qa008-last", s.lifeId);
    location.href = "../?version=008&profile=qa008&view=train";
  } catch (e) {
    el("pair").textContent = e.message;
  } finally {
    busy = false;
  }
}
for (const mode of ["start", "compare", "off"])
  el(mode).onclick = () => execute(mode);
el("q").oninput = draw;
choose(id);

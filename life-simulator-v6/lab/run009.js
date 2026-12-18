import { sandbox } from "../engine/sandbox.js";
import { randomLife } from "../domain/base.js";
import { LifeCoordinator } from "../engine/life.js";
import { options } from "../domain/story/core.js";
import { ts, ranks } from "../domain/atlas.js";
import { BrowserStore } from "../storage/db.js";
export const starts = {
  T001: 8,
  T011: 6,
  T024: 6,
  T031: 8,
  T041: 4,
  T051: 6,
  T061: 3,
  T071: 4,
  T085: 6,
  T091: 12,
  L003: 8,
  L009: 6,
};
const answers = { count: "8", qualify: "0", meet: "自然观察", learn: "2" };
async function prepare(id, opt, on) {
  const { age, birth, rank } = opt;
  if (
    !Number.isInteger(age) ||
    age < 0 ||
    age > 75 ||
    birth + age > 2030 ||
    !ranks.includes(rank)
  )
    throw Error("请核对出生年份与年龄，起始年份不晚于2030年");
  const key = crypto.randomUUID(),
    g = sandbox(key);
  await g.call("CREATE", {
    ...randomLife(id === "T041" ? 58 : 15),
    birthYear: birth,
    startAge: Math.min(18, age),
    name: "小禾",
  });
  while (g.get().year < birth + age)
    await g.call("YEAR", { period: g.get().year });
  const s = g.get(),
    level = id.startsWith("L") ? "legendary" : rank;
  s.person.talents = on
    ? [
        {
          id,
          name: ts[id].name,
          rank: level,
          grade: ["普通", "优质", "稀有", "史诗", "传奇"][ranks.indexOf(level)],
        },
      ]
    : [];
  s.focus009 = id;
  return s;
}
export async function experiment(id, opt, mode) {
  if (mode !== "compare") {
    const s = await prepare(id, opt, mode !== "off");
    const db = await new BrowserStore().open("009");
    await db.save(s, null);
    localStorage.setItem("qa009-last", s.lifeId);
    location.href = "../?version=009&profile=qa009&view=train";
    return;
  }
  const results = [];
  for (const on of [false, true]) {
    let s = await prepare(id, opt, on);
    const x = options(s, id)[0];
    const label = on ? "有天赋" : "无天赋";
    if (!x || x.reason) {
      results.push(label + " · " + (x?.reason || "没有符合条件的机会"));
      continue;
    }
    const engine = new LifeCoordinator({
      load: async () => structuredClone(s),
      save: async (n) => {
        s = n;
      },
    });
    const r = await engine.dispatch({
      type: "STORY009",
      commandId: "compare",
      lifeId: s.lifeId,
      expectedRevision: s.revision,
      payload: {
        id,
        period: s.year,
        token: x.token,
        answer: x.key === "count" && opt.age < 6 ? "3" : answers[x.key] || "",
      },
    });
    results.push(
      label +
        " · " +
        r.text +
        " · 用时 " +
        r.detail.time +
        " · 额外成长 " +
        (r.detail.growth?.bonus || 0) +
        " #" +
        r.id,
    );
  }
  return results.join("\n");
}

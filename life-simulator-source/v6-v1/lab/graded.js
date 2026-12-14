// Explicit isolated saves only. Never changes the birth sampler.
import { sandbox } from "../engine/sandbox.js";
import { randomLife } from "../domain/base.js";
import { talents } from "../domain/links.js";
import { BrowserStore } from "../storage/db.js";
export async function graded(cards, age = 8, id = "graded-test") {
  const g = sandbox(id);
  await g.call("CREATE", {
    ...randomLife(15),
    birthYear: 1980,
    startAge: age,
    name: "小禾",
  });
  const s = g.get();
  s.person.talents = cards.map(([id, rank, hidden = false]) => {
    const t = talents.find((x) => x.id === id);
    if (!t || t.kind === "acquired") throw Error("invalid test talent");
    return { id, name: t.name, rank, grade: "测试档 · " + rank, hidden };
  });
  s.qaOnly = true;
  return s;
}
export async function launch() {
  const state = await graded(
    [
      ["T001", "common"],
      ["T062", "uncommon"],
      ["T003", "rare", true],
    ],
    8,
    crypto.randomUUID(),
  );
  const db = await new BrowserStore().open(true);
  await db.save(state, null);
  localStorage.setItem("qa007-last", state.lifeId);
  location.href = "../?version=007&profile=qa007";
}

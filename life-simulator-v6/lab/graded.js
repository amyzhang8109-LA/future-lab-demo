// Explicit isolated saves only. Never changes the birth sampler.
import { sandbox } from "../engine/sandbox.js";
import { randomLife } from "../domain/base.js";
import { trial } from "./cases.js";
import { talents, trainingFor } from "../domain/links.js";
import { BrowserStore } from "../storage/db.js";
export async function graded(cards, age = 8, id = "graded-test", prepare = false) {
  const g = sandbox(id);
  await g.call("CREATE", {
    ...randomLife(15),
    birthYear: 1980,
    startAge: age,
    name: "小禾",
  });
  const action =
    cards.length === 1 ? trainingFor({ id: cards[0][0] })?.id : null;
  if (prepare && age === 18 && ["craft", "research"].includes(action)) {
    const offer = await trial(g, action === "craft" ? "job" : "school");
    await g.call("ACCEPT", { id: offer.id });
    await g.call("REPORT", { id: offer.id });
  }
  const s = g.get();
  s.person.talents = cards.map(([id, rank, hidden = false]) => {
    const t = talents.find((x) => x.id === id);
    if (!t || t.kind === "acquired") throw Error("invalid test talent");
    return {
      id,
      name: t.name,
      rank,
      grade:
        "测试档 · " +
        ({
          common: "普通",
          uncommon: "优质",
          rare: "稀有",
          epic: "史诗",
          legendary: "传奇",
        }[rank] || rank),
      hidden,
    };
  });
  s.qaOnly = true;
  return s;
}
export async function launch(card) {
  const state = await graded(
    card
      ? [card]
      : [
          ["T001", "common"],
          ["T062", "uncommon"],
          ["T003", "rare", true],
        ],
    card && ["craft", "research"].includes(trainingFor({ id: card[0] }).id)
      ? 18
      : 8,
    crypto.randomUUID(), true,
  );
  const db = await new BrowserStore().open(true);
  await db.save(state, null);
  localStorage.setItem("qa007-last", state.lifeId);
  sessionStorage.removeItem("qa007-draft");
  location.href =
    "../?version=007b&profile=qa007" + (card ? "&view=train" : "");
}

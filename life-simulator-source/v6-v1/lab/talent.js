import { sandbox } from "../engine/sandbox.js";
import { randomLife, deals } from "../domain/base.js";
import { talents } from "../domain/links.js";
// QA overlay: synthetic one-unit increment, no live-state write.
export function overlay(store, s, r) {
  const t = talents.find((x) => x.id === "T062");
  const card = s.person.talents.find((x) => x.id === t.id);
  const ev = r.detail.talentChecks?.find((x) => x.id === t.id);
  const key = [s.lifeId, r.id, t.stack_group].join("/");
  if (
    !card ||
    (card.hidden && !card.awakened) ||
    !ev ||
    ev.action !== "draw" ||
    r.year - s.person.birthYear < t.min_age ||
    r.status !== "completed" ||
    !s.household.activities.some((x) => x.source === r.id && x.id === "draw") ||
    ev.after <= ev.before ||
    !s.receipts.some((x) => x.id === r.id && x.lifeId === s.lifeId) ||
    store.has(key)
  )
    return false;
  store.set(key, {
    source: r.id,
    before: ev.before,
    actual: ev.after,
    fixture: ev.after + 1,
  });
  return true;
}
export async function demo() {
  let seed = 0;
  while (!deals(seed, 0).some((t) => t.id === "T062") && seed < 5000) seed++;
  const ids = deals(seed, 0)
    .map((t) => t.id)
    .filter((id) => id !== "T062");
  const rows = [];
  for (const matched of [false, true]) {
    const g = sandbox(),
      p = {
        ...randomLife(seed),
        birthYear: 1980,
        startAge: 8,
        talents: [...ids.slice(0, 2), matched ? "T062" : ids[2]],
      };
    await g.call("CREATE", p);
    const r = await g.call("ACTIVITY", { period: 1988, id: "draw" }, "once", 1);
    const s = g.get(),
      store = new Map();
    overlay(store, s, r);
    const replay = await g.call(
      "ACTIVITY",
      { period: 1988, id: "draw" },
      "once",
      1,
    );
    if (overlay(store, g.get(), replay)) throw Error("duplicate");
    rows.push({
      seed,
      matched,
      receipt: r.id,
      before: r.detail.change.before.绘画,
      actual: s.household.art,
      fixture: [...store.values()][0]?.fixture ?? s.household.art,
    });
  }
  return rows;
}

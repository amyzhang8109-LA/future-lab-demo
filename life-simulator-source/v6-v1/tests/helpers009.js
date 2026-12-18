import { sandbox } from "../engine/sandbox.js";
import { randomLife, deals } from "../domain/base.js";
import { options } from "../domain/story/core.js";
import { LifeCoordinator } from "../engine/life.js";
import assert from "node:assert/strict";
export function seedFor(id) {
  for (let n = 1; n < 5000; n++)
    if (deals(n, 0).some((x) => x.id === id)) return n;
  throw Error(id);
}
export async function game(id, age, on = true, settings = {}) {
  const legendary = id.startsWith("L");
  const seed = legendary ? 15 : seedFor(id);
  const others = deals(seed, 0)
    .filter((x) => x.id !== id)
    .map((x) => x.id);
  const p = {
    ...randomLife(seed),
    birthYear: settings.birthYear ?? 1980,
    startAge: age,
    talents: [...others.slice(0, 2), on && !legendary ? id : others[2]],
  };
  const g = sandbox("ordinary-" + seed);
  await g.call("CREATE", p);
  let state = g.get();
  assert(!state.qaOnly && !state.lab008 && !state.historyOpportunityEnabled);
  if (legendary) {
    state.person.talents = on ? [{ id, rank: "legendary" }] : [];
  }
  const engine = new LifeCoordinator({
    load: async () => structuredClone(state),
    save: async (next) => {
      if (h.fail) throw Error("IO");
      state = structuredClone(next);
    },
  });
  const h = {
    id,
    get: () => structuredClone(state),
    set: (fn) => fn(state),
    opts: () => options(state, id),
    call: (
      type,
      payload = {},
      commandId = "test-" + state.revision,
      expectedRevision = state.revision,
    ) =>
      engine.dispatch({
        lifeId: state.lifeId,
        type,
        payload,
        commandId,
        expectedRevision,
      }),
    year: () => h.call("YEAR", { period: state.year }),
    step: async (key, answer = "") => {
      const x = h.opts().find((o) => o.key === key);
      assert(x, id + " " + key + " unavailable age " + (state.year - 1980));
      return h.call("STORY009", {
        period: state.year,
        id,
        token: x.token,
        answer,
      });
    },
    to: async (a) => {
      while (state.year < 1980 + a) await h.year();
    },
  };
  return h;
}
export function log(h) {
  const s = h.get();
  console.log(
    JSON.stringify({
      id: h.id,
      seed: s.start.seed,
      source: h.id[0] === "L" ? "isolated legendary" : "CREATE",
      year: s.year,
      receipts: s.receipts
        .filter((r) => r.detail.story)
        .map((r) => [
          r.id,
          r.text,
          r.detail.node,
          r.detail.outcome,
          r.detail.time,
          r.detail.change.before.个人,
          r.detail.change.after.个人,
        ]),
      proof: s.receipts
        .filter((r) => r.detail.story)
        .map(({ id, year, detail }) => ({
          id,
          year,
          parents: s.edges
            .filter((e) => e.effectReceiptId === id)
            .map((e) => e.sourceReceiptId),
          ...detail,
        })),
      people: s.world009.npcs,
      orders: s.world009.orders,
      works: s.world009.works,
      skills: s.world009.skills,
      ledger: s.journal,
      progress: s.world009.episodes[h.id],
    }),
  );
}

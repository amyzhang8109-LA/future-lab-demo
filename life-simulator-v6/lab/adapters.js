// LAB ONLY: no import from player entry, persistent storage or production bindings.
import design from "./design.json" with { type: "json" };
import { transfer } from "../domain/economy.js";
import { check, reserve } from "../engine/life.js";
export const contracts = design.interfaces.map((x) => ({
  ...x,
  version: "1.0-fixture",
}));
export function adapter(n, input) {
  const c = contracts.find((x) => x.id === n);
  check(
    c && !c.execution_enabled && c.input.every((k) => input[k] != null),
    "INCOMPLETE_INTERFACE",
  );
  const i = input;
  let value;
  switch (n) {
    case "IF-D05-02":
      check(i.eligibility === true && Number.isFinite(i.costs) && i.costs >= 0);
      value = [i.choice_id, { time: i.costs }, [], i.action_id];
      break;
    case "IF-D05-03":
      check(i.conditions === true && i.window === true);
      value = [i.event_id, i.trigger, null, []];
      break;
    case "IF-D05-04":
      check(
        i.contact_evidence === true &&
          i.consent === true &&
          i.actor_id !== i.npc_id,
      );
      value = [
        i.actor_id + ":" + i.npc_id,
        i.contact_evidence,
        { contact: true },
      ];
      break;
    case "IF-D05-05":
      check(i.amount > 0 && i.owner_id === i.account_id);
      const book = {
        accounts: { [i.account_id]: i.available, external: 0 },
        year: i.year,
        journal: [],
      };
      transfer(book, i.account_id, "external", i.amount, {
        id: i.transaction_id,
      });
      value = [book.journal, book.accounts[i.account_id], null];
      break;
    case "IF-D05-06":
      value = [
        null,
        null,
        i.evidence_id === "fixture-verified" && i.era === "fixture"
          ? "candidate"
          : "blocked",
      ];
      break;
    case "IF-D05-07":
      check(
        i.guard === true && i.expiry === false && i.source_id !== i.target_id,
      );
      value = [i.target_id, [i.source_id, i.target_id], null];
      break;
  }
  return Object.fromEntries(c.output.map((k, j) => [k, value[j]]));
}
export function fixture() {
  return {
    year: 2000,
    revision: 0,
    accounts: { personal: 10, family: 20, enterprise: 30, external: 0 },
    rules: { "TIME-TOTAL": 10 },
    reservations: [],
    journal: [],
    history: [],
    events: [],
    npc: { id: "mentor", present: true, history: [] },
    origin: "REG001",
    residence: "REG001",
    seen: [],
  };
}
export function atomic(s, key, run) {
  if (s.seen.includes(key)) return;
  const draft = structuredClone(s);
  run(draft);
  const total = (x) => Object.values(x.accounts).reduce((a, b) => a + b, 0);
  check(total(s) === total(draft));
  draft.seen.push(key);
  draft.revision++;
  Object.assign(s, draft);
}
export function event(s, type, source, guard, actor = "npc", parent = null) {
  check(
    design.event_contract.types.includes(type) && s.history.includes(source),
  );
  const key = [actor, type, source].join("/");
  if (s.events.some((e) => e.idempotency_key === key)) throw Error("DUPLICATE");
  const e = {
    instance_id: key,
    source_id: source,
    actor_id: actor,
    trigger: type,
    guard,
    earliest_year: s.year + (type === "delayed" ? 1 : 0),
    expiry_condition: s.year + 2,
    status: "candidate",
    causal_parent_id: parent,
    idempotency_key: key,
    periods: [],
    steps: ["candidate"],
  };
  s.events.push(e);
  return e;
}
export function resolve(s, e, valid, confirm = false) {
  if (["cancelled", "expired", "settled"].includes(e.status)) return;
  function set(status) {
    e.status = status;
    e.steps.push(status);
  }
  if (!valid || !s.history.includes(e.source_id)) return set("cancelled");
  if (s.year > e.expiry_condition) return set("expired");
  if (s.year < e.earliest_year || e.periods.includes(s.year)) return;
  if (
    e.trigger === "cascade" &&
    !s.events.some(
      (x) => x.instance_id === e.causal_parent_id && x.status === "settled",
    )
  )
    return set("cancelled");
  set("eligible");
  if (!confirm) return;
  set("confirmed");
  e.periods.push(s.year);
  s.history.push(e.instance_id + ":" + s.year);
  if (e.trigger === "termination" || e.trigger === "reversal") {
    const target = s.events.find((x) => x.instance_id === e.causal_parent_id);
    if (target && target.status !== "settled") {
      target.status = "cancelled";
      target.steps.push("cancelled");
    }
  }
  if (e.trigger !== "continuous" || s.year === e.expiry_condition)
    set("settled");
}
export function migrate(s) {
  atomic(s, "move", (x) => {
    check(x.destination === "REG002" && x.consent === true);
    transfer(x, "personal", "external", 2, { id: "move" });
    x.residence = x.destination;
  });
}
export function study(s, fee) {
  atomic(s, "education", (x) => {
    transfer(x, "family", "personal", 5, { id: "fund" });
    transfer(x, "personal", "external", fee, { id: "study" });
  });
}
export function schedule(s, ids) {
  atomic(s, ids.join("-"), (x) => {
    for (const id of ids) reserve(x, id, 8, id);
  });
}

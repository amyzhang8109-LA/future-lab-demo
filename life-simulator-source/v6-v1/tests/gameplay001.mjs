import assert from "node:assert/strict";
import { annualView } from "../domain/annual-view.js";
import { game } from "./helpers009.js";

const outcomes = [];
for (const id of ["home-3-0", "home-3-1"]) {
  const h = await game("T001", 3, true, { birthYear: 1960 });
  const original = h.get();
  const view = annualView(original);
  assert.equal(view.actor, "共同");
  const option = view.choices.find((row) => row.id === id);
  assert(option.available && option.exclusive);
  assert.deepEqual(original, h.get());
  h.fail = true;
  await assert.rejects(h.call(option.command, option.payload), /IO/);
  assert.deepEqual(h.get(), original);
  h.fail = false;
  const reply = await h.call(
    option.command,
    option.payload,
    "care",
    original.revision,
  );
  const acted = h.get();
  assert.equal(acted.accounts.family - original.accounts.family, option.cash);
  assert.deepEqual(acted.reservations, original.reservations);
  await h.call(option.command, option.payload, "care", original.revision);
  await assert.rejects(h.call(option.command, option.payload));
  assert.deepEqual(h.get(), acted);
  await h.year();
  const after = h.get(),
    recap = annualView(after);
  assert.deepEqual(annualView(JSON.parse(JSON.stringify(after))), recap);
  assert.equal(recap.recap.receipt, reply.id);
  assert.equal(recap.next.source, reply.id);
  assert(
    recap.choices.some((row) => row.id === recap.next.target && row.available),
  );
  outcomes.push(recap.next.target);
  h.set((s) => {
    s.household.members[
      recap.choices.find((row) => row.id === recap.next.target).actor
    ].available = false;
  });
  const blocked = annualView(h.get());
  assert.equal(blocked.next.target, "choices");
  assert.match(blocked.next.text, /暂不可选/);
  console.log(id, recap.recap.text, recap.next.text);
}
assert.deepEqual(outcomes, ["home-4-0", "home-4-1"]);
for (const n of [2, 5, 9, 15, 17, 59, 99]) {
  const h = await game("T001", Math.min(n, 18), true, { birthYear: 1960 });
  // Long-age fixtures change the clock only. YEAR still exercises the real transaction.
  if (n > 18)
    h.set((s) => {
      s.year = s.person.birthYear + n;
    });
  const before = annualView(h.get());
  await h.year();
  const after = annualView(h.get());
  assert.equal(after.age, n + 1);
  assert.notEqual(after.question, before.question);
  if (after.age === 100) {
    const terminal = h.get();
    assert.equal(after.choices.length, 0);
    await assert.rejects(h.year(), /人生终章/);
    await assert.rejects(h.call("NEXT"), /人生终章/);
    assert.deepEqual(h.get(), terminal);
  }
  console.log(n, after.age, after.question);
}
{
  const h = await game("T001", 10, true, { birthYear: 1960 });
  const before = h.get();
  const { year } = before;
  const receipt = await h.call("PLAN", { period: year, text: "学画画" });
  assert.deepEqual(h.get().accounts, before.accounts);
  assert.deepEqual(h.get().reservations, before.reservations);
  await h.year();
  const after = h.get();
  assert.equal(annualView(after).next.source, receipt.id);
  assert.equal(annualView(after).next.target, "plan");
  await h.call("EDIT_PLAN", {
    period: after.year,
    source: receipt.id,
    previous: "学画画",
    text: "不想学画画",
  });
  assert.deepEqual(h.get().journal, after.journal);
  assert.equal(annualView(h.get()).next.target, "choices");
  await h.call("CANCEL_PLAN", {
    period: after.year,
    source: receipt.id,
    previous: "不想学画画",
  });
  assert.equal(annualView(h.get()).annual[0].status, "已取消");
  await assert.rejects(h.call("START", { track: "school" }));
  console.log("PASS plan, stale direction, cancel, historical gate");
}

{
  const { readFileSync } = await import("node:fs");
  const spec = JSON.parse(
    readFileSync(
      new URL(
        "../../design/V6-D05/02-annual-actions/annual-action-spec-v0.3.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.equal(spec.actions.length, 72);
  const h = await game("T001", 8);
  const before = h.get();
  for (const candidate of spec.actions) {
    assert.equal(candidate.execution_enabled, false);
    await assert.rejects(
      h.call("ACTIVITY", { period: before.year, id: candidate.action_id }),
    );
    assert.deepEqual(h.get(), before);
  }
  console.log(
    "PASS 72 proposed actions remain disabled and cannot mutate a normal save",
  );
}

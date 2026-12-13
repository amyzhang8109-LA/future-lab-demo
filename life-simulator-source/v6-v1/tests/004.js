import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import d from "../lab/design.json" with { type: "json" };
import { sandbox } from "../engine/sandbox.js";
import { payload, runCase } from "../lab/cases.js";
import { deals, era, randomLife } from "../domain/base.js";
import {
  adapter,
  contracts,
  fixture,
  event,
  resolve,
  atomic,
  migrate,
  study,
  schedule,
} from "../lab/adapters.js";
const eq = assert.deepStrictEqual,
  results = [],
  dir = process.env.D05_RETEST ? "../audit/v6-d05-01-005/" : "../audit/v6-d05-01/";
const save = (path, obj) =>
  writeFileSync(path, JSON.stringify(obj, null, 2) + "\n");
const input = (age) => ({ ...payload(0), startAge: age });
async function game(age = 0, id = "test") {
  const g = sandbox(id);
  await g.call("CREATE", input(age));
  return g;
}
async function base(i, j) {
  const f = fixture();
  if (j === 3) {
    const guard = [
      "completeHistory",
      "policyVerified",
      "local",
      "funds",
      "parentConsent",
      "alive",
      "editing",
      "awake",
      "mappingApproved",
      "sameGoal",
      "committed",
      "inRange",
    ][i];
    f.history.push("origin");
    f[guard] = true;
    const e = event(f, "delayed", "origin", guard);
    resolve(f, e, f[guard], true);
    eq(e.status, "candidate");
    f.year++;
    f[guard] = false;
    resolve(f, e, f[guard], true);
    eq(e.status, "cancelled");
    eq(f.history, ["origin"]);
    return e;
  }
  if (i === 2) {
    f.destination = "REG002";
    f.consent = j !== 2;
    if (j === 2) {
      const old = structuredClone(f);
      assert.throws(() => migrate(f));
      eq(old, f);
    } else {
      migrate(f);
      if (j === 4) migrate(f);
      eq(
        [f.origin, f.residence, f.accounts.personal, f.journal.length],
        ["REG001", "REG002", 8, 1],
      );
    }
    return f;
  }
  const age = [0, 17, 0, 0, 0, 2, 0, 0, 6, 0, 0, 16][i];
  const g = sandbox("test"),
    p = input(age);
  let cmd = ["CREATE", p],
    bad = {
      ...p,
      ...[
        { birthMonth: 13 },
        {},
        {},
        {},
        { occupation: "bad" },
        { siblings: "bad" },
        { name: "" },
        { talents: [] },
        {},
        {},
        { family: "bad" },
        { startAge: 19 },
      ][i],
    };
  if ([0, 1, 3, 5, 8, 9].includes(i)) {
    await g.call(...cmd);
    const period = g.get().year,
      previous = g.get().base.wish;
    cmd = ["YEAR", { period }];
    bad = { period: 0 };
    if (i === 1) {
      cmd = ["START", { track: "school" }];
      bad = { track: "OP_CN_1977_01" };
    }
    if (i === 3 || i === 8) {
      cmd = ["ACTIVITY", { period, id: i === 3 ? "home-0-0" : "draw" }];
      bad = { period, id: i === 3 ? "draw" : "home-0-0" };
    }
    if (i === 9) {
      cmd = [
        "WISH",
        {
          period,
          previous,
          id: previous === "WISH001" ? "WISH002" : "WISH001",
        },
      ];
      bad = { ...cmd[1], previous: "stale" };
    }
  }
  const before = g.get(),
    rev = before?.revision ?? 0;
  if (j === 2) {
    await assert.rejects(g.call(cmd[0], bad));
    eq(before, g.get());
    return { rejected: bad, unchanged: true };
  }
  const r = await g.call(...cmd, "once", rev),
    s = g.get();
  if (j === 4) {
    eq(await g.call(...cmd, "once", rev), r);
    eq(g.get(), s);
  }
  assert(!s.degree && !s.job && !s.historyOpportunityEnabled);
  const t = s.base.transactions.at(-1);
  assert(d.transaction_contract.required.every((k) => k in t));
  switch (i) {
    case 0:
      eq(s.year, 1961);
      assert(!s.enrolled);
      break;
    case 1:
      await assert.rejects(g.call("START", { track: "OP_CN_1977_01" }));
      eq(g.get(), s);
      break;
    case 3:
      eq(s.accounts.personal, before.accounts.personal);
      eq(s.household.earlyExperience.length, 1);
      break;
    case 4:
      eq(s.base.occupationVerified, false);
      eq(s.base.background, p.occupation);
      break;
    case 5:
      eq(s.household.members.sibling.age, 0);
      eq(
        s.household.members.mother.age,
        before.household.members.mother.age + 1,
      );
      eq(Object.keys(s.household.members).length, 3);
      break;
    case 6: {
      const x = (await game(0, "other")).get();
      assert(x.lifeId !== s.lifeId);
      eq(x.person.name, s.person.name);
      eq(x.accounts, s.accounts);
      eq(s.person.skill, 0);
      break;
    }
    case 7:
      eq(
        new Set([0, 1, 2].flatMap((k) => deals(p.seed, k).map((x) => x.id)))
          .size,
        18,
      );
      assert.throws(() => deals(p.seed, 3));
      eq(s.person.talents.length, 3);
      eq(s.accounts.personal, s.rules["PERSON-OPEN"]);
      break;
    case 8:
      eq(s.person.skill, before.person.skill);
      eq(s.household.health, before.household.health);
      eq(s.base.changes.at(-1).source, r.id);
      break;
    case 9:
      eq(s.accounts, before.accounts);
      eq(s.person.skill, before.person.skill);
      eq(s.base.wishHistory.length, 1);
      break;
    case 10:
      eq(s.accounts, r.detail.opening);
      eq(s.journal.length, 0);
      break;
    case 11: {
      const replay = sandbox("test");
      await replay.call("CREATE", input(16), "once", 0);
      eq(s.base.years.length, 16);
      eq(s, replay.get());
    }
  }
  return {
    id: r.id,
    year: s.year,
    revision: s.revision,
    transaction: t.transaction_id,
  };
}
async function cross(k) {
  const f = fixture();
  f.history.push("source");
  switch (k) {
    case "K": {
      const old = structuredClone(f.accounts);
      f.npc.birthYear = 1970;
      f.year++;
      atomic(f, "npc", (x) =>
        x.npc.history.push({
          id: x.npc.id,
          age: x.year - x.npc.birthYear,
          year: x.year,
        }),
      );
      eq(f.npc.history[0].age, 31);
      eq(old, f.accounts);
      break;
    }
    case "L": {
      let root, continuous;
      for (const type of d.event_contract.types) {
        const e = event(
          f,
          type,
          "source",
          "present",
          "mentor",
          type === "cascade" ? root?.instance_id : continuous?.instance_id,
        );
        if (type === "immediate") root = e;
        if (type === "continuous") continuous = e;
        if (type === "delayed") f.year++;
        resolve(f, e, f.npc.present, true);
        if (type === "continuous") {
          resolve(f, e, true, true);
          f.year++;
          resolve(f, e, true, true);
          eq(e.periods.length, 2);
        }
        assert(
          e.periods.length && d.event_contract.required.every((x) => x in e),
        );
      }
      eq(continuous.status, "cancelled");
      eq(f.history.length, 8);
      break;
    }
    case "M": {
      const { state, financeFixture: x, timeline } = await runCase(2);
      eq(x.accounts.enterprise, 20000);
      eq(x.journal.length, 2);
      eq(x.recovery.afterLoss, 20000);
      eq(x.lifeId, state.lifeId);
      assert(
        x.year < state.receipts.find((r) => r.id === state.job.start).year,
      );
      assert(
        x.recovery.offer &&
          state.job &&
          state.installments.some((i) => i.status === "paid"),
      );
      const g = await game(18);
      await assert.rejects(g.call("WORK", { period: 1978 }));
      return {
        loss: x,
        steps: timeline.filter((e) => ["C05", "C06"].includes(e.id)),
        scope: "同一案例内隔离的企业夹具及引擎就业，无正式企业集成",
      };
    }
    case "N": {
      const a = event(f, "delayed", "source", "present");
      f.npc.present = false;
      resolve(f, a, f.npc.present);
      f.year++;
      f.npc.present = true;
      f.history.push("return");
      const b = event(f, "delayed", "return", "present");
      eq([a.status, b.status], ["cancelled", "candidate"]);
      assert.throws(() => event(f, "delayed", "return", "present"));
      eq(f.journal, []);
      break;
    }
    case "O":
      assert.throws(() => schedule(f, ["work", "care"]), /TIME_CONFLICT/);
      eq(f.reservations, []);
      schedule(f, ["care"]);
      eq(f.reservations[0].kind, "care");
      break;
    case "P": {
      const a = { id: "a", name: "林" },
        b = { id: "b", name: "林" },
        contact = (e, c) =>
          adapter("IF-D05-04", {
            actor_id: a.id,
            npc_id: b.id,
            contact_evidence: e,
            consent: c,
          });
      assert.throws(() => contact(false, true));
      assert.throws(() => contact(true, false));
      assert(Object.values(contact(true, true)).includes("a:b"));
      return contact(true, true);
    }
    case "X1": {
      const old = structuredClone(f);
      assert.throws(() => study(f, 20));
      eq(f, old);
      study(f, 5);
      study(f, 5);
      eq(
        [f.accounts.family, f.accounts.personal, f.journal.length],
        [15, 10, 2],
      );
      break;
    }
    case "X2": {
      const s = (await game(18)).get();
      eq(s, (await game(18)).get());
      eq(s.base.years.length, 18);
      assert(!s.job && !s.degree);
      return s.base.years.at(-1);
    }
    case "X3": {
      const g = await game(17);
      await assert.rejects(g.call("START", { track: "OP_CN_1977_01" }));
      eq(era(2055).mode, "fiction");
      return era(2055);
    }
    case "X4": {
      const g = await game(),
        p = { period: 1960 };
      const rs = await Promise.allSettled(
        ["a", "b"].map((id) => g.call("YEAR", p, id, 1)),
      );
      eq(rs.filter((r) => r.status === "fulfilled").length, 1);
      assert(rs.some((r) => r.reason?.message === "STALE_REVISION"));
      const s = g.get();
      await g.call("YEAR", p, s.base.transactions.at(-1).transaction_id, 1);
      eq(s, g.get());
      eq(s.year, 1961);
      return s.base.transactions;
    }
    default:
      assert.fail(k);
  }
  return f;
}
for (const c of Object.values(d.acceptance).flat()) {
  const m = c.id.match(/CHAIN-(\d+)-T(\d)/),
    k = c.id.split("-").at(-1);
  const mode = (
    m ? +m[1] === 3 || +m[2] === 3 : !["X2", "X3", "X4"].includes(k)
  )
    ? "FIXTURE"
    : "GAME";
  let status = "PASS",
    evidence;
  try {
    evidence = m ? await base(+m[1] - 1, +m[2]) : await cross(k);
  } catch (e) {
    status = "FAIL";
    evidence = e.stack.slice(0, 600);
    process.exitCode = 1;
  }
  results.push({ ...c, status, mode, evidence });
  console.log(c.id, mode, status, status === "FAIL" ? evidence : "");
}
eq(results.length, 58);
save(process.env.D05_RETEST ? dir+"results.json" : "lab/results.json", results);
for (const [i, c] of contracts.entries()) {
  const a = Object.fromEntries(
    c.input.map((k, j) => [
      k,
      [
        [1, 2, true, 1, 3],
        [1, 2, true, true, 3],
        [1, 2, true, true],
        ["a", "a", "tx", 2, 1],
        [1, 2, "unknown", 1977],
        [1, 2, 3, true, false],
      ][i][j],
    ]),
  );
  const out = adapter(c.id, { ...a, available: 5, year: 2000 });
  eq(Object.keys(out), c.output);
  assert.throws(() => adapter(c.id, {}));
  console.log(c.id, out);
}
for (const seed of [0, 123, 999999, 4294967295]) {
  const g = sandbox();
  eq(randomLife(seed), randomLife(seed));
  await g.call("CREATE", randomLife(seed));
  console.log("random", seed, g.get().year);
}
for (let i = 0; i < 3; i++) {
  const { state: s, ...data } = await runCase(i);
  save(dir + "ABC"[i] + ".json", {
    ...data,
    years: s.base.years,
    journal: s.journal,
    job: s.job,
    degree: s.degree,
    balances: s.accounts,
  });
  console.log("ABC"[i], s.year, s.base.years.length, s.accounts);
}
// Additional coverage does not increase the 58-contract denominator.
import tables from "../config/base.json" with { type: "json" };
const eligible = tables["BASE-07"].records.filter(
  (t) => t.draw_eligible && t.kind !== "acquired" && !t.rarity_fixed,
);
const seen = new Set();
for (let seed = 0; seed < 256; seed++) {
  const cards = [0, 1, 2].flatMap((round) => deals(seed, round));
  eq(new Set(cards.map((c) => c.id)).size, 18);
  for (const c of cards) {
    assert(eligible.some((t) => t.id === c.id));
    seen.add(c.id);
  }
}
console.log(
  "free preview observed",
  seen.size,
  "eligible",
  eligible.length,
  "256 seeds",
);
for (const row of tables["BASE-04"].economic) {
  const g = sandbox();
  await g.call("CREATE", { ...input(0), family: row.name });
  eq(g.get().base.economic, row.id);
  console.log(row.id, g.get().accounts);
}
for (const row of tables["BASE-04"].occupations) {
  const g = sandbox();
  await g.call("CREATE", { ...input(0), occupation: row.id });
  eq(g.get().base.background, row.id);
  assert(!g.get().job && !g.get().base.occupationVerified);
  console.log(row.id, "context only");
}
const f = fixture();
f.history.push("past");
const expired = event(f, "delayed", "past", "active");
f.year += 3;
resolve(f, expired, true, true);
eq(expired.status, "expired");
eq(f.history, ["past"]);
const nested = event(f, "cascade", "past", "eligible", "mentor", "unsettled");
resolve(f, nested, true, true);
eq(nested.status, "cancelled");
console.log("expiry + no settled parent PASS");

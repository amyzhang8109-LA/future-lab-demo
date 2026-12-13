import test from "node:test";
import assert from "node:assert/strict";
import { LifeCoordinator } from "../engine/life.js";
import { freeDraw } from "../domain/draw.js";
import { regions, backgrounds } from "../domain/start.js";
import { publish } from "../domain/opportunity.js";
const total = (s) => Object.values(s.accounts).reduce((x, y) => x + y, 0);
async function setup(options = {}) {
  let saved;
  const e = new LifeCoordinator({
    load: async () => structuredClone(saved),
    save: async (s) => (saved = structuredClone(s)),
  });
  const seed = options.seed ?? 1;
  const call = (
    type,
    payload = {},
    commandId = crypto.randomUUID(),
    expectedRevision = saved?.revision ?? 0,
  ) => e.dispatch({ lifeId: "qa", commandId, type, payload, expectedRevision });
  await call("CREATE", {
    creationVersion: 2,
    birthYear: 1980,
    startAge: 18,
    region: regions[0],
    city: "",
    family: "小康",
    profile: "B",
    siblings: "auto",
    seed,
    name: "易",
    gender: "她",
    round: 2,
    talents: freeDraw(seed, 2)
      .slice(0, 3)
      .map((t) => t.id),
    wish: "持续成长",
    ...options,
  });
  return {
    state: () => saved,
    call,
    year: () => call("YEAR", { period: saved.year }),
  };
}
test("201-203 开局范围及无虚构资格", async () => {
  for (const v of [
    { birthYear: 1949 },
    { birthYear: 2031 },
    { startAge: -1 },
    { startAge: 1.5 },
    { birthYear: 2020 },
    { region: "未知" },
    { city: null },
  ])
    await assert.rejects(setup(v));
  for (const [i, region] of regions.entries()) {
    const startAge = [0, 16, 18, 16, 0][i],
      birthYear = 1970 + i * 3;
    const g = await setup({
      startAge,
      birthYear,
      region,
      city: i ? "" : "广州",
    });
    const s = g.state();
    assert.equal(s.year, birthYear + startAge);
    assert.equal(s.person.region, region);
    assert.equal(s.person.city, i ? "" : "广州");
    assert.equal(publish(s, "job").eligible, startAge >= 17);
    assert.ok(!s.job && !s.degree && !s.enrolled);
    if (startAge)
      assert.ok(
        s.receipts.some(
          (r) =>
            r.detail.simulation === "PREHISTORY" && r.text.includes("图书室"),
        ),
      );
    else await assert.rejects(g.call("PRACTICE"));
    console.log(s.person.region, s.year, startAge, s.person.skill);
  }
});
test("204-206 210 家庭关系、成员年龄、家庭账户", async () => {
  for (const [family, [balance]] of Object.entries(backgrounds)) {
    const g = await setup({ family, startAge: 0, seed: 2 });
    const s = g.state(),
      m = s.household.members;
    assert.equal(s.accounts.family, balance);
    assert.notEqual(m.mother.id, m.father.id);
    assert.ok(s.year - m.mother.birthYear >= 20 && !m.sibling);
    for (let i = 0; i < 3; i++) await g.year();
    assert.equal(g.state().household.members.sibling.birthYear, 1983);
  }
  const g = await setup({ siblings: "older" });
  assert.equal(g.state().household.members.sibling.birthYear, 1978);
  await g.call("ACTIVITY", { period: 1998, id: "siblings" });
  assert.equal(g.state().household.familyRelations.sibling, 1);
  assert.equal(g.state().receipts.at(-1).detail.npcId, "sibling");
  assert.ok(
    !(await setup({ siblings: "only" })).state().household.members.sibling,
  );
});
test("207-209 三组不重复、限档与愿望", async () => {
  const cards = [0, 1, 2].flatMap((n) => freeDraw(1, n));
  assert.equal(new Set(cards.map((x) => x.id)).size, 18);
  assert.ok(cards.every((x) => ["common", "uncommon"].includes(x.rank)));
  await assert.rejects(setup({ round: 3 }));
  await assert.rejects(setup({ profile: "A" }));
  const s = (await setup()).state();
  assert.equal(s.person.wish, "持续成长");
  assert.equal(s.start.round, 2);
  assert.equal(s.person.talents.length, 3);
});
test("211 交易、开奖、重放、跨期、来源和资金守恒", async () => {
  const results = new Set();
  for (const seed of [1, 1450, 2000, 3000]) {
    const g = await setup({ seed }),
      sum = total(g.state()),
      p = { period: 1998 };
    const buy = await g.call("BUY", p, "buy");
    assert.deepEqual(await g.call("BUY", p, "buy", 1), buy);
    await assert.rejects(g.call("BUY", p));
    await g.call("TICKET", p);
    await assert.rejects(g.call("TICKET", p));
    assert.equal(g.state().accounts.personal, 4);
    await g.year();
    await assert.rejects(g.call("TICKET", p));
    const sale = { id: buy.id, period: 1999 };
    await g.call("SELL", sale);
    await assert.rejects(g.call("SELL", sale));
    const s = g.state(),
      prize = s.exchange.tickets[0].prize;
    results.add(prize);
    assert.equal(total(s), sum);
    assert.equal(s.accounts.personal, 8 + s.exchange.profit + prize);
    console.log(seed, s.exchange.profit, prize, s.accounts.personal);
  }
  assert.deepEqual([...results].sort(), [0, 6]);
});
test("211 212 未成年、年代、余额、历史限制", async () => {
  for (const opts of [{ birthYear: 1960 }, { startAge: 16 }]) {
    const g = await setup(opts);
    for (const type of ["BUY", "TICKET"])
      await assert.rejects(g.call(type, { period: g.state().year }));
    await assert.rejects(g.call("START", { track: "OP_CN_1977_01" }));
  }
  const g = await setup({ birthYear: 1970 });
  await assert.rejects(g.call("BUY", { period: 1988 }));
  await g.call("TICKET", { period: 1988 });
  const h = await setup({ seed: 1450 });
  await h.call("BUY", { period: 1998 });
  await h.call("TICKET", { period: 1998 });
  await h.year();
  await h.call("TICKET", { period: 1999 });
  const before = structuredClone(h.state());
  await assert.rejects(h.call("BUY", { period: 1999 }), /INSUFFICIENT/);
  assert.deepEqual(h.state(), before);
});

import assert from "node:assert/strict";
import { LifeCoordinator } from "../engine/life.js";
import { game } from "./helpers009.js";
import { draw } from "../domain/draw.js";
import catalog from "../config/annual-actions.json" with { type: "json" };

const commands = ["BUY", "SELL", "TICKET"];
let saved;
const engine = new LifeCoordinator({
  load: async () => structuredClone(saved),
  save: async (state) => { saved = structuredClone(state); },
});
let sequence = 0;
const act = (type, payload) => engine.dispatch({
  lifeId: "legacy-market",
  expectedRevision: saved?.revision ?? 0,
  commandId: String(++sequence), type, payload,
});
await act("CREATE", {
  name: "旧档测试", gender: "女", region: "山东兖州", birthYear: 1960,
  family: "工人家庭", seed: 54, profile: "B", wish: "",
  talents: draw(54).slice(0, 3).map(card => card.id),
});
while (saved.year < 1990) await act("YEAR", { period: saved.year });
// Round-trip a real legacy creation path. No exchange account is injected or removed.
saved = JSON.parse(JSON.stringify(saved));
assert(!Object.hasOwn(saved, "exchange") && !Object.hasOwn(saved.accounts, "exchange"));
const legacy = structuredClone(saved);
for (const command of commands) {
  assert.match(catalog.dynamic.find(row => row.command === command).guard, /exchange.*旧档不可达/);
  await assert.rejects(act(command, { period: 1990, id: "missing" }), /未达到模拟年份或年龄条件/);
  assert.deepEqual(saved, legacy);
}
console.log("PASS serialized legacy save age 30/year 1990, all 3 commands rejected, complete state unchanged");

const modern = await game("T001", 18);
const opening = modern.get();
assert(opening.exchange && Number.isFinite(opening.accounts.exchange));
const period = opening.year;
assert(period >= 1990 && period - opening.person.birthYear >= 18);
async function trade(command, from, to, amount, payload = {}) {
  const old = modern.get();
  const receipt = await modern.call(command, { period, ...payload });
  const next = modern.get();
  assert.equal(receipt.sourceHandler, command);
  assert(next.receipts.some(row => row.id === receipt.id));
  assert.deepEqual(next.reservations, old.reservations);
  assert.equal(next.journal.length, old.journal.length + 1);
  assert.deepEqual(next.journal.at(-1), { from, to, amount, receipt: receipt.id, period });
  assert.deepEqual(next.accounts, {
    ...old.accounts, [from]: old.accounts[from] - amount, [to]: old.accounts[to] + amount,
  });
  console.log("PASS", command, receipt.id, receipt.text, from, to, amount, "no time charge");
  return receipt;
}
const buy = await trade("BUY", "personal", "exchange", opening.exchange.price);
assert.equal(modern.get().exchange.lots[0].id, buy.id);
const sale = await trade("SELL", "exchange", "personal", opening.exchange.price, { id: buy.id });
assert.equal(modern.get().exchange.lots[0].sale, sale.id);
const ticket = await trade("TICKET", "personal", "exchange", 2);
assert.equal(modern.get().exchange.tickets[0].id, ticket.id);

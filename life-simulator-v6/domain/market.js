import { age } from "./activity.js";
import { transfer } from "./economy.js";
import { check, random } from "../engine/life.js";
// Fictional testing units only. Opening reserve is isolated from the household.
export const marketRules = {
  stock: 1990,
  ticket: 1987,
  minAge: 18,
  price: 4,
  cost: 2,
  prize: 6,
  draws: 4,
  reserve: 1000,
};
export function allowed(s, kind) {
  return (
    !!s.exchange && age(s) >= marketRules.minAge && s.year >= marketRules[kind]
  );
}
export function trade(s, type, p, emit) {
  const m = s.exchange,
    ticket = type === "TICKET";
  check(
    p.period === s.year && allowed(s, ticket ? "ticket" : "stock"),
    "未达到模拟年份或年龄条件",
  );
  if (type === "SELL") {
    const lot = m.lots.find((x) => x.id === p.id && !x.sale);
    check(lot, "没有可出售的持仓");
    const gain = m.price - lot.cost;
    const r = emit("卖出一股 · 到账 " + m.price + " · 盈亏 " + gain, [lot.id], {
      gain,
    });
    transfer(s, "exchange", "personal", m.price, r);
    lot.sale = r.id;
    m.profit += gain;
    return r;
  }
  const list = ticket ? m.tickets : m.lots;
  check(!list.some((x) => x.year === s.year), "本年已经购买");
  const cost = ticket ? marketRules.cost : m.price;
  const r = emit(
    (ticket ? "购买模拟彩票" : "买入一股") + " · 支出 " + cost,
    [],
    { cost },
  );
  transfer(s, "personal", "exchange", cost, r);
  list.push({ id: r.id, year: s.year, cost });
  return r;
}
export function closeMarket(s, emit) {
  const m = s.exchange;
  if (!m) return;
  for (const t of m.tickets.filter((t) => t.year === s.year && !t.result)) {
    const prize = random(s) < 1 / marketRules.draws ? marketRules.prize : 0;
    const r = emit(
      prize ? "模拟开奖 · 奖金到账 " + prize : "模拟开奖 · 未中奖",
      [t.id],
      { prize },
    );
    if (prize) transfer(s, "exchange", "personal", prize, r);
    t.result = r.id;
    t.prize = prize;
  }
  if (allowed(s, "stock") && m.lots.some((x) => !x.sale)) {
    const old = m.price;
    m.price = Math.max(1, Math.min(8, old + (random(s) < 0.5 ? -1 : 1)));
    emit(
      "年末模拟股价 " + old + " → " + m.price,
      m.lots.filter((x) => !x.sale).map((x) => x.id),
    );
  }
}

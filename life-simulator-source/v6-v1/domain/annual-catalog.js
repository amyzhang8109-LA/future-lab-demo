import catalog from "../config/annual-actions.json" with { type: "json" };
import { choices } from "./activity.js";

const byId = new Map(catalog.static.map((entry) => [entry.id, entry]));

// Labels are read-only. The dispatcher still checks availability and charges
// the current quote through the original action handler.
export function annualEntries(state) {
  return choices(state).map((choice) => ({
    ...choice,
    category: byId.get(choice.id)?.category ?? "其他现有行动",
  }));
}

export function annualQuote(choice) {
  const account = choice.actor === "self" ? "个人" : "家庭";
  const money = choice.cash ? account + (choice.cash > 0 ? " +" : " ") + choice.cash : "无资金变动";
  const time = choice.actor === "self"
    ? choice.time + " 点"
    : "玩家 " + choice.time + " 点 · 家长耗时未记录";
  return choice.category + " · " + time + " · " + money +
    (choice.efficiency ? " · 原 " + choice.efficiency.original + " 点" : "");
}

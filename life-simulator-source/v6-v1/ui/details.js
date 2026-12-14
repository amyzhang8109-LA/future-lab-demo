// Read-only projections. Counterparties never contribute to the player's cash.
export const accounts = {
  personal: "个人",customer:"社区顾客（模拟）",
  family: "家庭",
  employer: "企业（雇主）",
  market: "日用品市场",
  exchange: "模拟交易账户",
};
export function statement(s, id) {
  const lines = s.journal
    .filter((j) => j.from === id || j.to === id)
    .map((j) => {
      const credit = j.to === id;
      const receipt = s.receipts.find(
        (r) => r.lifeId === s.lifeId && r.id === j.receipt,
      );
      return {
        period: j.period,
        delta: credit ? j.amount : -j.amount,
        counterparty: accounts[credit ? j.from : j.to],
        source: receipt?.text ?? "来源待核对",
        ref: j.receipt,
      };
    });
  const income = lines.reduce((v, x) => v + Math.max(x.delta, 0), 0);
  const spent = lines.reduce((v, x) => v - Math.min(x.delta, 0), 0);
  return { balance: s.accounts[id], income, spent, lines: lines.reverse() };
}

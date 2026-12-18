import { check, reserve } from "../engine/life.js";
export function transfer(s, from, to, amount, receipt, gameCents=false) {
  check(
    (Number.isSafeInteger(amount)||gameCents&&Number.isSafeInteger(amount*100)) &&
      amount > 0 &&
      s.accounts[from] >= amount &&
      from !== to,
    "INSUFFICIENT_FUNDS",
  );
  s.accounts[from] = Math.round((s.accounts[from]-amount)*100)/100;
  s.accounts[to] = Math.round((s.accounts[to]+amount)*100)/100;
  s.journal.push({ from, to, amount, receipt: receipt.id, period: s.year });
}
export function work(s, emit) {
  check(s.job && !s.obligations.some((o) => o.originalPeriod === s.year));
  const done = emit("完成车间工作", [s.job.start]);
  reserve(s, "工作", s.rules["TIME-FULL"], done.id);
  s.person.skill++;
  const amountDue = s.rules["WAGE-DUE"];
  Object.assign(done.detail, {
    actor: "self",
    beneficiary: "self",
    actionName: "完成本期工作",
    time: s.rules["TIME-FULL"],
    cash: 0,
    account: "个人",
    future: "应付与到账分开记录",
  });
  const due = emit("本期工资应付 " + amountDue, [done.id]);
  Object.assign(due.detail, done.detail);
  const o = {
    contractId: s.job.id,
    obligationId: due.id,
    originalPeriod: s.year,
    amountDue,
    amountPaid: 0,
    workReceiptRef: done.id,
  };
  s.obligations.push(o);
  const part = Math.floor(amountDue * 0.4);
  for (const amount of [part, part, amountDue - 2 * part]) {
    const id = due.id + "-" + s.installments.length;
    s.installments.push({
      paymentInstanceId: id,
      issuerRef: "employer",
      originalPeriod: s.year,
      obligationId: due.id,
      amount,
      status: "pending",
    });
  }
  return due;
}
export function pay(s, p, emit) {
  const i = s.installments.find(
    (x) => x.paymentInstanceId === p.paymentInstanceId,
  );
  const o = s.obligations.find((x) => x.obligationId === i?.obligationId);
  check(
    i?.issuerRef === "employer" &&
      o &&
      i.status === "pending" &&
      i.originalPeriod === o.originalPeriod &&
      o.amountPaid + i.amount <= o.amountDue,
    "UNTRUSTED_PAYMENT",
  );
  const receipt = emit("工资到账 +" + i.amount, [o.obligationId], {
    payment: i.paymentInstanceId,
  });
  transfer(s, "employer", "personal", i.amount, receipt);
  o.amountPaid += i.amount;
  i.receiptRef = receipt.id;
  i.status = "paid";
  return receipt;
}

import { check } from "../../engine/life.js";
import { willing, free } from "./people.js";
import { transfer } from "../economy.js";
// Fictional, non-historical community trading. Amounts are in game units.
// All cash moves through the shared journal, with independently funded demand.
// Reconstruct old 009 claims from persisted acceptance, including mistaken expiry.
export function claim(s, id) {
  const w = s.world009,
    b = w?.episodes[id],
    o = w?.orders.find((o) => o.id === b?.order && o.issuer === id);
  if (!o || o.paid || !o.delivery || o.actual !== o.units) return null;
  const receipt = s.receipts.find(
    (r) => r.id === o.delivery && r.lifeId === s.lifeId,
  );
  const proof = receipt?.detail;
  const linked = s.edges.some(
    (e) => e.sourceReceiptId === o.id && e.effectReceiptId === o.delivery,
  );
  const funded = s.journal.some(
    (j) =>
      j.receipt === o.id &&
      j.from === "personal" &&
      j.to === "market" &&
      j.amount === o.cost,
  );
  const issue =
    proof?.story !== id ||
    proof.action !== "deliver" ||
    proof.next !== "collect" ||
    !linked ||
    !funded ||
    o.customer !== w.npcs.buyer.id ||
    o.owner !== s.person.id ||
    !Number.isFinite(o.amount) ||
    o.amount <= 0;
  return {
    o,
    node: proof?.node,
    reason: issue
      ? "凭证争议，暂停收款"
      : !(s.accounts.customer >= o.amount)
        ? "买方余额不足，保留待收权益"
        : "",
  };
}
export function business({ s, b, w, id, age, card, add }) {
  if (!["T031", "L003"].includes(id)) return;
  const long = id === "L003",
    y = s.year,
    step = b.step,
    buyer = w.npcs.buyer;
  const at = (n) => s.person.birthYear + n;
  const permission = () =>
    age >= 18 ||
    ((s.household.members.mother?.available ||
      s.household.members.father?.available) &&
      age >= 6 &&
      age <= 17 &&
      s.base.residence === w.school.region &&
      w.school.permit);
  const budget = s.accounts.customer;
  const taken = age <= 8 && w.demandOwner && w.demandOwner !== id;
  const reason = taken
    ? "这批需求已由另一条路线调查"
    : !permission()
      ? "需要监护与活动场地许可"
      : !free(s, buyer)
        ? "买方不可用"
        : !Number.isFinite(budget)
          ? "旧档缺买方期初凭证"
          : "";
  const book = (key) => w.orders.find((o) => o.id === key);
  if (step === "start" && age >= 6 && age <= 8 && card) {
    add(
      "survey",
      "调查同学的削笔需求",
      1,
      ({ interact, advance, end, detail }) => {
        if (!willing(s, buyer)) return end("refused", "买家不需要这项服务");
        interact(buyer);
        w.demandOwner = id;
        detail.demand = 20;
        b.verified = buyer.id;
        advance("quote", y, "有 20 支铅笔要削；可帮忙或有偿服务");
      },
      { reason },
    );
  }
  if (step === "quote") {
    add(
      "help",
      "免费帮忙 · 不收款",
      2,
      ({ interact, end }) => {
        interact(buyer, 1);
        end("free", "帮助完成，没有收入");
      },
      { reason },
    );
  }
  if (long && step === "youth" && age >= 12 && age <= 14)
    add(
      "partner",
      "与同伴制定合作分工",
      2,
      ({ interact, advance, end }) => {
        const peer = w.npcs.peer;
        if (!willing(s, peer)) return end("refused", "同伴拒绝合作");
        interact(peer, 1);
        b.partner = peer.id;
        advance("pilot", at(17), "合作达成，15 至 17 岁验证需求");
      },
      { reason },
    );
  if (long && step === "pilot" && age >= 15 && age <= 17)
    add(
      "validate",
      "复核客户和项目成本",
      2,
      ({ interact, advance, end }) => {
        if (
          w.npcs.peer.id !== b.partner ||
          !willing(s, w.npcs.peer) ||
          !willing(s, buyer)
        )
          return end("refused", "合作条件已经失效");
        interact(buyer);
        b.validated = y;
        advance(
          "adult",
          at(22),
          "成年后可申请虚构社区服务摊位，不代表取得真实执照",
        );
      },
      { reason },
    );
  const adult = step === "adult" && age >= 18 && age <= 22;
  const resale = step === "resale" && age >= 9 && age <= 11;
  const startOrder = (label, cost, amount, units, phase) => {
    const funds = s.accounts.personal >= cost && budget >= amount;
    add(
      "invest",
      label +
        (age < 18 ? " · 模拟监护与场地审核" : "") +
        " · 投入 " +
        cost +
        "，验收后可收 " +
        amount,
      1,
      ({ r, interact, advance, end, detail }) => {
        if (age < 18) {
          const guardian = [
            s.household.members.mother,
            s.household.members.father,
          ].find((x) => x?.available);
          const consent =
            !!guardian &&
            guardian.residenceId === s.base.residence &&
            w.school.permit &&
            w.school.region === s.base.residence;
          detail.permission = {
            version: "010.sim1",
            guardian: guardian?.id,
            source: guardian?.source,
            scope: phase,
            year: y,
            school: w.school.permit,
            consent,
          };
          if (!consent) return end("refused", "模拟监护人未同意，不扣材料费");
          r.text += " · 模拟" + guardian.name + "同意 · 场地许可已核对";
        }
        if (!willing(s, buyer) || b.verified !== buyer.id)
          return end("refused", "对方未同意，不扣材料费");
        if (
          adult &&
          (!b.validated ||
            s.person.region !== w.school.place ||
            !w.school.stall)
        )
          return end("blocked", "未获得社区摊位许可");
        interact(buyer);
        transfer(s, "personal", "market", cost, r, true);
        const order = {
          id: r.id,
          owner: s.person.id,
          customer: buyer.id,
          issuer: id,
          units,
          cost,
          amount,
          phase,
          state: "投入",
          year: y,
        };
        w.orders.push(order);
        b.order = r.id;
        detail.cash = -cost;
        advance("deliver", y, "完成约定数量 " + units + " 后才能验收");
      },
      { reason: reason || (!funds ? "买卖双方余额不足" : "") },
    );
  };
  if (step === "quote") startOrder("提供削笔服务", 0.2, 2, 20, "child");
  if (resale) startOrder("进货并整理两本旧书", 1, 2, 2, "used");
  if (adult) startOrder("开设虚构社区服务摊", 2, 4, 4, "adult");
  if (step === "expand" && age <= 22)
    startOrder("扩大一批订单", 2, 3, 3, "expanded");
  if (step === "deliver") {
    const o = book(b.order);
    add(
      "deliver",
      "实际交付 · 约定 " + o.units + " 件",
      2,
      ({ answer, r, end, advance }) => {
        check(o.state === "投入" && o.year === y, "订单已失效");
        const n = Number(answer);
        check(Number.isInteger(n) && n >= 0 && n <= o.units, "数量无效");
        o.actual = n;
        o.delivery = r.id;
        if (n !== o.units) {
          o.state = "未达标";
          return end(
            n ? "partial" : "failed",
            "未达到整批交付要求，不收款，已付成本保留",
          );
        }
        o.state = "已验收";
        advance("collect", null, "已验收，等待收款");
      },
      { reason, question: "输入本次实际完成数量（未完成整批将损失投入）" },
    );
  }
  if (step === "collect" && claim(s, id)) {
    const o = book(b.order);
    add(
      "collect",
      "收取 " + o.amount + " · 本单净额 " + (o.amount - o.cost),
      0,
      ({ r, detail, advance, end }) => {
        check(
          o.customer === buyer.id &&
            o.owner === s.person.id &&
            !claim(s, id).reason &&
            o.delivery &&
            !o.paid,
          "无有效交付",
        );
        detail.order = o.id;
        detail.delivery = o.delivery;
        delete b.closed;
        delete b.expired;
        transfer(s, "customer", "personal", o.amount, r, true);
        o.paid = r.id;
        o.state = "已到账";
        detail.cash = o.amount;
        detail.profit = o.amount - o.cost;
        if (o.phase === "child" && age <= (long ? 14 : 11)) {
          b.first = r.id;
          advance(
            long ? "youth" : "resale",
            at(long ? 14 : 11),
            long ? "12 至 14 岁可与同伴合作" : "9 至 11 岁可尝试旧书交易",
          );
        } else if (o.phase === "adult" && age <= 22) {
          b.project = r.id;
          advance("expand", at(22), "经营已有现金流，可选择扩大一批订单");
        } else end("complete", "本批已到账，未授予企业所有权");
      },
      { reason: claim(s, id).reason, source: o.delivery },
    );
  }
}

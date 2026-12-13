import { check, reserve } from "../engine/life.js";
import { transfer } from "./economy.js";
export function path(s, type, p, emit) {
  const offer = s.offers.find((o) => o.id === p.id);
  const year = s.year,
    age = year - s.person.birthYear;
  const request = s.requests.find((r) => r.id === p.id);
  switch (type) {
    case "PRACTICE": {
      check(age >= 6 && s.preparedYear !== year);
      const r = emit(age < 17 ? "图书室里读完了一本书" : "参加短期技能培训");
      reserve(s, "练习", s.rules["TIME-PRACTICE"], r.id);
      s.person.skill++;
      s.preparation = r.id;
      s.preparedYear = year;
      return r;
    }
    case "ACCEPT":
    case "DECLINE":
      check(
        offer?.status === "待接受" && year === offer.terms.openUntil,
        "EXPIRED_TERMS",
      );
      if (type === "ACCEPT")
        check(
          !s.job && !s.enrolled && !s.offers.some((o) => o.status === "待报到"),
        );
      offer.status = type === "ACCEPT" ? "待报到" : "放弃";
      const decision = emit(offer.status + " · " + offer.terms.issuer, [
        offer.id,
      ]);
      offer.choice = decision.id;
      if (type === "DECLINE") delete s.capacityLocks[offer.reservationId];
      return decision;
    case "REPORT": {
      check(
        offer?.status === "待报到" &&
          year === offer.terms.openUntil &&
          !s.job &&
          !s.enrolled,
        "EXPIRED_TERMS",
      );
      const r = emit(offer.terms.issuer + "报到", [offer.choice]);
      offer.status = "已报到";
      if (offer.terms.track === "job")
        s.job = { id: offer.id, start: r.id, name: offer.terms.issuer };
      else s.enrolled = { name: offer.terms.issuer, start: r.id };
      return r;
    }
    case "STUDY": {
      check(
        s.enrolled && s.studyYear !== year && s.study < s.rules["STUDY-YEARS"],
      );
      const r = emit("完成第 " + (s.study + 1) + " 学年", [
        s.lastStudy || s.enrolled.start,
      ]);
      reserve(s, "学习", s.rules["TIME-FULL"], r.id);
      s.study++;
      s.studyYear = year;
      s.lastStudy = r.id;
      return r;
    }
    case "GRADUATE": {
      check(
        s.enrolled && s.study === s.rules["STUDY-YEARS"] && year > s.studyYear,
      );
      const r = emit(s.enrolled.name + "毕业", [s.enrolled.start, s.lastStudy]);
      s.degree = s.enrolled.name;
      s.enrolled = null;
      return r;
    }
    case "ASK": {
      check(!s.requests.some((r) => r.year === year) && age >= 6);
      const limit = s.rules["NPC-SUPPORT-MAX"];
      const yes =
        s.accounts.family - limit >= s.npc.reserve && s.preparedYear === year;
      const r = emit(
        yes
          ? "母亲答应资助学习，可领取 " + limit
          : "母亲想先保留家用，暂缓资助",
      );
      s.requests.push({
        id: r.id,
        npcId: s.npc.id,
        requesterId: "self",
        year,
        purpose: "学习",
        scope: "当年一次",
        amountLimit: limit,
        expiresAt: year,
        status: yes ? "同意" : "拒绝",
        consentReceiptRef: r.id,
      });
      return r;
    }
    case "SUPPORT": {
      check(
        request?.status === "同意" &&
          request.expiresAt === year &&
          request.purpose === p.purpose &&
          p.amount === request.amountLimit,
        "NPC_CONSENT_REQUIRED",
      );
      const r = emit("收到学习资助 " + p.amount, [request.id, s.preparation]);
      transfer(s, "family", "personal", p.amount, r);
      request.status = "已领取";
      return r;
    }
    case "CARE": {
      check(age >= 10 && s.npc.careYear !== year);
      const r = emit("陪母亲去复诊，关系更亲近了");
      reserve(s, "照护", s.rules["TIME-CARE"], r.id);
      s.npc.careYear = year;
      s.npc.bond++;
      return r;
    }
    default:
      throw Error("UNKNOWN_COMMAND");
  }
}

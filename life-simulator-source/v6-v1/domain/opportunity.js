import { check, random } from "../engine/life.js";
// Read legacy evidence without writing to the loaded save. A retired challenge
// still has its original START receipt even after QUIT released capacity.
export function roundLock(s) {
  const stored = s.roundLocks?.[s.year];
  if (stored) return stored;
  const r = s.receipts?.find(
    (x) => x.year === s.year && x.sourceHandler === "START",
  );
  if (r) return { issuer: r.text.split(" · ")[0], source: r.id };
  const item = [s.challenge, ...(s.offers || [])].find(
    (x) => x?.terms.era === s.year,
  );
  return item && { issuer: item.terms.issuer, source: item.id };
}
export function publish(s, track) {
  check(["school", "rank", "job"].includes(track), "UNKNOWN_ELIGIBILITY");
  const ranked = track === "rank",
    job = track === "job";
  const cap = s.rules[job ? "JOB-CAP" : "EDU-CAP"];
  return {
    track,
    issuer: job ? "青川机械厂" : ranked ? "星河设计学院" : "云杉工学院",
    region: s.person.region,
    era: s.year,
    termsVersion: s.rulesVersion,
    eligible:
      !roundLock(s) &&
      s.year >= 1977 &&
      s.year - s.person.birthYear >= 17 &&
      !!s.person.region &&
      !s.job &&
      !s.enrolled &&
      (job || !s.degree),
    mode: ranked ? "RANKED_COMPETITIVE" : "GUARANTEED_CONDITIONAL",
    capacity: cap,
    threshold: s.rules[job ? "JOB-NORMAL" : ranked ? "EDU-COMP" : "EDU-NORMAL"],
    openUntil: s.year,
    rivals: ranked ? [95, 90, 85, 80] : [],
    tie: "同分按报名顺序，模拟对手在先",
    settlement: "交卷时",
    count: s.rules["EXAM-Q"],
  };
}
export function lock(terms, holders, id) {
  check(terms.eligible, "UNKNOWN_ELIGIBILITY");
  if (terms.mode === "GUARANTEED_CONDITIONAL") {
    check(holders.length < terms.capacity, "NO_CAPACITY");
    holders.push(id);
  } else check(terms.rivals.length && terms.tie, "UNKNOWN_ELIGIBILITY");
}
export function start(s, p, emit) {
  check(
    !s.challenge &&
      !s.offers.some(
        (o) => o.terms.track === p.track && o.terms.era === s.year,
      ),
  );
  const terms = publish(s, p.track);
  check(!roundLock(s), "本轮已选择，其他机会已关闭");
  const rec = emit(terms.issuer + " · 报名", [s.preparation].filter(Boolean));
  const key = terms.era + "-" + terms.track;
  const holders = Object.values(s.capacityLocks)
    .filter((x) => x.key === key)
    .map((x) => x.id);
  lock(terms, holders, rec.id);
  (s.roundLocks ??= {})[s.year] = {
    track: p.track,
    issuer: terms.issuer,
    source: rec.id,
  };
  const reservationId = terms.rivals.length ? null : rec.id;
  if (reservationId)
    s.capacityLocks[reservationId] = {
      key,
      id: reservationId,
      expires: terms.openUntil,
    };
  const seed = s.rngState;
  const questions = Array.from({ length: terms.count }, () => {
    const a = Math.floor(random(s) * 20) + 1,
      b = Math.floor(random(s) * 8) + 2;
    const correct = a + 3 * b,
      pos = Math.floor(random(s) * 3);
    return {
      series: [a, a + b, a + 2 * b],
      choices: [0, 1, 2].map((i) => correct + i - pos),
      correct,
    };
  });
  s.challenge = {
    id: rec.id,
    terms,
    reservationId,
    seed,
    questions,
    answers: [],
  };
  return rec;
}
export function answer(s, p, emit) {
  const c = s.challenge;
  check(c && p.id === c.id && c.terms.openUntil >= s.year, "EXPIRED_TERMS");
  const { terms, answers, questions } = c;
  check(
    p.index === answers.length && questions[p.index].choices.includes(p.value),
  );
  answers.push(p.value);
  if (answers.length < questions.length)
    return emit("完成第 " + answers.length + " 题", [c.id]);
  const score =
    (100 * answers.filter((v, i) => v === questions[i].correct).length) /
    terms.count;
  const result = emit("考核成绩 " + score + " 分", [c.id], {
    seed: c.seed,
    answers,
  });
  const rank = 1 + terms.rivals.filter((x) => x >= score).length;
  if (terms.mode === "GUARANTEED_CONDITIONAL")
    check(s.capacityLocks[c.id]?.expires === s.year, "NO_CAPACITY");
  const status =
    score < terms.threshold
      ? "未通过"
      : rank > terms.capacity
        ? "候补"
        : "待接受";
  const decision = emit(terms.issuer + " · " + status, [result.id], {
    rank,
    score,
  });
  if (status !== "待接受") delete s.capacityLocks[c.id];
  s.offers.push({
    reservationId: c.reservationId,
    terms,
    score,
    rank,
    status,
    id: decision.id,
  });
  s.challenge = null;
  return decision;
}

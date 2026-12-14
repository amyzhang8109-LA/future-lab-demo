import tables from "../config/base.json" with { type: "json" };
export const families = tables["BASE-04"].economic,
  jobs = tables["BASE-04"].occupations,
  places = tables["BASE-03"],
  goals = tables["BASE-09"].records,
  dimensions = tables["BASE-08"].dimensions;
export const era = (y) =>
  tables["BASE-02"].find((x) => y >= x.from && (x.to === null || x.to >= y));
const names = tables["BASE-06"];
export function rng(seed) {
  let n = seed >>> 0;
  return (items) => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return items[Math.floor((n / 4294967296) * items.length)];
  };
}
// Versioned grade stream is independent of card order and gameplay RNG.
export function deals(seed, round) {
  if (!Number.isInteger(round) || round < 0 || round > 2)
    throw Error("刷新次数已用尽");
  const pick = rng(seed ^ 0x723bb),
    pool = tables["BASE-07"].records.filter(
      (x) => x.draw_eligible && x.kind !== "acquired" && !x.rarity_fixed,
    );
  const list = [];
  for (let i = 0; i < 18; i++) {
    const t = pick(pool);
    pool.splice(pool.indexOf(t), 1);
    list.push({ id: t.id, name: t.name, grade: "免费候选", rank: null });
  }
  const premium=rng(seed ^ 0x90051 ^ Math.imul(round+1,0x9e3779b1))([0,1,2,3,4,5])
 return list.slice(round*6,round*6+6).map((t,i)=>({...t,grade:i===premium?"优质":"普通",rank:i===premium?"uncommon":"common",gradeVersion:"009.1"}));
}
export function randomLife(seed) {
  const pick = rng(seed),
    year = pick(Array.from({ length: 81 }, (_, i) => 1950 + i)),
    gender = pick(["男", "女"]);
  return {
    creationVersion: 3,
    seed,
    profile: "B",
    gender,
    name:
      pick(names.surnames) + pick(gender === "女" ? names.female : names.male),
    birthYear: year,
    birthMonth: pick(Array.from({ length: 12 }, (_, i) => i + 1)),
    startAge: pick(
      Array.from({ length: Math.min(18, 2030 - year) + 1 }, (_, i) => i),
    ),
    region: pick(places).name,
    city: "",
    family: pick(families).name,
    occupation: pick(jobs).id,
    siblings: "auto",
    wish: pick(goals).name,
    round: 0,
    talents: deals(seed, 0)
      .slice(0, 3)
      .map((t) => t.id),
  };
}
export function validateBase(p) {
  if (
    !Number.isInteger(p.birthMonth) ||
    p.birthMonth < 1 ||
    p.birthMonth > 12 ||
    !jobs.some((j) => j.id === p.occupation) ||
    !places.some((r) => r.name === p.region) ||
    !families.some((f) => f.name === p.family) ||
    !goals.some((g) => g.name === p.wish)
  )
    throw Error("未识别的基础资料");
}
export function initial(p) {
  const pick = rng(p.seed ^ 0x781ab),
    place = places.find((r) => r.name === p.region).id;
  return {
    version: 1,
    birthMonth: p.birthMonth,
    origin: place,
    residence: place,
    economic: families.find((f) => f.name === p.family).id,
    background: p.occupation,
    occupationVerified: false,
    wish: goals.find((g) => g.name === p.wish).id,
    wishHistory: [],
    years: [],
    personality: Object.fromEntries(
      dimensions.map((x) => [x.id, pick([40, 50, 60])]),
    ),
    changes: [],
    simulationOnly: true,
  };
}
export function syncFamily(s) {
  if (!s.base) return;
  for (const m of Object.values(s.household.members)) {
    m.roleId = tables["BASE-05"].roles.find((x) => x.name === m.name)?.id;
    m.age = s.year - m.birthYear;
    m.residenceId ??= s.base.residence;
    m.history ??= [m.source];
  }
}
export function changeWish(s, p, emit) {
  const goal = goals.find((x) => x.id === p.id);
  if (
    !s.base ||
    !goal ||
    p.previous !== s.base.wish ||
    p.id === p.previous ||
    p.period !== s.year
  )
    throw Error("愿望未改变或已过期");
  const r = emit("愿望改变 · " + s.person.wish + " → " + goal.name, [], {
    old: s.base.wish,
    next: p.id,
  });
  s.base.wishHistory.push({
    year: s.year,
    from: s.base.wish,
    to: p.id,
    receipt: r.id,
  });
  s.base.wish = p.id;
  s.person.wish = goal.name;
  return r;
}
export function remember(s, p, r) {
  if (!s.base) return;
  if (r.detail.npcId) s.household.members[r.detail.npcId]?.history.push(r.id);
  const id = {
    draw: "P010",
    chores: "P005",
    run: "P009",
    community: "P001",
    play: "P001",
  }[p.id];
  if (
    !id ||
    !Object.hasOwn(s.base.personality, id) ||
    s.base.changes.some((x) => x.source === r.id)
  )
    return;
  const before = s.base.personality[id],
    after = Math.min(100, before + 1);
  s.base.personality[id] = after;
  s.base.changes.push({ year: s.year, id, before, after, source: r.id });
}
export function trace(s, commandId, previous, first, offsets) {
  if (!s.base) return;
  const receipts = s.receipts.slice(offsets.r);
  s.base.transactions ??= [];
  s.base.transactions.push({
    transaction_id: commandId,
    expected_state_version: previous,
    actor_id: receipts[0].actor,
    year: s.year,
    resource_reservations: s.reservations.slice(offsets.t).map((x) => x.ref),
    effects: receipts.map((r) => r.id),
    ledger_entries: s.journal.slice(offsets.j).map((x) => x.receipt),
    causal_trace: s.edges.slice(offsets.e).map((x) => x.id),
    change: first.detail.change,
  });
}

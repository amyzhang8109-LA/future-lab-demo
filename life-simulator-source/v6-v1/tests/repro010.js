import { game } from "./helpers009.js";
const g = await game("T031", 8, true, { birthYear: 1960 });
for (const k of ["survey", "invest", "deliver"]) await g.step(k, "20");
for (let i = 0; i < 2; i++) {
  const s = g.get();
  console.log(
    s.year,
    s.accounts.personal,
    s.world009.orders,
    g.opts().map((x) => x.key),
  );
  if (!i) await g.year();
}

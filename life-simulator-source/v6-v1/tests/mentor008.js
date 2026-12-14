import { run, defaults } from "../lab/run008.js";
import { guidance } from "../domain/mentor.js";
import { progress } from "../domain/recovery.js";
import assert from "node:assert/strict";
for (const id of ["T024", "T027", "L009"])
  for (const consent of [true, false]) {
    const g = await run(id, { ...defaults(id), consent });
    await g.do();
    const apply = () =>
      g.call("MENTOR008", {
        period: g.get().year,
        source: guidance(g.get())?.source,
        consent: true,
      });
    await assert.rejects(apply());
    await g.year();
    if (!consent) await assert.rejects(apply());
    else {
      const r = await apply();
      assert(g.get().household.members.father.history.includes(r.id));
      if (id === "L009") assert.equal(progress(g.get(), id)[0].proof, r.id);
      await assert.rejects(apply());
    }
    console.log(id, consent, "PASS mentor");
  }
import { candidate } from "../domain/mentor.js";
for (const id of ["T028", "T047", "T097"])
  for (const consent of [true, false]) {
    const g = await run(id, { ...defaults(id), consent });
    await g.do();
    const v = candidate(g.get());
    assert(v, id);
    const ask = () =>
      g.call("PARTNER008", {
        period: g.get().year,
        source: v.source,
        consent: true,
      });
    if (consent) await ask();
    await assert.rejects(ask());
    console.log(id, consent, "PASS scoped fixture", v);
  }

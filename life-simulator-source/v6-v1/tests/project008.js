import { run, defaults } from "../lab/run008.js";
import { project } from "../domain/project.js";
import assert from "node:assert/strict";
for (const id of process.argv.slice(2)) {
  for (const mode of [
    "ok",
    "reject",
    "wrong",
    "expire",
    "noConsent",
    "adjust",
    "off",
  ]) {
    const g = await run(
      id,
      { ...defaults(id), consent: mode !== "noConsent" },
      mode !== "off",
    );
    await g.do();
    const v = project(g.get());
    if (mode === "off") {
      assert(!v);
      continue;
    }
    const base = { ...v, period: g.get().year, title: "星空草图" };
    const act = (opts = {}) =>
      g.call("PROJECT008", {
        source: base.source,
        stage: project(g.get())?.stage,
        period: base.period,
        title: base.title,
        ...opts,
      });
    if (mode === "noConsent") {
      assert(v.reason);
      await assert.rejects(act());
      continue;
    }
    if (mode === "expire") {
      await g.year();
      await g.year();
      assert(!project(g.get()));
      continue;
    }
    const before = g.get().accounts;
    if (mode === "reject") {
      await act({ mode: "decline" });
      assert.deepEqual(g.get().accounts, before);
      continue;
    }
    await act();
    if (mode === "adjust") await act({ mode: "adjust", title: "星图再版" });
    const r = await act({ answer: mode === "wrong" ? 5 : 6 });
    if (mode === "wrong") {
      assert.equal(r.detail.status, "failed");
      assert(!project(g.get()));
      continue;
    }
    if (v.kind === "order") {
      assert.equal(g.get().accounts.personal, before.personal - 1);
      await act();
      assert.equal(g.get().accounts.personal, before.personal + 2);
      assert.equal(g.get().accounts.employer, before.employer - 3);
      await assert.rejects(act());
    } else assert.equal(r.detail.status, "complete");
    console.log(
      id,
      mode,
      JSON.stringify([before, g.get().accounts, g.get().projects008]),
    );
  }
  console.log(id, "PASS QA 7 paths");
}

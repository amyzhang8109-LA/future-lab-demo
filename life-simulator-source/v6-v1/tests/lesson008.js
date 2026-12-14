import { run } from "../lab/run008.js";
import { lesson } from "../domain/lesson.js";
import assert from "node:assert/strict";
for (const [id, answer] of Object.entries({
  T001: "9",
  T002: "月星海山",
  T003: "42",
  T004: "8",
  T006: "books",
  T007: "42",
  T063: null,
  T083: null,
  T094: null,
  T098: "10",
})) {
  for (const mode of ["decline", "wrong", "right"]) {
    const g = await run(id);
    assert(!lesson(g.get()));
    await g.do();
    const task = lesson(g.get());
    assert(task, id);
    const p = {
      period: g.get().year,
      source: task.source,
      mode,
      value:
        mode === "wrong" ? "X" : answer || "八月的星空下，我第一次走上了讲台。",
    };
    const r = await g.call("LESSON008", p);
    assert.equal(
      r.detail.status,
      mode === "decline"
        ? "放弃"
        : mode === "wrong"
          ? answer
            ? "错误"
            : "未完成"
          : answer
            ? "正确"
            : "草稿",
    );
    await assert.rejects(g.call("LESSON008", p));
    console.log(task.event.id, r.detail.status, r.id, r.detail.time);
  }
}

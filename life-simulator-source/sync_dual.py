"""Embed the reviewed runtime subset and build the separate history audit page."""
import json
from pathlib import Path
import re

from batch2_data import read_batch2
from batch3_data import compile_batch3
from batch4_data import compile_batch4
from decision_data import compile_decisions
from module_data import compile_module
from content_data import compile_content
from deep_data import compile_deep
from deep3_data import compile_deep3

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"


def load(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8"))


def script_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def sync():
    names = {"talents": "talents", "rules": "talent_draw_rules", "challenges": "challenges",
             "combinations": "talent_combinations", "awakening": "talent_awakening"}
    database = {key: load(name) for key, name in names.items()}
    candidates = sum((load("history_events_" + scope) for scope in ("china", "world", "2026")), [])
    links = load("history_talent_links")
    audit = read_batch2(load, database, candidates)
    sources = {row["id"]: row for row in load("history_sources")}
    if any(link["enabled"] or link["event_id"] not in audit["events"] or link["talent_id"] not in audit["names"] for link in links):
        raise ValueError("Inactive original history links required")
    if any(source not in sources for row in audit["events"].values() for source in row["source_ids"]):
        raise ValueError("Unknown candidate source")
    audit.update({"sources": sources, "links": len(links)})
    live = compile_batch3(load, DATA, audit)
    compile_batch4(load, DATA, audit, live)
    source = ROOT / "life.html"
    runtime = (ROOT / "dual-runtime.js").read_text(encoding="utf-8")
    adapters = (ROOT / "batch2-runtime.js").read_text(encoding="utf-8")
    batch2 = {key: audit[key] for key in ("stories", "career", "social", "mapping")}
    batch2["mapping"] = {key: value for key, value in audit["mapping"].items() if key != "aliases"}
    rules_engine = (ROOT / "batch3-runtime.js").read_text(encoding="utf-8")
    gates_engine = (ROOT / "batch4-runtime.js").read_text(encoding="utf-8")
    block = ("/* DUAL_CORE_BEGIN */\nvar DUAL_DB = " + script_json(database) + ";\nvar DUAL_BATCH2 = " +
             script_json(batch2) + ";\nvar DUAL_BATCH3 = " + script_json(live) + ";\n" + runtime + adapters + rules_engine + gates_engine + "/* DUAL_CORE_END */")
    decisions = compile_decisions(DATA, audit["events"], audit["names"])
    module = compile_module(DATA / "v51-module-v1", database["talents"], decisions, audit["opportunities"], database["rules"])
    content = compile_content(DATA / "v51-content-v1", module, decisions, audit["opportunities"], set(audit["names"]), audit["events"])
    deep = compile_deep(DATA / "v51-deep-v1", content, module, decisions, set(audit["names"]))
    deep3 = compile_deep3(DATA / "v51-deep3-v1", deep, content, module)
    decision_block = ("/* DECISION_V1_BEGIN */\nvar DECISION_V1 = " + script_json(decisions) + ";\n"
                      + "var V51_MODULE_V1 = " + script_json(module) + ";\n"
                      + "var V51_CONTENT_V1 = " + script_json(content) + ";\n"
                      + "var V51_DEEP_V1 = " + script_json(deep) + ";\n"
                      + "var V51_DEEP3_V1 = " + script_json(deep3) + ";\n"
                      + (ROOT / "decision-runtime.js").read_text(encoding="utf-8") + (ROOT / "causal-runtime.js").read_text(encoding="utf-8")
                      + (ROOT / "content-runtime.js").read_text(encoding="utf-8")
                      + (ROOT / "deep-runtime.js").read_text(encoding="utf-8")
                      + (ROOT / "deep3-runtime.js").read_text(encoding="utf-8")
                      + (ROOT / "path-a-runtime.js").read_text(encoding="utf-8")
                      + "/* DECISION_V1_END */")
    text, count = re.subn(r"/\* DUAL_CORE_BEGIN \*/.*?/\* DUAL_CORE_END \*/", lambda _: block,
                          source.read_text(encoding="utf-8"), flags=re.S)
    if count != 1:
        raise ValueError("Expected exactly one Dual Core region")
    text, count = re.subn(r"/\* DECISION_V1_BEGIN \*/.*?/\* DECISION_V1_END \*/", lambda _: decision_block, text, flags=re.S)
    if count != 1:
        raise ValueError("Expected exactly one decision region")
    source.write_text(text, encoding="utf-8")

    merged = ROOT / "data" / "merged-v4.json"
    merged.write_text(json.dumps({"history":audit,"talents":database,"history_talent_links":links,"approved_runtime":live,"integration_vectors":load("batch4/integration_test_vectors")},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    target = ROOT / "assets" / "dual-core"
    target.mkdir(parents=True, exist_ok=True)
    template = (ROOT / "history-review.template").read_text(encoding="utf-8")
    (target / "review.html").write_text(template.replace("/* AUDIT_DATA */", script_json(audit)), encoding="utf-8")


if __name__ == "__main__":
    sync()

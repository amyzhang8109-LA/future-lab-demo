"""Build the QA inventory from the current compiled database and tested engine mappings."""
import csv
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
db = json.loads((root / "data/merged-v4.json").read_text())
history = db["history"]
approved = {row["id"]: row for row in db["approved_runtime"]["history"]}
live = {row["id"] for row in db["approved_runtime"]["rules"]}
reviews = json.loads((root / "data/batch3/approvals.json").read_text())["history"]
rows = []
for key, event in history["events"].items():
    state = history["states"][key]["fact"]
    evidence = history["evidence_v4"].get(key) or history["evidence"].get(key) or {}
    approval = reviews.get(key, {})
    reason = {
        "display_allowed": approval.get("basis", "史实已核对"),
        "source_matched": evidence.get("evidence_summary", "有匹配来源，待核对原文") + "；待复核原文及日期语义。",
        "candidate": "只有候选描述或检索入口，待补逐条史料及事件日期。",
    }.get(state, "见审核台账。")
    source = approval.get("source_url") or evidence.get("evidence_url")
    rows.append(dict(group="史实", id=key, title=event["title"], year=event["year"],
                     ready=key in approved, reason=reason, source=source))
for key, gate in history["gate_patches"].items():
    rule = history["opportunities"][key]
    gaps = []
    if gate["event_id"] not in approved:
        gaps.append("对应史实未获准展示")
    if gate["local_effective_date"] is None:
        gaps.append("当地生效日未核实")
    if gate["window_end"] is None:
        gaps.append("机会截止日期未知")
    missing = [choice["label"] for choice in gate["choice_mapping"] if not choice["action_ref"]]
    if missing:
        gaps.append("未映射选项：" + "、".join(missing))
    ready = key in live
    rows.append(dict(group="历史机会", id=key, title=rule["title"], year=gate["earliest_year"],
                     ready=ready, reason="已通过正式门控" if ready else "；".join([rule["eligibility_review"], *gaps])))
mapping = subprocess.check_output(["node", "tests/rectification_bindings.js"], cwd=root).decode("utf-8-sig")
for row in csv.DictReader(mapping.splitlines()):
    if row["类别"] == "天赋":
        rows.append(dict(group="天赋", id=row["ID"], title=row["名称"], ready=row["已启用"].startswith("是"),
                         reason=" · ".join(filter(None, (row["已绑定行动"], row["备注"])))))
assert len(rows) == 527 + 109 + 120
assert len({row["id"] for row in rows}) == len(rows)
payload = json.dumps(rows, ensure_ascii=False).replace("<", "\\u003c")
template = (root / "tests/review-page.template.html").read_text()
(out / "index.html").write_text(template.replace("/* INVENTORY */", payload))
(out / "inventory.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
for group in ("史实", "历史机会", "天赋"):
    items = [row for row in rows if row["group"] == group]
    print(group, len(items), sum(row["ready"] for row in items))

"""Generate per-candidate and per-vector dispositions without treating missing adapters as pass."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "data/v51-deep-v1"
report = root / "acceptance"
vectors = json.loads((report / "深化向量与人物证据.json").read_text())["rows"]
patches = json.loads((data / "causal_patches.json").read_text())
decisions = json.loads((data / "decision_additions.json").read_text())
merged = json.loads((root / "data/merged-v4.json").read_text())
with (report / "第二批接入状态.csv").open("w", newline="", encoding="utf-8-sig") as f:
    writer = csv.writer(f)
    writer.writerow(("ID", "内容", "已入库", "关联行动", "实现", "验证", "正式启用", "未完成原因"))
    for patch in patches:
        key = patch["id"]
        complete = key == "DEEP_CAUSE060"
        writer.writerow((key, patch["replaces_candidate"], "是", patch["source_action"]+" → "+patch["followup_action"],
                         "实际拒绝收据与复核" if complete else "仅通用门控",
                         "语义及拦截" if complete else "有效分支阻塞，负向门控已测", "否",
                         "后续联系仍待审批" if complete else patch["source_outcome_required"]+
                         "、"+patch["followup_condition"]+"缺可执行适配"))
    for row in decisions:
        for choice in row["choices"]:
            writer.writerow((choice["choice_id"], row["title"]+" · "+choice["label"], "是", choice["action_id"],
                             "否", "结构校验", "否", row["context"]+"；需核对完整结果及角色"))
with (report / "72项测试向量.csv").open("w", newline="", encoding="utf-8-sig") as f:
    writer = csv.DictWriter(f, fieldnames=("rule", "case", "verdict", "status", "scope"))
    writer.writeheader()
    writer.writerows(vectors)
with (report / "五类历史机会状态.csv").open("w", newline="", encoding="utf-8-sig") as f:
    writer = csv.writer(f)
    writer.writerow(("历史机会", "标题", "事实状态", "执行启用", "缺口"))
    for key in ("OP_CN_1977_01", "OP_CN_1980_01", "OP_CN_1992_01", "OP_CN_1997_02", "OP_CN_1998_01"):
        history = merged["history"]
        rule = history["opportunities"][key]
        gate = history["gate_patches"][key]
        writer.writerow((key, rule["title"], history["states"][rule["event_id"]]["fact"],
                         "否", f'地方实施时间={gate["local_effective_date"]}；结束时间={gate["window_end"]}；'+rule["eligibility_review"]))

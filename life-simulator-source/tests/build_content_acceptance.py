"""Publish a row-by-row content review with separate implementation and approval states."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "data/v51-content-v1"
history = json.loads((root / "data/merged-v4.json").read_text())["history"]
out = root / "acceptance/四模块接入状态.csv"
rows = []


def read(name):
    return json.loads((data / (name + ".json")).read_text())


def add(group, key, label, mapping, implementation, test, block):
    rows.append([group, key, label, "是", mapping, implementation, test, "否", block])


for row in read("history_environment_opportunities"):
    key = row["opportunity_id"]
    state = history["states"][row["history_id"]]
    add("历史环境", key, row["name"], "候选：" + "/".join(row["action_ids"]), "已有审批/门控查询，无新结算",
        "阻断测试" if key == "OP_CN_1977_01" else "仅结构/引用",
        f"事实状态 {state['fact']}；{row['local_evidence_required']}；缺当地日期及完整执行审批")
for row in read("causal_rules"):
    key = row["id"]
    live = key in {"CAUSE031", "CAUSE032", "CAUSE033"}
    add("长期因果", key, row["source_choice"], row["source_action"] + ("（实证）" if live else "（候选）"),
        "复用年度后续队列并记录因果来源" if live else "否", "DEC011 成功/取消/过期" if live else "仅结构/引用",
        "来源事件仍为候选" if live else "缺真实行动、当前条件和后续分支结算")
for row in read("achievements"):
    key = row["id"]
    mapped = key in {"ACH001", "ACH020", "ACH025"}
    add("人生成就", key, row["name"], "/".join(row["action_ids"]),
        "证据检查" if mapped else "否", "实测证据与去重" if mapped else "仅结构/引用",
        "阈值待确认，未开启发放" if mapped else row["evidence_condition"] + "；缺可核验的结果或身份关联")
for row in read("decision_additions"):
    for choice in row["choices"]:
        add("新增决策选项", choice["choice_id"], row["title"]+" · "+choice["label"], "候选："+choice["action_id"],
            "否", "仅结构/引用", row["context"]+"；仍缺选项完整行动及运行门控")
assert len(rows) == 206 and len({row[1] for row in rows}) == 206
with out.open("w", encoding="utf-8-sig", newline="") as file:
    writer = csv.writer(file)
    writer.writerow(["类别", "ID", "标题", "已入库", "行动映射", "已实现", "测试状态", "新增正式启用", "阻塞"])
    writer.writerows(rows)
print("PASS 206 individually tracked candidate rows")

"""Produce per-ID acceptance rows from the package and implemented native bindings."""
import csv
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
data = root / "data/v51-module-v1"
out = root / "acceptance"
def load(name):
    return json.loads((data / (name + ".json")).read_text())

reviews = json.loads((root / "data/merged-v4.json").read_text())["history"]
training = {"ACT002", "ACT004", "ACT052", "ACT053", "ACT055", "ACT056", "ACT057"}
school = {"DEC011_1", "DEC011_2", "DEC011_3"}
landmarks = {"ACT001": "applyAnnualStudy", "ACT006": "s_work_gaokao1977", "ACT008": "s_gaokao",
             "ACT009": "doSchoolApply", "ACT029": "bizCreate", "ACT038": "s_midlife_1990_fangai",
             "ACT044": "addContact", "ACT045": "contactCatchUp", "ACT066": "s_late_retire",
             "ACT050": "school-project-full", "ACT051": "school-project-limited"}
rows = []

def add(category, key, label, mapped, implemented, tested, live, evidence, blocked):
    rows.append([category, key, label, "是", mapped, implemented, tested, live, evidence, blocked])

for row in load("actions"):
    key = row["id"]
    handler = "settleInterestPayment（按课程子类型）" if key in training else landmarks.get(key, "")
    live = key in training or key == "ACT001"
    implemented = live or key in {"ACT050", "ACT051"}
    test = ("真实英语课续费、重复保护及路径复核" if key == "ACT004"
            else "共用续费结算已测；该子类型端到端待测" if key in training
            else "真实学习/学校决策结算" if implemented else "")
    add("行动", key, row["name"], handler if implemented else "线索：" + handler if handler else "否",
        "是" if implemented else "否", test, "仅 V5.1 实验模式" if live else "否",
        row["evidence"], "" if implemented else row["eligibility"] + "；缺完整标准结算")
for row in load("paths"):
    key = row["id"]
    if key == "PATH-11":
        add("路径", key, row["name"], "课程续费、续费待办、实际退班", "部分", "已验证续费、暂停、恢复、退出",
            "仅 V5.1 实验模式", "因果账本关联真实课程实例", "未接报名、考级、指导他人与完整阶段转换")
    else:
        add("路径", key, row["name"], "仅阶段草案", "否", "未完整测试", "否",
            row["completion_evidence"], "需要按真实行动结果实现阶段转换")
engine = subprocess.check_output(["node", "tests/rectification_bindings.js"], cwd=root).decode("utf-8-sig")
talents = {row["ID"]: row for row in csv.DictReader(engine.splitlines()) if row["类别"] == "天赋"}
for row in load("talent_effects"):
    key = row["talent_id"]
    native = talents[key]
    bound = native["已启用"].startswith("是")
    add("天赋", key, row["name"], native["已绑定行动"] if bound else "候选："+" / ".join(row["action_ids"]), "是" if bound else "否",
        native["测试证据"] if bound else "未接入运行测试", "既有规则" if bound else "否",
        native["备注"], "" if bound else "缺已核实的实际行动或效果通道")
for row in load("decision_action_candidates"):
    key = row["choice_id"]
    mapped = key in school
    add("决策", key, row["label"], ("真实：" if mapped else "候选：")+" / ".join(row["planned_action_ids"]),
        "是" if mapped else "否", "DEC011 专项及因果测试" if mapped else "未完成", "否",
        row["followup"]["trigger"], "待正式审批" if mapped else "完整复合条件和后续结算仍需验证")
for row in load("history_action_candidates"):
    key = row["opportunity_id"]
    event = row["history_id"]
    gate = reviews["gate_patches"][key]
    gaps = [f'史实状态 {reviews["states"][event]["fact"]}']
    if gate["local_effective_date"] is None:
        gaps.append("当地生效日缺失")
    if gate["window_end"] is None:
        gaps.append("截止时间缺失")
    gaps.append(reviews["opportunities"][key]["eligibility_review"])
    add("历史机会", key, row["name"], "候选："+" / ".join(row["action_ids"]), "否", "未完成端到端", "否",
        row["existing_entry_hint"], "；".join(gaps))
assert len(rows) == 75 + 12 + 120 + 36 + 20
with (out / "数据模块接入状态.csv").open("w", encoding="utf-8-sig", newline="") as file:
    writer = csv.writer(file)
    writer.writerow(["类别","ID","名称","已入库","映射","已实现","测试状态","已启用","证据","阻塞"])
    writer.writerows(rows)
print("PASS 263 separate acceptance rows")

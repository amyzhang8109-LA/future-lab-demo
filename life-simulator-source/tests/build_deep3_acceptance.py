import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "data/v51-deep3-v1"
out = root / "acceptance"
def load(name, directory=data):
    return json.loads((directory / (name + ".json")).read_text())
old = load("achievements", root / "data/v51-content-v1")
summary = {
    "ACH031":"首次真实入职可能与 ACH007 职业新起点重复；区分首次与完整求职入职链。",
    "ACH035":"语言课程进步与 ACH001 持续学习可能共用收据；前者只看语言子类型。",
    "ACH037":"单项再培训成果与 ACH028 逆境再起有交集；后者必须再就业。",
    "ACH040":"实际调整与 ACH012 经营改进有交集；后者还须同一企业复盘与改善。",
    "ACH042":"照护分工与 ACH018 照护承诺有交集；分工需各方确认，不能只读照护行动。",
    "ACH044":"履行承诺与 ACH019 长期友谊可能共享证据；承诺单次发生不代表长期交往。",
    "ACH047":"与 ACH023 技术探索语义相近；需明确单次实验与跨实例探索是否互斥。",
    "ACH048":"与 ACH022 手工匠心接近；需明确单件作品与多件成果的层级。",
    "ACH050":"与 ACH027 经验传承接近；要求同一学员存在可核验的进展。"
}
with (out / "第三批接入状态.csv").open("w", newline="", encoding="utf-8-sig") as file:
    writer = csv.writer(file)
    writer.writerow(["类别","ID","标题","已入库","映射","实现","测试","正式启用","阻塞"])
    for row in load("npc_event_rules"):
        key = row["id"]
        mapped = key == "NPC_EVT001"
        writer.writerow(("NPC",key,row["title"],"是",row["source_evidence"],
            "真实迁居来源与候选判定" if mapped else "仅通用门控",
            "正向与拦截" if mapped else "正向阻塞、拦截已测","否",
            "待审批" if mapped else row["gate_description"]+"缺真实证据适配"))
    for row in load("causal_additions"):
        writer.writerow(("因果",row["id"],row["title"],"是",row["source_action"]+" → "+row["followup_action"],
            "仅通用门控","正向阻塞、拦截已测","否",row["required_outcome"]+"缺可执行来源"))
    for row in load("achievement_additions"):
        key = row["id"]
        links = [r["id"] for r in old if set(r["action_ids"]) & set(row["action_ids"])]
        writer.writerow(("成就",key,row["name"],"是","/".join(row["action_ids"]),
            "英语课程真实续费及进度证据" if key=="ACH035" else "候选",
            "证据与去重" if key=="ACH035" else "仅结构/引用","否",
            summary.get(key, "候选证据阈值待确认") + (" 共享行动："+"/".join(links) if links else "")))
rows=load("第三批向量与证据",out)["rows"]
with (out / "120项向量.csv").open("w", newline="", encoding="utf-8-sig") as file:
    writer = csv.DictWriter(file, fieldnames=("rule","case","result","status","scope"))
    writer.writeheader()
    writer.writerows(rows)

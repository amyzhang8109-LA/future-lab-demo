"""Validate and embed the third core without promoting draft records."""
from collections import Counter
from datetime import date
from pathlib import Path
import json

HISTORIC_OWNERS = {
    "DEC001": "高考及知青专用流程",
    "DEC002": "原迁移流程",
    "DEC003": "原住房购买流程",
    "DEC004": "原职业与安置流程",
    "DEC007": "原职业及裁员流程",
    "DEC009": "原退休流程",
    "DEC012": "原迁移及家庭流程",
}

def compile_decisions(data, history, talents):
    rows = json.loads((Path(data) / "decision-v1/decision_events.json").read_text())
    if [row["id"] for row in rows] != [f"DEC{i:03}" for i in range(1, 13)]:
        raise ValueError("Expected the twelve V1 decision IDs")
    approvals = json.loads((Path(data) / "decision-v1/approvals.json").read_text())
    if not isinstance(approvals, dict) or approvals.keys() - {row["id"] for row in rows}:
        raise ValueError("Unknown signed decision approval")
    ids = Counter(choice["followup"]["id"] for row in rows for choice in row["choices"])
    if len(ids) != 36 or any(count != 1 for count in ids.values()):
        raise ValueError("Expected 36 unique follow-up IDs")
    for row in rows:
        ref = row["history_id"]
        if ref is not None and ref not in history:
            raise ValueError(f"Unknown history link: {ref}")
        if not all(talent in talents for talent in row["talent_ids"]):
            raise ValueError(f"Unknown talent link: {row['id']}")
        if row["execution_enabled"] is not False or row["approval"] != "draft":
            raise ValueError("V1 source is draft-only; review separately before activation")
        age = row["age_range"]
        if len(age) != 2 or not all(type(value) is int for value in age) or not 0 <= age[0] <= age[1]:
            raise ValueError(f"Invalid age window: {row['id']}")
        for index, choice in enumerate(row["choices"], 1):
            if choice["id"] != f"{row['id']}_{index}" or choice["engine_action_ref"] is not None:
                raise ValueError(f"Invalid source choice: {choice['id']}")
            years = choice["followup"]["after_years"]
            if len(years) != 2 or not all(type(value) is int for value in years) or not 1 <= years[0] <= years[1]:
                raise ValueError(f"Invalid follow-up window: {choice['id']}")
        if len(row["choices"]) != 3:
            raise ValueError("Expected exactly three choices per event")
        row["legacy_owner"] = HISTORIC_OWNERS.get(row["id"])
        approval = approvals.get(row["id"])
        if approval is not None:
            if row["legacy_owner"]:
                raise ValueError(f"Native flow still owns decision {row['id']}")
            if not isinstance(approval, dict) or not all(
                isinstance(approval.get(key), str) and approval[key].strip()
                for key in ("reviewer", "date", "basis", "context_ref")
            ):
                raise ValueError(f"Incomplete review for {row['id']}")
            if date.fromisoformat(approval["date"]).isoformat() != approval["date"]:
                raise ValueError(f"Invalid review date for {row['id']}")
            row.update(approval="approved", execution_enabled=True, context_ref=approval["context_ref"])
    return rows

"""Compile design inventory without turning candidate text into game permissions."""
import json


def compile_module(directory, talents, decisions, history, rules):
    def read(name):
        return json.loads((directory / (name + ".json")).read_text(encoding="utf-8"))

    names = ("actions", "paths", "talent_effects", "decision_action_candidates", "history_action_candidates")
    result = {name: read(name) for name in names}

    def identities(rows, field, expected):
        actual = [row[field] for row in rows]
        if len(actual) != len(expected) or set(actual) != set(expected):
            raise ValueError(f"Invalid or duplicate module IDs: {field}")
        if any(row["enabled"] is not False for row in rows):
            raise ValueError(f"Candidate rows must remain disabled: {field}")

    actions = {f"ACT{i:03}" for i in range(1, 76)}
    paths = {f"PATH-{i:02}" for i in range(1, 13)}
    identities(result["actions"], "id", actions)
    identities(result["paths"], "id", paths)
    identities(result["talent_effects"], "talent_id", {row["id"] for row in talents})
    choices = {choice["id"]: (row["id"], row["history_id"]) for row in decisions for choice in row["choices"]}
    identities(result["decision_action_candidates"], "choice_id", choices)
    history_ids = [row["opportunity_id"] for row in result["history_action_candidates"]]
    if len(history_ids) != 20 or not set(history_ids) <= history.keys():
        raise ValueError("Expected twenty existing historical opportunity IDs")
    identities(result["history_action_candidates"], "opportunity_id", set(history_ids))
    if read("original_draw_rules") != rules:
        raise ValueError("Original draw rules differ from current authoritative rules")
    for row in result["actions"]:
        if row["handler_ref"] is not None:
            raise ValueError(f"Unreviewed executable handler: {row['id']}")
    for row in result["paths"]:
        for stage in row["stages"]:
            if not set(stage["action_ids"]) <= actions:
                raise ValueError(f"Unknown stage action: {row['id']}")
    for row in result["talent_effects"]:
        if not set(row["action_ids"]) <= actions or not set(row["path_ids"]) <= paths:
            raise ValueError(f"Unknown talent link: {row['talent_id']}")
    for row in result["decision_action_candidates"]:
        if (row["decision_id"], row["history_id"]) != choices[row["choice_id"]] or not set(row["planned_action_ids"]) <= actions:
            raise ValueError(f"Unknown decision link: {row['choice_id']}")
    for row in result["history_action_candidates"]:
        if history[row["opportunity_id"]]["event_id"] != row["history_id"] or not set(row["action_ids"]) <= actions:
            raise ValueError(f"Unknown history link: {row['opportunity_id']}")
    return result

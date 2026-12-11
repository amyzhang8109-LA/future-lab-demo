"""Validate the draft-only content pack against current authoritative identifiers."""
import json


def compile_content(directory, module, decisions, opportunities, talents, history):
    names = ("history_environment_opportunities", "causal_rules", "achievements", "decision_additions")
    content = {name: json.loads((directory / (name + ".json")).read_text()) for name in names}
    actions = {item["id"] for item in module["actions"]}
    paths = {item["id"] for item in module["paths"]}
    prior = {item["id"] for item in decisions}
    old_choices = {row["choice_id"]: row["action_id"] for row in module["decision_action_candidates"]}
    prioritized = {row["opportunity_id"] for row in module["history_action_candidates"]}

    def require(condition, message):
        if not condition:
            raise ValueError(message)

    def draft_ids(rows, field, expected):
        keys = [row[field] for row in rows]
        require(len(keys) == len(expected) and set(keys) == expected, f"Unexpected or repeated {field}")
        require(all(row["enabled"] is False for row in rows), f"Only draft {field} accepted")

    added = content["decision_additions"]
    expected_decisions = {f"DEC{i:03}" for i in range(13, 33)}
    require(not prior & expected_decisions, "Decision ID collides with current runtime")
    draft_ids(added, "id", expected_decisions)
    choices = dict(old_choices)
    for row in added:
        key = row["id"]
        require(row["history_id"] is None or row["history_id"] in history, f"Unknown history: {key}")
        require(type(row["age_min"]) is int and type(row["age_max"]) is int and
                0 <= row["age_min"] <= row["age_max"], f"Invalid age window: {key}")
        draft_ids(row["choices"], "choice_id", {f"{key}_{i}" for i in range(1, 4)})
        for choice in row["choices"]:
            require(choice["action_id"] in actions and set(choice["talent_candidates"]) <= talents,
                    f"Unknown action or talent: {choice['choice_id']}")
            choices[choice["choice_id"]] = choice["action_id"]
    rules = content["causal_rules"]
    draft_ids(rules, "id", {f"CAUSE{i:03}" for i in range(1, 97)})
    require({row["source_choice"] for row in rules} == choices.keys(), "Coverage mismatch in cause choices")
    for row in rules:
        window = row["window_years"]
        require(choices[row["source_choice"]] == row["source_action"] and len(window) == 2
                and all(type(v) is int for v in window) and 0 <= window[0] <= window[1], f"Invalid cause: {row['id']}")
    awards = content["achievements"]
    draft_ids(awards, "id", {f"ACH{i:03}" for i in range(1, 31)})
    for row in awards:
        require(set(row["action_ids"]) <= actions and row["score_delta"] is None and
                row["threshold_status"] == "proposed", f"Invalid achievement candidate: {row['id']}")
    environments = content["history_environment_opportunities"]
    draft_ids(environments, "opportunity_id", prioritized)
    for row in environments:
        key = row["opportunity_id"]
        require(opportunities[key]["event_id"] == row["history_id"] and set(row["action_ids"]) <= actions and
                set(row["talent_candidates"]) <= talents and set(row["path_candidates"]) <= paths and
                row["effective_start"] is None and row["effective_end"] is None, f"Invalid draft environment: {key}")
    return content

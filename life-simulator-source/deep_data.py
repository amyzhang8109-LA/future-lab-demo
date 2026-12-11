"""Validate incremental replacements and separate them from executable approvals."""
import json


def compile_deep(directory, content, module, original_decisions, talent_ids):
    def read(name):
        return json.loads((directory / (name + ".json")).read_text())

    patches, additions, vectors = (read(name) for name in ("causal_patches", "decision_additions", "test_vectors"))
    old = {row["id"]: row for row in content["causal_rules"]}
    actions = {row["id"] for row in module["actions"]}
    occupied = {row["id"] for row in original_decisions + content["decision_additions"]}
    def require(condition, where):
        if not condition:
            raise ValueError(f"Invalid deep data: {where}")
    patch_ids = {row["id"] for row in patches}
    replacements = {row["replaces_candidate"] for row in patches}
    require(len(patches) == len(patch_ids) == len(replacements) == 18, "replacement count")
    for row in patches:
        replacement = old.get(row["replaces_candidate"])
        years = row["window_years"]
        require(replacement and row["id"] == "DEEP_" + replacement["id"] and
                row["source_choice"] == replacement["source_choice"] and row["source_action"] == replacement["source_action"]
                and row["followup_action"] in actions and row["enabled"] is False and len(years) == 2 and
                all(type(value) is int for value in years) and 0 <= years[0] <= years[1], row["id"])
    expected_decisions = {f"DEC{i:03}" for i in range(33, 39)}
    require(len(additions) == 6 and {row["id"] for row in additions} == expected_decisions and
            not expected_decisions & occupied, "decision IDs")
    for row in additions:
        require(row["enabled"] is False and len(row["choices"]) == 3 and
                {choice["choice_id"] for choice in row["choices"]} == {f'{row["id"]}_{i}' for i in range(1, 4)}, row["id"])
        for choice in row["choices"]:
            require(choice["enabled"] is False and choice["action_id"] in actions and
                    set(choice["talent_candidates"]) <= talent_ids, choice["choice_id"])
    cases = {"valid", "missing_source_evidence", "expired_or_entity_invalid", "duplicate"}
    require(len(vectors) == 72 and {(row["rule_id"], row["case"]) for row in vectors} ==
            {(key, case) for key in patch_ids for case in cases}, "vectors")
    return {"patches": patches, "decisions": additions, "vectors": vectors}

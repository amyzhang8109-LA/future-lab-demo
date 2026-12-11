"""Validate draft wave-three references without turning design text into authority."""
import json


def compile_deep3(directory, deep, content, module):
    def read(name):
        return json.loads((directory / (name + ".json")).read_text(encoding="utf-8"))

    def require(condition, label):
        if not condition:
            raise ValueError(f"Invalid third batch: {label}")

    def check(rows, ids, label):
        require(len(rows) == len(ids) and {row["id"] for row in rows} == ids and
                all(row["enabled"] is False for row in rows), label)

    npc, causal, awards, vectors = (read(name) for name in (
        "npc_event_rules", "causal_additions", "achievement_additions", "test_vectors"))
    check(npc, {f"NPC_EVT{i:03}" for i in range(1, 13)}, "NPC rules")
    check(causal, {f"CAUSE{i:03}" for i in range(97, 115)}, "causal additions")
    check(awards, {f"ACH{i:03}" for i in range(31, 51)}, "achievement additions")
    actions = {row["id"] for row in module["actions"]}
    choices = {choice["choice_id"]: choice["action_id"] for row in deep["decisions"] for choice in row["choices"]}
    require({row["source_choice"] for row in causal} == choices.keys(), "choice coverage")
    review = {}
    for row in npc:
        require(row["action_id"] in actions and set(row["required_entity_binding"]) ==
                {"npc_id", "source_event_id", "relationship_id"}, row["id"])
    for row in causal:
        window = row["window_years"]
        require(choices[row["source_choice"]] == row["source_action"] and row["followup_action"] in actions and
                len(window) == 2 and all(type(year) is int for year in window) and
                0 <= window[0] <= window[1], row["id"])
    for row in awards:
        require(set(row["action_ids"]) <= actions and row["score_delta"] is None and
                row["threshold_status"] == "proposed", row["id"])
        review[row["id"]] = [
            other["id"] for other in content["achievements"]
            if set(row["action_ids"]) & set(other["action_ids"])
        ]
    expected = {(row["id"], case) for row in npc + causal
                for case in ("valid", "missing_evidence", "expired_or_invalid_entity", "duplicate")}
    require(len(vectors) == len(expected) == 120 and {(row["rule_id"], row["case"]) for row in vectors} == expected
            and all(row["expected"] == ("candidate_only" if row["case"] == "valid" else "deny")
                    for row in vectors), "test vectors")
    return {"npc": npc, "causal": causal, "awards": awards, "vectors": vectors, "overlap": review}

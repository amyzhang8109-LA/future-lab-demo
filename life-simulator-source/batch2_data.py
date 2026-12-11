"""Validate and compile the second delivery without modifying the first batch."""
from collections import Counter
from datetime import date
from urllib.parse import urlsplit
import unicodedata


def indexed(rows, key):
    records = {row[key]: row for row in rows}
    if len(records) != len(rows):
        raise ValueError(f"Duplicate {key}")
    return records


def guard(condition, message):
    if not condition:
        raise ValueError(message)


def read_batch2(load, database, original):
    def read(name):
        return load("batch2/" + name)

    added = read("history_events_additions")
    candidates = indexed(original + added, "id")
    guard(len(original) == 180 and len(added) == 346 and len(candidates) == 526,
          "Unexpected historical database size")
    guard(Counter(row["scope"] for row in candidates.values()) == {"CN": 300, "WORLD": 226},
          "Unexpected geographic division")
    for key, row in candidates.items():
        guard(key.startswith(f'{row["scope"]}_{row["year"]}_') and row["verification_status"] == "candidate"
              and row["game_design"]["execution_enabled"] is False, f"Invalid candidate {key}")
    years = {str(y): [] for y in range(1950, 2027)}
    for key, row in candidates.items():
        years[str(row["year"])].append(key)
    guard(read("history_year_index") == years, "The supplied year index disagrees with the merged data")
    evidence = indexed(read("history_evidence_patches"), "event_id")
    for key, patch in evidence.items():
        guard(key in candidates and patch["execution_enabled"] is False
              and patch["verification_status"] == "source_matched_pending_review"
              and urlsplit(patch["evidence_url"]).scheme == "https"
              and bool(urlsplit(patch["evidence_url"]).netloc), f"Invalid evidence for {key}")
        date(candidates[key]["year"], patch["month"], patch["day"])

    rules = indexed(read("opportunity_rules"), "id")
    stories = indexed(read("talent_awakening_stories"), "talent_id")
    career = indexed(read("talent_career_links"), "talent_id")
    social = indexed(read("talent_social_links"), "talent_id")
    mapping = read("engine_mapping")
    talents = indexed(database["talents"], "id")
    templates = indexed(database["awakening"], "id")
    guard(len(rules) == 15 and set(mapping["opportunities"]) == set(rules), "Opportunity mapping mismatch")
    guard(len(stories) == 50 and len(indexed(list(stories.values()), "id")) == 50, "Story count mismatch")
    guard(set(talents) == set(career) == set(social), "Career or social links do not cover the talent IDs")
    for key, row in rules.items():
        guard(row["event_id"] in candidates and all(t in talents for t in row["talent_ids"])
              and row["execution_enabled"] is False and row["requires_verified_event"] is True
              and row["requires_engine_mapping"] is True and row["numeric_effect"] is None
              and row["once_key"] == "life_id+opportunity_id"
              and all(choice["action_ref"] is None for choice in row["choices"]), f"Invalid opportunity {key}")
    for key, row in stories.items():
        original_template = templates.get(row["awakening_ref"], {})
        guard(key in talents and original_template.get("talent_id") == key
              and row["condition"] == original_template.get("condition")
              and row["once_per_life"] is True and row["reward"] == "activate_existing_talent_only"
              and row["execution_enabled"] is False, f"Story condition drift for {key}")
    for key, row in career.items():
        guard(row["enabled"] is False and row["requires_existing_qualification"] is True
              and row["activity_tag"] == talents[key]["activity_tag"]
              and row["effect"] == "opportunity_weight_only"
              and all(tag in mapping["career"] for tag in row["career_tags"]), f"Invalid career link {key}")
    for key, row in social.items():
        guard(row["enabled"] is False and row["requires_actual_encounter"] is True
              and row["requires_npc_consent"] is True and row["automatic_trust_bonus"] == 0
              and row["activity_tag"] == talents[key]["activity_tag"]
              and all(role in mapping["social"] for role in row["npc_roles"]), f"Invalid social link {key}")

    aliases = {}
    for group in mapping["aliases"]:
        guard(all(key in candidates for key in group)
              and len({candidates[key]["year"] for key in group}) == 1, "Invalid confirmed display cluster")
        aliases.update({key: group[0] for key in group})
    exact_titles = {}
    for key, row in candidates.items():
        normalized = "".join(ch for ch in unicodedata.normalize("NFKC", row["title"]).casefold() if ch.isalnum())
        exact_titles.setdefault((row["year"], normalized), []).append(key)
    for keys in exact_titles.values():
        if len(keys) > 1:
            guard(len({aliases[key] for key in keys if key in aliases}) <= 1, "Conflicting duplicate clusters")
            canonical = next((aliases[key] for key in keys if key in aliases), keys[0])
            aliases.update({key: canonical for key in keys})
    return {"events": candidates, "index": years, "evidence": evidence, "opportunities": rules,
            "stories": stories, "career": career, "social": social, "mapping": mapping, "aliases": aliases,
            "names": {key: row["name"] for key, row in talents.items()}}

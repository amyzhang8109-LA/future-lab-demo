"""Validate fourth-batch overlays without rewriting any candidate or source."""
import csv
import re
from collections import Counter
from datetime import date

from batch2_data import guard, indexed
from batch3_data import evidence_link, reviewer

CORE = set("""historical_fact_approved event_occurred local_effective_date_known_and_reached
opportunity_window_confirmed_open existing_engine_action_mapped existing_engine_eligibility actual_region_access""".split())
DOMAIN = set("""job_or_relevant_service_available employment_or_service_eligibility occupation_or_affected_status_match
admission_or_training_eligibility education_provider_available study_resources_available technology_locally_available
equipment_or_learning_resources lawful_access business_or_activity_legal market_or_service_available required_resources_available
household_or_person_policy_applicable local_service_available documented_eligibility financial_service_available
transaction_or_consultation_eligibility funds_if_transaction activity_available age_and_participation_eligibility
npc_consent_if_interaction route_operational travel_access recruitment_window_open housing_policy_applicable
housing_service_available budget_if_transaction""".split())

SUPPORTED_PREDICATES = {
    "study_resources_available": "study",
    "funds_if_transaction": "eligibility",
    "budget_if_transaction": "eligibility",
    "occupation_or_affected_status_match": "eligibility",
    "recruitment_window_open": "window",
}

def compile_batch4(load, data_dir, audit, live):
    def read(name):
        return load("batch4/"+name)
    ledger = indexed(read("history_review_ledger"),"event_id")
    gates = indexed(read("opportunity_gate_patches"),"opportunity_id")
    evidence = indexed(read("history_evidence_patches_v4"),"event_id")
    clusters = read("history_related_clusters")
    vectors = indexed(read("integration_test_vectors"),"id")
    balance = read("balance_reference_results")
    if balance["trials"] != 100000 or sum(balance["rarity_counts"].values()) != 6*balance["trials"]:
        raise ValueError("Invalid reference balance sample")
    guard(len(ledger)==527 and set(ledger)==set(audit["events"]) and len(evidence)==8, "Invalid audit coverage")
    guard(len(gates)==109 and set(gates)==set(audit["opportunities"]), "Invalid gate coverage")
    guard(set(vectors)=={f"V4-{i:02d}" for i in range(1,16)}, "Invalid test coverage")
    counts = Counter()
    seen = set()
    for cluster in clusters:
        ids=cluster["event_ids"]
        key=frozenset(ids)
        guard(len(ids)>=2 and len(ids)==len(key) and key<=set(ledger) and key not in seen
              and cluster["decision"]=="review_related_not_merge" and cluster["suppress_duplicate_reward"] is True,
              "Invalid related-event link")
        counts.update(ids)
        seen.add(key)
    guard(len(seen)==4, "Unexpected related-event coverage")
    for key,row in evidence.items():
        value=row["milestone_date"]
        guard(key in ledger and re.fullmatch(r"\d{4}(?:-\d{2}){0,2}",value)
              and int(value[:4])==ledger[key]["year"] and row["execution_enabled"] is False
              and row["verification_status"]=="source_matched_pending_review" and evidence_link(row["evidence_url"])
              and bool(row["date_semantics"]), f"Invalid milestone {key}")
        date.fromisoformat(value+"-01"*(3-len(value.split("-"))))
    with (data_dir/"batch4"/"历史审核总表.csv").open(encoding="utf-8-sig",newline="") as stream:
        rows=indexed(list(csv.DictReader(stream)),"event_id")
    guard(set(rows)==set(ledger), "Ledger CSV coverage mismatch")
    matched = set(evidence)|set(audit["evidence"])|{key for key,row in audit["events"].items()
                if row["verification_status"]=="source_matched_pending_review"}
    for key,row in ledger.items():
        event=audit["events"][key]
        guard(row["year"]==event["year"] and row["title"]==event["title"]
              and row["source_status"]==("source_matched_pending_review" if key in matched else "pending")
              and row["related_cluster_count"]==counts[key] and row["execution_enabled"] is False
              and row["region_status"]==row["impact_end_status"]=="pending"
              and rows[key]=={k:str(v) for k,v in row.items()}, f"Invalid ledger entry {key}")
        state=audit["states"][key]
        if key in matched and state["fact"]=="candidate":
            state["fact"]="source_matched"
        state.update(region="pending",policy="pending",window="pending")
    for key,row in gates.items():
        rule=audit["opportunities"][key]
        required=set(row["required_gates"])
        guard(row["event_id"]==rule["event_id"] and row["earliest_year"]==ledger[row["event_id"]]["year"]
              and CORE<=required<=CORE|DOMAIN and len(required)==len(row["required_gates"])
              and row["local_effective_date"] is None and row["window_end"] is None
              and row["window_status"]=="unresolved" and row["region_candidates_status"]=="design_hint_not_authoritative"
              and row["eligibility_review"]==rule["eligibility_review"] and row["talent_required"] is False
              and row["unknown_policy"]=="deny" and row["execution_enabled"] is False
              and row["settlement"]=="existing_engine_only" and row["once_key"]==rule["once_key"]
              and [item["label"] for item in row["choice_mapping"]]==[item["label"] for item in rule["choices"]]
              and all(choice["action_ref"] is None and choice["mode"]=="requires_review" for choice in row["choice_mapping"]),
              f"Invalid gate patch {key}")
    scope_reviews=read("scope_reviews")
    guard(isinstance(scope_reviews,dict) and set(scope_reviews)<=set(ledger), "Invalid scope review record ID")
    for key,fields in scope_reviews.items():
        guard(isinstance(fields,dict) and set(fields)<={"region","policy","window"}, f"Invalid scope field {key}")
        for field,review in fields.items():
            guard(reviewer(review) and bool(review.get("basis","").strip())
                  and type(review.get("approved")) is bool, f"Invalid {field} review {key}")
            audit["states"][key][field]="human_reviewed" if review["approved"] else "review_rejected"
    cluster_reviews=read("cluster_reviews")
    valid_clusters={"|".join(sorted(cluster["event_ids"])) for cluster in clusters}
    guard(isinstance(cluster_reviews,dict) and set(cluster_reviews)<=valid_clusters,"Unknown cluster review")
    connected={}
    for group,review in cluster_reviews.items():
        guard(reviewer(review) and bool(review.get("basis","").strip())
              and review.get("decision") in ("distinct","shared_claim"),f"Invalid cluster review {group}")
        if review["decision"]=="shared_claim":
            ids=set(group.split("|"))
            all_ids=ids.union(*(connected.get(key,set()) for key in ids))
            connected.update({key:all_ids for key in all_ids})
    live_events={gates[rule["id"]]["event_id"] for rule in live["rules"]}
    for cluster in clusters:
        members=set(cluster["event_ids"])
        guard(len(members & live_events)<=1 or "|".join(sorted(members)) in cluster_reviews,
              "Related opportunities require independent cluster review before both execute")
    approvals=load("batch3/approvals")
    # The source record and the attested gate are independently auditable.
    for rule in live["rules"]:
        key=rule["id"]
        patch=gates[key]
        approved=approvals["rules"][key]
        guard(all(audit["states"][patch["event_id"]][scope]=="human_reviewed"
                  for scope in ("region","policy","window")), f"Scope, policy and window require independent approvals ({key})")
        guard(set(rule["choices"])=={item["label"] for item in patch["choice_mapping"]},
              f"All choices require a native mapping ({key})")
        attest=approved.get("gate_reviews",{})
        extra=set(patch["required_gates"])-CORE
        guard(set(attest)==extra, f"Domain gates have not been reviewed ({key})")
        for name,review in attest.items():
            guard(reviewer(review) and bool(review.get("basis","").strip())
                  and (review.get("predicate") == "not_applicable" or
                       review.get("predicate") == SUPPORTED_PREDICATES.get(name, "__unmapped__")),
                  f"Invalid gate review {name} ({key})")
        guard(any(action!="dismiss" for action in rule["choices"].values()),"No material action mapped")
        event_id=patch["event_id"]
        if event_id in connected:
            rule["claim_key"]="cluster:"+min(connected[event_id])
            rule["prior_claim_keys"]=["OP_"+member for member in sorted(connected[event_id])]
        rule.update(approved_fact=True,required_gates=patch["required_gates"],gate_reviews=attest,earliest_year=patch["earliest_year"])

    audit.update(ledger=ledger,gate_patches=gates,evidence_v4=evidence,related_clusters=clusters,balance_reference=balance,scope_reviews=scope_reviews,cluster_reviews=cluster_reviews)

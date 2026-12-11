"""Join candidate data and build an independent reviewed execution manifest."""
import csv
import ast
import re
from collections import defaultdict
from datetime import date
from urllib.parse import urlsplit
from batch2_data import indexed, guard

# Native references are starting points for human review, not executable bindings.
DOMAINS = {
    "education": ("s_gaokao / lifeActionCheck / interestClassesFor", "实际招生、培训资格及本地资源"),
    "employment": ("careerRolesForNature / annualEvents", "岗位、用工资格、当地招聘与迁移成本"),
    "technology": ("年度学习 / interestClassesFor", "当地技术、机构、设备和培训可用性"),
    "business": ("创业 / 资产账单", "经营资质、地区、实际启动资金和平台"),
    "family": ("家庭 / 住房 / 退休现有规则", "具体家庭成员、适用制度、地域和预算"),
    "social": ("contactCatchUp / yearlyContactTypes", "活动窗口、当地资源、NPC意愿"),
    "finance": ("crossroadsMarketAllowed / enterStockFlow", "实际市场、开户、产品资格和可支配资金"),
}
FACT_REFERENCES = {
    "CN_1958_02":"EMP-1958-001", "CN_1966_01":"EDU-1966-001",
    "CN_1986_01":"EDU-1986-001", "CN_1980_04":"EMP-1980-001",
    "CN_1997_02":"EMP-1997-001", "CN_2005_03":"FIN-2005-001",
    "CN_2023_03":"TEC-2022-001",
}
KINDS = {"H1":"background", "H2":"environment", "H3":"opportunity", "H4":"turning"}

def iso(value):
    if not isinstance(value,str):
        raise ValueError("An exact ISO date is required")
    parsed = date.fromisoformat(value)
    guard(parsed.isoformat() == value, "Date must use YYYY-MM-DD")
    return parsed

def reviewer(value):
    return isinstance(value, dict) and bool(value.get("reviewer", "").strip()) and bool(iso(value.get("date")))

def evidence_link(url):
    parts = urlsplit(url)
    return parts.scheme == "https" and bool(parts.netloc)

def compile_batch3(load, data_dir, audit):
    def read(name):
        return load("batch3/" + name)
    added = read("history_events_2026_additions")
    events = indexed([*audit["events"].values(), *added], "id")
    guard(len(added)==1 and len(events)==527, "Invalid third batch event count")
    sources = audit["sources"]
    for row in added:
        guard(row["id"].startswith("WORLD_2026_") and row["year"]==2026 and row["date_precision"]=="day"
              and row["verification_status"]=="source_matched_pending_review"
              and row["game_design"]["execution_enabled"] is False and evidence_link(row["source_note"]),
              "2026 source or gate invalid")
        date(row["year"],row["month"],row["day"])
        for key in row["source_ids"]:
            guard(key not in sources, "Repeated source ID")
            sources[key] = {"id":key,"url":row["source_note"],"title":"FIFA 官方赛事赛程与结果"}
    index = {str(i):[] for i in range(1950,2027)}
    for key,r in events.items():
        index[str(r["year"])].append(key)
    guard(index == read("history_year_index"), "Third batch year index mismatch")

    patches = read("history_evidence_patches_additions")
    evidence = indexed([*audit["evidence"].values(), *patches], "event_id")
    guard(len(patches)==6 and len(evidence)==11, "Unexpected evidence count")
    for patch in patches:
        event = events[patch["event_id"]]
        date(event["year"],patch["month"],patch["day"])
        guard(evidence_link(patch["evidence_url"]) and patch["execution_enabled"] is False
              and patch["verification_status"]=="source_matched_pending_review" and patch.get("date_semantics"),
              "Evidence patch must be pending and preserve original date")

    mapped = audit["mapping"]["opportunities"]
    extra = read("opportunity_rules_additions")
    rules = indexed([*audit["opportunities"].values(), *extra], "id")
    guard(len(extra)==94 and len(rules)==109, "Opportunity count mismatch")
    for r in extra:
        event = events[r["event_id"]]
        guard(r["impact_start"]==event["year"] and r["impact_end"] is None
              and r["unknown_gate_policy"]=="deny" and r["outcome_policy"]=="existing_engine_only"
              and r["impact_end_status"]=="requires_review", "Unchecked opportunity window")
        action, missing = DOMAINS[r["domain"]]
        facts = [FACT_REFERENCES[r["event_id"]]] if r["event_id"] in FACT_REFERENCES else []
        mapped[r["id"]] = {"facts":facts, "action":action, "checks":[], "missing":[missing, "核验原资格与四日期；绑定现有行动"]}
    by_event = defaultdict(list)
    for key,r in rules.items():
        guard(r["event_id"] in events and key=="OP_"+r["event_id"] and r["execution_enabled"] is False
              and r["requires_verified_event"] is True and r["requires_engine_mapping"] is True
              and r["numeric_effect"] is None and r["once_key"]=="life_id+opportunity_id"
              and len(r["choices"])>0 and all(c["action_ref"] is None for c in r["choices"])
              and all(t in audit["names"] for t in r["talent_ids"]), f"Invalid opportunity {key}")
        by_event[r["event_id"]].append(key)

    design = indexed(read("history_design_review"),"event_id")
    guard(set(design)==set(events), "Design review coverage mismatch")
    with (data_dir/"batch3"/"历史审核进度.csv").open(encoding="utf-8-sig",newline="") as stream:
        rows = indexed(list(csv.DictReader(stream)),"event_id")
    guard(set(rows)==set(design), "CSV review coverage mismatch")
    approvals = read("approvals")
    guard(set(approvals)=={"history","rules"} and set(approvals["history"])<=set(events)
          and set(approvals["rules"])<=set(rules), "Approval manifest references unknown records")
    source_code=(data_dir.parent/"life.html").read_text(encoding="utf-8")
    fact_body=source_code.split("var FACT_DB = [",1)[1].split("\n];",1)[0]
    fact_ids=set(re.findall(r'id:"([^"]+)"',fact_body))
    guard(all(set(value["facts"])<=fact_ids for value in mapped.values()),"Unknown fact mapping")
    states, live = {}, {"history":[], "rules":[]}
    matched_later = {row["event_id"] for row in load("batch4/history_evidence_patches_v4")}
    for key,r in design.items():
        event = events[key]
        csv_row = rows[key]
        guard(r["year"]==event["year"] and r["title"]==event["title"] and r["opportunity_ids"]==by_event[key]
              and r["review_status"]=="design_triage_only" and r["execution_enabled"] is False
              and r["proposed_importance"] in KINDS, f"Unvalidated design record {key}")
        for field,value in r.items():
            actual = ast.literal_eval(csv_row[field]) if field=="opportunity_ids" else csv_row[field]
            guard(actual== (value if isinstance(value,list) else str(value)), f"CSV drift {key} {field}")
        src_match = key in evidence or key in matched_later or event["verification_status"]=="source_matched_pending_review"
        approval = approvals["history"].get(key)
        stage = "source_matched" if src_match else "candidate"
        if approval is not None:
            guard(src_match and reviewer(approval) and type(approval["allow_display"]) is bool, f"Invalid fact approval {key}")
            stage = "display_allowed" if approval["allow_display"] else "human_reviewed"
        states[key] = {"fact":stage, "rule":"pending" if by_event[key] else "not_applicable"}
        if stage=="display_allowed":
            event_date=iso(approval["event_date"])
            guard(event_date.year==event["year"],"Approved date differs from candidate year")
            live["history"].append({"id":key,"date":approval["event_date"],"title":approval.get("display_title",event["title"]),
                                    "summary":approval.get("display_summary",event["historical_fact"]),"kind": "background" if r["handling"]=="neutral_no_rewards"
                                    else KINDS[r["proposed_importance"]] if r["proposed_importance"] in ("H1","H2") else "environment"})
    for key,approval in approvals["rules"].items():
        rule = rules[key]
        hist = rule["event_id"]
        guard(reviewer(approval) and type(approval["allow_execute"]) is bool, f"Invalid rule reviewer {key}")
        states[hist]["rule"] = "human_reviewed"
        if not approval["allow_execute"]:
            continue
        guard(states[hist]["fact"]=="display_allowed" and design[hist]["handling"]!="neutral_no_rewards"
              and events[hist]["sensitive_treatment"]!="neutral_no_rewards", f"Display or sensitivity gate {key}")
        start=iso(approvals["history"][hist]["event_date"])
        implementation=iso(approval["policy_date"])
        until=iso(approval["end_date"])
        locations=approval.get("locations",{})
        guard(bool(locations) and all(place and max(start,implementation,iso(local))<=until
                                     for place,local in locations.items()), f"Incomplete dates {key}")
        facts=approval.get("facts",[])
        eligibility=approval.get("eligibility",{})
        guard(isinstance(facts,list) and bool(facts) and set(facts)<=fact_ids and eligibility.get("resource") in ("study","asset-record") and type(eligibility.get("min_age")) is int
              and type(eligibility.get("min_education")) is int and type(eligibility.get("min_cash")) in (int,float)
              and min(eligibility["min_age"],eligibility["min_education"],eligibility["min_cash"])>=0
              and type(eligibility.get("min_ability")) in (int,float) and eligibility["min_ability"]>=0
              and isinstance(eligibility.get("occupations"),list) and bool(eligibility["occupations"])
              and all(isinstance(item,str) and item.strip() for item in eligibility["occupations"]),f"Incomplete qualifications {key}")
        options = approval.get("choice_refs",{})
        guard(bool(options) and all(label in [c["label"] for c in rule["choices"]]
              and action in ("study-options","asset-overview","dismiss") for label,action in options.items()), f"Unmapped native choice {key}")
        states[hist]["rule"] = "execution_allowed"
        live["rules"].append({"id":key,"title":rule["title"],"facts":facts,"event_date":start.isoformat(),
                              "policy_date":implementation.isoformat(),"end_date":until.isoformat(),"locations":locations,
                              "eligibility":eligibility,"choices":options,"talents":rule["talent_ids"],
                              "kind":"turning" if rule["importance"]=="H4" else "opportunity"})
    audit.update(events=events,index=index,evidence=evidence,opportunities=rules,design=design,states=states)
    return live

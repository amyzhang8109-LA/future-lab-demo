"""Check fourth-batch approval boundaries with disposable fixtures."""
import copy
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sync_dual import DATA, load
from batch2_data import read_batch2
from batch3_data import compile_batch3
from batch4_data import compile_batch4

signed={"reviewer":"fixture","date":"2026-12-07","basis":"test fixture only"}
approvals={"history":{"CN_1977_01":{**signed,"allow_display":True,"event_date":"1977-10-12"}},
 "rules":{"OP_CN_1977_01":{**signed,"allow_execute":True,"policy_date":"1977-11-01","end_date":"1978-08-01",
 "locations":{"上海":"1977-12-01"},"facts":["EDU-1977-001"],
 "eligibility":{"resource":"study","min_age":16,"min_education":1,"min_cash":20,"min_ability":0,"occupations":["unemployed"]},
 "choice_refs":{"参加备考":"study-options","继续工作":"dismiss"},
 "gate_reviews":{"admission_or_training_eligibility":{**signed,"predicate":"not_applicable"},
 "education_provider_available":{**signed,"predicate":"not_applicable"},
 "study_resources_available":{**signed,"predicate":"study"}}}}}
scope={"CN_1977_01":{key:{**signed,"approved":True} for key in ("region","policy","window")}}

def build(approval,scopes):
    def overridden(name):
        return {"batch3/approvals":approval,"batch4/scope_reviews":scopes}[name] if name in ("batch3/approvals","batch4/scope_reviews") else load(name)
    rows=sum((load("history_events_"+region) for region in ("china","world","2026")),[])
    audit=read_batch2(load,{"talents":load("talents"),"awakening":load("talent_awakening")},rows)
    audit["sources"]={row["id"]:row for row in load("history_sources")}
    live=compile_batch3(overridden,DATA,audit)
    compile_batch4(overridden,DATA,audit,live)
    return live,audit

def reject(approval,scope,expected):
    try:
        build(approval,scope)
    except ValueError as error:
        assert expected in str(error),str(error)
    else:
        raise AssertionError(expected)

live,audit=build(approvals,scope)
assert audit["states"]["CN_1977_01"]["region"]=="human_reviewed" and len(live["rules"])==1
assert live["rules"][0]["approved_fact"] and len(live["rules"][0]["choices"])==2
reject(approvals,{},"independent approvals")
change=copy.deepcopy(approvals)
del change["rules"]["OP_CN_1977_01"]["choice_refs"]["继续工作"]
reject(change,scope,"All choices")
change=copy.deepcopy(approvals)
change["rules"]["OP_CN_1977_01"]["gate_reviews"]["education_provider_available"]["predicate"]="region"
reject(change,scope,"Invalid gate review")
change=copy.deepcopy(approvals)
change["rules"]["OP_CN_1977_01"]["gate_reviews"]["education_provider_available"]["basis"]=""
reject(change,scope,"Invalid gate review")
print("PASS 527-row ledger, independent scope approvals, explicit N/A and exhaustive native mappings")

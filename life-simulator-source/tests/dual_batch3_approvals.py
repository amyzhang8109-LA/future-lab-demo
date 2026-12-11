"""Exercise independent fact/rule review without changing the checked-in approvals."""
import copy
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sync_dual import DATA, load
from batch2_data import read_batch2
from batch3_data import compile_batch3

facts = {"CN_1977_01":{
    "reviewer":"fixture","date":"2026-12-07","allow_display":True,"event_date":"1977-10-12"
}}
rules = {"OP_CN_1977_01":{
    "reviewer":"fixture","date":"2026-12-07","allow_execute":True,"policy_date":"1977-11-01",
    "end_date":"1978-08-01","locations":{"上海":"1977-12-01"},"facts":["EDU-1977-001"],
    "eligibility":{"resource":"study","min_age":16,"min_education":1,"min_cash":20,
                   "min_ability":0,"occupations":["unemployed"]},
    "choice_refs":{"参加备考":"study-options"}
}}

def build(history,rules):
    candidates = sum((load("history_events_"+scope) for scope in ("china","world","2026")),[])
    audit = read_batch2(load,{"talents":load("talents"),"awakening":load("talent_awakening")},candidates)
    audit["sources"] = {row["id"]:row for row in load("history_sources")}

    def overridden(name):
        if name=="batch3/approvals":
            return {"history":history,"rules":rules}
        return load(name)

    return compile_batch3(overridden,DATA,audit),audit

def reject(history,rules,expected):
    try:
        build(history,rules)
    except ValueError as error:
        assert expected in str(error), str(error)
    else:
        raise AssertionError(f"Expected rejection: {expected}")

live,audit=build(facts,{})
assert len(live["history"])==1 and live["rules"]==[]
assert audit["states"]["CN_1977_01"]=={"fact":"display_allowed","rule":"pending"}
live,audit=build(facts,rules)
assert len(live["rules"])==1 and audit["states"]["CN_1977_01"]["rule"]=="execution_allowed"
reject({},rules,"Display or sensitivity gate")
reviewed={"CN_1977_01":{**facts["CN_1977_01"],"allow_display":False}}
assert build(reviewed,{})[1]["states"]["CN_1977_01"]["fact"]=="human_reviewed"
for key,value,label in [("end_date",None,"ISO date"),("facts",["UNKNOWN"],"Incomplete qualifications"),
                        ("choice_refs",{"参加备考":"unknown"},"Unmapped native choice")]:
    modified=copy.deepcopy(rules)
    modified["OP_CN_1977_01"][key]=value
    reject(facts,modified,label)
print("PASS independent approval stages, valid reviewed build, unknown dates/facts/actions rejected")

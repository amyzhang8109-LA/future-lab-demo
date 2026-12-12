"""Deterministic balance experiment, intentionally imports no game or historical database."""
import copy
import csv
import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
PARAMS=next((HERE.parents[1]/'design/V6-D03/release/P2-V1.0-RC').glob('24_*'))
def opportunity(score,line,capacity):
    if capacity<=0:return 'no_offer'
    return 'conditional_offer' if score>=line else 'alternative_route'

def payment(s,key,amount):
    if key in s['payments']:return
    assert 0<amount<=min(s['employer'],s['arrears'])
    s['employer']-=amount
    s['person']+=amount
    s['arrears']-=amount
    s['payments'].append(key)

def run(p):
    origin=dict(year=0,family=p['FAMILY-OPEN'],person=p['PERSON-OPEN'],employer=100,
                arrears=0,payments=[],job=None,credential=None)
    school=copy.deepcopy(origin)
    worker=copy.deepcopy(origin)
    rows=[]
    def record(name,condition,**facts):
        if not condition:raise AssertionError(name)
        rows.append(dict(scenario=name,**facts))
    threshold=p['EDU-NORMAL']
    offer=opportunity(threshold,threshold,p['EDU-CAP'])
    record('01 有效名额达线',offer=='conditional_offer',score=threshold,capacity=p['EDU-CAP'],decision=offer)
    decision=opportunity(100,threshold,0)
    record('02 无名额',decision=='no_offer',score=100,capacity=0,decision=decision)
    decision=opportunity(threshold-1,threshold,p['EDU-CAP'])
    options=['重新准备','申请符合资格的岗位'] if decision=='alternative_route' else []
    record('03 未达线',bool(options),score=threshold-1,options=options)
    job=opportunity(p['JOB-NORMAL'],p['JOB-NORMAL'],p['JOB-CAP'])
    record('04 非升学申请岗位',worker['credential'] is None and job=='conditional_offer',offer=job,credential=worker['credential'])
    before=worker['person']
    record('05 面试过线未报到',worker==origin,job=worker['job'],cash=before,due=worker['arrears'])
    worker['job']='reported'
    worker['arrears']+=p['WAGE-DUE']
    record('06 履约未付款',worker['person']==before and worker['arrears']>0,due=worker['arrears'],cash=before)
    consent='NO'
    if consent=='YES':
        worker['family']-=p['NPC-SUPPORT-MAX']
        worker['person']+=p['NPC-SUPPORT-MAX']
    record('07 拒绝资助',worker['family']==origin['family'] and worker['person']==before,consent=consent,family=worker['family'],cash=worker['person'])
    budgets={'工作+学习+照护':2*p['TIME-FULL']+p['TIME-CARE'],'工作+照护':p['TIME-FULL']+p['TIME-CARE'],'工作+照护+短实践':p['TIME-FULL']+p['TIME-CARE']+p['TIME-PRACTICE']}
    available=[k for k,cost in budgets.items() if cost<=p['TIME-TOTAL']]
    record('08 时间冲突','工作+学习+照护' not in available,cost=budgets,budget=p['TIME-TOTAL'],feasible=available)
    payment(worker,'first-period',12)
    worker['year']+=1
    after=copy.deepcopy(worker)
    payment(worker,'first-period',12)
    record('09 跨年重放',worker==after and worker['employer']+worker['person']==100+before,after=after)
    school['year']=p['STUDY-YEARS']
    record('10 同起点分支',school['payments']==[] and worker['year']==1 and origin['year']==0,school=school,worker=worker)
    # One deterministic score per possible number of correct answers, equal weight.
    scores=[100*i/p['EXAM-Q'] for i in range(p['EXAM-Q']+1)]
    hits={name:sum(score>=p[name] for score in scores) for name in ('EDU-NORMAL','EDU-COMP','JOB-NORMAL','JOB-SKILL')}
    return dict(cases=rows,denominator=len(scores),threshold_hits=hits,feasible=available,
                wage_minus_living=p['WAGE-DUE']-p['LIVING'])

def main():
    with PARAMS.open() as f:rows=list(csv.DictReader(f))
    assert len(rows)==len({r['fixtureId'] for r in rows})==17
    results={}
    for col in ('scenarioA_relaxed','scenarioB_baseline','scenarioC_stressed'):
        p={r['fixtureId'].removeprefix('QA-'):int(r[col]) for r in rows}
        result=run(p)
        assert result==run(p)
        results[col]=result
        print(col,'10/10 scenarios; replay identical;',result['threshold_hits'],'feasible',result['feasible'])
    (HERE/'logs/balance_records.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()

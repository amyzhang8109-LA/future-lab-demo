import json,csv,glob,pathlib
d=pathlib.Path('../audit/v6-d05-01-009')
ts=json.load(open("config/atlas.json"))['ts']
legacy=json.load(open("../design/V6-D05/01-life-base/talent-causal-v1.1.json"))['records']
assert len(legacy)==120
batches=[json.load(open(p)) for p in sorted(glob.glob("../design/V6-D05/01-life-base/*v1.2-batch*.json"))]
rows=[]
for b in batches:
 for t in b['records']:
  k=t['id'];n=ts[k]
  assert [e['id'] for e in t['events']]==[e['id'] for e in n['events']]
  assert n['age']==(t.get('age') or [t['minimum_age'],None])
  if n['age']!=n['legacy']:rows.append([k,'年龄',n['age'],n['legacy'],'active 仅查新版；行动和觉醒另审'])
  if not t.get('mechanisms'):rows.append([k,'机制缺引','', '',{'T001':'M01时间 M02成长','T061':'M02 M37创作（局部）','T071':'M02 M46 M52（局部）'}.get(k,'挂账，不推定')])
assert len(rows)==133
with open(d/'review.csv','w',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['ID','差异','新版','旧版','处理']);w.writerows(rows)

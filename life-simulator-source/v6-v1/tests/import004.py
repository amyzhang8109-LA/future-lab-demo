from pathlib import Path
import json,subprocess
root=Path('../design/V6-D05/01-life-base')
def read(f):return json.loads(Path(f).read_text())
base=read(root/'final-causal-baseline-v1.0.json')
for src in base['sources']:
 assert subprocess.check_output(['git','hash-object',str(root/src['file'])],text=True).strip()==src['blob_sha']
life,chains,cases=[read(root/src['file']) for src in base['sources']]
assert chains['chains']==base['chains'] and not base['execution_enabled'] and not cases['execution_enabled']
t=life['tables']
assert len(t)==12 and len(base['decisions'])==16 and len(base['interfaces'])==6
assert sum(map(len,base['acceptance'].values()))==58
ids=[]
for key,field,file,n in [('BASE-07','records','talents',120),('BASE-08','challenges','challenges',30)]:
 orig=read('../data/'+file+'.json')
 assert len(set(i['id'] for i in orig))==n and orig==t[key][field]
 for row in orig:
  ids.append([key,row['id'],row['name'],row['activity_tag'], '免费候选，未赋正式等级及效果' if row.get('draw_eligible') and row.get('kind')!='acquired' and not row.get('rarity_fixed') else '未启用'])
print('verified',len(ids),'records',len(chains['chains']),'chains',len(cases['cases']),'cases')
import csv
with open('../audit/v6-d05-01/mapping.csv','w',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['table','id','name','activity_tag','status']);w.writerows(ids)
for filename,obj in [('config/base.json',t),('lab/design.json',dict(base,cases=cases['cases']))]:
 Path(filename).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')

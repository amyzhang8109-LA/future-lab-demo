import csv,json,glob,pathlib,sys
P=pathlib.Path
out=P('../audit/v6-d05-01-008')
src='../design/V6-D05/01-life-base/talent-causal-v1.'
old={r['id']:r for r in json.load(open(src+'1.json'))['records']}
assert len(old)==120
ds=[json.load(open(src+'2-batch%02d.json'%i)) for i in range(1,12)]
m={'M01':'批01时间倍率（归档未单列定义）','M02':'批01成长倍率（归档未单列定义）'}
u={};ts={};ns={};rows=[];issues=[]
for i,d in enumerate(ds,1):
 assert not d['execution_enabled']
 ms=d.get('mechanisms',{})
 for k,v in (ms.items() if isinstance(ms,dict) else [(x['id'],x) for x in ms]):
  assert k not in m
  m[k]=v
 u.update({k:v for k,v in d.items() if k.startswith('UI')})
 for r in d['records']:
  k=r['id'];l=old[k]
  assert k not in ts and r['name']==l['name']
  if r['legacy']!=l:issues.append([k,'legacy副本与1.1不同',list(a for a in set(l)|set(r['legacy']) if l.get(a)!=r['legacy'].get(a))])
  age=r.get('age') or [r['minimum_age'],None]
  if age!=l['age']:issues.append([k,'表现与旧资格分开',age,l['age']])
  refs=r.get('mechanisms',[])
  if not refs:issues.append([k,'未逐条指定机制',i])
  ts[k]=dict(id=k,name=r['name'],age=age,legacy=l['age'],kind=l['kind'],channel=r.get('channel',l['channel']),refs=refs,effect=r.get('primary_effect',l['tag']),events=[],stages=r.get('milestones',[]))
  for e in r['events']:
   eid=e['id'];assert eid not in ns and k in eid and not e['execution_enabled']
   nxt=e.get('next_candidate',e.get('next_event_candidate'))
   ns[eid]=k
   ts[k]['events'].append(dict(id=eid,age=e['age'],action=e['action'],next=nxt,guard=e['guard'],cost=e['cost'],expiry=e['expiry']))
   rows.append([eid,k,i,e['age'],e['action'],e['guard'],e['cost'],e['choices'],e['outcomes'],e['expiry'],nxt])
 if i==10:assert len(ns)==838
assert len(ns)==931 and set(ts)==set(old)-{'L%03d'%i for i in range(11,21)}
assert set(m)=={'M%02d'%i for i in range(1,86)} and len(u)==8
for r in rows:
 if r[-1] and ns.get(r[-1])!=r[1]:issues.append([r[0],'无效后继',r[-1]])
for k,t in ts.items():
 for ref in t['refs']:
  if ref not in m:issues.append([k,'无效机制',ref])
def write(name,fields,lines):
 with (out/(name+'.csv')).open('w',encoding='utf-8-sig') as f:
  w=csv.writer(f,lineterminator='\n');w.writerow(fields.split());w.writerows(lines)
write('review','ID 待审 设计 旧档',issues)
write('nodes','ID 天赋 批 年龄 行动 准入与前因 成本 选择 分支与长期影响 失效 后继 状态 缺口 证据', [r+['BLOCKED','正式行动ID与成本或资格未绑定，前因及资源须复核',f'batch{r[2]:02}#{r[0]}'] for r in rows])
write('talents','ID 名称 表现 旧资格 渠道 机制 方向 节点数',[ [k,t['name'],t['age'],t['legacy'],t['channel'],t['refs'],t['effect'],len(t['events'])] for k,t in ts.items()])
for name,data in [('mechanisms',m),('profiles',u)]:write(name,'ID 规则 明示引用',[[k,v,' '.join(t for t in ts if k in ts[t]['refs'])] for k,v in data.items()])
P('config/atlas.json').write_text(json.dumps(dict(ts=ts,m=m,u=u,time=ds[0]['time']),ensure_ascii=False,indent=1)+'\n')
print('old',len(old),'current',len(ts),'nodes',len(ns),'mechanisms',len(m),'profiles',len(u),'review',len(issues))

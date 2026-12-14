import csv,json,subprocess,pathlib
def read(f):return json.loads(pathlib.Path(f).read_text())
def sha(f):return subprocess.check_output(['git','hash-object',f],text=True).strip()
p='../design/V6-D05/01-life-base/talent-causal-v1.1.json'
d=read(p)
assert sha(p)=='bbbee608f874de111bd9e5f7291c01748da4c138'
for src in d['sources']:
 assert sha('../'+src['path'])==src['sha']
ts,es=[read('../'+s['path']) for s in d['sources']]
assert ts==read('config/base.json')['BASE-07']['records']
raw={x['id']:x for x in ts};effects={x['talent_id']:x for x in es}
assert len(ts)==len(es)==len(d['records'])==len(raw)==len(effects)==120
assert set(raw)==set(effects)=={x['id'] for x in d['records']}
actions={x['id']:x for x in d['actions']}
ids={}
proof=pathlib.Path('../audit/v6-d05-01-007/paired.json')
pairs=read(proof) if proof.exists() else []

with open('../audit/v6-d05-01-007/bindings.csv','w',encoding='utf-8-sig') as f:
 w=csv.writer(f,lineterminator='\n');w.writerow('ID 名称 类型 年龄 标签 原始行动 原始路径 渠道 效果范围 叠加组 固定等级 可出生抽取 隐藏资格 觉醒条件 ACTIVITY 目标字段 时间 设计来源 限制 绑定状态 显式等级对照'.split())
 for x in d['records']:
  k=x['id'];r=raw[k];e=effects[k]
  for key in ['name','kind','stack_group','awakening']:
   assert x[key]==r[key]==e[key],(k,key)
  assert x['age']==[r['min_age'],r['max_age']]==[e['min_age'],e['max_age']]
  assert x['tag']==r['activity_tag'] and x['channel']==r['effect_channel']==e['channel'] and e['scope']==r['effect_scope']
  assert x['legacy_action_ids']==e['action_ids'] and x['legacy_path_ids']==e['path_ids']
  for key in ['draw_eligible','hidden_eligible','rarity_fixed']:assert x[key]==r.get(key),(k,key)
  a=actions[x['binding']['action_id']] if x['binding'] else {}
  if a:
   assert x['channel']=='growth_multiplier' and a['tag']==x['tag']==e['subtype_required']==e['scope']==x['awakening']['activity_tag']
   ids[k]=a['id']
  target=a.get('target','')
  if a.get('status')=='minimal_proposed':target=a['tag']
  runs=[v for v in pairs if v['id']==k]
  for v in runs:
   assert v['on']['id']==v['off']['id']==a['id'] and v['off']['bonus']==0 and v['on']['bonus']>0
  w.writerow([k,x['name'],x['kind'],x['age'],x['tag'],' '.join(e['action_ids']),' '.join(e['path_ids']),e['channel'],e['scope'],x['stack_group'],r.get('rarity_fixed'),x['draw_eligible'],x['hidden_eligible'],json.dumps(x['awakening']),a.get('id'),target,a.get('time'),a.get('status','deferred'),('需合法行动与有效等级；无自动发放' if a else x['reason']),'已绑定，需符合条件' if a else '暂缓',' / '.join(v['rank']+' +'+str(v['on']['bonus']) for v in runs) or '未测'])
assert len(ids)==19 and len(actions)==12
pathlib.Path('config/growth.json').write_text(json.dumps(dict(rates=d['rates'],cap=d['cap'],ids=ids,actions=[{k:a[k] for k in ['id','tag','name','time','min_age','status','target']} for a in actions.values()]),ensure_ascii=False,indent=2)+'\n')
print('source hashes / 120 joins verified',ids)

from pathlib import Path
import json,csv,collections
d=Path('../audit/v6-d05-01-009')
old=d.with_name('v6-d05-01-008')
samples='T001 T011 T024 T031 T041 T051 T061 T071 T085 T091 L003 L009'.split()
by=collections.defaultdict(list)
rows=[]
def write(name,rows):
 with (d/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:csv.writer(f,lineterminator='\n').writerows(rows)
for file in ('B1','B2','B3','D'):
 for line,t in enumerate((d/(file+'.log')).read_text().splitlines(),1):
  if not t.startswith('{"id"'):continue
  z=json.loads(t)
  for p in z['proof']:
   ref=f"{file}.log:{line}#{p['id']}"
   by[p['node']].append((p['action'],ref))
   rows.append([z['id'],p['node'],z['source'],z['seed'],p['year'],p['parents'],p['action'],p['baseline'],p['time'],p['outcome'],p.get('growth',''),p.get('npcId',''),p['change']['before'],p['change']['after'],p['next'],p['until'],ref])
write('actions',[['ID','节点','来源','种子','年份','前因','STORY009分支','原价','耗时','结果','成长','人物','之前','之后','后继','截止','凭证']]+rows)
def handler(k):
 return 'domain/story/'+('business' if k in ['T031','L003'] else 'people' if k in ['T024','L009','T041','T085'] else 'learning')+'.js'
for name,n in [('nodes',931),('talents',110),('profiles',8),('mechanisms',85)]:
 head,*data=list(csv.reader(open(old/(name+'.csv'),encoding='utf-8-sig')))
 assert len(data)==n==len(set(r[0] for r in data))
 out=[['008_'+v for v in head]+['009状态','009范围','009位置或证据']]
 for r in data:
  k=r[0]
  selected=[item for node,a in by.items() if node==k or node.startswith('TAL-'+k+'-') for item in a]
  scope='冻结原实现';state='PARTIAL';ref='008历史证据见前列'
  if name=='nodes':
   if selected:scope='仅实测分支 '+' '.join(dict.fromkeys(a for a,_ in selected));ref=handler(r[1])+' '+','.join(x for _,x in selected)
   elif r[1] in samples:state='BLOCKED';scope='本节点尚无独立完整运行凭证，需核验专属资格与处理器';ref='NOT TESTED'
   else:state='NOT TESTED'
  if name=='talents' and k in samples:scope='最小路径，未覆盖一生';ref=handler(k)+' → actions.csv'
  if name=='profiles':scope='按真实回执归档，字段未逐项验收';ref='domain/profiles.js archives'
  if name=='mechanisms' and k in ['M01','M02']:scope='时间/成长，样板及原行动子集';ref='domain/atlas.js price, domain/links.js allocate, D.log, B1.log'
  elif name=='mechanisms':state='NOT TESTED';scope='未单独验收该机制'
  out.append(r+[state,scope,ref])
 write(name,out)
 if name=='talents':lookup={r[0]:r for r in data}
 if name=='nodes':assert set(by)<=set(r[0] for r in data)
done={line.split()[0] for line in (d/"ordinary.log").read_text().splitlines() if line.startswith("T") and '"step":' in line}
assert done==set(samples)-{"T001","L003","L009"}
summary=[['ID','名称','档案节点','触及节点（非通过数）','机制','处理器','普通浏览器最小片段','独立引擎最小路径','负向与到期','工作台','未闭合']]
for k in samples:
 r=lookup[k];nodes=[node for node in by if node.startswith('TAL-'+k+'-')]
 assert nodes
 summary.append([k,r[1],r[7],len(nodes),{'T001':'M01/M02 局部','T061':'M02/M37 局部','T071':'M02/M46/M52 局部'}.get(k,r[5]),handler(k),'PASS 8→9 C-final.log' if k=='T001' else 'BLOCKED 免费池不含传奇' if k[0]=='L' else 'PASS 浏览器CREATE+操作首段 ordinary.log','PASS 显式传奇档' if k[0]=='L' else 'PASS 普通CREATE', 'D.log B1–B3.log','select009.log tabs.log','全生命周期；'+{'L003':'第3–5阶段缺企业权属与传承','L009':'第4–5阶段缺网络及传承'}.get(k,'其余节点见nodes.csv')])
write('samples',summary)
print('receipt instances',len(rows),'distinct design nodes touched',len(by),'sample design nodes',sum(int(r[2]) for r in summary[1:]))

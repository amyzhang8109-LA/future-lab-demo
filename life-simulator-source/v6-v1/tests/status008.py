"""Append only observed coverage to the source mapping. Run after full008.sh."""
import csv,json,subprocess
from pathlib import Path
d=Path('../audit/v6-d05-01-008')
def read(name):return (d/name).read_text().splitlines()
def table(name,cols,append,count):
 f=d/(name+'.csv')
 rows=list(csv.reader(f.open(encoding='utf-8-sig')))
 assert len(rows)==count+1 and len(set(x[0] for x in rows))==count+1
 if cols[0] in rows[0]:rows=[r[:rows[0].index(cols[0])] for r in rows]
 output=[rows[0]+cols]+[r+append(r) for r in rows[1:]]
 with f.open('w',encoding='utf-8-sig') as fp:csv.writer(fp,lineterminator='\n').writerows(output)
pairs={line[:4]:(i,json.loads(line.split(' ',2)[2])) for i,line in enumerate(read('E.log'),1) if ' PARTIAL ' in line}
assert len(pairs)==110 and read('E.log')[-1].startswith('PASS')
routes=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {routes} from "./domain/routes.js";console.log(JSON.stringify(routes))']))
lessons={r.split()[0]:i for i,r in enumerate(read('lessons.log'),1) if r.split()[1] in ('正确','草稿')}
assert len(lessons)==10
def talent(row):
 k=row[0];i,result=pairs[k];a=result['on'];b=result['off']
 route=routes.get(k,{})
 eff=['后续建议'] if route else ['真实损失或落选后复盘']
 if a.get('extra'):eff.append('成长')
 if route and a['time']!=b['time']:eff.append('耗时')
 ev=[f'E.log:{i}']
 for log in ['mentor.log','projects.log','C-drill.log','recovery.log','lessons.log']:
  for j,line in enumerate(read(log),1):
   if line.startswith((k+' ','TAL-'+k+'-')):
    ev.append(log+':'+str(j));break
 return ['PARTIAL',route.get('action','REVIEW008'),route.get('next','自主改学'),'、'.join(eff),b['time'],a['time'],a.get('extra',''),'; '.join(ev),'仅测试档对照。正式等级与完整节点未批准；机会不视作兑现']
table('talents','实施 首行动 延续 对照范围 无卡时间 有卡时间 成长额外 证据 限制'.split(),talent,110)
def node(row):
 k=row[0]
 if k in lessons:
  row[11:]=['FIXTURE','仅隔离练习，实际扣时；正式资格与后继未核','lessons.log:'+str(lessons[k])]
 return ['LESSON008' if k in lessons else '无完整处理器','NO']
table('nodes',['演练处理器','正式启用'],node,931)
proof={
 'proofs.log':[1,2,65,76],
 'E.log':[6,24],
 'projects.log':[11,14,15,20,29,30,34,37,79,81],
 'mentor.log':[9,25,63,72,85],
 'C-drill.log':[46,52,59],
 'recovery.log':[4,68,69,82],
 'lessons.log':[58,77]}
def mechanism(row):
 k=int(row[0][1:])
 log=next((f for f,nums in proof.items() if k in nums),None)
 if not log:return ['BLOCKED','缺少完整处理器、资格或参数，未做机制正向测试','—']
 assert read(log)
 return ['PARTIAL','仅局部验证，含测试输入；不代表规则授权或全部分支',log]
table('mechanisms',['状态','边界','证据'],mechanism,85)
def profile(row):
 k=row[0]
 lines=[str(i) for i,x in enumerate(read('proofs.log'),1) if x.startswith(k+' ')]
 assert lines
 return ['PARTIAL','proofs.log:'+','.join(lines),'仅派生有来源的记录，空缺字段不补值']
table('profiles',['状态','证据','说明'],profile,8)
print('110 paired; growth',sum(bool(p['on'].get('extra')) for _,p in pairs.values()),'time',sum(p['on']['time']<p['off']['time'] for _,p in pairs.values()),'nodes',len(lessons),'mechanisms partial',sum(map(len,proof.values())))

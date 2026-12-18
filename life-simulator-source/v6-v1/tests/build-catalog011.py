"""Generate checked-in, read-only catalog from approved design and existing action IDs."""
import json
from pathlib import Path
root=Path('../design/V6-D05/02-annual-actions')
def read(path):
    return json.loads(Path(path).read_text())
def write(path,data):
    Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
spec=read(root/'annual-action-spec-v0.3.json')
matrix={r['action_id']:r for r in read(root/'action-adapter-matrix-v0.1.json')['actions']}
contracts=read(root/'adapter-contracts-v0.2.json')
assert len(matrix)==len(spec['actions'])==72
for row in spec['actions']:
    assert row['execution_enabled'] is False
    row['semantic_reference']=matrix[row['action_id']]['existing_candidate']
write('config/annual-candidates.json',{'source':root.name+'/annual-action-spec-v0.3.json','actions':spec['actions'],'contracts':contracts['contracts'],'contract_references':contracts['actions']})
rows=[]
def static(id,category,guard,proof):
    rows.append(dict(id=id,category=category,guard=guard,command='ACTIVITY',handler='domain/activity.js#activity',ui='ui/app.js 年度行动',quote='domain/activity.js#choices',receipt='ACTIVITY · detail.actionName/actor/time/cash',evidence=proof,realm='ordinary_conditional'))
for age,actions in enumerate(read('config/childhood.json')['years']):
    for i,(_,actor,*_) in enumerate(actions):
        static(f'home-{age}-{i}','家庭照护',f'{age}岁，每年一次家庭决定；{actor} 可用；家庭预留与雇主余额','catalog011.mjs / ux.js')
for id,guard in {
    'chores':'6岁起','father':'6岁起','draw':'6岁起','run':'6岁起','shop':'6岁起，个人余额',
    'play':'6–11岁','community':'12岁起','craft':'6岁起且有岗位','research':'6岁起且无岗位并在读',
    'homework':'6–14岁，无岗位及在读','prepare':'15岁起，无岗位及在读','siblings':'6岁起且有兄弟姐妹'
}.items():
    static(id,'日常行动',guard+'；本年未做且时间足够','catalog011.mjs / 005.js / 007.js')
for row in read('config/growth.json')['actions']:
    if row['status']=='minimal_proposed':
        static(row['id'],'专项训练',f"{row['min_age']}岁起，年份至少1950；本年未做且时间足够",'catalog011.mjs / 007.js')
assert len(rows)==len({r['id'] for r in rows})==31
dynamic=[]
def bind(commands,handler,ui,guard,quote,evidence,realm='ordinary_conditional'):
    for cmd,fn in commands.items():
        dynamic.append(dict(command=cmd,handler=f'domain/{handler}.js#{fn}',ui='ui/app.js '+ui,guard=guard,quote=quote,receipt=f'{cmd} · 原处理器回执',evidence=evidence,realm=realm))
bind({'PLAN':'activity','EDIT_PLAN':'planChange','CANCEL_PLAN':'planChange','EXEC_PLAN':'planChange'},'activity','行动预览和人生规划','计划仅意图；执行重新核对本年匹配、资源及资格','suggest/choices','005.js / browser005.py')
bind({'START':'start','ANSWER':'answer'},'opportunity','三机构考核','17岁与1977年起，只能申请虚构机会，年度锁与考核状态','publish','browser006.py / legacy006.py')
for cmd,guard in {'PRACTICE':'6岁起，本年未准备','ACCEPT':'本年有效录取，无岗位或在读','DECLINE':'本年待接受机会','REPORT':'本年待报到且无岗位或在读','STUDY':'在读、本年未学习且学年未满','GRADUATE':'学年已满且下一年','ASK':'6岁起、当年首次；答应与否取决于准备与家庭预留','SUPPORT':'当年已同意的学习资助、用途及金额匹配','CARE':'10岁起及原家庭条件'}.items():
    bind({cmd:'path'},'path','机会、教育及家庭',guard,'path / 人生规则配置','core.test.js / 004.js')
bind({'WORK':'work','PAY':'pay'},'economy','工作与工资','实际在岗工作、已确认的应付分期，PAY 防重','economy / 人生规则配置','core.test.js')
bind({'BUY':'trade','SELL':'trade','TICKET':'trade'},'market','资产','18岁起，股票1990及彩票1987起；当年购买限制、持仓与余额','exchange.price / marketRules','catalog011.mjs')
for cmd,module,fn,test in [('PARTNER008','mentor','approach','mentor008'),('MENTOR008','mentor','mentor','mentor008'),('LESSON008','lesson','submit','lesson008'),('REVIEW008','recovery','review','special008'),('DRILL008','practice','train','drill008'),('PROJECT008','project','advance','project008')]:
    bind({cmd:fn},module,'paths008（qa8）','qaOnly、lab008 和对应的前因 / 有效期','原专项报价',test+'.js','qa008_only')
bind({'STORY009':'perform'},'story/core','人生、成长及资产','当前节点、token、年度和资格；传奇以独立档已有证据验证','options','learn009.js / people009.js / trade009.js / browser009.py')
bind({'DECLINE_PATH':'decision'},'atlas','paths008','匹配可放弃的既有机会','原展示，无新增报价','008.js')
import csv
audit=Path('../audit/v6-d05-02-011')
audit.mkdir(parents=True,exist_ok=True)
with (audit/'bindings.csv').open('w',newline='') as file:
    fields=['id','command','category','realm','handler','ui','guard','quote','receipt','evidence']
    writer=csv.DictWriter(file,fieldnames=fields,lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows+dynamic)
write('config/annual-actions.json',{'version':1,'static':rows,'dynamic':dynamic,'excluded_controls':['CREATE','YEAR','NEXT','QUIT','WISH','FORK','UPGRADE009']})

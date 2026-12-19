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
details = {
    'PLAN': ('计划输入','当前年度、合法文本，不重复','无','PLAN_ONLY'),
    'EDIT_PLAN': ('编辑计划','未关闭计划；年度、旧文本和来源匹配；新文本合法且唯一','无','修改计划，关联原计划'),
    'CANCEL_PLAN': ('取消计划','未关闭计划；年度、旧文本和来源匹配','无','取消计划，关联原计划'),
    'EXEC_PLAN': ('执行计划','未关闭计划；年度、旧文本和来源匹配；无考核；重新匹配当前 ACTIVITY 或 WORK','suggest；沿用具体行动报价','原行动回执，关联计划证据'),
    'START': ('申请三机构机会','publish 资格及年度锁，名额检查','使用原考核条款','报名与考核实例'),
    'ANSWER': ('提交考核答案','当前考核、期限、题序、合法答案','沿用考核，无逐答独立报价','作答；末题记录成绩和结果'),
    'PRACTICE': ('年度图书室或技能培训',None,'TIME-PRACTICE','练习与准备证据'),
    'ACCEPT': ('接受机会',None,'无','待报到，关联录取'),
    'DECLINE': ('放弃录取',None,'无','放弃，释放名额'),
    'REPORT': ('正式报到',None,'无','报到及在读或岗位来源'),
    'STUDY': ('完成本学年',None,'TIME-FULL','完成学年，关联在读或前学年'),
    'GRADUATE': ('领取毕业证',None,'无','毕业，关联报到及学年'),
    'ASK': ('申请学习资助',None,'无','同意或拒绝资助、当年范围'),
    'SUPPORT': ('领取资助',None,'已核准限额','实际到账，关联资助与准备'),
    'CARE': ('陪母亲复诊','10岁起，本年未照护且时间足够','TIME-CARE','照护与关系变化'),
    'WORK': ('完成本期工作','在岗、同年未产生应付、期间匹配且时间足够','TIME-FULL；WAGE-DUE 为应付','工作、工资应付与分期'),
    'PAY': ('领取分期','真实雇主分期及应付匹配、未支付且不超额，雇主余额足够','分期金额，无时间报价','工资到账与 paymentInstanceId'),
    'BUY': ('买入一股','须有 exchange 模拟市场账户；无该账户的旧档不可达；18岁起，股票1990年起；当前年度未购买且余额足够','exchange.price','买入一股，成本与持仓'),
    'SELL': ('卖出','须有 exchange 模拟市场账户；无该账户的旧档不可达；18岁起，股票1990年起；当前年度命令且持仓未售，对手余额足够','exchange.price','卖出回执、盈亏与持仓来源'),
    'TICKET': ('购买彩票','须有 exchange 模拟市场账户；无该账户的旧档不可达；18岁起，彩票1987年起；当前年度未购买且余额足够','marketRules.cost','购买回执及票据'),
    'PARTNER008': ('测试许可下社区劳动',None,'candidate；1点','同伴行动与原证据'),
    'MENTOR008': ('请父亲指导复习',None,'guidance；1点','指导完成与父亲证据'),
    'LESSON008': ('练习提交或放弃',None,'lesson 原报价','练习结果或放弃'),
    'REVIEW008': ('失败复盘',None,'review 原报价','失败复盘，保留原损失'),
    'DRILL008': ('专项活动或恢复',None,'practice 原报价','专项实践或恢复，关联来源'),
    'PROJECT008': ('项目执行、交付、收款或放弃',None,'project 原阶段报价','项目阶段结果与来源'),
    'STORY009': ('人生、成长及资产剧情',None,'options 的当前时间与资格','节点回执及后续因果'),
    'DECLINE_PATH': ('放弃这条建议',None,'无新增报价','放弃建议，关联来源'),
}
assert set(details)=={row['command'] for row in dynamic}
for row in dynamic:
    ui, guard, quote, receipt = details[row['command']]
    row.update(ui='ui/app.js '+ui,guard=guard or row['guard'],quote=quote,receipt=receipt)
controls=[]
for command,ui,guard,receipt in [
    ('QUIT','退出挑战','存在当前考核；释放名额但保留年度互斥锁','退出挑战，关联考核回执'),
    ('CREATE','创建向导','合法创建参数与新人生ID','开启人生'),
    ('NEXT','下一阶段','无进行中考核；末阶段结算年度','阶段回执'),
    ('YEAR','结算并进入下一年','无考核且当前年度匹配','推进至下一年并保留阶段回执'),
    ('WISH','成长页更改愿望','当前年度及前值复核','愿望变更'),
    ('FORK','回忆页从此刻分叉','新ID、父档存在且版本匹配','分叉及父档引用'),
    ('UPGRADE009','回忆页创建升级副本','旧普通档、父版本匹配、目标ID未占用','升级副本及来源引用'),
]:
    controls.append(dict(command=command,category='控制命令',realm='ordinary_conditional',
         handler=f'engine/life.js#apply:{command}',ui='ui/app.js '+ui,guard=guard,
         quote='无独立报价；年度命令使用原结算' if command in ('NEXT','YEAR') else '无时间或资金报价',
         receipt=receipt,evidence='browser006.py / browser005.py' if command=='QUIT' else 'core.test.js / legacy009.py / browser004.py'))
import csv
audit=Path('../audit/v6-d05-02-011')
audit.mkdir(parents=True,exist_ok=True)
with (audit/'bindings.csv').open('w',newline='') as file:
    fields=['id','command','category','realm','handler','ui','guard','quote','receipt','evidence']
    writer=csv.DictWriter(file,fieldnames=fields,lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows+dynamic+controls)
write('config/annual-actions.json',{'version':1,'static':rows,'dynamic':dynamic,'controls':controls})

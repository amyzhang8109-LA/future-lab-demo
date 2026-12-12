import csv
import hashlib
import io
import json
import sqlite3
import sys
import tempfile
import zipfile
from collections import Counter
from pathlib import Path
from unittest.mock import patch
from functools import partial
from fixtures import growth_apply,init_growth,school_apply

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[1]
sys.path.insert(0,str(ROOT/'prototypes/tech003'))
import engine
def readcsv(p):
    return list(csv.DictReader(p.open(encoding='utf-8-sig')))
def table(name,rows):
    with (OUT/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
def digest(b):return hashlib.sha256(b).hexdigest()
archive,=(ROOT/'design/V6-D03-B').glob('*TECH005*.zip')
assert digest(archive.read_bytes())=='528288f0eee2d773befeaa3c2610a2e810fd8ed4b1e8433f14a060db2b6f3c15'
z=zipfile.ZipFile(archive)
assert z.testzip() is None
def raw(name):return z.read('V6_TECH005/'+name)
def csvpack(prefix):
    name,=[n for n in z.namelist() if n.split('/')[-1].startswith(prefix)]
    return list(csv.DictReader(io.StringIO(z.read(name).decode('utf-8-sig'))))
checks=csvpack('SHA256')
for r in checks:
    b=raw(r['file']);assert len(b)==int(r['bytes']) and digest(b)==r['sha256']
table('hashes.csv',checks)
names=sorted(n for n in z.namelist() if '/规则原包/' in n and n.endswith('.json'))
assert len(names)==7
history,education,talents,challenges,balance,path,qa=[json.loads(z.read(n)) for n in names]
plans=json.loads(raw('585项测试契约_执行规划.json'))
removals=csvpack('32条')
old={r['ID']:r for r in readcsv(ROOT/'acceptance/talent-bindings.csv')}
actions={r['行动ID']:r for r in readcsv(ROOT/'acceptance/v52/action-inventory.csv')}
legacy={r['talent_id']:r for r in json.loads((ROOT/'data/v51-module-v1/talent_effects.json').read_text())}
T={r['talent_id']:r for r in talents}; C={r['id']:r for r in challenges}
assert len(T)==120 and len(C)==30 and len(qa)==len(plans)==len({r['id'] for r in qa})==585
assert {r['id'] for r in qa}=={r['id'] for r in plans} and Counter(r['group'] for r in plans)==dict(talent=480,challenge=90,education=15)
assert all(r['enabled'] is False for r in talents+challenges+education['stages']+[path,history,balance])
assert len(removals)==32 and {(r['talent_id'],r['action_id']) for r in removals}=={(k,a) for k,v in T.items() for a in v['review']['remove_candidate']}
assert all(r['action_ids']==legacy[k]['action_ids'] for k,r in T.items())
assert balance['original']==json.loads((ROOT/'data/talent_draw_rules.json').read_text())
def bound(k):return old[k]['已启用'].startswith('是')
assert sum(map(bound,T))==44 and sum(map(bound,C))==11
def actual(k):return old[k]['已绑定行动'] or '无'
for r in removals:
    k,a=r['talent_id'],r['action_id']
    result=a in {'ACT008','ACT009','ACT010','ACT013','ACT016','ACT066','ACT074'}
    r.update(旧绑定=actual(k),关联天赋已有运行绑定=bound(k),实际ACT处理器=actions[a]['执行函数'] or '缺失',
             技术裁定='候选移除' if result or k=='T080' else '需子类型',
             理由=actions[a]['名称']+'不能单凭动作名证明'+T[k]['subtype_required']+'的独立增长；保留旧入口，仅变更候选关系待批')
table('32条裁定.csv',removals)
table('120项天赋.csv',[dict(ID=k,原始ACT=','.join(legacy[k]['action_ids']),新候选ACT=','.join(r['review']['retain_conditional']),旧实际绑定=actual(k),原作用组=r['stack_group'],候选证据=r['review']['required_evidence'],正式新增=False) for k,r in T.items()])
table('30项挑战.csv',[dict(ID=k,原值=r['activity_tag'],旧实际绑定=actual(k),改善行为=r['mitigation_action'],候选ACT=r['review']['action_id'],ACT旧处理器=actions[r['review']['action_id']]['执行函数'] or '缺失',所缺任务回执=r['review']['evidence'],新启用=False) for k,r in C.items()])
acquired=csvpack('7项');assert {r['id'] for r in acquired}=={k for k,v in T.items() if v['kind']=='acquired'} and len(acquired)==7
for r in acquired:r.update(旧处理=actual(r['id']),实验子类型={'T014':'completed_self_commitment','T080':'completed_health_practice'}.get(r['id'],'缺少独立完成回执'),阈值=T[r['id']]['awakening']['successful_distinct_actions'])
table('7项后天特质.csv',acquired)

results={}
def passed(id,detail):results[id]=detail
def behavior_tests(folder):
    db=folder/'growth.sqlite'
    with sqlite3.connect(db) as c:init_growth(c)
    for k,row in {**T,**C}.items():
        if not bound(k):continue
        challenge=k in C
        subtype=({'T014':'completed_self_commitment','T080':'completed_health_practice'}.get(k,row.get('subtype_required')) if not challenge else row['mitigation_action'])
        def call(id,allowed=True):
            return growth_apply(db,k,id,'player',subtype,row['min_age'],allowed,3)
        def evidence(id,actor,kind,instance):
            with sqlite3.connect(db) as c:
                c.execute('INSERT INTO evidence VALUES(?,?,?,?,?,?,?)',(id,actor,kind,row['min_age'],30,1,instance))
        def unchanged():
            with sqlite3.connect(db) as c:return list(c.execute('SELECT * FROM progress ORDER BY rowid'))
        before=unchanged()
        if not challenge:
            assert call('absent')=='denied' and unchanged()==before
            passed(k+'-no_evidence','SQLite证据门控：无已完成回执，progress逐行相同，无效果提交')
            evidence(k+'-ok','player',subtype,k+'-instance')
            assert call(k+'-ok',False)=='denied' and call(k+'-ok',None)=='denied' and unchanged()==before
            passed(k+'-ineligible','SQLite证据门控：已完成但资格否/未知，progress逐行相同')
        else:
            for label,actor,behavior in [('错动作','player','generic_activity'),('错主体','npc',subtype)]:
                evidence(k+label,actor,behavior,k+label)
                assert call(k+label)=='denied' and unchanged()==before
            passed(k+'-wrong_subtype','SQLite证据门控：泛用活动及NPC同类活动均零进度')
        if k in ('T014','T080'):
            for i in range(3):
                evidence(k+'study'+str(i),'player','annual_study',k+'study'+str(i))
                assert call(k+'study'+str(i))=='denied'
            assert unchanged()==before
            for i in range(3):
                evidence(k+'valid'+str(i),'player',subtype,k+str(i))
                assert call(k+'valid'+str(i))==('threshold' if i==2 else 'recorded')
            after=unchanged()
            evidence(k+'next-year','player',subtype,k+'0')
            assert call(k+'next-year')=='duplicate' and unchanged()==after
            print(k,'ordinary annual study x3 denied; distinct completed behavior x3 threshold; cross-period alias rejected')
def school_tests(folder):
    original=engine.apply
    with patch.object(engine,'apply',partial(school_apply,original)):
        for branch in ('enroll','decline'):
            db=folder/(branch+'.sqlite')
            engine.initialize(db)
            def send(a):
                rev=engine.read(db)['revision']
                return engine.execute(db,str(rev),rev,a)
            def reject(a):
                before=engine.read(db)
                try:send(a)
                except ValueError:assert engine.read(db)==before
                else:raise AssertionError(a)
            initial=engine.read(db)
            assert initial['year']-initial['person']['birth']==17
            registration=send('register')
            passed('EDU-QA-01','17岁虚构合格者报名成功')
            assert engine.execute(db,'0',0,'register')==registration and len(engine.read(db)['ledger'])==1
            passed('EDU-QA-10','重放报名回执相等，只有一次扣费')
            before=engine.read(db)
            try:engine.execute(db,'fault',1,'exam',inject_failure=True)
            except sqlite3.OperationalError:assert engine.read(db)==before
            else:raise AssertionError('save fault')
            passed('EDU-QA-11','持久化异常后重开数据库，完整状态及RNG、回执一致')
            reject('shortlist')
            send('exam');reject('offer')
            shortlisted=send('shortlist')
            assert shortlisted['phase']=='shortlisted' and shortlisted['priorReceipt']=='1'
            reject('shortlist')
            offer=send('offer');assert offer['credential']=='高中' and offer['priorReceipt']==shortlisted['id']
            passed('EDU-QA-05','有独立初选及录取回执，最高学历仍高中')
            if branch=='decline':
                old=engine.read(db)['receipts'];send('exit')
                assert engine.read(db)['receipts'][:-1]==old
                passed('EDU-QA-08','退出后所有已发生回执逐项相同')
                send('hire')
            else:
                assert send('report')['phase']=='reported'
                passed('EDU-QA-06','录取时为offered，报到后才为reported')
                send('study');reject('graduate')
                assert engine.read(db)['credential']=='高中'
                passed('EDU-QA-07','课程未完成时毕业拒绝且学历不变')
            evidence={}
            for y in range(1,11):
                send('advance')
                if branch=='enroll' and y==4:send('graduate');send('hire')
                if y in (1,3,5,10):
                    s=engine.read(db)
                    accounts=initial['accounts'].copy()
                    for p in s['ledger']:
                        accounts[p['source']]-=p['amount'];accounts[p['target']]+=p['amount']
                    assert accounts==s['accounts']
                    evidence[y]=s
            (OUT/(branch+'.json')).write_text(json.dumps(evidence,ensure_ascii=False,indent=1)+'\n')
        passed('EDU-QA-13','两条路径四个时点，逐笔重建全部账户与持久化余额相等')
with tempfile.TemporaryDirectory() as tmp:
    behavior_tests(Path(tmp));school_tests(Path(tmp))
rows=[]
for q in plans:
    id=q['id'];k=q['record_id'];tag=q['subtype'];act=q['action_candidates']
    group=q['group']
    blocker={'talent':'缺实际动作、基础增量及匹配效果收据','challenge':'缺本人指定改善任务完成收据，不能仅用标签','education':'缺本契约指定资格、业务处理器或完整路径' }[group]
    if group!='education' and not bound(k):blocker='旧侧无有效绑定；'+blocker
    if q['kind']=='duplicate':blocker+='；需验证真实效果结算后跨处理器重放'
    if group=='education':
        blocker={'02':'缺当地报名起止及日期级门控','03':'缺特殊资格证明处理器','04':'缺日期级考试引擎','09':'缺独立岗位通知状态','12':'缺等价快进命令','14':'未接NPC承诺域','15':'缺实际工学并行、保留工作分支及20年多域对照'}.get(id[-2:],blocker)
    fields={'talent':'dualCore.active/acquired/awakened；对应技能或机会','challenge':'dualCore.challenges.progress/severity','education':'phase/credential/job/accounts/receipts'}[group]
    rows.append(dict(caseId=id,ruleId=q['source'],dataId=k,actionIds=','.join(act),subtype=tag or '',fixtureId='FICTIONAL-QA-ONLY/'+id,actorId='fixture-student' if group=='education' else 'player',preconditions=q['precondition_template'],actionInstanceId=id+'/instance1',expectedStateDiff=q['observable_assertion'],expectedLedger='按实际交易逐项对账' if group=='education' else '成长/门控不产生额外资金凭证',expectedReceipt='带来源的阶段回执，拒绝时不提交' if group=='education' else '仅成功且首次适用时有一次效果回执',stateFields=fields,handler=('school_apply / TECH003.execute' if group=='education' else 'growth_apply 门控；原生处理 '+str(actual(k))),旧ACT函数=' / '.join(actions[a]['执行函数'] or '待适配' for a in act),outcome='PASS_FIXTURE' if id in results else 'BLOCKED',blocker='' if id in results else blocker,evidence=results.get(id,'未执行')))
table('585项规则测试台账.csv',rows)
for k,v in results.items():print('PASS_FIXTURE',k,v)
print('contract totals',len(results),'passed isolated;',585-len(results),'blocked; enabled 0')

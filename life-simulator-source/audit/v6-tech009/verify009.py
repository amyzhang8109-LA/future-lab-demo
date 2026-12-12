"""Execute narrower regression probes and inventory the separately blocked P2 contracts."""
import csv
import sqlite3
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1]
RC = SRC/'design/V6-D03/release/P2-V1.0-RC'
sys.path[:0] = [str(SRC/'prototypes/tech008'), str(SRC/'audit/v6-tech005')]
from test_gate import Contract
from server import submit
from fixtures import init_growth, growth_apply

class Regressions(unittest.TestCase):
    def setUp(self):
        self.life = Contract()
        self.life.setUp()
        self.addCleanup(self.life.doCleanups)

    def test_education(self):
        r=self.life
        r.start('logic')
        for i in range(5):
            r.do('answer',value=r.s['c']['sequence']*(i+3))
        r.do('finish')
        r.do('advance')
        self.assertIsNone(r.s['schoolCredential'])
        self.assertEqual(r.s['cash']['person'],300)
        self.assertTrue(r.s['opportunities'])

    def test_growth(self):
        path=self.life.db.with_name('growth')
        with sqlite3.connect(path) as c:
            init_growth(c)
            c.execute("insert into evidence values('planned','actor','health',18,30,0,'i')")
        self.assertEqual(growth_apply(path,'T080','planned','actor','health',18,True,1),'denied')
        with sqlite3.connect(path) as c:
            self.assertEqual(c.execute('select count(*) from progress').fetchone()[0],0)

    def test_payroll(self):
        r=self.life
        r.solved()
        r.do('accept',op=r.s['c']['opportunityInstanceId'])
        r.do('report')
        task=r.do('work')['id']
        r.do('accrue')
        rev=r.s['revision']
        params=dict(task=task,amount=40)
        original=r.do('pay',**params)
        r.do('advance')
        before=r.s
        replay=submit(r.db,'p',str(rev),rev,'pay',params,r.now)
        self.assertEqual(original,replay)
        self.assertEqual(before,r.s)
        self.assertEqual(r.s['payroll'][task]['due']-r.s['payroll'][task]['paid'],60)

    def test_time(self):
        r=self.life
        r.solved()
        r.do('accept',op=r.s['c']['opportunityInstanceId'])
        r.do('report')
        r.do('work')
        before=r.s
        with self.assertRaises(ValueError):r.do('work')
        self.assertEqual(r.s,before)
        r.do('advance')
        r.do('work')
        self.assertEqual(r.s['skills'],2)

def inputs(prefix):
    with next(RC.glob(prefix+'_*')).open() as f:return list(csv.DictReader(f))

def main():
    matrix=[]
    def add(id,layer,pre,act,expected,missing,status):
        matrix.append([id,layer,pre,act,expected,missing,status])
    for r in inputs('01'):
        add(r['contractId'],'正式P2',r['preconditionsProposed'],r['inputEventProposed'],r['expectedStateProposed'],r['authorityProposed']+'；'+r['pendingParameters']+'及正式合同/Schema待批','BLOCKED')
    gaps={'10':['正式招生发行门控','生日精度资格','挑战前锁位','锁定公开承诺','排名回放','正式入学受理','周期与毕业','岗位资格策略','正式报到处理','统一工资义务','定向NPC授权','跨域结算键','校准与模式来源','生产成长证据总线'],
          '20':['地区与生日截止','背景与机会发行隔离','锁定学校资源','无二次抽签的承诺','排名候补处理器','学校报到收据','学程完成依据','非升学培训求职','单位发行与失效','正式任务周期','新旧工资单写入','跨年唯一支付键','用途授权与付款','共享时间预约']}
    for prefix,key in [('10','caseId'),('20','testId')]:
        for r,gap in zip(inputs(prefix),gaps[prefix],strict=True):
            add(r[key],'正式P2',r['scenario'],'提交情境对应行动，读取前后状态和回执',r.get('expected',r.get('expectedBehavior')),gap+'待正式适配与审批','BLOCKED')
    probes=[('education','已完成数字考核','提交后跨年','条件机会存在，学历为空且现金不变'),('growth','仅有未完成健康计划','请求T080进度','拒绝且进度行数为零'),('payroll','已部分支付后跨年','重送原付款命令','返回相同回执，整份含RNG快照不变，仍欠60'),('time','已完成当年岗位任务','同年再次工作，再推进一年工作','同年拒绝且快照不变，下一年可实际完成')]
    for name,pre,act,expected in probes:
        result=unittest.TextTestRunner(stream=sys.stdout,verbosity=2).run(Regressions('test_'+name))
        add('REG-'+name,'隔离处理器',pre,act,expected,'正式P2仍待批','PASS' if result.wasSuccessful() else 'FAIL')
    assert len(matrix)==len({r[0] for r in matrix})==44
    with (HERE/'04_p2_test_matrix.csv').open('w') as f:
        w=csv.writer(f,lineterminator="\n");w.writerow(['id','layer','given','when','then','gap','status']);w.writerows(matrix)
    counts={status:sum(row[-1]==status for row in matrix) for status in ('PASS','FAIL','BLOCKED')}
    print('designed',len(matrix),'executed',counts['PASS']+counts['FAIL'],counts,'unimplemented executable P2 adapters',counts['BLOCKED'])
    return bool(counts['FAIL'])
if __name__=='__main__':sys.exit(main())

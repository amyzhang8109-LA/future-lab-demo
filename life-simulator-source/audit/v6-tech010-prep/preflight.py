"""FICTIONAL_QA_ONLY. Local candidate fragments, never registered in D04."""
import csv
import hashlib
import json
import platform
import sqlite3
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from importlib.metadata import version
from pathlib import Path
from threading import Barrier
from jsonschema import Draft202012Validator, ValidationError

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1]
D04 = SRC/'design/V6-D04'
RC = SRC/'design/V6-D03/release/P2-V1.0-RC'
sys.path[:0] = [str(D04), str(SRC/'prototypes/tech008')]
import validate
import test_gate

def write_csv(name, rows):
    with (HERE/name).open('w') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)

def read():
    with next(RC.glob('33_*')).open() as stream:
        return list(csv.DictReader(stream))

groups = read()
base = json.loads((D04/'fixtures/valid.json').read_text())
base['memoir'] = [dict(id='qa',sourceReceiptId=base['receipts'][0]['id'],achievementId=None)]
base['migration'] = [dict(id='qa',originalRef='qa',originalSHA256=hashlib.sha256(b'qa').hexdigest(),
                          oldVersion=1,legacyCredential=None)]
indexes = [
'FK immutable snapshot + branch lifeId distinct','person PK; day needs date evidence','FK versioned config',
'U(life,commandId); compare digest','U(life,domain,subject,originalPeriod,businessKey)',
'U(life,id); FK actor,receipt; exclude overlapping actor intervals','one per life/period',
'FK work receipt,contract,period','U(life,contract,period,obligation); FK payable',
'U(life,obligation,period,paymentInstance)','FK same paid receipt as journal.receiptId',
'one writer per life/period','U(life,id); FK issuer/eligibility/terms/capacity; unique active seat',
'FK public ranking version','FK score and later domain decision; no self-FK',
'U(life,effect,source,type); FK both committed; DAG','FK earlier payment; U(life,original) for full reversal',
'FK verified backup + hash','FK source and sharing consent']
nullable = {'originSnapshotRef','periodBudget','rankOrWaitlistTermsRef','reversalOf','recoveryCheckpointRef','memoirVisibility'}
def field_schema(name):
    if name in ('periodBudget','start','end','expiresAt'):
        return dict(type=['integer','null'] if name=='periodBudget' else 'integer',minimum=0)
    if name=='commandDigest':return dict(type='string',pattern='^[a-f0-9]{64}$')
    if name=='birthPrecision':return dict(enum=['year','day','unknown'])
    if name=='payrollMode':return dict(enum=['legacy_annual','verified_payment'])
    if name=='memoirVisibility':return dict(enum=['private','approved_shared',None])
    return dict(type=['string','null'] if name in nullable else 'string',minLength=1)

def sample(name):
    schema=field_schema(name)
    if 'enum' in schema:return schema['enum'][0]
    if 'minimum' in schema:return 3 if name=='end' else 1
    return 'a'*64 if name=='commandDigest' else 'qa-'+name

def probe(row):
    domain=row['currentOrCandidateDomain']
    fields=row['candidateField'].split(';')
    definition=dict(type='object',properties={k:field_schema(k) for k in fields},
                    required=fields,additionalProperties=False)
    obj={k:sample(k) for k in fields}
    is_array=row['candidateType']=='array<object>'
    fragment=dict(type='array',items=definition,minItems=1) if is_array else definition
    checker=Draft202012Validator(fragment)
    checker.validate([obj] if is_array else obj)
    for key in fields:
        for bad in (False,None):
            trial=dict(obj)
            if bad is None:del trial[key]
            else:trial[key]=bad
            if checker.is_valid([trial] if is_array else trial):
                raise AssertionError(key)
        if checker.is_valid([dict(obj,**{key:None})] if is_array else dict(obj,**{key:None})) != (key in nullable):
            raise AssertionError('nullability '+key)
    doc=deepcopy(base)
    if domain in doc:
        target=doc[domain] if domain=='meta' else doc[domain][0]
        target.update(obj)
        expected=fields[0]
    else:
        doc[domain]=[obj]
        expected=domain
    try:validate.validate(doc)
    except ValidationError as exc:
        if exc.validator!='additionalProperties' or expected not in exc.message:raise
        print(domain,fields,'old rejection:',exc.message)
    else:raise AssertionError('old schema accepted candidate')

class Checks(unittest.TestCase):
    def test_baseline(self):
        validate.validate(base)
        self.assertEqual(base['meta']['mode'],'FICTIONAL-QA-ONLY')
        self.assertTrue(all(h['enabled'] is False for h in base['history']))
    def test_version(self):
        trial=deepcopy(base)
        trial['meta']['schemaVersion']='6.0-p2-draft2'
        with self.assertRaises(ValidationError) as err:validate.validate(trial)
        self.assertEqual(err.exception.validator,'const')
    def test_edges(self):
        ids={('A','work'):1,('A','pay'):2,('A','due'):1,('B','work'):1}
        def legal(effect,source):
            return effect in ids and source in ids and effect[0]==source[0] and ids[source]<ids[effect]
        pay=('A','pay')
        for source in [('A','work'),('A','due')]:self.assertTrue(legal(pay,source))
        for source in [('B','work'),('A','missing'),pay]:self.assertFalse(legal(pay,source))
        self.assertFalse(legal(('A','work'),pay))
    def test_last_seat(self):
        with tempfile.TemporaryDirectory(dir=HERE) as folder:
            path=Path(folder)/'qa.sqlite'
            with sqlite3.connect(path) as db:
                db.execute('create table seat(id primary key, holder text)')
                db.execute('insert into seat values(1,null)')
            barrier=Barrier(2)
            def reserve(owner):
                with sqlite3.connect(path) as db:
                    barrier.wait(timeout=5)
                    return db.execute('update seat set holder=? where id=1 and holder is null',(owner,)).rowcount
            with ThreadPoolExecutor(2) as pool:
                self.assertEqual(sorted(pool.map(reserve,['a','b'])),[0,1])
            with sqlite3.connect(path) as db:
                holder=db.execute('select holder from seat').fetchone()[0]
                self.assertIn(holder,['a','b'])
                db.execute('create table decisions(owner primary key)')
                def issue(owner):
                    return db.execute('insert into decisions select holder from seat where holder=?',(owner,)).rowcount
                self.assertEqual(issue('unlocked'),0)
                self.assertEqual(issue(holder),1)
    def test_time(self):
        def reserve(start,end):
            return start<end and not (start<13 and 11<end)
        self.assertFalse(reserve(12,14))
        self.assertTrue(reserve(13,14))
    def test_unique_payment(self):
        with sqlite3.connect(':memory:') as db:
            db.execute('create table paid(life,obligation,period,part,cmd,unique(life,obligation,period,part))')
            db.execute("insert into paid values('A','o',1,1,'cmd1')")
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("insert into paid values('A','o',1,1,'cmd2')")
            db.execute("insert into paid values('A','o',1,2,'cmd3')")
            self.assertEqual(db.execute('select count(*) from paid').fetchone()[0],2)
    def test_rollback(self):
        with sqlite3.connect(':memory:') as db:
            db.execute('create table facts(kind primary key,value)')
            before=[('snapshot',1),('rng',54),('revision',0),('balance',300)]
            db.executemany('insert into facts values(?,?)',before)
            db.commit()
            with self.assertRaises(sqlite3.IntegrityError),db:
                db.execute('update facts set value=value+1')
                db.executemany('insert into facts values(?,?)',[('journal',1),('receipt',1),('outbox',1),('receipt',2)])
            self.assertEqual(db.execute('select * from facts order by rowid').fetchall(),before)
    def test_existing_pay_replay(self):
        r=test_gate.Contract()
        with tempfile.TemporaryDirectory(dir=HERE) as folder:
            r.db=Path(folder)/'qa.sqlite'
            r.now=100
            test_gate.setup(r.db)
            with sqlite3.connect(r.db) as db:
                db.execute('insert into lives values(?,?)',('p',json.dumps(test_gate.initial(100))))
            r.solved()
            r.do('accept',op=r.s['c']['opportunityInstanceId'])
            r.do('report')
            task=r.do('work')['id']
            r.do('accrue')
            r.do('pay',task=task,amount=40)
            r.do('advance')
            before=r.s
            r.do('pay',task=task,amount=40)
            print('TECH008 new cmd, same task and amount',before['cash']['person'],r.s['cash']['person'])
            self.assertEqual(before,r.s,'same intended installment under a new command')

if __name__=='__main__':
    print('FICTIONAL_QA_ONLY',platform.platform(),sys.version,sqlite3.sqlite_version,version('jsonschema'))
    print('source SHA256')
    for path in [next(RC.glob(n+'_*')) for n in ('01','17','29','30','31','32','33','34')]+[
        next(D04.glob(n+'_*')) for n in ('01','02','03')]+[D04/'snapshot.schema.json',D04/'validate.py']+[
        next((SRC/'audit/v6-tech009').glob(n+'_*')) for n in ('01','03','04','07')]:
        print(hashlib.sha256(path.read_bytes()).hexdigest(),path.relative_to(SRC))
    inventory=[]
    for i,(row,index) in enumerate(zip(groups,indexes,strict=True),1):
        name=f'field_{i:02}'
        setattr(Checks,'test_'+name,lambda self,r=row:probe(r))
        domain=row['currentOrCandidateDomain']
        old=validate.SCHEMA['properties'].get(domain)
        parent=old.get('items',old) if old else validate.SCHEMA
        fields=row['candidateField'].split(';')
        assert parent['additionalProperties'] is False
        assert not set(fields).intersection(parent['properties'])
        inventory.append(dict(id=name,gate=row['gateId'],domain=domain,fields=row['candidateField'],
            existing='字段不存在' if old else '根实体不存在',reject='additionalProperties=false @ '+(domain if old else 'root'),
            candidateType=row['candidateType'],required=row['requirednessProposal'],
            nullable=','.join(nullable.intersection(fields)) or 'none',
            safeDefault='不推定；null仅表示未设置' if nullable.intersection(fields) else '无，缺失拒绝新写入',
            indexOrFK=index,owner=row['proposedWriteOwner'],constraint=row['proposedInvariant'],
            version='6.0-p2-draft2 (proposal)',legacy=row['legacyBoundary']))
    write_csv('02_candidate_field_diff.csv',inventory)
    outcomes=[]
    for name in unittest.defaultTestLoader.getTestCaseNames(Checks):
        result=unittest.TextTestRunner(stream=sys.stdout,verbosity=2).run(Checks(name))
        outcomes.append(dict(id=name,layer='FICTIONAL_QA_ONLY',status='PASS' if result.wasSuccessful() else 'FAIL',
                             evidence='logs/run.txt#'+name))
    blockers=['独立分支创建器','旧版本迁移授权','正式摘要冲突协议','缺稳定分期身份','统一时间协调器','缺版本互斥路由','正式工资义务及对账','真实发行与锁位事务','挑战前资格快照','分域后续履约','真实浏览器配额及断电恢复','正式D06关联与只读投影','NPC范围和有效期','授权追加冲正']
    cases=[line.split('|')[1:4] for line in next(RC.glob('29_*')).read_text().splitlines() if line.startswith('|CORE-Q')]
    for (key,scenario,evidence),gap in zip(cases,blockers,strict=True):
        outcomes.append(dict(id=key,layer='正式 NOT_RUN',status='BLOCKED',evidence=scenario+' / '+evidence+' / '+gap+'待实施审批'))
    write_csv('06_preflight_test_matrix.csv',outcomes)
    print({k:sum(row['status']==k for row in outcomes) for k in ('PASS','FAIL','BLOCKED')})
    sys.exit(any(row['status']=='FAIL' for row in outcomes))

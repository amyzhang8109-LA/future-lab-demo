import json
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from engine import initialize, read, execute

class TransactionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = Path(self.tmp.name)/'lab.db'
        initialize(self.db)

    def step(self, action):
        revision = read(self.db)['revision']
        return execute(self.db, f'cmd-{revision}', revision, action)

    def test_duplicate_double_click_and_conflicting_payload(self):
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _:execute(self.db,'click',0,'register'), range(2)))
        self.assertEqual(*results)
        with self.assertRaisesRegex(ValueError,'id reused'):
            execute(self.db,'click',0,'exam')
        with self.assertRaisesRegex(ValueError,'revision conflict'):
            execute(self.db,'another',0,'register')
        s = read(self.db)
        self.assertEqual((s['revision'],len(s['ledger']),s['accounts']['personal']), (1,1,90))

    def test_fault_rolls_back_money_rng_receipts_and_revision(self):
        for revision,action in enumerate(('register','exam','offer','report')):
            before = read(self.db)
            with self.assertRaises(sqlite3.OperationalError):
                execute(self.db,'retry'+str(revision),revision,action,inject_failure=True)
            self.assertEqual(read(self.db), before)
            self.step(action)
        self.assertEqual(read(self.db)['accounts']['family'],780)

    def test_denied_unknown_expired_failure(self):
        for i, eligibility in enumerate((False,None)):
            path=Path(self.tmp.name)/str(i)
            initialize(path,eligibility=eligibility)
            before=read(path)
            with self.assertRaisesRegex(ValueError,'eligibility'):
                execute(path,'a',0,'register')
            self.assertEqual(before,read(path))
        self.step('advance')
        with self.assertRaisesRegex(ValueError,'expired'):
            self.step('register')
        path=Path(self.tmp.name)/'failed'
        initialize(path,seed=56)
        execute(path,'a',0,'register')
        self.assertEqual(execute(path,'b',1,'exam')['phase'],'failed')
        with self.assertRaises(ValueError):
            execute(path,'c',2,'offer')
        self.assertEqual(execute(path,'d',2,'hire')['job'],'普通岗')

    def test_parallel_lives(self):
        initial = read(self.db)
        evidence = {}
        for branch in ('enroll','decline'):
            self.db = Path(self.tmp.name)/branch
            initialize(self.db)
            self.assertEqual(initial,read(self.db))
            for action in ('register','exam','offer'):
                self.step(action)
            for action in (('report','study') if branch=='enroll' else ('exit','hire')):
                self.step(action)
            with self.assertRaises(ValueError):
                self.step('graduate')
            snapshots={}
            for year in range(1,11):
                self.step('advance')
                if branch=='enroll' and year==4:
                    self.step('graduate')
                    self.step('hire')
                if year in (1,3,5,10):
                    s=read(self.db)
                    self.assertEqual(sum(s['accounts'].values()),101000)
                    self.assertEqual(s['accounts']['personal'],90+(max(0,year-4)*300 if branch=='enroll' else year*180))
                    self.assertEqual(s['credential'],'本科' if branch=='enroll' and year>=4 else '高中')
                    snapshots[year]=s
            evidence[branch]=snapshots
        Path('evidence/parallel.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    unittest.main()

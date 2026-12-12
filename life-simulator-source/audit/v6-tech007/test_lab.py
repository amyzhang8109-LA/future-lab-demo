import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from lab import OPENING, execute, init, state


class Run:
    def __init__(self, path, **overrides):
        self.path = path
        init(path, **overrides)

    def do(self, action, **params):
        key = f"{self.s['revision']+1}-{action}"
        execute(self.path, key, key, action, params)
        return key

    @property
    def s(self):
        return state(self.path)

    def hired(self):
        for a in ('apply', 'offer', 'accept', 'report'):
            self.do(a)

    def funded(self):
        for a in ('form', 'loan', 'invest'):
            self.do(a)

    def sell(self):
        self.do('open')
        self.do('buy')
        order = self.do('order')
        self.do('deliver', order=order)
        self.do('collect', order=order, amount=700)
        self.do('fee')
        return order


class Verification(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.r = Run(Path(tmp.name)/'life')

    def test_01_employment(self):
        r = self.r
        r.do('apply')
        self.assertEqual(r.s['history'], [])
        r.do('offer')
        r.do('accept')
        self.assertEqual(r.s['history'], [])
        entry = r.do('report')
        self.assertEqual(r.s['history'][0]['id'], entry)

    def test_02_no_salary_without_job(self):
        with self.assertRaises(ValueError):
            self.r.do('accrue')
        with self.assertRaises(ValueError):
            self.r.do('pay', task='none', amount=1)
        self.assertEqual(self.r.s['cash'], OPENING)

    def test_03_no_passive_skill(self):
        self.r.hired()
        self.r.do('advance')
        self.assertEqual((self.r.s['skills'], self.r.s['tasks']), (0, []))

    def test_04_work_once(self):
        self.r.hired()
        self.r.do('work')
        with self.assertRaises(ValueError):
            self.r.do('work')
        self.assertEqual(self.r.s['skills'], 1)

    def test_05_unpaid_and_partial_salary(self):
        r = self.r
        r.hired()
        t = r.do('work')
        r.do('accrue')
        self.assertEqual(r.s['cash'], OPENING)
        r.do('pay', task=t, amount=40)
        self.assertEqual(r.s['payroll'][t]['due']-r.s['payroll'][t]['paid'], 60)
        self.assertEqual(r.s['cash']['person'], 340)
        self.assertEqual(r.s['cash']['employer'], 19960)

    def test_06_transfer_history(self):
        r = self.r
        r.hired()
        old = r.s['history'][0]['id']
        r.do('work')
        r.do('advance')
        r.do('work')
        new = r.do('transfer')
        first, last = r.s['history']
        self.assertEqual((first['id'], first['endReceipt'], last['id']), (old, new, new))
        self.assertEqual((first['end'], last['start'], last['end']), (1,1,None))
        self.assertEqual((first['rate'], last['rate']), (100,150))

    def test_07_permit(self):
        for value in (False, None):
            r = Run(self.r.path.with_name(str(value)), permit=value)
            with self.assertRaises(ValueError):
                r.do('form')
            self.assertEqual(r.s['revision'], 0)

    def test_08_partner_refuses(self):
        people = self.r.s['people']
        people['partner']['goal'] = 'study'
        r = Run(self.r.path.with_name('refusal'), people=people)
        r.funded()
        before = r.s['cash']
        r.do('partner')
        self.assertFalse(r.s['partnerships'][0]['consent'])
        self.assertEqual(before, r.s['cash'])

    def test_09_funding_conserved(self):
        r = self.r
        r.funded()
        self.assertEqual([r.s['cash'][k] for k in ('person','family','firm')], [100,600,800])
        self.assertEqual(r.s['familyLoan'], 600)
        self.assertEqual(sum(r.s['cash'].values()), sum(OPENING.values()))

    def test_10_profit_vs_cash(self):
        r = self.r
        r.funded()
        o = r.sell()
        s = r.s
        self.assertEqual(s['sales']-s['cogs']-s['expense'], 250)
        self.assertEqual(s['cash']['firm']-800, -50)
        self.assertEqual(s['orders'][o]['price']-s['orders'][o]['collected'], 300)

    def test_11_replay(self):
        r = self.r
        k = r.do('loan')
        before = r.s
        self.assertEqual(execute(r.path,k,k,'loan')['id'],k)
        with self.assertRaises(ValueError):
            execute(r.path,'other',k,'loan')
        with self.assertRaises(ValueError):
            execute(r.path,k,k,'advance')
        self.assertEqual(r.s,before)

    def test_12_atomic_rollback(self):
        r = self.r
        before = r.s
        with self.assertRaises(sqlite3.OperationalError):
            execute(r.path,'cmd','loan1','loan',fail=True)
        self.assertEqual(r.s,before)
        with sqlite3.connect(r.path) as c:
            self.assertEqual(c.execute('SELECT count(*) FROM receipts').fetchone()[0],0)
        execute(r.path,'cmd','loan1','loan')
        self.assertEqual(r.s['familyLoan'],600)

    def test_13_partner_accepts(self):
        r = self.r
        r.funded()
        r.do('partner')
        self.assertTrue(r.s['partnerships'][0]['consent'])
        self.assertEqual((r.s['cash']['partner'],r.s['capital']['partner']), (50,50))

    def test_14_liquidation(self):
        r = self.r
        r.funded()
        o = r.sell()
        r.do('suspend')
        with self.assertRaises(ValueError):
            r.do('close')
        r.do('collect',order=o,amount=300)
        r.do('close')
        self.assertEqual((r.s['firm'],r.s['cash']['firm'],r.s['cash']['person'],r.s['familyLoan']),('closed',0,1150,600))

    def test_15_parallel(self):
        evidence = parallel(self.r.path.parent)
        self.assertEqual(evidence['work']['checkpoints']['10']['cash']['person'],1640)
        self.assertEqual(evidence['business']['checkpoints']['10']['cash']['person'],1150)


def parallel(folder):
    result = {}
    for route in ('work','business'):
        r = Run(folder/route)
        checkpoints = {}
        opening = r.s
        if route=='work':
            r.hired()
        else:
            r.funded()
            order = r.sell()
        for year in range(1,21):
            r.do('advance')
            if route=='work':
                task = r.do('work')
                r.do('accrue')
                rate = r.s['payroll'][task]['due']
                r.do('pay', task=task, amount=rate-60 if year==1 else rate)
                if year==2:
                    r.do('transfer')
            elif year==5:
                r.do('suspend')
                r.do('collect',order=order,amount=300)
                r.do('close')
            s = r.s
            rebuilt = OPENING.copy()
            for row in s['journal']:
                rebuilt[row['source']] -= row['amount']
                rebuilt[row['target']] += row['amount']
            if rebuilt != s['cash']:
                raise AssertionError(f'{route} year {year} ledger mismatch')
            if year in (1,3,5,10,20):
                checkpoints[str(year)] = {k:s[k] for k in ('cash','familyLoan','firm','history','skills','payroll','sales','cogs','expense','orders','revision','rng')}
                checkpoints[str(year)]['lastReceipt'] = s['events'][-1]['id']
        result[route] = dict(initial=opening,checkpoints=checkpoints,events=s['events'],journal=s['journal'])
    if result['work']['initial'] != result['business']['initial']:
        raise AssertionError('fork origins differ')
    return result


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        Path('parallel.json').write_text(json.dumps(parallel(Path(d)),ensure_ascii=False,indent=2)+'\n')

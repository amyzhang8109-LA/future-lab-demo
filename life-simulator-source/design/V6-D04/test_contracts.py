import copy
import hashlib
import json
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from jsonschema import ValidationError
from validate import ROOT,STAGES,validate

class Contracts(unittest.TestCase):
    def setUp(self):
        self.d=json.loads((ROOT/'fixtures/valid.json').read_text())

    def reject(self):
        with self.assertRaises((ValidationError,ValueError)):
            validate(self.d)

    def test_valid(self):
        validate(self.d)

    def test_invalid_fixture(self):
        self.d=json.loads((ROOT/'fixtures/invalid.json').read_text())
        self.reject()

    def test_educational_checkpoints(self):
        for i in range(1,8):
            d=copy.deepcopy(self.d)
            ed=d['education'][0]
            ed['stages']=ed['stages'][:i]
            ed['credential']='fictional degree' if i==7 else None
            d['receipts']=d['receipts'][:i]
            d['meta']['revision']=i
            d['journal']=d['journal'][:1] if i>=5 else []
            for a in d['accounts']:
                a['closing']=a['opening']+({'family':-20,'company':20}.get(a['id'],0) if i>=5 else 0)
            for field in ['instruments','contracts','evidence','growth','promises','practices','outbox','causal']:
                d[field]=[]
            validate(d)
            self.assertEqual(d['receipts'][-1]['stage'],STAGES[i-1])

    def test_early_degree(self):
        self.d['education'][0]['stages'].pop()
        self.reject()

    def test_skip_shortlist(self):
        del self.d['education'][0]['stages'][2]
        self.reject()

    def test_three_annual_studies(self):
        for g in self.d['growth']:
            d=copy.deepcopy(self.d)
            e=next(e for e in d['evidence'] if e['id']==g['evidenceIds'][0])
            r=next(r for r in d['receipts'] if r['id']==e['receiptId'])
            for year in (1,2,3):
                r.update(actionId='ACT001',sourceHandler='fixture.study',time=year)
                e.update(start=year-1,end=year)
                with self.assertRaisesRegex(ValueError,'behavior provenance'):
                    validate(d)

    def test_expired_promise(self):
        self.d['promises'][0]['due']=0
        self.reject()

    def test_wrong_health_subject(self):
        self.d['practices'][0]['actorId']='n'
        self.reject()

    def test_cross_year_repeat(self):
        self.d['meta']['clockCursor']+=1
        g=self.d['growth'][0]
        g['evidenceIds']*=2
        g['progress']=2
        self.reject()

    def test_balance_and_arrears(self):
        validate(self.d)
        self.assertEqual([r['amountDue']-r['paid'] for r in self.d['contracts']],[60,100])
        self.assertEqual([r['closing'] for r in self.d['accounts']],[120,90,90])
        self.assertEqual([r['closing'] for r in self.d['instruments']],[10,22])

    def test_role_is_not_salary(self):
        self.d['contracts'][1]['paid']=100
        self.reject()

    def test_family_ledger(self):
        self.d['journal'][0]['source']='personal'
        self.reject()

    def test_interest_not_principal(self):
        self.d['instruments'][1]['closing']-=2
        self.reject()

    def test_unknown_history(self):
        self.d['history'][0]['localEffective']='1977-01-01'
        self.reject()

    def test_legacy_payload(self):
        raw=(ROOT.parents[1]/'tests/legacy-1955-v3-save.json').read_bytes()
        old=json.loads(raw)
        self.d['migration']=[dict(id='import1',originalRef='immutable:'+hashlib.sha256(raw).hexdigest(),
                                  originalSHA256=hashlib.sha256(raw).hexdigest(),oldVersion=old['version'],
                                  legacyCredential=old['life']['education'])]
        validate(self.d)
        self.assertEqual(self.d['migration'][0]['legacyCredential'],'婴儿')
        self.assertEqual(old['life']['cash'],516)
        self.assertEqual(raw,(ROOT.parents[1]/'tests/legacy-1955-v3-save.json').read_bytes())

class StorageModel(unittest.TestCase):
    """Isolated SQLite fault model, outside both the game and TECH003."""
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'qa.sqlite'
        with sqlite3.connect(self.path) as c:
            c.execute('CREATE TABLE log(command PRIMARY KEY, instance UNIQUE, revision UNIQUE, payload)')
            c.execute('CREATE TABLE state(revision, snapshot)')
            c.execute("INSERT INTO state VALUES(0,'initial')")

    def commit(self,key,instance,rev,payload,fault=None):
        c=sqlite3.connect(self.path)
        try:
            c.execute('BEGIN IMMEDIATE')
            prior=c.execute('SELECT instance,payload FROM log WHERE command=?',(key,)).fetchone()
            if prior:
                if prior!=(instance,payload):raise ValueError('changed replay')
                return 'replayed'
            if c.execute('SELECT revision FROM state').fetchone()[0]!=rev:raise ValueError('stale revision')
            c.execute('UPDATE state SET revision=?, snapshot=?',(rev+1,payload))
            if fault=='crash':return 'interrupted'
            c.execute('INSERT INTO log VALUES(?,?,?,?)',(key,instance,rev+1,payload))
            if fault=='save':raise OSError('injected save failure')
            c.commit()
            return 'committed'
        finally:
            c.close()

    def check_empty(self):
        with sqlite3.connect(self.path) as c:
            self.assertEqual(c.execute('SELECT * FROM state').fetchall(),[(0,'initial')])
            self.assertEqual(c.execute('SELECT COUNT(*) FROM log').fetchone()[0],0)

    def test_save_failure(self):
        with self.assertRaises(OSError):self.commit('x','i',0,'after','save')
        self.check_empty()

    def test_interrupted_close(self):
        self.commit('x','i',0,'after','crash')
        self.check_empty()

    def test_stale_writer(self):
        self.commit('a','i',0,'after')
        with self.assertRaisesRegex(ValueError,'stale'):self.commit('b','j',0,'other')

    def test_offline_reenter(self):
        self.commit('a','i',0,'after')
        self.assertEqual(self.commit('a','i',0,'after'),'replayed')
        with self.assertRaises(ValueError):self.commit('a','i',0,'different')
        with self.assertRaises(sqlite3.IntegrityError):self.commit('b','i',1,'after')
        with sqlite3.connect(self.path) as c:
            self.assertEqual(c.execute('SELECT revision FROM state').fetchone()[0],1)

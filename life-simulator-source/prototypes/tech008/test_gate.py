import json,random,sqlite3,tempfile,unittest
from pathlib import Path
from gate import *
from server import setup,submit,initial

def best_move(b):
    choices=[]
    for i in range(36):
        for j in (i+1,i+6):
            candidate=b.copy()
            if j<36 and swap(candidate,i,j):
                choices.append((len(matches(candidate)),i,j))
    return max(choices)[1:]

class Contract(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
        self.db=Path(tmp.name)/'lab';setup(self.db);self.now=100
        with sqlite3.connect(self.db) as c:c.execute('insert into lives values(?,?)',('p',json.dumps(initial(self.now))))
    @property
    def s(self):
        with sqlite3.connect(self.db) as c:return json.loads(c.execute('select body from lives').fetchone()[0])
    def do(self,a,**p):
        rev=self.s['revision']
        if a in ('answer','move','flip','hint','finish','abandon'):p['instance']=self.s['c']['challengeInstanceId']
        return submit(self.db,'p',str(rev),rev,a,p,self.now)
    def start(self,k='match'):self.do('start',kind=k,level='普通技术岗位',timed=True)
    def solved(self):
        self.start()
        while self.s['c']['rawScore']<40:
            i,j=best_move(self.s['c']['board']);self.do('move',i=i,j=j)
        self.do('finish')
    def test_boundaries(self):
        for level,(hi,lo,_) in LEVELS.items():
            for n,r in [(lo-1,'FAIL'),(lo,'WAITLIST'),(hi-1,'WAITLIST'),(hi,'PASS')]:self.assertEqual(grade(n,level),r)
    def test_moves_deadlock_and_replay(self):
        dead=[(i//6+i%6)%5 for i in range(36)];self.assertFalse(hint(dead));self.assertTrue(hint(playable(dead,random.Random(3))))
        self.start();before=self.s
        with self.assertRaises(ValueError):self.do('move',i=0,j=35)
        self.assertEqual(self.s,before)
        for _ in range(2):self.do('hint')
        with self.assertRaises(ValueError):self.do('hint')
        c=self.s['c']; replay=json.loads(json.dumps(c))
        for _ in range(4):
            i,j=hint(self.s['c']['board']);self.do('move',i=i,j=j);move(replay,i,j)
        self.assertEqual((self.s['c']['board'],self.s['c']['rawScore']),(replay['board'],replay['rawScore']))
    def test_expiry(self):
        self.start();self.now+=90
        with self.assertRaises(ValueError):self.do('hint')
        self.do('finish');self.assertEqual(self.s['c']['outcome'],'FAIL')
    def test_eligibility(self):
        for field in ('qualified','available','era','until','consent'):
            s=initial(100);ChallengeGate.start(s,dict(kind='match',level='基础岗位'),100)
            if field=='qualified':s[field]=False
            else:s['vacancy'][field]=0
            s['c']['rawScore']=45;ChallengeGate.step(s,'finish',{},101,'x')
            self.assertFalse(s['opportunities']);self.assertTrue(s['c']['reason'])
    def test_career(self):
        self.solved();s=self.s;self.assertEqual((s['skills'],s['journal'],s['history']),(0,[],[]))
        self.do('accept',op=s['c']['opportunityInstanceId'])
        with self.assertRaises(ValueError):self.do('work')
        self.do('report');t=self.do('work')['id'];bill=self.do('accrue')['id']
        self.assertEqual(self.s['cash']['person'],300);rec=self.do('pay',task=t,amount=40)
        self.assertEqual(rec['sources'],[bill]);self.do('advance');self.do('work');self.do('transfer')
        self.assertEqual((self.s['payroll'][t]['paid'],self.s['payroll'][t]['due'],self.s['cash']['person'],len(self.s['history'])),(40,100,340,2))
        print('CAREER',json.dumps(self.s['events'],ensure_ascii=False))
    def test_school(self):
        self.start('logic')
        for i in range(5):self.do('answer',value=self.s['c']['sequence']*(i+3))
        self.do('finish');self.assertTrue(self.s['opportunities']);self.assertIsNone(self.s['schoolCredential'])
        self.assertEqual(self.s['history'],[])
    def test_memory(self):
        self.start('memory');deck=self.s['c']['deck']
        for v in range(4):
            for i in range(8):
                if deck[i]==v:self.do('flip',i=i)
        self.do('finish');self.assertEqual(self.s['training'],[self.s['c']['commitReceiptId']]);self.assertEqual(self.s['skills'],0)
    def test_promotion(self):
        self.start('promotion')
        for i in range(5):self.do('answer',value=self.s['c']['sequence']*(i+3))
        self.do('finish');self.assertFalse(self.s['opportunities']);self.assertEqual(self.s['history'],[])
    def test_wallet(self):
        self.do('walk');self.assertEqual(self.s['cash']['person'],300)
        self.do('wallet',choice='归还');self.assertEqual((self.s['cash']['person'],self.s['cash']['client']),(305,19995))
        with self.assertRaises(ValueError):self.do('wallet',choice='归还')
    def test_wallet_desk(self):
        self.do('walk');self.do('wallet',choice='交给值班室');self.assertEqual(self.s['journal'],[])
    def test_abandon_retry(self):
        self.start();self.do('abandon')
        with self.assertRaises(ValueError):self.start()
        self.do('advance');self.start();self.assertEqual(len(self.s['attempts']),2)
    def test_idempotence_fault(self):
        self.do('walk');before=self.s
        args=(self.db,'p','decision',1,'wallet',{'choice':'归还'},100)
        with self.assertRaises(RuntimeError):submit(*args,fault=True)
        self.assertEqual(self.s,before)
        with sqlite3.connect(self.db) as c:self.assertEqual(c.execute('select count(*) from commands').fetchone()[0],1)
        r=submit(*args);self.assertEqual(r,submit(*args));self.assertEqual(self.s['revision'],2)
    def test_quiet_year(self):
        self.do('advance');self.assertIsNone(self.s['c']);self.assertEqual(self.s['journal'],[])
    def test_finish_replay(self):
        self.solved();s=self.s;c=s['c'];rev=s['revision']-1
        args=(rev,'finish',{'instance':c['challengeInstanceId']},self.now)
        self.assertEqual(submit(self.db,'p',str(rev),*args)['id'],c['commitReceiptId'])
        with self.assertRaises(ValueError):self.do('finish')
        self.assertEqual(self.s,s)
    def test_school_own_seat(self):
        s=initial(100);s['vacancy']['available']=False
        ChallengeGate.start(s,dict(kind='logic',level='普通技术岗位'),100)
        s['c']['rawScore']=4;ChallengeGate.step(s,'finish',{},101,'exam')
        self.assertTrue(s['opportunities']);self.assertIsNone(s['schoolCredential'])
    def test_promotion_with_experience_and_vacancy(self):
        for consent,available,outcome in ((True,True,True),(True,False,False),(False,True,False)):
            s=initial(100);s['history']=[{'id':'employee','end':None}];s['skills']=2
            s['vacancy'].update(consent=consent,available=available)
            ChallengeGate.start(s,dict(kind='promotion',level='竞争岗位'),100)
            s['c']['rawScore']=5;ChallengeGate.step(s,'finish',{},101,'evaluation')
            self.assertEqual(bool(s['opportunities']),outcome);self.assertEqual(s['history'],[{'id':'employee','end':None}])

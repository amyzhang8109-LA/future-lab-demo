"""FICTIONAL-QA-ONLY. One SQLite file per fork; no production imports."""
import json
import sqlite3
from contextlib import closing

OPENING = dict(person=300, family=1200, firm=0, employer=20000, supplier=0, client=20000, partner=100)

def initial():
    return dict(mode='FICTIONAL-QA-ONLY',year=0,revision=0,rng=54,cash=OPENING.copy(),
                journal=[],history=[],application='none',skills=0,tasks=[],payroll={},
                permit=True, familyConsent=True, familyLoan=0, capital={}, firm='absent',
                stock=0, orders={},sales=0,cogs=0,expense=0,partnerships=[],
                people={'partner':dict(alive=True,goal='trade',available=60,minimumReserve=30),
                        'client':dict(alive=True,demand=1)}, events=[])

def init(path, **fixture):
    s=initial()
    s.update(fixture)
    with closing(sqlite3.connect(path)) as c,c:
        c.execute('CREATE TABLE snapshot(body TEXT NOT NULL)')
        c.execute('CREATE TABLE receipts(command TEXT PRIMARY KEY,instance TEXT UNIQUE,request TEXT NOT NULL,body TEXT NOT NULL)')
        c.execute('INSERT INTO snapshot VALUES(?)',(json.dumps(s),))

def state(path):
    with closing(sqlite3.connect(path)) as c:
        return json.loads(c.execute('SELECT body FROM snapshot').fetchone()[0])

def need(ok,reason):
    if not ok:raise ValueError(reason)

def current(s):
    need(s['history'] and s['history'][-1]['end'] is None,'no active job')
    return s['history'][-1]

def apply(s,a,p,key):
    def transfer(src,dst,amount,kind):
        need(type(amount) is int and 0<amount<=s['cash'][src],'insufficient funds or invalid amount')
        s['cash'][src]-=amount
        s['cash'][dst]+=amount
        s['journal'].append(dict(receipt=key,year=s['year'],source=src,target=dst,amount=amount,kind=kind))
    def operating():
        need(s['firm']=='operating','firm not operating')
    def append_job(role):
        s['history'].append(dict(id=key,role=role,employer='employer',start=s['year'],end=None,
                                 endReceipt=None,rate=150 if role=='lead' else 100))
    if a=='apply':
        need(s['application']=='none','already applied')
        s['application']='applied'
    elif a=='offer':
        need(s['application']=='applied' and s['cash']['employer']>=100,'employer review')
        s['application']='offered'
    elif a=='accept':
        need(s['application']=='offered','no offer')
        s['application']='accepted'
    elif a=='report':
        need(s['application']=='accepted','no accepted offer')
        s['application']='active'
        append_job('worker')
    elif a=='work':
        job=current(s)
        need(not any(t['year']==s['year'] for t in s['tasks']),'shift occupied')
        s['tasks'].append(dict(job=job['id'],year=s['year'],completed=key,subtype='fixture inspection'))
        s['skills']+=1
    elif a=='accrue':
        job=current(s)
        need(s['tasks'] and s['tasks'][-1]['year']==s['year'] and s['tasks'][-1]['job']==job['id'],'no completed shift')
        task=s['tasks'][-1]['completed']
        need(task not in s['payroll'],'period settled')
        s['payroll'][task]=dict(job=job['id'],due=job['rate'],paid=0,source=key)
    elif a=='pay':
        bill=s['payroll'].get(p.get('task'))
        need(bill and 0<p['amount']<=bill['due']-bill['paid'],'no payable or excess')
        transfer('employer','person',p['amount'],'payroll')
        bill['paid']+=p['amount']
    elif a=='transfer':
        job=current(s)
        need(job['role']=='worker' and s['skills']>=2 and s['cash']['employer']>=150,'fixture vacancy or skill missing')
        job.update(end=s['year'],endReceipt=key)
        append_job('lead')
    elif a=='form':
        need(s['permit'] is True and s['firm']=='absent','permit or formation')
        s['firm']='registered'
    elif a=='loan':
        need(s['familyConsent'] is True and s['familyLoan']==0,'family consent or outstanding loan')
        transfer('family','person',600,'family loan')
        s['familyLoan']=600
    elif a=='invest':
        need(s['firm']=='registered' and 'person' not in s['capital'],'formation or prior capital')
        transfer('person','firm',800,'owner capital')
        s['capital']['person']=800
    elif a=='partner':
        need(s['firm']=='registered' and not s['partnerships'],'invalid negotiation')
        npc=s['people']['partner']
        agrees=npc['alive'] and npc['goal']=='trade' and npc['available']>=50 and s['cash']['partner']-50>=npc['minimumReserve']
        s['partnerships'].append(dict(id=key,actor='partner',consent=agrees))
        if agrees:
            transfer('partner','firm',50,'partner capital')
            s['capital']['partner']=50
    elif a=='open':
        need(s['permit'] is True and s['firm']=='registered' and s['capital'],'not funded or permitted')
        s['firm']='operating'
    elif a=='buy':
        operating()
        transfer('firm','supplier',600,'stock purchase')
        s['stock']+=1
    elif a=='order':
        operating()
        npc=s['people']['client']
        need(npc['alive'] and npc['demand']>0 and s['stock']>0,'no customer demand or supply')
        npc['demand']-=1
        s['orders'][key]=dict(customer='client',price=1000,delivered=False,collected=0)
    elif a=='deliver':
        operating()
        order=s['orders'][p['order']]
        need(not order['delivered'] and s['stock']>=1,'delivery unavailable')
        order['delivered']=True
        s['stock']-=1
        s['sales']+=order['price']
        s['cogs']+=600
    elif a=='collect':
        order=s['orders'][p['order']]
        need(order['delivered'] and 0<p['amount']<=order['price']-order['collected'],'invalid collection')
        transfer('client','firm',p['amount'],'customer collection')
        order['collected']+=p['amount']
    elif a=='fee':
        operating()
        need(s['expense']==0,'period fee settled')
        transfer('firm','supplier',150,'operations')
        s['expense']+=150
    elif a=='suspend':
        operating()
        s['firm']='liquidating'
    elif a=='close':
        need(s['firm']=='liquidating' and not s['stock'] and all(o['delivered'] and o['collected']==o['price'] for o in s['orders'].values()),'unresolved assets')
        # Single-owner liquidation only. Partner waterfall requires an approved agreement.
        need(set(s['capital'])=={'person'},'partner distribution unmapped')
        transfer('firm','person',s['cash']['firm'],'liquidation distribution')
        s['firm']='closed'
    elif a=='advance':
        s['year']+=1
    else:raise ValueError('unknown action')

def execute(path,cmd,instance,action,params=None,fail=False):
    p=params or {}
    request=json.dumps([instance,action,p],sort_keys=True)
    with closing(sqlite3.connect(path)) as c,c:
        c.execute('BEGIN IMMEDIATE')
        old=c.execute('SELECT request,body FROM receipts WHERE command=?',(cmd,)).fetchone()
        if old:
            need(old[0]==request,'command conflict')
            return json.loads(old[1])
        need(not c.execute('SELECT 1 FROM receipts WHERE instance=?',(instance,)).fetchone(),'duplicate instance')
        s=json.loads(c.execute('SELECT body FROM snapshot').fetchone()[0])
        apply(s,action,p,instance)
        s['revision']+=1
        s['rng']=(1664525*s['rng']+1013904223)%2**32
        receipt=dict(id=instance,action=action,year=s['year'],revision=s['revision'],params=p,
                     parent=s['events'][-1]['id'] if s['events'] else None)
        # Business dependencies can be older than the immediately preceding command.
        sources = []
        for prerequisite in {
            'offer':['apply'], 'accept':['offer'], 'report':['accept'],
            'invest':['form','loan'], 'open':['form','invest','partner'],
            'buy':['open'], 'order':['buy'], 'suspend':['open'],
            'close':['suspend','collect','invest']
        }.get(action, []):
            sources.extend([e['id'] for e in s['events'] if e['action']==prerequisite][-1:])
        if action in ('work','accrue'):
            sources.append(current(s)['id'])
        if action in ('accrue','transfer'):
            sources.extend(t['completed'] for t in (s['tasks'][-1:] if action=='accrue' else s['tasks']))
        if action=='pay':
            sources.append(s['payroll'][p['task']]['source'])
        if action in ('deliver','collect'):
            sources.append(p['order'])
        if action=='collect':
            sources.extend(e['id'] for e in s['events'] if e['action']=='deliver' and e['params']['order']==p['order'])
        receipt['sources']=sources
        receipt['postings']=[row for row in s['journal'] if row['receipt']==instance]
        s['events'].append(receipt)
        c.execute('UPDATE snapshot SET body=?',(json.dumps(s),))
        c.execute('INSERT INTO receipts VALUES(?,?,?,?)',(cmd,instance,request,json.dumps(receipt)))
        if fail:raise sqlite3.OperationalError('fixture fault before commit')
        return receipt

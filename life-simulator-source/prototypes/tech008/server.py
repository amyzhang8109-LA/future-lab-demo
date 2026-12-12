import argparse
import copy
import json
import secrets
import sqlite3
import time
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from gate import ChallengeGate,lab,require

ROOT=Path(__file__).parent
def initial(now):
    s=lab.initial()
    s.update(c=None,attempts=[],opportunities={},training=[],qualified=True,schoolCredential=None,
             vacancy=dict(available=True,era=1986,until=now+86400,consent=True,employer='employer'),
             schoolSeat=dict(available=True,era=1986,until=now+86400,consent=True,schoolId='qa-technical-school'),
             wallets={},reportSource=None,preparation='')
    return s

def setup(db):
    with closing(sqlite3.connect(db)) as c,c:
        c.execute('create table if not exists lives(id text primary key,body text)')
        c.execute('create table if not exists commands(life text,id text,request text,receipt text,primary key(life,id))')

def perform(s,a,p,now,rid):
    sources=[]
    if a=='start':
        ChallengeGate.start(s,p,now);s['c']['startReceipt']=rid;s['c']['effectSourceIds'].append(rid)
    elif a in ('move','hint','answer','flip','finish','abandon'):
        c=s['c'];require(c is not None and p['instance']==c['challengeInstanceId'],'挑战实例不符')
        sources=c['effectSourceIds'].copy() if a in ('finish','abandon') else [c['startReceipt']]
        ChallengeGate.step(s,a,p,now,rid)
        if a not in ('finish','abandon'):c['effectSourceIds'].append(rid)
    elif a=='prepare':
        words=p['text'][:120]
        s['preparation']='调查岗位：单位重视实际操作，过线后仍须接受和报到。' if any(w in words for w in ('问','调查','需要')) else '准备面试：相邻交换形成三连。准备不会改变资金或岗位。'
    elif a=='accept':
        op=s['opportunities'].get(p['op'])
        require(op and op['kind']=='match' and op['status']=='offer_eligible' and s['vacancy']['available'] and s['vacancy']['consent'] and s['qualified'] and s['vacancy']['era']==1986+s['year'] and s['vacancy']['until']>=now,'没有可接受的岗位')
        sources=[op['source']]
        for step in ('apply','offer','accept'):lab.apply(s,step,{},rid)
        op.update(status='accepted',accepted=rid);s['vacancy']['available']=False
    elif a in ('report','work','accrue','pay','transfer','advance'):
        if a=='report':sources=[next((v['accepted'] for v in s['opportunities'].values() if v['status']=='accepted'),'')]
        if a=='work':sources=[lab.current(s)['id']]
        if a=='accrue' and s['tasks']:sources=[s['tasks'][-1]['completed']]
        if a=='pay':
            bill=s['payroll'].get(p['task']);require(bill,'没有应付工资');sources=[bill['source']]
        if a=='transfer':sources=[t['completed'] for t in s['tasks']]
        lab.apply(s,a,p,rid)
    elif a=='walk':
        k=str(s['year']);require(k not in s['wallets'],'本年度已经散步')
        found=s['rng']%3==0
        s['wallets'][k]=dict(found=found,source=rid,status='发现' if found else '平静',owner='client')
    elif a=='wallet':
        w=s['wallets'].get(str(s['year']));require(w and w['status']=='发现','没有待处理的钱包')
        choice=p['choice'];require(choice in ('归还','交给值班室'),'无此选项')
        sources=[w['source']];w['status']=choice
        if choice=='归还' and s['cash']['client']>=5:
            s['cash']['client']-=5;s['cash']['person']+=5
            s['journal'].append(dict(receipt=rid,year=s['year'],source='client',target='person',amount=5,kind='失主答谢'))
    else:raise ValueError('未知指令')
    return sources

def submit(db,life,cmd,rev,a,p,now=None,fault=False):
    now=int(time.time()) if now is None else now
    req=json.dumps([rev,a,p],sort_keys=True)
    with closing(sqlite3.connect(db)) as c,c:
        c.execute('begin immediate')
        old=c.execute('select request,receipt from commands where life=? and id=?',(life,cmd)).fetchone()
        if old:
            require(req==old[0],'命令冲突');return json.loads(old[1])
        s=json.loads(c.execute('select body from lives where id=?',(life,)).fetchone()[0])
        require(rev==s['revision'],'版本已变化，请刷新')
        rid=f'r{rev+1}';before=s['cash'].copy()
        sources=perform(s,a,p,now,rid)
        s['revision']+=1;s['rng']=(1664525*s['rng']+1013904223)%2**32
        rec=dict(id=rid,action=a,input=p,sources=sources,at=now,year=s['year'],cashDiff={k:v-before[k] for k,v in s['cash'].items() if v!=before[k]})
        s['events'].append(rec)
        c.execute('update lives set body=? where id=?',(json.dumps(s),life))
        c.execute('insert into commands values(?,?,?,?)',(life,cmd,req,json.dumps(rec)))
        if fault:raise RuntimeError('precommit fault')
        return rec

def public(s):
    s=copy.deepcopy(s)
    if c:=s['c']:
        c['deck']=[v if i in c['pairs']+c['flipped'] else None for i,v in enumerate(c['deck'])]
    return s

class API(BaseHTTPRequestHandler):
    def send(self,body,mime,status=200,cookie=None):
        self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Cache-Control','no-store')
        if cookie:self.send_header('Set-Cookie',f'life={cookie}; HttpOnly; SameSite=Strict; Path=/')
        self.end_headers();self.wfile.write(body)
    def session(self):
        cookie=SimpleCookie(self.headers.get('Cookie',''));sid=cookie['life'].value if 'life' in cookie else ''
        with closing(sqlite3.connect(self.server.db)) as c,c:
            row=c.execute('select body from lives where id=?',(sid,)).fetchone()
            if row:return sid,json.loads(row[0])
            sid=secrets.token_hex(24);s=initial(int(time.time()))
            c.execute('insert into lives values(?,?)',(sid,json.dumps(s)));return sid,s
    def do_GET(self):
        if self.path=='/state':
            sid,s=self.session();return self.send(json.dumps(public(s)).encode(),'application/json',cookie=sid)
        files={'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript'),'/style.css':('style.css','text/css')}
        if self.path not in files:return self.send(b'', 'text/plain',404)
        name,mime=files[self.path];self.send((ROOT/name).read_bytes(),mime)
    def do_POST(self):
        if self.path!='/cmd':return self.send(b'','text/plain',404)
        try:
            size=int(self.headers['Content-Length']);require(0<size<=4000,'请求过大')
            body=json.loads(self.rfile.read(size));sid,_=self.session()
            receipt=submit(self.server.db,sid,body['cmd'],body['rev'],body['action'],body['params'])
            self.send(json.dumps(receipt).encode(),'application/json',cookie=sid)
        except (ValueError,TypeError,KeyError) as e:self.send(json.dumps(str(e)).encode(),'application/json',409)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--db',required=True);parser.add_argument('--port',type=int,default=8008)
    args=parser.parse_args();setup(args.db);http=ThreadingHTTPServer(('127.0.0.1',args.port),API);http.db=args.db;http.serve_forever()

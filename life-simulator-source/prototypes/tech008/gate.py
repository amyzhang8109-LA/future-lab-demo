"""Isolated, server-authoritative challenge state machine."""
import random
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'audit/v6-tech007'))
import lab

LEVELS={'基础岗位':(65,45,120),'普通技术岗位':(80,60,90),'竞争岗位':(90,75,75)}
def require(ok,msg):
    if not ok: raise ValueError(msg)

def matches(b):
    hit=set()
    for i in range(36):
        for step,allowed in ((1,i%6<4),(6,i<24)):
            if allowed and b[i]==b[i+step]==b[i+2*step]:
                hit.update((i,i+step,i+2*step))
    return hit

def swap(b,i,j):
    require(type(i)==type(j)==int and min(i,j)>=0 and max(i,j)<36,'格子无效')
    if abs(i//6-j//6)+abs(i%6-j%6)!=1:return False
    b[i],b[j]=b[j],b[i]
    if matches(b):return True
    b[i],b[j]=b[j],b[i]
    return False

def hint(b):
    for i in range(36):
        for j in (i+1,i+6):
            if j<36 and swap(b.copy(),i,j):return [i,j]
    return []

def board(r):
    while True:
        b=[]
        for i in range(36):
            colors=list(range(5))
            if i%6>=2 and b[-1]==b[-2]:colors.remove(b[-1])
            if i>=12 and b[-6]==b[-12] and b[-6] in colors:colors.remove(b[-6])
            b.append(r.choice(colors))
        if hint(b):return b

def playable(b,r):
    return b if hint(b) else board(r)

def move(c,i,j):
    b=c['board']
    require(swap(b,i,j),'交换须形成三连')
    r=random.Random(c['seed']+1009*c['moves'])
    while hit:=matches(b):
        c['rawScore']+=len(hit)
        for col in range(6):
            keep=[b[k] for k in range(col,36,6) if k not in hit]
            b[col::6]=[r.randrange(5) for _ in range(6-len(keep))]+keep
    c['board']=playable(b,r)
    c['moves']+=1

def grade(score,level):
    high,low,_=LEVELS[level]
    return 'PASS' if score>=high else 'WAITLIST' if score>=low else 'FAIL'

class ChallengeGate:
    @staticmethod
    def start(s,p,now):
        kind=p['kind']; level=p['level']
        require(kind in ('match','logic','memory','promotion') and level in LEVELS,'无此挑战')
        key=f"{kind}-{s['year']}"
        require(key not in s['attempts'],'本期已报名，请等待下一年')
        require(not s.get('c') or s['c']['status']=='closed','请先结束当前挑战')
        seed=s['rng'];r=random.Random(seed); deck=list(range(4))*2;r.shuffle(deck)
        c=dict(challengeInstanceId='run-'+key,opportunityInstanceId=key,actorId='person',
               eraYear=1986+s['year'],minigameType=kind,configVersion='BALANCING_DRAFT-1',
               seed=seed,attemptIndex=1,startedAt=now,finishedAt=None,rawScore=0,normalizedScore=0,
               outcome=None,commitReceiptId=None,effectSourceIds=[],status='active',level=level,
               timed=bool(p.get('timed',True)),board=board(r),deck=deck,flipped=[],pairs=[],moves=0,hints=2,
               deadline=now+LEVELS[level][2],lastHint=[],sequence=r.randrange(2,7))
        s['attempts'].append(key);s['c']=c

    @staticmethod
    def step(s,action,p,now,rid):
        c=s['c']; require(c and c['status']=='active','本轮已结束')
        kind=c['minigameType']
        expired=c['timed'] and now>=c['deadline']
        if action not in ('finish','abandon'):
            require(not expired,'时间已到，请提交成绩')
            if action=='move':
                require(kind=='match' and c['moves']<10,'本轮步数已用完');move(c,p['i'],p['j'])
            elif action=='hint':
                require(kind=='match' and c['hints']>0,'提示已用完')
                c['lastHint']=hint(c['board']);c['hints']-=1
            elif action=='answer':
                require(kind in ('logic','promotion') and c['moves']<5,'答题已结束')
                c['rawScore']+=int(p['value']==c['sequence']*(c['moves']+3))
                c['moves']+=1
            elif action=='flip':
                i=p['i'];require(kind=='memory' and type(i)==int and 0<=i<8 and i not in c['pairs'] and c['moves']<24,'无法翻牌')
                if len(c['flipped'])==2:c['flipped']=[]
                require(i not in c['flipped'],'请选择另一张')
                c['flipped'].append(i);c['moves']+=1
                if len(c['flipped'])==2 and len({c['deck'][j] for j in c['flipped']})==1:
                    c['pairs']+=c['flipped'];c['rawScore']+=1
            else:raise ValueError('未知操作')
            return
        factor={'match':2,'logic':20,'promotion':20,'memory':25}[kind]
        score=min(100,c['rawScore']*factor)
        outcome='ABANDON' if action=='abandon' else grade(score,c['level'])
        c.update(normalizedScore=score,outcome=outcome,status='closed',finishedAt=now,commitReceiptId=rid)
        c['reason']=''
        if outcome!='PASS':return
        if kind=='memory':
            if len(c['pairs'])==8:s['training'].append(rid)
            return
        n=s['schoolSeat'] if kind=='logic' else s['vacancy']
        if not (s['qualified'] and n['available'] and n['era']==1986+s['year'] and n['consent'] and n['until']>=now):
            c['reason']='机会已失效或资格不足，可继续调查、训练或等待新机会';return
        if kind=='promotion' and not (s['history'] and s['skills']>=2):
            c['reason']='缺少岗位履历或实际任务经验';return
        s['opportunities'][c['opportunityInstanceId']]=dict(kind=kind,source=rid,status='offer_eligible')

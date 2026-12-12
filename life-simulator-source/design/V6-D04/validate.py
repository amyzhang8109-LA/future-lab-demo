"""Offline D04-A snapshot validation. No write access to the game."""
import json
import sys
from pathlib import Path
from collections import Counter
from jsonschema import Draft202012Validator, ValidationError

ROOT = Path(__file__).resolve().parent
SCHEMA = json.loads((ROOT/'snapshot.schema.json').read_text())
Draft202012Validator.check_schema(SCHEMA)
STRUCTURE = Draft202012Validator(SCHEMA)
STAGES = ['applied','examined','shortlisted','offered','enrolled','studying','graduated']
BEHAVIORS = {'T014':('ACT049','completed_self_commitment','promises'),
             'T080':('ACT058','completed_health_practice','practices')}

def check(condition, message):
    if not condition:
        raise ValueError(message)

def validate(d):
    STRUCTURE.validate(d)
    index = {}
    for table, rows in d.items():
        if table in ('meta','outbox'):
            continue
        index[table] = {r['id']:r for r in rows}
        check(len(index[table])==len(rows), table+' duplicate id')
    def get(table,key):
        check(key in index[table], 'missing '+table+' '+str(key))
        return index[table][key]
    for h in d['households']:
        for member in h['members']:
            get('persons',member)
    for r in d['relations']:
        get('persons',r['actorId'])
        get('persons',r['otherId'])
        check(r['actorId']!=r['otherId'],'self relation')
    for r in d['promises']+d['practices']:
        get('persons',r['actorId'])
    for e in d['evidence']:
        get('receipts',e['receiptId'])
        check(any(e['id'] in g['evidenceIds'] for g in d['growth']), 'unconsumed growth evidence')
    for r in d['npcs']:
        get('persons',r['personId'])
    for r in d['companies']+d['instruments']:
        get('persons',r['ownerId'])
    for r in d['accounts']:
        get({'person':'persons','household':'households','company':'companies'}[r['ownerType']],r['ownerId'])
    receipts=d['receipts']
    check(d['meta']['revision']==len(receipts),'snapshot revision')
    for key in ('commandId','expectedRevision'):
        check(len({r[key] for r in receipts})==len(receipts),'duplicate '+key)
    check(len({(r['actionInstanceId'],r['stage']) for r in receipts})==len(receipts),'business replay')
    for i,r in enumerate(receipts):
        get('persons',r['actorId'])
        if r['targetId'] is not None:get('persons',r['targetId'])
        check(r['expectedRevision']==i and r['time']<=d['meta']['clockCursor'],'cursor')
        if r['parentId'] is not None:
            check(get('receipts',r['parentId'])['expectedRevision']<i,'causal order')
    for row in d['education']:
        get('persons',row['actorId'])
        get('history',row['opportunityId'])
        stages=[get('receipts',k) for k in row['stages']]
        check([r['stage'] for r in stages]==STAGES[:len(stages)] and
              all(r['actorId']==row['actorId'] for r in stages) and
              [r['expectedRevision'] for r in stages]==sorted(r['expectedRevision'] for r in stages),'education sequence')
        check((row['credential'] is not None)==(len(stages)==len(STAGES)),'credential timing')
    delta=Counter()
    paid=Counter()
    instruments=Counter()
    costs=Counter()
    for j in d['journal']:
        get('receipts',j['receiptId'])
        src=get('accounts',j['source'])
        dst=get('accounts',j['target'])
        check(src!=dst,'self transfer')
        v=j['amount']
        delta[src['id']]-=v
        delta[dst['id']]+=v
        costs[j['receiptId']]+=v
        if j['kind']=='salary':
            c=get('contracts',j['instrumentId'])
            check((src['ownerId'],dst['ownerId'])==(c['companyId'],c['actorId']),'salary parties')
            check(get('receipts',c['startReceipt'])['expectedRevision'] < get('receipts',j['receiptId'])['expectedRevision'],'salary before hire')
            paid[c['id']]+=v
        elif j['kind'] in ('loan','principal','investment','interest'):
            asset=get('instruments',j['instrumentId'])
            check(asset['kind']==('asset' if j['kind']=='investment' else 'debt'),'instrument type')
            check(asset['ownerId']==(dst if j['kind']=='loan' else src)['ownerId'],'instrument owner')
            instruments[asset['id']]+={'loan':v,'principal':-v,'investment':v,'interest':0}[j['kind']]
    for a in d['accounts']:
        check(a['opening']+delta[a['id']]==a['closing'],'cash reconciliation')
    for r in receipts:
        check(costs[r['id']]==r['cost'],'cash cost')
    for c in d['contracts']:
        get('companies',c['companyId'])
        r=get('receipts',c['startReceipt'])
        check(r['stage']=='employed' and r['actorId']==c['actorId'],'job receipt')
        check(paid[c['id']]==c['paid']<=c['amountDue'],'salary reconciliation')
    for a in d['instruments']:
        check(a['opening']+instruments[a['id']]==a['closing'],'instrument balance')
    seen=set()
    for g in d['growth']:
        get('persons',g['actorId'])
        if g['legacy']:
            check(not g['evidenceIds'],'legacy attribution')
            continue
        check(g['progress']==len(g['evidenceIds']),'progress mismatch')
        for eid in g['evidenceIds']:
            e=get('evidence',eid)
            r=get('receipts',e['receiptId'])
            check(e['end']>e['start'] and e['end']==r['time'] and r['stage']=='completed'
                  and r['actorId']==g['actorId'] and e['ruleVersion']==d['meta']['rulesVersion'],'completion evidence')
            key=(g['actorId'],g['ruleId'],r['actionInstanceId'],r['stage'])
            check(key not in seen,'duplicate effect')
            seen.add(key)
            if g['ruleId'] in BEHAVIORS:
                action,subtype,table=BEHAVIORS[g['ruleId']]
                origin=get(table,e['activityId'])
                check(r['actionId']==action and e['subtype']==subtype and r['sourceHandler']=='fixture.'+action
                      and origin['actorId']==g['actorId'],'behavior provenance')
                if table=='promises':
                    check(origin['created']<=e['start']<e['end']<=origin['due'],'promise window')
                else:
                    check((origin['start'],origin['end'])==(e['start'],e['end']),'practice window')
    for row in d['causal']+d['memoir']:
        get('receipts',row['sourceReceiptId'])
    for key in d['outbox']:
        get('receipts',key)
    for h in d['history']:
        if h['precision']=='unknown':
            check(h['localEffective'] is None,'unknown date')
        elif h['localEffective'] is not None:
            from datetime import date
            value=h['localEffective']
            check(len(value)==4 and value.isdigit() if h['precision']=='year' else date.fromisoformat(value).isoformat()==value,'date precision')

if __name__=='__main__':
    try:
        validate(json.loads(Path(sys.argv[1]).read_text()))
    except (ValueError,ValidationError) as error:
        print('INVALID',str(error).splitlines()[0])
        sys.exit(1)
    print('VALID',sys.argv[1])

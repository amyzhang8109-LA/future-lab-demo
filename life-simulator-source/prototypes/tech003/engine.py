"""Standalone synthetic campus. Only the SQLite commit makes an outcome visible."""
import json
import sqlite3
from contextlib import closing

def legacy_projection(save):
    if save['version'] != 3:
        raise ValueError('unsupported legacy schema')
    life = save['life']
    return dict(year=life['birthYear'] + life['age'], personal=life['cash'],
                family=life.get('parentsFund'), credential=life['education'],
                job=life['job'], rng=save['rng'], receipts=[], enrollment=None)

def require(condition, reason):
    if not condition:
        raise ValueError(reason)

def initialize(path, *, eligibility=True, seed=54):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS snapshot(id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS receipt(id TEXT PRIMARY KEY, revision INTEGER UNIQUE, body TEXT NOT NULL)')
        state = dict(revision=0, year=2000, person=dict(id='fixture-student', birth=1983),
                     phase='ready', credential='高中', job=None, yearsStudied=0, rng=seed,
                     accounts=dict(personal=100, family=900, school=0, employer=100000),
                     ledger=[], approval=dict(id='FICTIONAL-QA-ONLY', eligible=eligibility, closes=2000))
        db.execute('INSERT OR IGNORE INTO snapshot VALUES(1,?)', (json.dumps(state),))

def read(path):
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('BEGIN')
        state = json.loads(db.execute('SELECT body FROM snapshot WHERE id=1').fetchone()[0])
        state['receipts'] = [json.loads(r[0]) for r in db.execute('SELECT body FROM receipt ORDER BY revision')]
        return state

def move(state, source, target, amount, command):
    accounts = state['accounts']
    require(accounts[source] >= amount, 'insufficient funds')
    accounts[source] -= amount
    accounts[target] += amount
    state['ledger'].append(dict(command=command, year=state['year'], source=source, target=target, amount=amount))

def apply(s, action, key):
    phase = s['phase']
    if action == 'advance':
        s['year'] += 1
        if phase == 'studying':
            s['yearsStudied'] += 1
        if s['job']:
            move(s, 'employer', 'personal', 300 if s['job']=='技术岗' else 180, key)
        return
    if action == 'exit':
        require(phase in ('registered','passed','offered','reported','studying'), 'nothing to exit')
        s['phase'] = 'withdrawn'
        return
    if action == 'hire':
        require(not s['job'] and phase in ('graduated','withdrawn','failed'), 'no eligible fixture vacancy')
        s['job'] = '技术岗' if s['credential']=='本科' else '普通岗'
        return
    transitions = {'register':('ready','registered'), 'exam':('registered','passed'),
                   'offer':('passed','offered'), 'report':('offered','reported'),
                   'study':('reported','studying'), 'graduate':('studying','graduated')}
    require(action in transitions, 'unknown command')
    expected, target = transitions[action]
    require(phase == expected, 'invalid phase')
    if action in ('register','exam','offer','report'):
        require(s['approval']['eligible'] is True, 'eligibility unknown or denied')
        require(s['year'] <= s['approval']['closes'], 'window expired')
    if action == 'register':
        move(s,'personal','school',10,key)
    elif action == 'exam':
        s['rng'] = (1664525*s['rng'] + 1013904223) % 2**32
        s['examScore'] = s['rng'] % 100
        target = 'passed' if s['examScore'] >= 50 else 'failed'
    elif action == 'report':
        move(s,'family','school',120,key)
    elif action == 'graduate':
        require(s['yearsStudied'] >= 4, 'course incomplete')
        s['credential'] = '本科'
    s['phase'] = target

def execute(path, key, revision, action, *, inject_failure=False):
    require(isinstance(key,str) and key and type(revision) is int and isinstance(action,str), 'invalid command')
    with closing(sqlite3.connect(path, timeout=10)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        prior = db.execute('SELECT body FROM receipt WHERE id=?',(key,)).fetchone()
        if prior:
            receipt = json.loads(prior[0])
            require((receipt['action'],receipt['baseRevision']) == (action,revision), 'command id reused')
            return receipt
        state = json.loads(db.execute('SELECT body FROM snapshot WHERE id=1').fetchone()[0])
        require(state['revision'] == revision, 'revision conflict')
        before = state['phase']
        apply(state,action,key)
        state['revision'] += 1
        parent = db.execute('SELECT id FROM receipt WHERE revision=?',(revision,)).fetchone()
        dependencies = {'exam':'register','offer':'exam','report':'offer','study':'report',
                        'graduate':'study','hire':{'graduated':'graduate','withdrawn':'exit','failed':'exam'}.get(before),
                        'advance':'hire' if state['job'] else 'study' if before=='studying' else None}
        source_action = dependencies.get(action)
        history = (json.loads(row[0]) for row in db.execute('SELECT body FROM receipt ORDER BY revision DESC'))
        source = next((r['id'] for r in history if r['action']==source_action), None)
        receipt = dict(sourceReceipt=source, id=key, action=action, baseRevision=revision, revision=revision+1,
                       priorReceipt=parent[0] if parent else None, year=state['year'],
                       before=before, phase=state['phase'], credential=state['credential'],
                       job=state['job'], postings=[p for p in state['ledger'] if p['command']==key])
        db.execute('UPDATE snapshot SET body=? WHERE id=1',(json.dumps(state),))
        db.execute('INSERT INTO receipt VALUES(?,?,?)',(key,revision+1,json.dumps(receipt)))
        if inject_failure:
            raise sqlite3.OperationalError('injected persistence failure before commit')
        return receipt

"""QA-only consumers of committed behavior evidence; never imported by the game."""
import json
import sqlite3
from contextlib import closing

def growth_apply(db, rule, receipt_id, actor, subtype, age, allowed, threshold):
    """Read canonical receipts by id; identity and subtype come from the completed task."""
    with closing(sqlite3.connect(db)) as c, c:
        c.execute('BEGIN IMMEDIATE')
        row = c.execute('SELECT actor,subtype,age,minutes,done,instance FROM evidence WHERE id=?',(receipt_id,)).fetchone()
        if not row or allowed is not True or row[0]!=actor or row[1]!=subtype or row[2]<age or row[3]<=0 or row[4]!=1:
            return 'denied'
        result=c.execute('INSERT OR IGNORE INTO progress VALUES(?,?,?)',(actor,rule,row[5]))
        if not result.rowcount:
            return 'duplicate'
        count=c.execute('SELECT COUNT(*) FROM progress WHERE actor=? AND rule=?',(actor,rule)).fetchone()[0]
        return 'threshold' if count==threshold else 'recorded'

def init_growth(c):
    c.executescript('CREATE TABLE evidence(id PRIMARY KEY,actor,subtype,age,minutes,done,instance); CREATE TABLE progress(actor,rule,instance,PRIMARY KEY(actor,rule,instance));')

def school_apply(native, state, action, key):
    if state['approval']['id']!='FICTIONAL-QA-ONLY':
        raise ValueError('fixture only')
    if action=='shortlist':
        if state['phase']!='passed' or state['approval']['eligible'] is not True or state['year']>state['approval']['closes']:
            raise ValueError('invalid shortlist')
        state['phase']='shortlisted'
    elif action=='offer':
        if state['phase']!='shortlisted':
            raise ValueError('shortlist required')
        # Native offer still checks eligibility and the fixture window.
        state['phase']='passed'
        native(state,action,key)
    elif action=='exit' and state['phase']=='shortlisted':
        state['phase']='withdrawn'
    else:
        native(state,action,key)

import json,pathlib
p=pathlib.Path(__file__).parent
load=lambda n:json.loads((p/(n+'.json')).read_text())
a=load('actions'); t=load('talent_effects'); paths=load('paths'); d=load('decision_action_candidates'); h=load('history_action_candidates'); ids={x['id'] for x in a}; pi={x['id'] for x in paths}
assert len(a)==len(ids)==75
assert len(t)==len({x['talent_id'] for x in t})==120
assert {x['talent_id'] for x in t}=={f'T{i:03}' for i in range(1,101)}|{f'L{i:03}' for i in range(1,21)}
assert len(paths)==len(pi)==12
assert len(d)==len({x['choice_id'] for x in d})==36
assert len(h)==len({x['opportunity_id'] for x in h})==20
for x in a+t+paths+d+h: assert x['enabled'] is False
for x in t: assert x['action_ids'] and set(x['action_ids'])<=ids and set(x['path_ids'])<=pi; assert all(x['subtype_required'] in next(y['tags'] for y in a if y['id']==k) for k in x['action_ids'])
for x in paths:
 si={s['id'] for s in x['stages']}; assert len(si)==len(x['stages'])
 for s in x['stages']: assert set(s['action_ids'])<=ids and s['next_stage'] in si|{'completed'}
for x in d: assert set(x['planned_action_ids'])<=ids
for x in h: assert set(x['action_ids'])<=ids
print('PASS: 75 actions, 12 paths, 120 talents, 36 choices, 20 history opportunities; unique IDs, references, tags, stage targets, disabled defaults. Structural checks only.')

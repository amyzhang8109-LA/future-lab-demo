import json,pathlib
p=pathlib.Path(__file__).parent
load=lambda n:json.loads((p/n).read_text(encoding='utf8'))
t=load('talents.json');c=load('challenges.json');h=load('history_events_china.json')+load('history_events_world.json')+load('history_events_2026.json');idx=load('history_year_index.json');r=load('talent_draw_rules.json');links=load('history_talent_links.json');com=load('talent_combinations.json');aw=load('talent_awakening.json')
ids={x['id'] for x in t};hi={x['id'] for x in h}
assert len(ids)==len(t)==120 and len({x['id'] for x in c})==len(c)==30
assert len(hi)==len(h)
assert all(idx[str(y)] for y in range(1950,2026))
assert all(set(idx[str(y)])=={x['id'] for x in h if x['year']==y} for y in range(1950,2027))
assert sum(r['rarity_weights'].values())==100
assert all(set(x['talent_ids'])<=ids for x in com)
assert all(x['talent_id'] in ids for x in aw)
assert all(x['event_id'] in hi and x['talent_id'] in ids and not x['enabled'] for x in links)
assert all(not x['game_design']['execution_enabled'] for x in h if x['verification_status']!='verified')
print(f'PASS: {len(h)} historical candidates, {len(t)} talents, {len(c)} challenges, {len(com)} combinations, {len(aw)} awakening templates, {len(links)} disabled candidate links; 1950–2025 coverage. Structural checks only.')

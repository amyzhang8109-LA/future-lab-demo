"""Ordinary CREATE on a fresh local origin, UI clicks and reload. No state edits."""
from playwright.sync_api import sync_playwright
import json
from pathlib import Path
out=Path('../audit/v6-d05-01-009')
cases={'T011':(6,['0',None,'72']),'T024':(6,['地理',None,None,'山林']),'T031':(8,[None,'invest','20',None]),'T041':(4,[None,'底座']),'T051':(6,['2','齿轮车','6','2']),'T061':(3,[None,'6','1353']),'T071':(4,[None,None,None,'匀速',None]),'T085':(7,[None,'4',None]),'T091':(12,[None,None,None])}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for id,(age,steps) in cases.items():
  p=b.new_page(viewport={'width':390,'height':900},reduced_motion='reduce')
  p.set_default_timeout(6000)
  p.on('pageerror',lambda e:print(e))
  p.goto('http://localhost:3000/?version=009')
  seed=p.evaluate("""async ([id,startAge])=>{
  const {deals,randomLife}=await import('./domain/base.js'),{BrowserStore}=await import('./storage/db.js'),{LifeCoordinator}=await import('./engine/life.js')
  let seed=1;while(seed<5000&&!deals(seed,0).some(t=>t.id===id))seed++
  const db=await new BrowserStore().open(),lifeId=crypto.randomUUID(),talents=[id,...deals(seed,0).map(c=>c.id).filter(k=>k!==id).slice(0,2)]
  await new LifeCoordinator(db).dispatch({type:'CREATE',commandId:'start',lifeId,expectedRevision:0,payload:{...randomLife(seed),startAge,birthYear:1980,talents}})
  localStorage.setItem("v6-v1-last",lifeId);return seed}""",[id,age])
  def resume():
   p.reload();p.get_by_role('button',name='继续我的人生').click();p.get_by_role('button',name='成长',exact=True).click()
  resume()
  box=p.locator('[data-talent='+id+']')
  for i,a in enumerate(steps):
   if a and a!='invest':box.locator('input').first.fill(a)
   btn=box.locator('section button').nth(1 if a=='invest' else 0)
   old=btn.element_handle();btn.click();old.wait_for_element_state('hidden')
   box.get_by_text('#'+str(i+2)+'-1',exact=False).first.wait_for()
  resume()
  box.wait_for()
  data=p.evaluate("""async id=>{const {BrowserStore}=await import('./storage/db.js'),db=await new BrowserStore().open(),s=await db.load(localStorage.getItem('v6-v1-last'));if(s.qaOnly||s.lab008||s.focus009||s.historyOpportunityEnabled)throw Error('invalid realm');return [s.world009.episodes[id],s.accounts.personal,s.revision,s.world009.skills,s.edges.map(e=>e.id)]}""",id)
  print(id,seed,json.dumps(data,ensure_ascii=False))
  assert data[0]['step']==('resale' if id=='T031' else 'complete')
  box.scroll_into_view_if_needed();p.screenshot(path=out/('game-'+id+'.png'))
  p.close()

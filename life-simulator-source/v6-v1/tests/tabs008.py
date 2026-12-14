from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context()
 a=ctx.new_page()
 a.goto('http://localhost:3000/lab/008.html')
 a.locator('#start').click()
 a.locator('.paths008').wait_for()
 c=ctx.new_page()
 c.goto(a.url)
 c.locator('.paths008').wait_for()
 js="""async key=>{const {BrowserStore}=await import('./storage/db.js');const {LifeCoordinator}=await import('./engine/life.js');const db=await new BrowserStore().open('008'),lifeId=localStorage.getItem('qa008-last');const s=await db.load(lifeId);if(!key)return [s.revision,s.person.skill,s.reservations.length];try{await new LifeCoordinator(db).dispatch({lifeId,type:'ACTIVITY',payload:{id:'homework',period:s.year},commandId:key,expectedRevision:1});return 'ok'}catch(e){return e.message}}"""
 initial=a.evaluate(js,None);print(initial);assert initial==[1,2,3]
 assert a.evaluate(js,'A')=='ok'
 assert c.evaluate(js,'B')=='STALE_REVISION'
 assert c.evaluate(js,'A')=='ok'
 c.reload()
 assert c.evaluate(js,None)==[2,3.2,initial[2]+1]
 print('PASS Chromium two tabs stale revision, replay and reload',c.evaluate(js,None))

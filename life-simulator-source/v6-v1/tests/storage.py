from playwright.sync_api import sync_playwright
import os
url=os.getenv("GAME_URL","http://localhost:3010/")
with sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context("",executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(ctx.browser.version)
 p=ctx.new_page();p.goto(url)
 print(p.evaluate("""async()=>{
 const {BrowserStore}=await import('./storage/db.js'),{LifeCoordinator}=await import('./engine/life.js'),{draw}=await import('./domain/draw.js')
 const db=window.db=await new BrowserStore().open(), e=window.e=new LifeCoordinator(db)
 const act=window.act=(type,rev,payload={})=>e.dispatch({lifeId:'storage',commandId:crypto.randomUUID(),expectedRevision:rev,type,payload})
 await act('CREATE',0,{birthYear:1960,region:'山东兖州',family:'模拟',name:'测试',gender:'她',seed:11,profile:'B',talents:draw(11).slice(0,3).map(x=>x.id)})
 const race=await Promise.allSettled([act('NEXT',1),act('NEXT',1)])
 if(race.filter(r=>r.status==='fulfilled').length!==1)throw Error('CAS')
 const row=await db.read('storage')
 row.current.sha='corrupt'
 await new Promise(resolve=>{const tx=db.db.transaction('lives','readwrite');tx.objectStore('lives').put(row,'storage');tx.oncomplete=resolve})
 if((await db.load('storage')).revision!==1)throw Error('backup')
 await act('NEXT',1)
 return ['CAS and damaged head recovery',race.map(r=>r.status),(await db.load('storage')).revision]
 }"""))
 c=ctx.new_cdp_session(p)
 c.send('Storage.overrideQuotaForOrigin',{'origin':url.rstrip('/'),'quotaSize':1})
 print('quota controlled via CDP',c.send('Storage.getUsageAndQuota',{'origin':url.rstrip('/')})['quota'])
 p.wait_for_timeout(1500);print('before',c.send('Storage.getUsageAndQuota',{'origin':url.rstrip('/')}))
 result=p.evaluate("""async()=>{let error;try{await e.dispatch({lifeId:'storage',expectedRevision:2,type:'NEXT',commandId:Array.from({length:128},()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(60000))))).join('')})}catch(e){error=e.name}
 return [error,(await db.load('storage')).revision]}""")
 print('quota',result,'controlled exception + rollback' if result==['QuotaExceededError',2] else 'NOT_VERIFIED')
 c.send('Storage.overrideQuotaForOrigin',{'origin':url.rstrip('/')})
 print('post quota',p.evaluate("async()=> (await act('NEXT',"+str(result[1])+")).commitRevision"))
 crashed=[];p.on('crash',lambda page:crashed.append(True))
 try:p.goto('chrome://crash',timeout=3000)
 except Exception as err:print(str(err).splitlines()[0])
 ctx.new_page().wait_for_timeout(300);print('crash event',crashed)
 p=ctx.new_page();p.goto(url)
 p.get_by_text('继续',exact=False).click()
 print('after renderer restart',p.locator('footer').inner_text())
 assert p.locator('footer').inner_text().endswith(str(result[1]+1))
 print(p.evaluate("""async()=>{
 const {BrowserStore}=await import('./storage/db.js'),{lock}=await import('./domain/opportunity.js')
 const db=await new BrowserStore().open(),id='fixture-seat'
 const terms={eligible:true,capacity:1,mode:'GUARANTEED_CONDITIONAL'}
 await db.save({lifeId:id,holders:[]},null)
 const prev=await db.load(id)
 const attempts=await Promise.allSettled(['alice','bob'].map(async who=>{
 const copy=structuredClone(prev)
 lock(terms,copy.holders,who)
 await db.save(copy,prev)
 }))
 const row=await db.load(id)
 if(attempts.filter(x=>x.status==='fulfilled').length!==1||row.holders.length!==1)throw Error('oversold')
 return ['last seat isolated CAS',row.holders,attempts.map(x=>x.status)]
 }"""))
 ctx.close()

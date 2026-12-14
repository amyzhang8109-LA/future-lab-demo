from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context()
 a=ctx.new_page();c=ctx.new_page()
 for tab in (a,c):tab.goto('http://localhost:3000/?profile=qa009')
 print(b.version)
 js="""async ([op,id])=>{
 const {BrowserStore}=await import('./storage/db.js'),{LifeCoordinator}=await import('./engine/life.js'),{randomLife}=await import('./domain/base.js'),{options}=await import('./domain/story/core.js'),{starts}=await import('./lab/run009.js')
 const db=await new BrowserStore().open('009'),e=new LifeCoordinator(db)
 if(op==='create'){
 const lifeId=crypto.randomUUID()
 const s=await e.dispatch({type:'CREATE',payload:{...randomLife(id==='T041'?58:15),birthYear:1980,startAge:starts[id]},lifeId,commandId:'birth',expectedRevision:0})
 const prev=await db.load(lifeId),v=structuredClone(prev)
 v.person.talents=[{id,rank:id[0]==='L'?'legendary':'common'}]
 await db.save(v,prev)
 const o=options(v,id)[0]
 localStorage.setItem('trial',JSON.stringify({lifeId,expectedRevision:v.revision,type:'STORY009',payload:{id,period:v.year,token:o.token,answer:({count:'8',qualify:'0',meet:'阅读',learn:'2'})[o.key]||''}}))
 }
 const x=JSON.parse(localStorage.getItem('trial'))
 if(op==='read'){const s=await db.load(x.lifeId);db.db.close();return [s.revision,s.receipts.filter(r=>r.detail.story).length,s.world009.episodes[id].last,s.accounts.personal]}
 try{return (await e.dispatch({...x,commandId:op})).id}catch(err){return err.message}finally{db.db.close()}
}"""
 for k in a.evaluate("async()=>Object.keys((await import('./lab/run009.js')).starts)"):
  assert a.evaluate(js,['create',k])=='2-1',k
  assert c.evaluate(js,['stale',k])=='STALE_REVISION'
  assert c.evaluate(js,['create_retry',k])=='STALE_REVISION'
  c.reload()
  row=c.evaluate(js,['read',k])
  assert row[:3]==[2,1,'2-1']
  print('ISOLATED PASS',k,row)

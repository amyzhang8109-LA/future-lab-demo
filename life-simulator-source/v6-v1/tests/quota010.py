from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context('',executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=ctx.new_page();url='http://localhost:3000';p.goto(url)
 print(ctx.browser.version)
 c=ctx.new_cdp_session(p)
 c.send("Storage.overrideQuotaForOrigin",{"origin":url,"quotaSize":262144})
 p.evaluate("""async()=>{
 const {BrowserStore}=await import('./storage/db.js'),{LifeCoordinator}=await import('./engine/life.js'),{randomLife}=await import('./domain/base.js')
 window.db=await new BrowserStore().open()
 const e=new LifeCoordinator(db)
 window.submit=(type,rev,payload)=>e.dispatch({lifeId:'quota',expectedRevision:rev,commandId:'r'+rev,type,payload})
 await submit('CREATE',0,{...randomLife(14),birthYear:1960,startAge:8})
 }""")
 c.send('Storage.overrideQuotaForOrigin',{'origin':url,'quotaSize':65536})
 print(c.send('Storage.getUsageAndQuota',{'origin':url}))
 result=p.evaluate("""async()=>{
 db.db.close();const {BrowserStore}=await import("./storage/db.js");window.db=await new BrowserStore().open()
 const before=await db.read('quota')
 const proto=IDBObjectStore.prototype,put=proto.put
 proto.put=function(v,k){
 proto.put=put
 const a=new Uint8Array(16*1024*1024)
 for(let i=0;i<a.length;i+=65536)crypto.getRandomValues(a.subarray(i,i+65536))
 put.call(this,a,'pressure')
 return put.call(this,v,k)
 }
 let error
 const {LifeCoordinator}=await import("./engine/life.js");window.submit=(type,rev,payload)=>new LifeCoordinator(db).dispatch({lifeId:"quota",expectedRevision:rev,commandId:"r"+rev,type,payload});try{await submit('YEAR',1,{period:1968})}catch(e){error=e.name}
 return [error,(await db.read('quota')).current.sha===before.current.sha,!(await db.read('pressure'))]
 }""")
 print(result)
 c.send('Storage.overrideQuotaForOrigin',{'origin':url})
 if result==['QuotaExceededError',True,True]:
  print('CDP controlled quota PASS retry',p.evaluate("async()=> (await submit('YEAR',1,{period:1968})).commitRevision"))
 else:print('NOT_VERIFIED')

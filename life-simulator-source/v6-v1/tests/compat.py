"""Serve V1.0 modules under a test-only prefix in a disposable browser context."""
from playwright.sync_api import sync_playwright
from subprocess import check_output
from urllib.parse import urlsplit
import mimetypes
base="cff4c1a15237e2f018cf842bce78323a165c7135"
def old(route):
 path=urlsplit(route.request.url).path.removeprefix('/previous/')
 blob=check_output(['git','show',base+':life-simulator-source/v6-v1/'+path])
 route.fulfill(body=blob,content_type=mimetypes.guess_type(path)[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page()
 p.route('**/previous/**',old)
 p.goto('http://localhost:3000/')
 p.set_default_timeout(5000)
 sha=p.evaluate("""async()=>{
 const {LifeCoordinator}=await import('/previous/engine/life.js')
 const {draw}=await import('/previous/domain/draw.js')
 const {BrowserStore}=await import('/previous/storage/db.js')
 const db=await new BrowserStore().open()
 await new LifeCoordinator(db).dispatch({type:'CREATE',commandId:'initial',lifeId:'compat',expectedRevision:0,payload:{name:'旧局',gender:'她',birthYear:1960,region:'山东兖州',family:'工人家庭',talents:draw(54).slice(0,3).map(x=>x.id),profile:'C',seed:54,wish:''}})
 return (await db.read('compat')).current.sha
 }""")
 p.reload();p.get_by_text('继续我的人生',exact=False).click()
 p.get_by_role('button',name='父亲接夜班').click()
 p.locator('.outcome').wait_for()
 data=p.evaluate("""async()=>{
 const {BrowserStore,digest}=await import('/storage/db.js')
 const db=await new BrowserStore().open(),{current,backup}=await db.read('compat')
 return [await digest(backup.value),backup.value.accounts.family,current.value.accounts.family,current.value.household.version]
 }""")
 print(base,sha,data)
 assert data[0]==sha and data[2]-data[1]==6 and data[3]==1
 print("PASS V1 indexedDB compatibility")

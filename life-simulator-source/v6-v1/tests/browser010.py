"""Ordinary CREATE on a fresh local origin, UI clicks and reload. No state edits."""
from playwright.sync_api import sync_playwright
import os,subprocess,mimetypes
from urllib.parse import urlsplit
from pathlib import Path
out=Path('../audit/v6-d05-01-010/phase2')/('public' if os.getenv('GAME_URL') else 'legacy' if os.getenv('OLD009') else 'local')
if os.getenv('QA010'):out=Path('../audit/v6-d05-01-010/qa')
out.mkdir(exist_ok=True)
cases={'T011':(6,['0',None,'72']),'T024':(6,['地理',None,None,'山林']),'T031':(8,[None,'invest','20',None]),'T041':(4,[None,'底座']),'T051':(6,['2','齿轮车','6','2']),'T061':(3,[None,'6','1353']),'T071':(4,[None,None,None,'匀速',None]),'T085':(7,[None,'4',None]),'T091':(12,[None,None,None])}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1440]:
  id,age='T031',8
  p=b.new_page(ignore_https_errors=bool(os.getenv('GAME_URL')),viewport={'width':width,'height':900},reduced_motion='reduce')
  p.set_default_timeout(14000)
  p.on('pageerror',lambda e:print(e))
  legacy=os.getenv('OLD009')
  if legacy:
   def original(route):
    path=urlsplit(route.request.url).path
    if path=='/':path='/index.html'
    if path.endswith(('.js','.css','.json','.html')):
     return route.fulfill(body=subprocess.check_output(['git','show','dde8f4b:life-simulator-source/v6-v1'+path]),content_type=mimetypes.guess_type(path)[0])
    route.continue_()
   p.route('**/*',original)
  p.goto(__import__('os').getenv('GAME_URL','http://localhost:3000/'))
  seed=p.evaluate("""async ([id,startAge])=>{
  const {deals,randomLife}=await import('./domain/base.js'),{BrowserStore}=await import('./storage/db.js'),{LifeCoordinator}=await import('./engine/life.js')
  let seed=1;while(seed<5000&&!deals(seed,0).some(t=>t.id===id))seed++
  const db=await new BrowserStore().open(),lifeId=crypto.randomUUID(),talents=[id,...deals(seed,0).map(c=>c.id).filter(k=>k!==id).slice(0,2)]
  await new LifeCoordinator(db).dispatch({type:'CREATE',commandId:'start',lifeId,expectedRevision:0,payload:{...randomLife(seed),startAge,birthYear:1960,talents}})
  localStorage.setItem("v6-v1-last",lifeId);return seed}""",[id,age])
  def resume():
   p.reload();p.get_by_role('button',name='继续我的人生').click();p.get_by_role('button',name='成长',exact=True).click()
  resume()
  box=p.locator('[data-talent='+id+']')
  for i,a in enumerate([None,'invest','20']):
   if a=='20':box.locator('input').first.fill(a)
   btn=box.locator('section button').nth(1 if a=='invest' else 0)
   old=btn.element_handle();btn.click();old.wait_for_element_state('hidden')
  def hit(name):p.get_by_role('button',name=name,exact=True).click()
  hit('人生');p.locator('button',has_text='结算并进入').first.click()
  p.locator('header').filter(has_text='1969').wait_for()
  if legacy:
   hit('资产');assert not p.get_by_text('待收款 2',exact=False).count()
   p.screenshot(path=out/f'prior-{width}.png')
   p.unroute('**/*',original)
  resume()
  def title(expected):
   label=box.locator('small').first.inner_text()
   print(width,label)
   assert expected in label,label
  title('削铅笔服务')
  hit('人生');title('削铅笔服务')
  box.scroll_into_view_if_needed();p.screenshot(path=out/f'source-{width}.png')
  hit('资产')
  p.get_by_text('待收款 2',exact=False).first.wait_for()
  def snapshot():
   return p.evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open();return (await db.read(localStorage.getItem('v6-v1-last'))).current}""")
  before=snapshot()
  assert before['value']['accounts']['personal']==9.8
  p.screenshot(path=out/f'due-{width}.png')
  def collect():p.get_by_role('button',name='收取 2',exact=False).first.click()
  if width==390 and 'localhost' in p.url:
   p.evaluate("""()=>{const proto=IDBObjectStore.prototype,put=proto.put;proto.put=function(...args){
   proto.put=put;const request=put.apply(this,args);this.transaction.abort();return request}}""")
   collect();p.locator('.error').wait_for();assert '保存中断' in p.locator('.error').inner_text();print('abort',p.locator('.error').inner_text());assert snapshot()==before
   p.evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const save=BrowserStore.prototype.save;BrowserStore.prototype.save=function(){BrowserStore.prototype.save=save;throw new DOMException('BR07','QuotaExceededError')}}""")
   collect();p.locator('.error').filter(has_text="存储空间不足").wait_for();assert snapshot()==before
   print('BR07 injected quota + IDB abort rollback',before['sha']);p.screenshot(path=out/'quota.png')
  collect();p.get_by_text('已到账 2',exact=False).first.wait_for();resume();hit('资产')
  after=snapshot()['value'];assert after['accounts']['personal']==11.8 and after['accounts']['customer']==8
  assert not p.get_by_role('button',name='收取 2',exact=False).count()
  print(width,p.url,after['year'],after['world009']['orders'],after['journal'][-1]);p.screenshot(path=out/f'paid-{width}.png')
  hit('人生');title('二手书交易')
  p.close()

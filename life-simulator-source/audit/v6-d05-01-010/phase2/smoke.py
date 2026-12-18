from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path(__file__).resolve().parent
url='https://amyzhang8109-la.github.io/future-lab-demo/life-simulator-v6/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for width in (390,1440):
  p=b.new_page(ignore_https_errors=True,viewport={'width':width,'height':900},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(16000)
  p.on('pageerror',lambda e:print(e))
  p.on('requestfailed',lambda r:print(r.url,r.failure))
  p.on('response',lambda r:print(r.url,r.status) if r.status>=400 else None)
  def goto(path):
   r=p.goto(url+path);print(width,r.url,r.status);assert r.status==200
  def click(label):
   btn=p.get_by_role('button',name=re.compile('^'+label)).first
   if width==390:btn.tap()
   else:btn.click()
  def snap(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path=out/f'{name}-{width}.png')
  def read():
   return p.evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open();const s=await db.load(localStorage.getItem('v6-v1-last'));db.db.close();return [s.lifeId,s.year,s.revision,s.person.talents.map(c=>[c.id,c.rank]),s.accounts.personal]}""")
  goto("index.html");assert "010 RC" in p.title()
  click('开启新的人生');p.select_option('#startAge','8')
  click('下一步');click('下一步');p.get_by_placeholder('性别或称呼').fill('她')
  click('下一步');click('下一步')
  cards=p.get_by_role('button',name=re.compile(' · (普通|优质)$'))
  assert cards.count()==6
  for i in range(3): cards.nth(i).click()
  snap('cards')
  click('下一步');click('下一步');click('开启这一生')
  p.locator('footer').wait_for();before=read();assert len(before[3])==3
  click('结算并进入');p.wait_for_timeout(900);after=read();print(before,after)
  assert after[1]==before[1]+1 and after[3]==before[3]
  p.reload();click('继续我的人生');p.locator('footer').wait_for();assert read()==after;snap('resume')
  goto("lab/009.html");assert "010 RC" in p.title();p.locator('#list button').first.wait_for();assert p.locator('#list button').count()==110
  p.fill('#q','T031');click('T031');click('有无天赋对照')
  p.locator('#pair').filter(has_text='有天赋').wait_for();snap('lab');click('进入培养')
  p.locator('[data-talent=T031]').first.wait_for();click('调查同学')
  p.get_by_role('button',name=re.compile('^提供削笔')).first.wait_for()
  assert read()==after
  print(width,'PASS create talents YEAR reload resume lab isolation')
  p.close()

from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01-007')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':900});p.set_default_timeout(15000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)) or print(e))
  p.route('**/parent.html',lambda r:r.fulfill(content_type='text/html',body='<title>007</title>'))
  p.goto('http://localhost:3000/parent.html')
  p.set_content(f'<style>*{{margin:0;border:0}}</style><iframe width="{width}" height="900" sandbox="allow-scripts allow-same-origin" src="/?version=007"></iframe>')
  f=p.frame_locator('iframe')
  def click(label): f.get_by_role("button",name=re.compile("^"+label)).first.click()
  def shot(key,selector):
   f.locator(selector).first.evaluate("el=>el.scrollIntoView({block:'center'})")
   assert p.frames[-1].evaluate("document.documentElement.scrollWidth<=innerWidth")
   p.screenshot(path=out/f'{key}-{width}.png')
  def reload():
   frame=p.frames[-1]
   with frame.expect_navigation(wait_until='load'):
    frame.evaluate('location.reload()')
   f.locator('footer').wait_for()
  def read(qa):
   return p.frames[-1].evaluate("""async qa=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open(qa);const s=await db.load(localStorage.getItem(qa?'qa007-last':'v6-v1-last'));db.db.close();return [s.year,s.revision,s.household.art,s.person.skill,s.person.training?.math,s.person.talents.map(c=>[c.id,c.rank,c.awakened]),s.accounts.personal]}""",qa)
  f.get_by_role('button',name='开启新的人生').wait_for()
  p.frames[-1].evaluate("""() => {let n=0;const next=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1&&++n===2){delete crypto.getRandomValues;a[0]=15;return a}return next(a)}}""")
  click("开启新的人生");f.locator('#startAge').select_option('8')
  click('下一步');click('下一步');f.get_by_placeholder("性别或称呼").fill('她')
  click('下一步');click('下一步')
  click('绘画天赋');click('数字化思维');click('善于照顾他人');click('下一步');click('下一步');click('开启这一生')
  click('成长');shot("ordinary",'.cultivate')
  click('培养 · 学画画');f.locator('.growthResult').wait_for()
  normal=read(False);print(width,'ordinary',normal)
  assert normal[2]==1 and all(x[1] is None for x in normal[5])
  p.frames[-1].goto("http://localhost:3000/lab/?version=007")
  click('培养试玩');click('开启独立测试档')
  click('成长');shot('training','.cultivate')
  old=read(True)
  click('培养 · 完成课后练习')
  f.get_by_text("天赋额外 +0.1",exact=False).first.wait_for()
  assert read(True)[3]==old[3]+1.1
  click('人生');click('天赋推荐 · 学画画')
  f.get_by_text("天赋额外 +0.2",exact=False).first.wait_for()
  shot('painting','.growthResult')
  saved=read(True);reload();assert read(True)==saved and saved[2]==1.2
  for j in range(4):
   click('天赋推荐 · 数学训练')
   f.locator('.growthResult').filter(has_text='数学').wait_for()
   now=read(True);print(width,'math',now)
   assert now[4]==[1,2,3,4.35][j]
   if j==2:
    shot('awake','.growthResult');reload();assert read(True)==now
   if j<3:
    click('结算并进入');f.locator('header').filter(has_text=str(1989+j)).wait_for()
  shot('math','.growthResult')
  reload();assert read(True)==now and read(False)==normal and not errors
  print(width,'PASS persistence + separation')
  p.close()

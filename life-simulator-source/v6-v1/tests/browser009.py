from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01-009')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for width in [390,1440]:
  p=b.new_page(reduced_motion='reduce',viewport={'width':width,'height':900});p.set_default_timeout(7000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)) or print(e))
  p.route('**/parent.html',lambda r:r.fulfill(content_type='text/html',body='<title>009</title>'))
  p.goto('http://localhost:3000/parent.html')
  p.set_content(f'<style>*{{margin:0;border:0}}</style><iframe width="{width}" height="900" sandbox="allow-scripts allow-same-origin" src="/?version=009"></iframe>')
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
   p.wait_for_timeout(600)
  def read(qa):
   return p.frames[-1].evaluate("""async qa=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open(qa);const s=await db.load(localStorage.getItem(qa?'qa009-last':'v6-v1-last'));db.db.close();return [s.year,s.revision,s.household.art,s.person.skill,s.person.training?.math,s.person.talents.map(c=>[c.id,c.rank,c.awakened]),s.accounts.personal]}""",qa)
  f.get_by_role('button',name='开启新的人生').wait_for()
  p.frames[-1].evaluate("""() => {let n=0;const next=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1&&++n===2){delete crypto.getRandomValues;a[0]=52;return a}return next(a)}}""")
  click("开启新的人生");f.locator('#startAge').select_option('8')
  click('下一步');click('下一步');f.get_by_placeholder("性别或称呼").fill('她')
  click('下一步');click('下一步')
  click('聪慧好学');click('团队意识');click('发明家潜质');click('下一步');click('下一步');click('开启这一生')
  click('成长');shot("ordinary",'.path009')
  def step(id,name,answer=None):
   if answer:f.locator('[data-talent='+id+'] input').first.fill(answer)
   click(name)
  step('T001','完成分组练习','8')
  f.locator('.outcome').filter(has_text='节省').first.wait_for()
  shot('time','.outcome');before=read(False);reload();print(f.locator('body').inner_text()[:95]);
  if f.get_by_role('button',name='继续我的人生').count():click('继续我的人生')
  click('成长')
  assert read(False)==before
  step('T001','用剩余时间','6')
  f.locator('.outcome').filter(has_text='完成拓展').first.wait_for()
  click('人生');click('结算并进入')
  p.wait_for_timeout(400);after=read(False);print(width,before,after);assert after[0]==before[0]+1
  click("成长");f.get_by_role("button",name=re.compile("^参加校园数学挑战")).first.wait_for()
  shot("contest","[data-talent=T001]")
  step("T001","参加校园数学挑战","20")
  f.locator(".outcome").filter(has_text="完成挑战").first.wait_for()
  p.frames[-1].goto('http://localhost:3000/lab/009.html')
  f.locator('#q').fill('T031');click('T031');click('有无天赋对照')
  p.wait_for_timeout(400);print(f.locator('#pair').inner_text());assert '有天赋' in f.locator('#pair').inner_text()
  shot('pair','#pair');click('进入培养')
  for name,a in [('调查同学',None),('提供削笔',None),('实际交付','20'),('收取',None)]:step('T031',name,a)
  p.wait_for_timeout(500);shot('paid','.outcome');assert not errors
  p.close()

from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01-008')
url='http://localhost:3000/lab/008.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900});p.set_default_timeout(6500)
  p.on('pageerror',lambda e:print('ERROR',e))
  def click(text):p.get_by_role('button',name=re.compile('^'+text)).first.click()
  def shot(name,sel):
   p.locator(sel).first.evaluate("e=>e.scrollIntoView({block:'center'})")
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path=out/f'{name}-{w}.png')
  p.goto(url)
  p.locator('#list button').first.wait_for()
  assert p.locator('#list button').count()==110
  click('有无天赋对照')
  p.locator('#pair').filter(has_text='1.5 点').wait_for()
  print(w,p.locator('#pair').inner_text());shot('desk','#compare')
  click('进入培养');click('基础行动')
  p.locator('.growthResult').filter(has_text='0.2').first.wait_for()
  shot('study','.growthResult')
  p.reload();p.locator('footer').wait_for()
  click('人生');click('结算并进入');click('成长')
  click('延续行动')
  p.get_by_text(re.compile('.*已履行')).first.wait_for()
  print(w,'saved, next year PASS')
  for id in ['T031','T071','T084','L007']:
   p.goto(url);p.locator('#q').fill(id);click(id);click('进入培养')
   click('基础行动')
   if id=='T031':
    p.get_by_placeholder('作品或方案名',exact=False).fill('冬日星图');click('提交初稿')
    p.get_by_placeholder('数量',exact=True).fill('6');click('核验数量');click('确认收款')
    p.locator('.outcome').filter(has_text='订单到账').wait_for()
    shot('order','.outcome')
   if id=='T071':click('耐力专项')
   if id=='T084':click('家庭协助专项')
   p.locator('.paths008 summary').first.click()
   assert p.locator('.paths008 details details').count()==8
   print(w,id,'PASS')
  p.close()

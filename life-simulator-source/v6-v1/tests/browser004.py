from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01')
url='http://localhost:3000/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900})
  p.set_default_timeout(9000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def click(x):p.get_by_role('button',name=re.compile('^'+x)).first.click()
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
   p.screenshot(path=out/f'd05-{name}-{w}.png')
  p.goto(url+'?version=d05-01')
  click('随机人生');p.get_by_text('模拟前史',exact=False).first.wait_for()
  shot('preview')
  click('开启这一生');click('成长')
  sel=p.get_by_label('主要愿望')
  goal='WISH002' if sel.input_value()=='WISH001' else 'WISH001'
  sel.select_option(goal);click('确认修改愿望')
  p.get_by_text('愿望改变',exact=False).first.wait_for()
  shot('wish');p.reload();click('继续我的人生');click('成长')
  assert sel.input_value()==goal
  print(w,'random, wish, reload PASS',goal)
  p.goto(url+'lab/')
  p.locator('input').fill('T080');p.locator('summary').first.click()
  p.get_by_text('健康意识',exact=False).first.wait_for()
  click('因果图谱');click('延迟影响');shot('graph')
  click('人生案例')
  for case,y in zip('ABC',[2020,2035,2050]):
   click(case+' ·');p.get_by_text(f'{case} · {y}',exact=False).first.wait_for()
   shot(case);print(w,case,p.locator('main p').first.inner_text())
  click('契约报告');p.locator('select').select_option(label='FIXTURE')
  assert p.locator('summary').count()==22
  assert not errors,errors
  print(w,'query graph cases reports PASS')

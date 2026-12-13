from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-v1-003')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900})
  p.set_default_timeout(6000)
  p.on('pageerror',lambda e:print("ERROR",e))
  p.goto('http://localhost:3000/?version=1.0.2-003')
  def btn(label):return p.get_by_role('button',name=re.compile('^'+label)).first
  def hit(label):
   el=btn(label).element_handle();el.click();p.wait_for_function('x=>!x.isConnected',arg=el)
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path=out/f'{name}-{w}.png',full_page=True)
  def rev():return p.locator("footer").inner_text()
  hit("开启新的人生");p.select_option("#birthYear","1980");p.select_option("#startAge","18")
  hit("下一步");hit("下一步")
  f=p.get_by_placeholder("姓名")
  first=f.input_value();btn("随机换名").click();name=f.input_value()
  assert first and name and name!=first
  if w==1440:name="任小溪";f.fill(name)
  p.reload();assert f.input_value()==name
  p.get_by_placeholder("性别或称呼").fill("她");shot("identity")
  hit("下一步");hit("下一步")
  for i in range(3):p.locator("button").nth(i).click()
  hit("下一步");hit("下一步");hit("开启这一生")
  p.reload();hit("继续我的人生")
  assert name in p.inner_text("article")
  print(w,'UX213 PASS',name)
  old=rev();p.locator(".planner summary").click();assert rev()==old
  hit("下一阶段");assert rev()!=old and '已进入人生规划' in p.inner_text('.outcome')
  assert p.locator('.planner').evaluate('e=>e.open')
  shot("planning");print(w,'UX214 PASS',rev())
  old=rev()
  def preview(text):
   p.locator('textarea').fill(text);btn("预览行动").click()
   return p.inner_text('.intentResult')
  assert '请输入' in preview(' ')
  assert '没有找到' in preview('登上月球')
  assert '报到' in preview('打工')
  assert '已识别' in preview("学画画")
  btn('取消预览').click();assert '已取消' in p.inner_text('.intentResult') and rev()==old
  preview("学画画");hit("确认行动")
  assert '绘画 0 → 1' in p.inner_text(".outcome")
  shot("intent");print(w,"UX215 PASS",rev())
  hit("社交");p.locator(".personRow summary").first.click()
  mother=p.locator('.personRow').first
  before=mother.locator("summary").inner_text()
  mother.get_by_text("帮妈妈做家务",exact=True).click()
  p.locator(".personRow summary").first.click()
  assert before!=mother.locator('summary').inner_text() and "帮妈妈做家务" in mother.inner_text()
  shot('contacts');print(w,'UX217 PASS',before,mother.locator("summary").inner_text())
  hit('资产');hit('买入一股');hit('购买彩票')
  p.locator('[data-account=personal] summary').click()
  assert '支出 6' in p.inner_text('[data-account=personal]') and '余额 4' in p.inner_text('[data-account=personal]')
  p.locator('[data-account=exchange] summary').click()
  assert '累计收入 6' in p.inner_text('[data-account=exchange]')
  p.locator('[data-account=employer] summary').click()
  shot('ledger')
  btn('股票持仓').click();assert '股票' in p.evaluate('document.activeElement.textContent')
  print(w,'UX218 PASS',rev())
  p.close()

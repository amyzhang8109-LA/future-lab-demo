from playwright.sync_api import sync_playwright
from pathlib import Path
import re,os
out=Path('../audit/v6-v1-002')
url=os.getenv('GAME_URL','http://localhost:3000/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
 print(b.version)
 for w in [390,1440]:
  ctx=b.new_context(viewport={'width':w,'height':900})
  def page():
   t=ctx.new_page()
   t.set_default_timeout(10000)
   t.on('pageerror',lambda e: print('error',e))
   t.goto(url)
   return t
  p=page()
  def click(name):
   el=p.get_by_role('button',name=re.compile('^'+name)).first.element_handle()
   el.click()
   p.wait_for_function('el=>!el.isConnected',arg=el,polling=20)
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path=out/f'{name}-{w}.png',full_page=True)
   print(w,name,p.locator('article').inner_text(),p.locator('footer').inner_text())
  def exam(label,hits):
   p.get_by_role('button',name=re.compile('^'+label)).first.click()
   click('确认申请')
   for i in range(10):
    a,x,y=map(int,re.findall(r'\d+',p.locator('.exam006 h2').filter(has_text='？').last.inner_text()))
    correct=y+x-a
    if i==0:shot('quiz'+str(hits))
    click(str(correct)+'$' if i<hits else '(?!'+str(correct)+'$)[0-9]+$')
  click('开启新的人生')
  for _ in range(2):click('下一步')
  for name,val in [('姓名','林晓'),('性别或称呼','小林')]:p.get_by_placeholder(name).fill(val)
  for _ in range(2):click('下一步')
  for i in range(3):p.locator('button').nth(i).click()
  for _ in range(2):click('下一步')
  click('开启这一生')
  for year in range(1961,1978):
   click('结算并进入 '+str(year))
   if year==1966:
    click('去图书室')
    p.close();p=page();click('继续')
    assert '能力 1' in p.locator('article').inner_text()
    shot('child')
  shot('opportunities')
  orig=p
  p=page();click('继续');click('回忆');click('从此刻分叉');click('人生')
  exam('申请保障',10);click('接受机会');click('正式报到')
  for i in range(4):
   click('完成本学年');click('结算并进入')
  click('领取毕业证');click('成长');shot('degree')
  p=orig;p.bring_to_front()
  stale=page();p.bring_to_front()
  stale.get_by_text('人生档案').click();stale.get_by_role('button',name=re.compile('继续.*1977')).click()
  exam('参加排名',8)
  assert '候补' in p.inner_text('main')
  stale.get_by_role('button',name='申请保障名额').click()
  stale.get_by_role('button',name=re.compile('^确认申请')).click()
  assert '其他页面' in stale.get_by_role('alert').inner_text()
  print('stale refused');stale.close();p.bring_to_front()
  assert not p.get_by_role('button',name='应聘机械厂').count()
  click('结算并进入 1978');click('参加技能培训');exam('应聘',10);click('接受机会');click('正式报到');click('完成本期工作')
  click('社交');p.get_by_text('陪母亲',exact=False).first.click()
  assert '时间不够' in p.get_by_role('alert').inner_text()
  click('资产');click('领取分期');shot('paid')
  p.reload();click('人生档案');click('继续.*1978')
  assert '现金 18' in p.locator('article').inner_text()
  click('回忆');p.get_by_text('1981',exact=False).first.wait_for();shot('fork')
  print('PASS',w)
  ctx.close()

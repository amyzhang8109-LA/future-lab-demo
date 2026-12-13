from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01-005')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900})
  p.set_default_timeout(6000)
  p.on('pageerror',lambda e:print("ERROR",e))
  p.goto('http://localhost:3000/?version=d05-01-005')
  def btn(label):return p.get_by_role('button',name=re.compile('^'+label)).first
  def hit(label):
   el=btn(label).element_handle();el.click();p.wait_for_function('x=>!x.isConnected',arg=el)
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path=out/f'{name}-{w}.png',full_page=False)
  def rev():return p.locator("footer").inner_text()
  # Force only the creation seed for reproducible draw in this browser context.
  p.evaluate("""() => {let n=0;const next=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1&&++n===2){delete crypto.getRandomValues;a[0]=15;return a}return next(a)}}""")
  hit("开启新的人生");p.select_option("#birthYear","1980");p.select_option("#startAge","18")
  hit("下一步");hit("下一步")
  f=p.get_by_placeholder("姓名")
  first=f.input_value();btn("随机换名").click();name=f.input_value()
  assert first and name and name!=first
  if w==1440:name="任小溪";f.fill(name)
  p.reload();assert f.input_value()==name
  p.get_by_placeholder("性别或称呼").fill("她");shot("identity")
  hit("下一步");hit("下一步")
  assert btn("绘画天赋").count()==1
  for i in [0,1,4]:p.locator("button").nth(i).click()
  hit("下一步");hit("下一步");hit("开启这一生")
  p.on('dialog',lambda d:d.accept())
  def openPlan():
   if not p.locator('.planner').evaluate('e=>e.open'):p.locator('.planner summary').click()
  def capture(sel,name):
   p.locator(sel).first.evaluate("e=>e.scrollIntoView({block:'center'})")
   shot('fix-'+name)
  openPlan()
  p.get_by_placeholder('新计划',exact=False).fill('登上月球')
  hit("保存计划");openPlan()
  assert "没有找到" in p.inner_text('.goalRow')
  p.get_by_label("编辑计划").fill("画画");hit("保存修改")
  p.reload();hit('继续我的人生');openPlan()
  capture(".goalRow","plan")
  hit("执行计划");openPlan()
  assert "已执行" in p.inner_text(".goalRow")
  p.locator(".timeLedger summary").click()
  assert "剩余 10 点" in p.inner_text(".timeLedger")
  capture(".timeLedger","time")
  print(w,"plan reload execute and time PASS")
  hit("成长")
  p.locator("summary").filter(has_text="绘画天赋").first.click()
  p.get_by_text("绘画 0 → 1 · 天赋额外 +0",exact=False).first.wait_for()
  capture("summary:has-text('绘画天赋')","growth")
  print(w,"seed 15 actual T062 evidence PASS")
  hit("人生")
  hit("参加排名");hit("退出挑战")
  p.reload();hit('继续我的人生')
  assert "本轮其他申请已关闭" in p.inner_text("main")
  assert not btn("应聘机械厂").count()
  capture("main p:has-text('本轮其他申请')","lock")
  hit("结算并进入");assert btn("应聘机械厂").count()
  print(w,"quit lock reload next year PASS")
  p.goto('http://localhost:3000/lab/');btn("天赋验证").click();btn("运行对照").click()
  p.get_by_text("夹具结果 2",exact=False).wait_for()
  capture("article","talent");print(w,"fixture PASS")
  p.close()

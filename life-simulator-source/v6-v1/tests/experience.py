from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-v1-002')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':900})
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e: print('JS ERROR',e))
  p.goto('http://localhost:3000/')
  def btn(t):return p.get_by_role('button',name=re.compile(t)).first
  def hit(t):
   old=btn(t).element_handle();old.click()
   p.wait_for_function('x=>!x.isConnected',arg=old)
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert p.locator('nav button').count()==5 and p.locator('nav [aria-current]').count()==1
   box=p.locator('nav').bounding_box()
   assert abs(box['y']+box['height']-900)<1
   p.screenshot(path=out/f'{name}-{w}.png')
   print(w,name,p.locator('footer').inner_text())
  def intent(t):
   p.locator('textarea').fill(t);btn("预览行动").click()
  hit('开启新的人生');hit('下一步');hit('下一步')
  p.get_by_placeholder('姓名').fill('林晓');p.get_by_placeholder('性别或称呼').fill('小林')
  hit('下一步');hit('下一步')
  for i in range(3):p.locator('button').nth(i).click()
  hit('下一步');hit('下一步');hit('开启这一生')
  shot('baby')
  intent('想去打工');assert '未达到工作年龄' in p.inner_text('main')
  hit('父亲接夜班');shot('guardian')
  assert '家庭 60 → 66' in p.inner_text('.outcome')
  hit("下一阶段");shot("phase")
  assert '本阶段尚无结算变化' in p.inner_text(".outcome")
  for age in range(6):
   if age:
    hit(['','母亲参加夜校','父亲买鸡蛋','母亲为孩子','母亲安排半日','父亲筹备'][age])
   p.evaluate("window.scrollTo(0,document.body.scrollHeight)")
   assert btn('结算并进入').bounding_box()['y']+btn('结算并进入').bounding_box()['height']<=p.locator('nav').bounding_box()['y']
   hit('结算并进入')
   if age==0:shot('annual')
  shot('future'); assert '适应力 +1' in p.inner_text('.outcome')
  intent("帮妈妈做家务");hit('确认行动');assert '亲情' in p.inner_text('.outcome')
  intent('想学画画');shot('preview');hit("确认行动");shot('result')
  assert '绘画 0 → 1' in p.inner_text('.outcome')
  intent('想给家里买点东西');hit("确认行动");assert '个人 10 → 8' in p.inner_text('.outcome')
  intent('去月球');hit('仅记入计划');p.reload();hit('继续我的人生')
  assert '待办愿望 · 去月球' in p.inner_text('main')
  for tab in ['社交','资产','成长','回忆','人生']:hit('^'+tab+'$')
  print('browser native speech interface',p.evaluate('!!(window.SpeechRecognition||window.webkitSpeechRecognition)'))
  if btn('语音输入').count():
   session=p.context.new_cdp_session(p)
   session.send("Browser.setPermission",{"permission":{"name":"microphone"},"setting":"denied","origin":"http://localhost:3000","browserContextId":session.send("Target.getTargetInfo")["targetInfo"]["browserContextId"]})
   btn("语音输入").click()
   try:p.get_by_text("无法识别或麦克风",exact=False).wait_for(timeout=2000);print("native denial fallback PASS")
   except Exception:print("native denial NOT_VERIFIED")
  p.evaluate("""()=>{window.SpeechRecognition=class{start(){window.mock=this} stop(){this.onend()} abort(){this.onend()}}}""")
  hit('^人生$');btn('语音输入').click();btn('停止语音').click()
  btn('语音输入').click();p.evaluate("mock.onresult({results:[[{transcript:'跑步'}]]});mock.onend()")
  assert p.locator('textarea').input_value()=='跑步'
  btn('语音输入').click();p.evaluate("mock.onerror()")
  assert '麦克风未授权' in p.inner_text('main')
  p.evaluate("window.SpeechRecognition=window.webkitSpeechRecognition=undefined")
  hit('^人生$');assert '不支持语音' in p.inner_text('main')
  intent('去跑步');hit('确认行动')
  print(w,'UI PASS; speech callback only SIMULATED')
  p.close()

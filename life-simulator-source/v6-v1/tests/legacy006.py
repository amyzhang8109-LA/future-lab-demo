"""Use an isolated Chromium profile to create a genuine pre-lock save."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import subprocess,re
out=Path('../audit/v6-d05-01-006')
base='2278ec3d7906b62bfddd822ebdcfbd4d11f240f6'
url='http://localhost:3000/'
def old(route):
 path=urlsplit(route.request.url).path
 if path=='/':path='/index.html'
 if path.endswith(('.js','.json','.html','.css')):
  return route.fulfill(body=subprocess.check_output(['git','show',base+':life-simulator-source/v6-v1'+path]),content_type={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'}[Path(path).suffix])
 route.continue_()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':900})
 p.set_default_timeout(12000)
 p.route('**/*',old)
 p.goto(url)
 def click(label):p.get_by_role('button',name=re.compile('^'+label)).first.click()
 def read():
  return p.evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open();const row=(await db.read(localStorage.getItem('v6-v1-last'))).current;const s=row.value;db.db.close();return [row.sha,s.revision,s.roundLocks??null,s.receipts.find(r=>r.sourceHandler==='START')?.id]}""")
 click('开启新的人生');p.select_option('#startAge','17')
 click('下一步');click('下一步')
 p.get_by_placeholder('姓名').fill('旧档');p.get_by_placeholder('性别或称呼').fill('她')
 click('下一步');click('下一步')
 for j in range(3):p.locator('button').nth(j).click()
 click('下一步');click('下一步');click('开启这一生')
 click('申请保障');click('退出挑战')
 p.get_by_role('button',name='应聘机械厂').wait_for()
 state=read();print(base,state);assert state[2] is None and state[3]
 p.unroute('**/*',old)
 p.goto(url+'?version=006');click('继续我的人生')
 lock=p.get_by_text('本轮其他申请已关闭',exact=False)
 print('006',lock.inner_text(),read())
 assert state==read() and state[3] in lock.inner_text()
 assert not p.get_by_role('button',name='应聘机械厂').count()
 lock.evaluate("el=>el.scrollIntoView({block:'center'})")
 p.screenshot(path=out/'legacy.png')
 click('结算并进入 1978');click('应聘机械厂')
 p.keyboard.press('Escape')
 p.get_by_role('dialog').wait_for(state='detached')
 click('参加排名');click('确认申请')
 p.get_by_text('星河设计学院 · 第 1 题',exact=True).wait_for()
 print('legacy preserved, new year Escape + change application PASS',read())

"""Use an isolated Chromium profile to create a genuine pre-lock save."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import subprocess,re
out=Path('../audit/v6-d05-01-009')
base='78dddf1e5d516ea4d1c911ee2c835c31fe4adf51'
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
 p.locator('footer').wait_for()
 def snapshot():
  return p.evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open();const list=await db.read();const states=await Promise.all(list.map(x=>db.load(x)));db.db.close();return states}""")
 original=snapshot();assert len(original)==1
 p.unroute('**/*',old);p.goto(url+'?version=009');click('继续我的人生');click('回忆')
 click('创建升级副本');click('取消，返回选择');assert snapshot()==original
 click('创建升级副本');click('确认复制');p.wait_for_timeout(900)
 both=snapshot();assert original[0] in both and len(both)==2
 copy=next(x for x in both if 'talentVersion' in x)
 for key in ['person','accounts','journal']:assert copy[key]==original[0][key],key
 print('PASS',base,copy['upgrade009'],copy['lifeId'],copy['accounts'])
 p.screenshot(path=out/'legacy009.png')

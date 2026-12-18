from playwright.sync_api import sync_playwright
from pathlib import Path
import re
out=Path('../audit/v6-d05-01-010/phase2')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for k,width,steps in [('L003',390,[None,'buy','20',None]),('L009',1440,['自然',None,None])]:
  p=b.new_page(viewport={'width':width,'height':900},reduced_motion='reduce')
  p.set_default_timeout(20000)
  p.goto('http://localhost:3000/lab/009.html')
  def click(label):p.get_by_role('button',name=re.compile('^'+label)).first.click()
  p.fill('#q',k);click(k);p.fill('#birth','1980');click('进入培养')
  box=p.locator('[data-talent='+k+']')
  for value in steps:
   if value and value!='buy':box.locator('input').first.fill(value)
   btn=box.locator('section button').nth(1 if value=='buy' else 0)
   old=btn.element_handle();btn.click();old.wait_for_element_state('hidden')
  click('人生')
  for y in range(1989 if k=='L003' else 1987,1993):
   click('结算并进入')
   p.locator('header').filter(has_text=str(y)).wait_for()
  p.reload();box.wait_for()
  if k=='L009':box.locator('input').first.fill('观察日记')
  btn=box.locator('section button').first
  old=btn.element_handle();btn.click();old.wait_for_element_state('hidden')
  data=p.evaluate("""async k=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open('009');const s=await db.load(localStorage.getItem('qa009-last'));return [s.year,s.world009.episodes[k],s.accounts.personal]}""",k)
  print(k,width,data)
  assert data[0]==1992 and data[1]['step']==('pilot' if k=='L003' else 'refer')
  box.scroll_into_view_if_needed()
  p.screenshot(path=out/(k+'.png'))
  p.close()

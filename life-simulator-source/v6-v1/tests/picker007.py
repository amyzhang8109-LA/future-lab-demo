from playwright.sync_api import sync_playwright
from pathlib import Path
out=Path('../audit/v6-d05-01-007')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version)
 for w in [390,1440]:
  p=b.new_page(viewport={'width':w,'height':850})
  p.set_default_timeout(4500)
  p.on('pageerror',lambda e:print(e))
  p.goto('http://localhost:3000/lab/?version=007b#train')
  cards=p.locator('.picker button')
  cards.first.wait_for()
  assert cards.count()==19
  p.screenshot(path=out/f'picker-{w}.png',full_page=True)
  for i in range(19):
   c=cards.nth(i)
   k=c.get_attribute('data-id')
   p.select_option('#rank',index=1)
   c.click()
   p.locator('.cultivate button').filter(has_text='培养 ·').first.click()
   r=p.locator('.growthResult').first.inner_text()
   assert ('天赋额外 +0.8' if k.startswith('L') else '天赋额外 +0.2') in r,r
   print(w,k,r[:65].replace('\n',' '),'PASS')
   p.get_by_text('重新选择天赋 · 19 项').click()
  p.close()

from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path('../audit/v6-v1-002')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in (390,1440):
  p=b.new_page(viewport={'width':w,'height':900})
  p.set_default_timeout(4000)
  if os.environ.get('BEFORE'):
   p.goto('http://localhost:3041/life.html')
   p.locator('#chapterHome').wait_for()
   p.screenshot(path=out/f'legacy-{w}.png')
  p.goto('http://localhost:3000/')
  p.get_by_text('人生模拟器',exact=True).wait_for()
  p.screenshot(path=out/f'{"before" if os.environ.get("BEFORE") else "home"}-{w}.png')
  if not os.environ.get('BEFORE'):
   assert not p.locator('nav').count() and not p.locator('.chapter-home-continue').count()
   for label in ['游戏设置','人生档案','开启新的人生']:
    p.get_by_text(label,exact=True).click()
    assert not p.locator('nav').count()
    p.get_by_text('取消' if label.startswith('开启') else '返回首页').click()
   print(w,'UX101 PASS',b.version)

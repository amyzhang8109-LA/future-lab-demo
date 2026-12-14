from playwright.sync_api import sync_playwright
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':900})
 p.goto('http://localhost:3000/lab/009.html')
 p.set_default_timeout(10000)
 p.locator('#list button').first.wait_for()
 count=0
 for k,t in json.load(open('config/atlas.json'))['ts'].items():
  p.locator('#q').fill(k)
  p.locator('#list button').click()
  assert p.locator('#chart details').count()==len(t['events'])
  count+=len(t['events'])
  assert p.locator('#rank').is_disabled()==k.startswith('L')
  p.locator('#compare').click()
  p.wait_for_function('document.querySelector("#pair").textContent.length>0')
  pair=p.locator('#pair').inner_text()
  print(k,pair.replace('\n',' / '))
  assert '无天赋' in pair and '有天赋' in pair,k
 print('PASS 110 selectors and pairs',count,'design cards')

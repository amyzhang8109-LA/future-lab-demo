from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,re
before='--before' in sys.argv
out=Path('../audit/v6-d05-01-006')
labels=['申请保障名额','参加排名挑战','应聘机械厂']
names=['云杉工学院','星河设计学院','青川机械厂']
url='http://localhost:3000/?version='+('005' if before else '006')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 print(b.version,url,'iframe sandbox allow-scripts allow-same-origin; no allow-modals')
 for w in ([390] if before else [390,1440]):
  for i,name in enumerate(names):
   p=b.new_page(viewport={'width':w,'height':900})
   p.set_default_timeout(6500)
   errors=[]
   p.on('pageerror',lambda e:print('PAGEERROR',e) or errors.append(str(e)))
   p.on('console',lambda m:print('console',m.type,m.text[:200]))
   p.route('**/host006.html',lambda r:r.fulfill(content_type='text/html',body='<title>Embed test</title><link rel=icon href=data:,>'))
   p.goto('http://localhost:3000/host006.html')
   p.set_content(f'<link rel=icon href=data:,><style>*{{margin:0;border:none}}</style><iframe width="{w}" height="900" sandbox="allow-scripts allow-same-origin" src="{url}"></iframe>')
   f=p.frame_locator('iframe')
   def btn(x):return f.get_by_role("button",name=re.compile("^"+x)).first
   def click(x):btn(x).click()
   def frame():return p.frames[-1]
   def state():
    return frame().evaluate("""async()=>{const {BrowserStore}=await import('./storage/db.js');const db=await new BrowserStore().open();const s=await db.load(localStorage.getItem('v6-v1-last'));db.db.close();return [s.year,s.revision,s.roundLocks?.[s.year]?.issuer??null,s.challenge?.terms.issuer??null,s.receipts.filter(r=>r.sourceHandler==='START').length]}""")
   def shot(stage):
    assert frame().evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.screenshot(path=out/f'{stage}-{w}-{i}.png')
   def reload():
    frame().evaluate('location.reload()')
    click("继续我的人生")
    f.locator("footer").wait_for()
   click('开启新的人生')
   f.locator('#birthYear').select_option('1960');f.locator('#startAge').select_option('17')
   click('下一步');click('下一步')
   f.get_by_placeholder('姓名').fill('小禾');f.get_by_placeholder('性别或称呼').fill('她')
   click('下一步');click('下一步')
   for j in range(3):f.locator('button').nth(j).click()
   click('下一步');click('下一步');click('开启这一生')
   btn(labels[i]).wait_for()
   old=state();print(w,name,'before',old)
   assert old==[1977,1,None,None,0]
   if before:
    click(labels[i]);print('click',labels[i],state(),'alerts',f.get_by_role('alert').count());shot('before')
    assert state()==old
    p.close();continue
   click(labels[(i+1)%3])
   btn('取消，返回选择').wait_for()
   assert state()==old
   click('取消，返回选择')
   f.get_by_role('dialog').wait_for(state='detached')
   assert state()==old and all(btn(k).is_visible() for k in labels)
   print('cancel',state())
   click(labels[i])
   box=f.get_by_role("dialog")
   assert name in box.inner_text() and state()==old
   shot('confirm')
   click('确认申请')
   f.get_by_text(name+' · 第 1 题',exact=True).wait_for()
   assert state()==[1977,2,name,name,1]
   print('confirmed',state())
   shot('exam')
   reload()
   f.get_by_text(name+' · 第 1 题',exact=True).wait_for()
   assert state()==[1977,2,name,name,1]
   if w==390:
    click("退出挑战")
   else:
    for j in range(10):
     f.get_by_text(name+f" · 第 {j+1} 题",exact=True).wait_for()
     a,x,y=map(int,re.findall(r'\d+',f.locator('.exam006 h2').last.inner_text()))
     correct=y+x-a
     click(str(correct)+'$' if i!=1 else '(?!'+str(correct)+'$)[0-9]+$')
    if i==1:f.get_by_role("heading",name=name+" · 未通过",exact=True).wait_for()
    else:
     btn('接受机会').wait_for()
     if i==0:
      click("结算并进入");click("取消，返回选择");btn('放弃').click()
      f.get_by_text(name+' · 放弃',exact=True).wait_for()
     else:
      click("结算并进入");click("确认跨年")
      btn(labels[i]).wait_for()
      assert state()[0]==1978
      print("success + year confirmed",state());assert not errors;p.close();continue
   f.get_by_text('本轮其他申请已关闭',exact=False).wait_for()
   reload()
   f.get_by_text('本轮其他申请已关闭',exact=False).wait_for()
   assert name in f.locator('main').inner_text() and not any(btn(k).count() for k in labels)
   print("locked after reload",state())
   click('结算并进入')
   btn(labels[i]).wait_for()
   assert state()[0]==1978 and all(btn(k).is_visible() for k in labels)
   print('new year',state())
   assert not errors
   p.close()

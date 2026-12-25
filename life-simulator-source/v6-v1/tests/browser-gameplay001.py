from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright

base = os.getenv("GAME_URL", "http://localhost:3025/")
out = Path('../audit/gameplay-001')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    print(browser.version)
    for width, choice in [(390, '母亲为孩子买图画书'), (1440, '父亲陪孩子搭积木')]:
        page = browser.new_page(viewport={'width': width, 'height': 900}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base)

        def click(label):
            page.get_by_role('button', name=re.compile('^' + label)).first.click()

        def read():
            return page.evaluate("""async () => {
              const {BrowserStore}=await import('./storage/db.js');
              const store=await new BrowserStore().open();
              const s=await store.load(localStorage.getItem('v6-v1-last'));
              store.db.close(); return s;
            }""")

        page.get_by_role('button', name='开启新的人生').wait_for()
        page.evaluate("""() => {
          let n=0; const next=crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues=a=>{
            if(a instanceof Uint32Array&&a.length===1&&++n===2){
              delete crypto.getRandomValues;a[0]=52;return a
            } return next(a)
          };
        }""")
        click('开启新的人生')
        page.locator('#startAge').select_option('3')
        click('下一步')
        click('下一步')
        page.get_by_placeholder('性别或称呼').fill('她')
        click('下一步')
        click('下一步')
        for name in ['聪慧好学', '团队意识', '发明家潜质']:
            click(name)
        click('下一步')
        click('下一步')
        click('开启这一生')
        page.get_by_role('heading', name='我想试试什么？').wait_for()
        before = read()
        page.get_by_label('近期方向 · 本次选择不保存').select_option('家庭与伙伴')
        assert read() == before
        page.get_by_role('button', name=re.compile('我想试试 · .*'+choice)).click()
        page.get_by_role('dialog').wait_for()
        click('取消，返回选择')
        assert read() == before
        page.get_by_role('button', name=re.compile('我想试试 · .*'+choice)).click()
        click('确认安排')
        page.get_by_role('button', name=re.compile('我想试试 · .*'+choice)).wait_for(state='detached')
        assert read()['revision'] == before['revision'] + 1
        click('结算并进入')
        expected = '去年看图讲了故事' if width == 390 else '去年一起搭了积木'
        recap = page.get_by_text(expected, exact=False).first
        recap.wait_for()
        after = read()
        assert after['year'] == before['year'] + 1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        recap.scroll_into_view_if_needed()
        page.screenshot(path=out/f'recap-{width}.png')
        page.reload()
        click('继续我的人生')
        recap.wait_for()
        assert read() == after
        assert not errors, errors
        print(width, 'PASS normal wizard, transient direction, cancel, confirm once, recap, real IndexedDB refresh')
        page.close()

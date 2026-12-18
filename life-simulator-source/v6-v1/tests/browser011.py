from pathlib import Path
import re
from playwright.sync_api import sync_playwright

out = Path('../audit/v6-d05-02-011')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    print(browser.version)
    for width in (390, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 900}, is_mobile=width == 390, has_touch=width == 390)
        page.goto('http://localhost:3011/')
        page.evaluate("""async () => {
          const {BrowserStore} = await import('./storage/db.js');
          const {LifeCoordinator} = await import('./engine/life.js');
          const {randomLife,deals} = await import('./domain/base.js');
          const db = await new BrowserStore().open();
          const lifeId = 'qa011';
          const seed = 52;
          await new LifeCoordinator(db).dispatch({type:'CREATE',lifeId,expectedRevision:0,commandId:'create',payload:{
            ...randomLife(seed),birthYear:1960,startAge:8,talents:deals(seed,0).slice(0,3).map(c=>c.id)
          }});
          localStorage.setItem('v6-v1-last',lifeId);
        }""")
        page.reload()
        page.get_by_role('button',name='继续我的人生').click()
        page.get_by_text('日常行动 · 2.1 点 · 无资金变动 · 原 3 点',exact=True).wait_for()
        page.get_by_text('日常行动 · 1 点 · 个人 -2',exact=True).wait_for()
        assert not page.get_by_role('button',name=re.compile('亲子阅读')).count()
        page.get_by_text('日常行动 · 2.1 点 · 无资金变动 · 原 3 点',exact=True).scroll_into_view_if_needed()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=out/f'catalog-{width}.png')
        page.get_by_role('button',name=re.compile('^本人 · 完成课后练习')).click()
        page.locator('.outcome').first.wait_for()
        page.reload()
        page.get_by_role('button',name='继续我的人生').click()
        assert not page.get_by_role('button',name=re.compile('^本人 · 完成课后练习')).count()
        data=page.evaluate("""async () => {
          const {BrowserStore} = await import('./storage/db.js');
          const db = await new BrowserStore().open();
          const s = await db.load('qa011');
          return [s.revision,s.receipts.at(-1).detail.time,s.reservations.at(-1).kind];
        }""")
        assert data[:2] == [2, 2.1],data
        print(width,'PASS labels, rejected candidate UI, execution and resume',data)
        page.close()

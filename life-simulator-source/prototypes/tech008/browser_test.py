"""Drive buttons in desktop Chromium. Each viewport has a new cookie jar."""
import json,sys
from playwright.sync_api import sync_playwright
from test_gate import best_move
from pathlib import Path

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    print('Chromium',browser.version)
    for width in (390,1440):
        ctx=browser.new_context(viewport=dict(width=width,height=900),has_touch=width==390)
        p=ctx.new_page();p.goto(sys.argv[1]);p.get_by_text('开始挑战',exact=True).wait_for()
        def click(loc):
            with p.expect_response(lambda r:r.url.endswith('/state')): 
                loc.tap() if width==390 else loc.click()
            p.wait_for_function('!busy')
        click(p.get_by_text('开始挑战',exact=True))
        p.reload();p.locator('.tile').last.wait_for()
        for step in range(10):
            board=['●◆✚▲✦'.index(t) for t in p.locator('.tile').all_text_contents()]
            i,j=best_move(board);tiles=p.locator('.tile')
            tiles.nth(i).tap() if width==390 else tiles.nth(i).press('Enter')
            click(tiles.nth(j))
            print(width,'swap',i,j,p.locator('strong').inner_text())
            if step==0:p.screenshot(path=f'{width}-board.png',full_page=True)
            if int(p.locator('strong').inner_text().split()[1])>=80:break
        click(p.get_by_text('提交成绩',exact=True))
        p.get_by_text('挑战通过',exact=True).wait_for()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        p.screenshot(path=f'{width}-result.png',full_page=True)
        print(width,'result',p.locator('#panel p').first.inner_text())
        click(p.get_by_text('接受岗位',exact=True));p.get_by_text('本年行动与账本').click()
        for t in ('到岗报到','完成车间任务','核算应付工资','领取工资（最多40）'):click(p.get_by_text(t,exact=True))
        print(width,p.locator('#life p').first.inner_text());ctx.close()
    browser.close()

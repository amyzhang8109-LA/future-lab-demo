from pathlib import Path
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:3000/dual-v4-ui/"
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in (390,1440):
        page=browser.new_page(viewport={"width":width,"height":960},reduced_motion="reduce" if width==390 else "no-preference")
        page.set_default_timeout(7000)
        errors=[]
        page.on("pageerror",lambda exc:errors.append(str(exc)))
        page.goto(base)
        page.get_by_role("button",name="游戏设置",exact=True).click()
        page.get_by_role("button",name="预览高光动效",exact=True).click()
        for name,kind in [("财富增长","wealth"),("职业晋升","career"),("人生逆转","turning"),("情感兑现","bond")]:
            page.get_by_role("button",name=name,exact=True).click()
            assert page.locator(f'#chapterHighlightSample [data-kind="{kind}"]').is_visible()
            skip=page.locator("#chapterHighlightSample .v3-highlight-skip")
            if width==390:
                assert skip.count()==0
            elif skip.count():
                skip.click()
        page.locator("#chapterHighlightDemo").get_by_role("button",name="关闭",exact=True).click()
        assert page.evaluate("!localStorage.getItem(SAVE_KEY)")
        page.get_by_role("button",name="开启新的人生",exact=True).click()
        page.locator("#birthYearSelect").select_option("1980")
        page.locator("#rebirthAgeSelect").select_option("10")
        page.locator("#setup-region").select_option("二线城市")
        page.get_by_role("button",name="下一步",exact=True).click()
        page.locator("#setup-family").select_option("中产")
        page.get_by_role("button",name="下一步",exact=True).click()
        page.get_by_role("button",name="女性",exact=True).click()
        page.get_by_role("button",name="下一步",exact=True).click()
        page.locator("#creationStart").click()
        page.get_by_role("button",name="我的人生开始了",exact=True).click()
        page.evaluate('''life.cash=900000; v3BeginDelta(); life.cash=1100000;
          recordHistory("获奖","拿到奖金","现金到账");
          life.achv.asset100 = curYear;
          recordHistory("职场","开始第一份工作","找到工作");''')
        assert page.locator('#v3Cards [data-kind=wealth]').count() == 1
        page.get_by_role("button",name="成长",exact=True).click()
        assert page.get_by_role("heading",name="职业成长路径").is_visible()
        assert page.locator(".chapter-badge").get_by_text("总资产破百万",exact=False).is_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate('''recordHistory("高考","考上大学","收到通知");
          recordHistory("家人","与朋友重逢","重新见面"); endLife();''')
        assert page.get_by_role("heading",name="这一生，值得回忆").is_visible()
        assert page.locator("#endHighlights").get_by_text("社会成就分",exact=True).is_visible()
        page.get_by_text("翻阅我的人生纪念册",exact=True).click()
        assert page.locator("#chapterEndAlbum .chapter-memory-card").count() == 3
        assert page.evaluate("loadArchive().length===1 && loadArchive()[0].memoryAlbum.length===3")
        page.evaluate("showLifeArchive(); viewArchiveDetail(0)")
        page.locator("#archiveMemoryAlbum summary").click()
        assert page.locator("#archiveMemoryAlbum .chapter-memory-card").count()==3
        page.goto(base+"assets/dual-core/review.html")
        page.get_by_role("button",name="机会规则").click()
        page.locator("#query").fill("浦东就业探索")
        page.get_by_text("预览 V3 机会卡",exact=True).click()
        assert page.get_by_text("待审核 · 预览中不可执行").is_visible()
        assert page.locator(".opportunity-preview img").evaluate("(el)=>el.complete && el.naturalWidth>0")
        assert page.locator(".opportunity-preview button").count()==0
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors,errors
        print(width,"高光四类、减少动态效果、成长、结局、纪念册、审核机会通过")

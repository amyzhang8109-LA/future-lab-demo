from playwright.sync_api import sync_playwright
from pathlib import Path

BASE = "http://127.0.0.1:3000/"
OUT = Path("dual-browser-results")
OUT.mkdir(exist_ok=True)

def setup(page):
    page.get_by_role("button", name="开启新的人生", exact=True).click()
    page.get_by_role("button", name="1980年代", exact=False).click()
    page.locator("#rebirthAgeSelect").select_option("10")
    page.locator("#setup-region").select_option("二线城市")
    page.get_by_role("button", name="下一步", exact=True).click()
    page.locator("#setup-family").select_option("中产")
    page.get_by_role("button", name="下一步", exact=True).click()
    page.get_by_role("button", name="女性", exact=True).click()
    page.get_by_role("button", name="青春", exact=True).click()
    page.get_by_role("button", name="下一步", exact=True).click()

with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width,height in [(390,844),(1440,1000),(360,800)]:
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=width<500,reduced_motion="reduce")
        page.set_default_timeout(5000)
        errors=[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        page.goto(BASE+"dual-v1/")
        setup(page)
        page.locator("#dualEnabled").check()
        assert page.locator("#creationStart").is_disabled()
        page.locator("#dualDraw").click()
        cards = page.locator("#dualOffers button")
        assert cards.count()==6
        original = cards.all_text_contents()
        for i in range(4):
            cards.nth(i).click()
        assert page.locator("#dualOffers [aria-pressed=true]").count()==3
        names = page.locator("#dualOffers [aria-pressed=true] strong").all_text_contents()
        assert page.locator("#creationStart").is_enabled()
        page.reload()
        setup(page)
        assert original == cards.all_text_contents()
        assert page.locator("#dualOffers [aria-pressed=true] strong").all_text_contents()==names
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width != 360:
            page.locator("#dualSetup").screenshot(path=OUT/f"talent-{width}.png")
        page.locator("#creationStart").click()
        assert page.locator("#birthTalent").inner_text()=="、".join(names)
        assert page.evaluate('life.talent==="" && life.dualCore.hidden.length>=1')
        page.get_by_role("button", name="我的人生开始了", exact=True).click()
        page.get_by_role("button", name="成长", exact=True).click()
        assert page.get_by_role("heading", name="天赋与性格挑战").is_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width != 360:
            page.screenshot(path=OUT/f"growth-{width}.png")
        page.reload()
        page.get_by_role("button",name="继续我的人生",exact=False).click()
        assert page.evaluate("life.dualCore.active.length===3")
        assert page.evaluate("localStorage.getItem(DUAL_DRAFT_KEY).includes('\"draft\":null')")
        if width == 390:
            page.evaluate('''() => {
              const state = dualFromLife();
              life.age = 12;
              state.hidden = [{id:"T021",rank:"common"}];
              state.counts.meet = [12,12];
              state.awakened = [];
            }''')
            contact = page.get_by_role("combobox",name="年度人脉机会").first
            contact.select_option("neighbor")
            assert page.evaluate('dualFromLife().awakened.includes("T021")')
            badge = page.locator('.v3-ev[data-effect="talent-awakening"]').last
            assert badge.count() == 1
            assert "天赋" in badge.inner_text() or "天性外向" in badge.inner_text()
            page.get_by_role("button",name="成长",exact=True).click()
            assert page.get_by_text("天性外向",exact=True).count() >= 1
            print("真实年度人脉入口触发觉醒，事件卡及成长页同步")
        page.goto(BASE+"dual-v1/assets/dual-core/review.html")
        assert "180 条候选" in page.locator("#stats").inner_text()
        page.locator("#year").select_option("2026")
        assert "暂无候选" in page.locator("#count").inner_text()
        page.locator("#year").select_option("2013")
        page.locator("#scope").select_option("")
        assert page.get_by_role("heading",name="一带一路",exact=False).count() == 1
        assert not errors, errors
        print(width,"六选三、刷新保留、出生、成长、继续存档和历史审核通过")
        page.close()
    page=browser.new_page(viewport={"width":1200,"height":900})
    page.goto(BASE+"stage-v1/")
    setup(page)
    page.locator("#creationStart").click()
    page.get_by_role("button",name="我的人生开始了",exact=True).click()
    assert page.evaluate("!life.dualCore")
    page.goto(BASE+"dual-v1/")
    page.get_by_role("button",name="继续我的人生",exact=False).click()
    assert page.evaluate("!life.dualCore && life.birthYear===1980")
    print("旧版页面创建的存档可在新版继续，保留原模式")

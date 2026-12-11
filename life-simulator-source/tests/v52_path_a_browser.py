import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=sys.argv[1]
output=Path(sys.argv[2])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in (390,1440):
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        page.clock.install()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        assert page.goto(base).ok
        page.get_by_role("button",name="游戏设置",exact=True).click()
        page.locator("#educationToggle").click()
        page.get_by_role("button",name="关闭设置").click()
        page.get_by_role("button",name="开启新的人生",exact=True).click()
        page.locator("#birthYearSelect").select_option("1990")
        page.locator("#rebirthAgeSelect").select_option("custom")
        page.locator("#customRebirthAge").fill("18")
        page.locator("#setup-region").select_option("二线城市")
        page.locator("#wizardNext").click()
        page.locator("#setup-family").select_option("中产")
        page.locator("#wizardNext").click()
        page.locator("#customGender").fill("自定义")
        page.locator("#wizardNext").click()
        for index in range(3):
            page.locator("#dualOffers button").nth(index).click()
        page.locator("#creationStart").click()
        page.get_by_role("button",name="我的人生开始了",exact=True).click()
        expect(page.locator("#page-minigame")).to_be_visible()
        page.clock.run_for(95000)
        accept=page.get_by_role("button",name="接受录取，入学修读",exact=False)
        expect(accept).to_be_visible()
        assert page.evaluate("life.education==='高中' && life.educationV52.status==='admitted'")
        page.screenshot(path=output/f"admission-{width}.png")
        accept.click()
        assert page.evaluate("life.education==='高中' && life.yearQueue===3")
        page.reload()
        page.get_by_role("button",name="继续我的人生",exact=False).click()
        assert page.evaluate("life.education==='高中' && life.yearQueue===3")
        page.screenshot(path=output/f"enrolled-{width}.png")
        assert not errors,errors
        print(f"PASS {width}px: actual exam timer, admission without early credential, enroll, reload")

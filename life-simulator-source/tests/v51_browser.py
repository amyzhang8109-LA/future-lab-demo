"""Verify a real V5.1 opt-in life writes and reloads a causal receipt."""
import sys
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (390, 1440):
        page = browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        response=page.goto(sys.argv[1])
        assert response.ok
        page.get_by_role("button",name="游戏设置",exact=True).click()
        expect(page.locator("#causalToggle")).to_contain_text("关闭")
        page.locator("#causalToggle").click()
        page.get_by_role("button",name="关闭设置").click()
        page.get_by_role("button",name="开启新的人生",exact=True).click()
        page.locator("#birthYearSelect").select_option("1990")
        page.locator("#rebirthAgeSelect").select_option("custom")
        page.locator("#customRebirthAge").fill("10")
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
        assert page.evaluate("Array.isArray(v51Ledger()) && !v51Ledger().length")
        study=page.get_by_role("combobox",name="安排学习投入")
        for _ in range(5):
            if study.is_visible():
                break
            choice=page.locator(".choice-btn:visible:not(:disabled)").first
            if choice.is_visible():
                choice.click()
            else:
                page.get_by_role("button",name="推进人生",exact=True).click()
        expect(study).to_be_visible()
        study.select_option(index=1)
        page.get_by_role("button",name="推进人生",exact=True).click()
        assert page.evaluate('v51Ledger().some(entry=>entry.action_id==="study-annual")')
        page.reload()
        page.get_by_role("button",name="继续我的人生",exact=False).click()
        assert page.evaluate('v51Ledger().some(entry=>entry.action_id==="study-annual")')
        page.get_by_role("button",name="设置",exact=True).click()
        page.get_by_role("button",name="查看人生因果账本",exact=True).click()
        expect(page.get_by_role("dialog",name="人生因果账本")).to_contain_text("年度学习")
        page.screenshot(path=sys.argv[2]+f"/ledger-{width}.png")
        assert not errors,errors
        print(f"PASS {width}px: opt-in, six cards, annual study, reload, causal ledger")

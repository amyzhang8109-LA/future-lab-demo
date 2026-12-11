"""Run against the Batch 2 and Batch 3 local HTTP preview routes."""
from pathlib import Path
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:3000/")
parser.add_argument("--screenshots", type=Path)
args = parser.parse_args()
if args.screenshots:
    args.screenshots.mkdir(exist_ok=True,parents=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width,height in [(390,844),(1440,1000)]:
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=width<500,reduced_motion="reduce")
        page.set_default_timeout(6000)
        errors=[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        page.goto(args.base+"dual-v3/")
        page.get_by_role("link",name="历史候选审核").click()
        assert "527 条历史记录" in page.locator("#stats").inner_text()
        page.locator("#year").select_option("1957")
        event=page.locator("article").filter(has_text="首届广交会")
        event.locator("summary").click()
        assert "证据补丁 · 待复核" in event.inner_text()
        assert event.get_by_role("link",name="查看逐条证据").get_attribute("href").startswith("https://")
        page.locator("#year").select_option("2013")
        assert page.get_by_role("heading",name="一带一路",exact=False).count()==1
        page.locator("#year").select_option("2020")
        assert page.get_by_role("heading",name="新冠疫情",exact=False).count()==1
        page.locator("#year").select_option("2026")
        assert page.get_by_role("heading",name="2026年世界杯开幕").is_visible()
        page.locator("#factState").select_option("candidate")
        assert "暂无候选" in page.locator("#count").inner_text()
        page.locator("#factState").select_option("")
        page.get_by_role("button",name="机会规则").click()
        assert "109 / 109" in page.locator("#count").inner_text()
        page.locator("#query").fill("OP_CN_1990_01")
        assert page.get_by_role("heading",name="认识证券市场").is_visible()
        assert not page.locator("#year").is_visible()
        assert page.locator("#events button").count()==0
        page.get_by_text("预览 V3 机会卡",exact=True).click()
        assert page.get_by_text("已知资格线索",exact=False).is_visible()
        assert "结束 · 未知" in page.locator("#events").inner_text()
        if args.screenshots:
            page.screenshot(path=args.screenshots/f"opportunities-{width}.png")
        page.get_by_role("button",name="觉醒剧情").click()
        assert "50 / 50" in page.locator("#count").inner_text()
        page.locator("#query").fill("PLOT_T001")
        page.get_by_role("button",name="预览觉醒表现").click()
        assert page.get_by_text("V3 觉醒预览").is_visible()
        assert "老师邀请" in page.locator(".plot").inner_text()
        page.get_by_role("button",name="职业关联").click()
        assert "120 / 120" in page.locator("#count").inner_text()
        page.locator("#query").fill("T051")
        assert "岗位族映射 · 技术" in page.locator("#events").inner_text()
        page.get_by_role("button",name="社交关联").click()
        assert "120 / 120" in page.locator("#count").inner_text()
        page.locator("#query").fill("T001")
        assert "NPC 明确愿意" in page.locator("#events").inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors,errors
        print(width,"审核、年份、来源、禁用机会、剧情预览、职业和社交关联通过")
        page.close()

    page=browser.new_page()
    page.goto(args.base+"dual-v2/")
    page.get_by_role("button",name="开启新的人生",exact=True).click()
    page.get_by_role("button",name="1980年代",exact=False).click()
    page.locator("#rebirthAgeSelect").select_option("10")
    page.locator("#setup-region").select_option("二线城市")
    page.get_by_role("button",name="下一步",exact=True).click()
    page.locator("#setup-family").select_option("中产")
    page.get_by_role("button",name="下一步",exact=True).click()
    page.get_by_role("button",name="女性",exact=True).click()
    page.get_by_role("button",name="青春",exact=True).click()
    page.get_by_role("button",name="下一步",exact=True).click()
    page.locator("#dualEnabled").check()
    page.locator("#dualDraw").click()
    for i in range(3):
        page.locator("#dualOffers button").nth(i).click()
    page.locator("#creationStart").click()
    page.get_by_role("button",name="我的人生开始了",exact=True).click()
    old_cards=page.evaluate("JSON.stringify(life.dualCore.active)")
    page.goto(args.base+"dual-v3/")
    page.get_by_role("button",name="继续我的人生",exact=False).click()
    assert page.evaluate("JSON.stringify(life.dualCore.active)")==old_cards
    page.get_by_role("button",name="成长",exact=True).click()
    assert page.get_by_role("heading",name="天赋与性格挑战").is_visible()
    print("V2 六选三实际存档在 V3 继续，选牌完全一致")

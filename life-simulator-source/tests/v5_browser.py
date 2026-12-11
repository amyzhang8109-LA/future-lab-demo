"""Chromium UI: check shipped draft gating and isolate the decision modal with QA input."""
import argparse
from pathlib import Path
import re
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:3000/v5-decisions/")
parser.add_argument("--screenshots", required=True, type=Path)
args = parser.parse_args()
args.screenshots.mkdir(parents=True, exist_ok=True)
fixture_source = Path(__file__).with_name("v5_decisions.js").read_text()
fixture = re.search(r"const fixture=`(.*?)`;", fixture_source, re.S)[1]
setup = re.search(r"const setup=`(.*?)`;", fixture_source, re.S)[1]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(args.base)
        page.get_by_role("button", name="游戏设置", exact=True).click()
        toggle = page.locator("#decisionToggle")
        expect(toggle).to_contain_text("关闭")
        toggle.click()
        expect(toggle).to_contain_text("开启")
        page.get_by_role("button", name="决策库与承诺").click()
        audit = page.locator("#decisionAudit")
        expect(audit.locator("summary")).to_have_count(12)
        audit.locator("summary").first.click()
        expect(audit.locator("details").first.get_by_text("等待真实行动适配", exact=False)).to_have_count(3)
        audit.screenshot(path=args.screenshots / f"audit-{width}.png")
        audit.get_by_role("button", name="关闭", exact=True).click()
        page.evaluate(setup)
        assert page.evaluate("decisionOffers().length") == 0
        page.evaluate(fixture)
        page.evaluate("_showAnnualChoices()")
        modal = page.get_by_role("dialog", name="重大人生决策")
        expect(modal).to_be_visible()
        expect(modal.get_by_role("button", name="选择此方案")).to_have_count(3)
        expect(modal.get_by_text("测试同学", exact=False)).to_be_visible()
        assert "favorable_outcome" not in modal.inner_text()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        modal.screenshot(path=args.screenshots / f"qa-decision-{width}.png")
        modal.get_by_role("button", name="选择此方案").first.click()
        expect(modal).to_be_hidden()
        page.reload()
        assert page.evaluate("decisionLedger(loadGame().life)[0].status") == "pending"
        assert page.evaluate("DECISION_V1.every(row=>row.execution_enabled===false)")
        assert not errors, errors
        page.close()
        print(f"PASS Chromium {width}px: 12 draft rows, settings, QA-only modal, persisted choice and reload")

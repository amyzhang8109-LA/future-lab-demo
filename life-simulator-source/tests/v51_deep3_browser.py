"""Chromium verification of the actual ledger echo populated by a controlled save."""
import sys
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as browser_api:
    browser=browser_api.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in (390,1440):
        page=browser.new_page(viewport={"width":width,"height":900})
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        assert page.goto(sys.argv[1]).ok
        page.evaluate("""() => {
          seedRandom(54);localStorage.setItem('life-causal-v51','on');
          Object.assign(build,{birthYear:'1990',family:'中产',era:yearToEra(1990),region:'二线城市',
            gender:'女',talent:'',rebirth:'0'});confirmStart();
          life.age=12;curYear=yearOf(life.age);life.schoolYear='六年级';life.education='小学';
          life.majorDecisionsEnabled=true;
          const peer=addContact({name:'测试同学',rel:'同学',age:life.age});
          peer.place=life.region;peer.persona={values:'义气',temper:'温吞'};
          DECISION_V1=DECISION_V1.map(row=>row.id==='DEC011' ?
            {...row,approval:'approved',execution_enabled:true,context_ref:'school-project'} : row);
          if(!decisionCommit('DEC011','DEC011_1')) throw Error('fixture action failed');
          life.age++;curYear=yearOf(life.age);life.schoolYear='初一';life.education='初中（重点）';
          contactCatchUp(life.network.findIndex(row=>row.id===peer.id));
          decisionSettleDue();saveGame(true);
          openChapterSettings();
        }""")
        page.get_by_role("button",name="查看人生因果账本",exact=True).click()
        modal=page.get_by_role("dialog",name="人生因果账本")
        expect(modal).to_contain_text("人生伏笔回响")
        expect(modal).to_contain_text("2002 年 · 与同学合作 · 测试同学")
        expect(modal).to_contain_text("这条后续记录来自该选择：作品完成")
        page.screenshot(path=sys.argv[2]+f"/echo-{width}.png")
        assert not errors, errors
        print(f"PASS Chromium {width}px causal parent, actual choice, NPC and verified outcome")

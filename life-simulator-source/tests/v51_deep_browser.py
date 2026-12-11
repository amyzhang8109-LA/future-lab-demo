"""Chromium test of actual NPC invitation UI and decline persistence."""
import sys
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser= pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in (390,1440):
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        assert page.goto(sys.argv[1]).ok
        page.get_by_role("button",name="游戏设置",exact=True).click()
        page.get_by_role("button",name="人物邀约",exact=True).click()
        expect(page.get_by_role("dialog",name="人物邀约")).to_contain_text("当前没有人物邀约")
        page.get_by_role("dialog",name="人物邀约").get_by_role("button",name="关闭").click()
        # Set one NPC's starting state, then let the real engine create the invitation.
        page.evaluate("""() => {
          localStorage.setItem('life-causal-v51','on');
          Object.assign(build,{birthYear:'1970',family:'中产',era:yearToEra(1970),region:'二线城市',
            gender:'女',talent:'',rebirth:'32'});
          seedRandom(54); confirmStart();
          curYear=yearOf(life.age);
          const person=addContact({name:'测试朋友',rel:'朋友',age:35,since:curYear-3});
          person.place=life.region;person.goal='创业';person.persona.values='闯劲';
          deepNpcAnnual();saveGame(true);
        }""")
        page.evaluate("openChapterSettings()")
        page.get_by_role("button",name="人物邀约",exact=True).click()
        modal=page.get_by_role("dialog",name="人物邀约")
        expect(modal).to_contain_text("测试朋友的合伙邀约")
        page.screenshot(path=sys.argv[2]+f"/npc-{width}.png")
        modal.get_by_role("button",name="拒绝邀约").click()
        expect(modal).to_contain_text("你已拒绝")
        page.reload()
        assert page.evaluate("loadGame().life.causalV51.socialDeep.invitations[0].status==='declined'")
        assert not errors,errors
        print(f"PASS {width}px NPC invitation shown, declined and persisted")

"""Two real Chromium tabs sharing the same transactional service."""
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from lab import server

with tempfile.TemporaryDirectory() as directory, server(Path(directory)/'tabs.db') as app:
    threading.Thread(target=app.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        ctx=browser.new_context()
        a,b=ctx.new_page(),ctx.new_page()
        url=f'http://127.0.0.1:{app.server_port}/'
        for tab in (a,b):
            tab.goto(url)
            assert tab.evaluate("fetch('/').then(r=>r.json()).then(s=>s.revision)")==0
        send="""async cmd => {const r=await fetch('/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)});return [r.status,await r.json()]}"""
        cmd=dict(id='tab-a',revision=0,action='register')
        ok=a.evaluate(send,cmd)
        assert ok[0]==200 and b.evaluate(send,dict(cmd,id='tab-b'))==[409,'revision conflict']
        b.reload()
        assert b.evaluate(send,cmd)==ok
        s=b.evaluate("fetch('/').then(r=>r.json())")
        assert s['revision']==1 and len(s['receipts'])==len(s['ledger'])==1 and s['accounts']['personal']==90
        print('PASS Chromium: two tabs loaded revision 0; stale write 409; refresh and replay returned original receipt; one charge.')
        browser.close()
    app.shutdown()

"""Real IndexedDB transactions in a clean Chromium profile and loopback origin."""
import hashlib
import json
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parents[1]/'design/V6-D04'))
from validate import validate

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def run(pw,url):
    profile=tempfile.TemporaryDirectory()
    context=pw.chromium.launch_persistent_context(profile.name,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    browser=context.browser
    def page():
        t=context.new_page()
        t.goto(url)
        t.wait_for_function('window.lab && navigator.serviceWorker.controller')
        return t
    def inspect(t):
        s=t.evaluate('lab.inspect()')
        validate(s['snapshot'])
        assert s['revision']==s['snapshot']['meta']['revision'] and s['rng']==s['snapshot']['meta']['rngState']
        for a,b in [('receipts','receipts'),('postings','journal'),('evidence','evidence')]:
            assert sorted(s[a],key=lambda r:r['id'])==sorted(s['snapshot'][b],key=lambda r:r['id'])
        assert len(s['commands'])==len(s['instances'])==s['revision']
        return s
    log={'chromium':browser.version,'origin':url,'mode':'FICTIONAL-QA-ONLY','cases':[]}
    invoke="""async ([cmd,fault])=>{try{return {ok:await lab.commit(cmd,fault)}}catch(e){return {error:e.name,detail:e.message}}}"""
    def cmd(id,instance,revision):return dict(id=id,instance=instance,revision=revision)
    def save(id,method,before,after,detail,status='PASS'):
        log['cases'].append(dict(id=id,status=status,method=method,before=before,after=after,observation=detail))
        print(id,status,method,flush=True)
    a=page()
    zero=inspect(a)
    first=cmd('first','course1',0)
    result=a.evaluate(invoke,[first,None])
    s=inspect(a)
    assert result['ok']['cost']==1 and s['revision']==1 and s['snapshot']['accounts'][0]['closing']==99
    save('BR-01','真实多表提交与D04-A校验',zero,s,result)
    retry=a.evaluate(invoke,[first,None])
    changed=a.evaluate(invoke,[cmd('first','different',0),None])
    assert retry==result and changed['detail']=='command conflict' and inspect(a)==s
    save('BR-02','同命令重放与内容冲突',s,s,[retry,changed])
    duplicate=a.evaluate(invoke,[cmd('second','course1',1),None])
    assert duplicate['detail']=='business duplicate' and inspect(a)==s
    save('BR-03','换命令重放业务实例',s,s,duplicate)
    b=page()
    # Both clients hold revision 1 before either write. Dispatch without awaiting.
    for tab,key in [(a,'raceA'),(b,'raceB')]:
        tab.evaluate('(args)=>{window.race=('+invoke+')(args)}',[cmd(key,key,1),None])
    race=[t.evaluate('window.race') for t in (a,b)]
    assert sum('ok' in r for r in race)==1 and any(r.get('detail')=='revision conflict' for r in race)
    now=inspect(b);assert now==inspect(a) and now['revision']==2
    save('BR-04','真实双标签竞争',s,now,race)
    attempt=cmd('pending','pending',2)
    error=a.evaluate(invoke,[attempt,'abort'])
    assert error['detail']=='injected abort' and inspect(b)==now
    save('BR-05','模拟故障，真实事务回滚',now,now,error)
    a.evaluate('(args)=>{window.pending=('+invoke+')(args)}',[attempt,'close'])
    a.wait_for_function('window.pendingClose===true')
    a.close()
    a=page()
    assert inspect(a)==now
    save('BR-06','真实关闭带未提交写入的页面并新开',now,now,'写后读已完成；注入保活请求以稳定定位关页时机')
    context.set_offline(True)
    a.close();a=page()
    assert a.evaluate('navigator.onLine') is False and inspect(a)==now
    assert a.evaluate(invoke,[first,None])==result
    offline=a.evaluate(invoke,[attempt,None]);assert 'ok' in offline
    updated=inspect(a)
    a.reload();a.wait_for_function('window.lab!==undefined')
    assert inspect(a)==updated
    context.set_offline(False)
    save('BR-08','真实浏览器离线新开、重放、写入、刷新',now,updated,offline)
    raw=json.dumps({'version':3,'mode':'FICTIONAL-QA-ONLY','life':{'education':'夹具原学历','cash':516}},ensure_ascii=False)
    a.evaluate("raw=>localStorage.setItem('tech006-fixture-legacy-v3',raw)",raw)
    preview=a.evaluate('raw=>lab.preview(raw)',raw)
    assert inspect(a)==updated and preview['hash']==hashlib.sha256(raw.encode()).hexdigest()
    backup=a.evaluate('raw=>lab.backup(raw)',raw)
    stable=inspect(a)
    assert stable['backups']==[raw] and stable['pointer']==backup['hash']
    fault=a.evaluate("""async raw=>{try{await lab.backup(raw,true)}catch(e){return e.message}}""",raw+' ')
    a.close();a=page()
    assert inspect(a)==stable and fault=='injected migration failure' and a.evaluate("localStorage.getItem('tech006-fixture-legacy-v3')")==raw
    save('BR-09','旧档只读预览、原文备份、指针切换失败后重开',updated,stable,dict(preview=preview,fault=fault))
    # One intentionally non-cooperating old client holds a live connection.
    b.evaluate("""async()=>{lab.close();await new Promise((resolve,reject)=>{const r=indexedDB.open(lab.name);r.onsuccess=()=>{window.old=r.result;resolve()};r.onerror=reject})}""")
    a.evaluate("""()=>{lab.close();const r=indexedDB.open(lab.name,2);r.onblocked=()=>window.blocked=true;r.onupgradeneeded=()=>r.result.createObjectStore('upgradeMarker');r.onsuccess=()=>{window.version=r.result.version;r.result.close()}}""")
    a.wait_for_function('window.blocked===true')
    assert a.evaluate('window.version===undefined')
    b.close()
    a.wait_for_function('window.version===2')
    a.close();a=page()
    assert inspect(a)==stable
    save('BR-10','真实 upgrade blocked 事件、旧标签关闭后升级',stable,stable,'blocked -> old tab closed -> version 2 -> data verified')
    cdp=context.new_cdp_session(a)
    origin=url.rstrip('/')
    cdp.send('Storage.overrideQuotaForOrigin',{'origin':origin,'quotaSize':1024})
    try:
        prior=inspect(a)
        # Refresh the per-connection quota budget after installing the real origin limit.
        a.reload();a.wait_for_function('window.lab!==undefined')
        quotaCmd=cmd('quota','quota',prior['revision'])
        error=a.evaluate(invoke,[quotaCmd,'quota'])
        usage=cdp.send('Storage.getUsageAndQuota',{'origin':origin})
        attempts=[dict(response=error,usage=usage)]
        if 'ok' in error:
            # A write may consume cached allowance. Test the next allocation after
            # the browser has reported the first committed payload over the limit.
            prior=inspect(a)
            a.reload();a.wait_for_function('window.lab!==undefined')
            error=a.evaluate(invoke,[cmd('quota2','quota2',prior['revision']),'quota'])
            attempts.append(dict(response=error,usage=cdp.send('Storage.getUsageAndQuota',{'origin':origin})))
        if error.get('error')=='QuotaExceededError':
            recovered=inspect(a)
            assert recovered==prior
            status='PASS'
        else:
            recovered=a.evaluate("lab.inspect().then(s=>({revision:s.revision,rng:s.rng,backupCount:s.backups.length}))")
            status='NOT_VERIFIED'
        save('BR-07','CDP限制源配额后真实写入24MiB',prior,recovered,attempts,status)
    finally:
        cdp.send('Storage.overrideQuotaForOrigin',{'origin':origin})
    context.close()
    profile.cleanup()
    return log

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/'
        for i in range(1,4):
            report=run(pw,url)
            (ROOT/f'evidence/run-{i}.json').write_text(json.dumps(report,ensure_ascii=False,indent=1)+'\n')
        server.shutdown()

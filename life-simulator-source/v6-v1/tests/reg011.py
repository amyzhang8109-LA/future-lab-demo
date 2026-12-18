"""Run unmodified historical scripts with output redirected and scoped 009 expectations."""
import pathlib,re,subprocess,tempfile,sys
out=pathlib.Path('../audit/v6-d05-02-011')
changes={'005.js':{'[0, 1, 2]':'[0, 1.1, 2.1]'},'007.js':{'start, a.time);':'start, cards.length && ["T001","T002","T006"].includes(t.id) ? Math.round(a.time*70)/100 : a.time);','assert(!deals(15, 0).some((x) => x.rank !== null));':'eq(deals(15,0).map(x=>x.rank).sort(),[...Array(5).fill("common"),"uncommon"]);'},'browser005.py':{'绘画 0 → 1 · 天赋额外 +0':'绘画 0 → 1.1 · 天赋额外 +0.1','夹具结果 2"':'夹具结果 2.1"'},'browser007.py':{'normal[2]==1 and all(x[1] is None for x in normal[5])':"normal[2]==1.1 and normal[5]==[['T057','uncommon',None],['T084','common',None],['T062','common',None]]"}}
names='004.js 005.js 007.js browser004.py browser005.py browser006.py legacy006.py browser007.py picker007.py browser008.py tabs008.py select008.py 008.js project008.js drill008.js mentor008.js lesson008.js special008.js evidence008.js'.split()
args={'008.js':['110'],'project008.js':'T031 T041 T053 T062 T082 L003 L004 L010'.split()}
import os
os.environ['D05_RETEST']='1'
with tempfile.TemporaryDirectory(dir='.') as tmp:
 pathlib.Path(tmp,"helpers009.js").symlink_to("../tests/helpers009.js")
 for n in (sys.argv[1:] or names):
  folder=out/('historical' if n in names else 'current')/n
  folder.mkdir(parents=True,exist_ok=True)
  text=pathlib.Path('tests',n).read_text()
  for a,b in changes.get(n,{}).items():
   assert text.count(a)==1,a
   text=text.replace(a,b)
  path=pathlib.Path(tmp,n)
  path.write_text(re.sub(r'\.\./audit/v6-d05-01(?:-00[5-9]|-010/phase2)?',str(folder),text.replace("localhost:3000","localhost:3011")))
  cmd=(['python','-u'] if n.endswith('py') else ['node'])+[str(path)]+args.get(n,[])
  with (folder/'run.log').open('w') as f:
   ret=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT).returncode
  print(n,ret,flush=True)

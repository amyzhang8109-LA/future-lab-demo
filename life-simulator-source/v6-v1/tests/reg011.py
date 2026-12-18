"""Run historical or 009-adjusted assertions and retain every child log."""
import argparse
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile

out = pathlib.Path('../audit/v6-d05-02-011')

parser = argparse.ArgumentParser()
parser.add_argument('--original', action='store_true', help='Run original assertions')
parser.add_argument('--output', type=pathlib.Path)
parser.add_argument('scripts', nargs='*')
options = parser.parse_args()
changes = {} if options.original else json.loads(pathlib.Path('tests/reg011-expectations.json').read_text())
if options.output:
    out = options.output
elif options.original:
    out = out / 'original'

names='004.js 005.js 007.js browser004.py browser005.py browser006.py legacy006.py browser007.py picker007.py browser008.py tabs008.py select008.py 008.js project008.js drill008.js mentor008.js lesson008.js special008.js evidence008.js'.split()
args={'008.js':['110'],'project008.js':'T031 T041 T053 T062 T082 L003 L004 L010'.split()}
os.environ['D05_RETEST']='1'
failed = False
with tempfile.TemporaryDirectory(dir='.') as tmp:
    pathlib.Path(tmp,"helpers009.js").symlink_to("../tests/helpers009.js")
    for n in (options.scripts or names):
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
        failed |= ret != 0
        print(n,ret,flush=True)
sys.exit(1 if failed else 0)

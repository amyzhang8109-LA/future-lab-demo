import subprocess,hashlib,concurrent.futures
from urllib.parse import quote
base='https://amyzhang8109-la.github.io/future-lab-demo/life-simulator-v6/'
ref='dde8f4b601fa5692c4016969450650cd0999559d'
root='life-simulator-source/v6-v1/'
def read(*args):return subprocess.check_output(args)
names=read('git','ls-tree','-rz','--name-only','--full-tree',ref,'--',*[":(top)"+root+k for k in 'index.html config ui lab storage domain engine'.split()]).decode().strip('\0').split('\0')
assert len(names)==52
def compare(path):
 data=read('git','show',ref+':'+path)
 url=base+quote(path[len(root):])
 actual=read('curl','--fail','--silent','--show-error','--retry','2','--max-time','25',url)
 assert data==actual,url
 return 'MATCH '+hashlib.sha256(actual).hexdigest()+' '+url
with concurrent.futures.ThreadPoolExecutor(6) as pool:
 for line in pool.map(compare,names):print(line)

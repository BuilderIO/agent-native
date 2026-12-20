from pathlib import Path
import json,hashlib,zipfile,sys,subprocess
def load(p):return json.loads(Path(p).read_text())
rows=load('manifest.json')
assert len(rows)==len(set(j['sha256'] for j in rows))==25
for j in rows:
 p=Path(j['file'])
 if not p.exists():
  u=j['source'].replace('github.com','raw.githubusercontent.com').replace('/blob/','/')
  def fetch(url):return subprocess.check_output(['curl','-q','-fsSL','--max-time','60',url])
  data=fetch(u)
  if data.startswith(b'version https://git-lfs'):data=fetch(u.replace('raw.githubusercontent.com','media.githubusercontent.com/media'))
  assert hashlib.sha256(data).hexdigest()==j['sha256']
  p.write_bytes(data)
 assert hashlib.sha256(p.read_bytes()).hexdigest()==j['sha256']
 if not zipfile.is_zipfile(p):
  assert p.read_bytes().startswith(b'fig-kiwi') and 'thumbnail.png' not in j
  continue
 with zipfile.ZipFile(p) as z:
  assert z.read('canvas.fig').startswith(b'fig-kiwi')
  for n in ['thumbnail.png','meta.json']:
   if n in j:
    t=Path(j[n])
    if not t.exists():t.write_bytes(z.read(n))
    assert t.read_bytes()==z.read(n)
if '--results' in sys.argv:
 r=load('report.json')
 assert [j['sha256'] for j in r['results']]==[j['sha256'] for j in rows]
 for j in r['results']:
  for app in r['counts']:
   a=j[app]
   assert a['opened'] and a['exit']==0 and load(a['log'])==a['info']
   if 'thumbnail.png' in j:assert Path(a['regionPNG']).exists()
   if 'excluded' not in j:assert Path(a['metrics']['diff']).exists() and Path(j['strip']).exists()
 print(r['counts'])
print('Verified 25 distinct fig-kiwi files and all available embedded previews.')

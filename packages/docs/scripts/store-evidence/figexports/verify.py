import subprocess,json,re,statistics,hashlib
from pathlib import Path
from xml.etree import ElementTree as ET
from PIL import Image
base=Path(__file__).resolve().parent
apps=['Figma','FigCraft','OpenPencil']
data=[]; checks=[]
for app in apps:
 for ext in ['png','svg','pdf','jpg']:
  d=base/app
  if app=='Figma':
   times=[float(l.split()[1]) for l in (d/'benchmark.txt').read_text().splitlines() if l.startswith(ext+' ')]
  else:
   d=d/ext
   rec=json.loads((d/'raw.json').read_text())
   assert rec['browser']=='159.0.8154.108' and rec['ext']==ext and rec['app']==app
   times=[r['ms'] for r in rec['rows']]
  assert len(times)==8 and min(times)>0
  for i in range(1 if app=='Figma' else 0,8):
   p=d/f'run-{i}.{ext}'; b=p.read_bytes()
   info={'file':str(p.relative_to(base)),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
   if ext in ('jpg','png'):
    with Image.open(p) as im:
     im.load();assert im.size==(1440,900) and im.format==('JPEG' if ext=='jpg' else 'PNG') and im.convert('L').getextrema()[0]<100
     info['dimensions']=im.size
   elif ext=='svg':
    tree=ET.fromstring(b)
    info['textElements']=len(list(tree.iter('{http://www.w3.org/2000/svg}text')))
    info['viewBox']=tree.get('viewBox')
    assert list(map(float,info['viewBox'].replace(',',' ').split()))==[0,0,1440,900],info
   else:
    report=subprocess.check_output(['pdfinfo',str(p)],text=True)
    assert re.search(r'Pages:\s+1\b',report) and re.search(r'Page size:\s+1440 x 900 pts',report),report
    info.update(pages=1,points=[1440,900])
   checks.append(info)
  v=times[1:];med=statistics.median(v)
  if app=='Figma':assert med==json.loads((d/'results.json').read_text())['elapsedMs'][ext]['median']
  data.append(dict(app=app,format='JPEG' if ext=='jpg' else ext.upper(),warmupMs=times[0],samplesMs=v,n=7,medianMs=med,minMs=min(v),maxMs=max(v)))
assert len(data)==12 and len(checks)==92
(base/'validation.json').write_text(json.dumps(checks,indent=2)+'\n')
(base/'chart-input.json').write_text(json.dumps(dict(metric='Export activation to final file appearance',unit='ms',design='Figma/shop.svg',limitations='See README.md for browser mode, timer and save-path differences. Descriptive results only.',series=data),indent=2)+'\n')

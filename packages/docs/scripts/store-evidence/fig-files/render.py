from run import *
from PIL import Image
for j in json.load(open('manifest.json')):
 if 'thumbnail.png' not in j:continue
 m=json.load(open(j['meta.json']))['client_meta']['render_coordinates']
 w,h=Image.open(j['thumbnail.png']).size
 scale=max(w,h)/max(m['width'],m['height'])
 for a,exe in apps.items():
  key=j['id']+'.'+a;out='renders/'+key+'.png'
  r=run([exe,'render' if a=='FigCraft' else 'export',j['file'],'-o',out,'--scale',str(scale)],'logs/'+key+'.render')
  r.update(scale=scale,output=out)
  if Path(out).exists():r.update(size=Image.open(out).size)
  Path('logs/'+key+'.render.json').write_text(json.dumps(r))
  print(key,(w,h),r.get('size'),r['diagnostic'][:100],flush=True)

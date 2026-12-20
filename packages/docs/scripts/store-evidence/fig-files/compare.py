from pathlib import Path
import json,statistics,html
from PIL import Image,ImageDraw
import numpy as np
read=lambda p:json.loads(Path(p).read_text())
report=read('report.json'); rows=report['results'];apps=['FigCraft','OpenPencil']
report['method']={'source':'25 distinct SHA-256 values. License is the pinned repository declaration, not independent rights clearance of embedded artwork. Original thumbnail.png from the archive, not a verified independent Figma export.','viewport':'Use client_meta.render_coordinates at longest preview edge / longest document edge. FigCraft runs an in-memory slice export on the selected page. OpenPencil core runs renderRegionToImage. Trim only excess right/bottom rounding pixels. No resize, registration or best-fit adjustment. Composite transparency over metadata background.','selection':'First page except grida-components (instances-with-overrides), open-pencil-slots (Slots fixture), open-pencil-variable-override-precedence (798 override precedence). Pages chosen by matching visible content and geometry. Blank excluded.','metrics':'RGB mean absolute channel error 0–255, and percentage of pixels where any channel differs by more than 16/255. Difference PNGs show absolute RGB error amplified 4x and clipped. Fonts, antialiasing, sampling and thumbnail generation can affect scores.','timing':'Only info runs are used for opening times. Default first-page render diagnostics are separate from the viewport runs.','versions':{'FigCraft':'https://github.com/storytold/figcraft/releases/tag/v0.21.0','OpenPencil':'https://www.npmjs.com/package/@open-pencil/core/v/0.18.0'}}
report['observations']={'open-pencil-circle-text':'FigCraft places lettering across the face. Its import notes flag unsupported text path placement and Galada substitution. OpenPencil follows the curve.','openfig-cli-medium-complex':'OpenPencil lacks the crossed utensils and inner shield detail visible in the preview and FigCraft.','openfig-core-coloradjusted':'Both renders differ in photo color from the embedded preview.','grida-blank':'Empty by design. Both default page exports report no content. Explicit region rendering succeeds but is excluded from fidelity statistics.'}
body=[]
for j in rows:
 name=j['id'];f=j['FigCraft']['info'];o=j['OpenPencil']['info']
 j['pageNodeCountsAgree']=[p['nodes'] for p in f['pages']]==[p['nodes'] for p in o['pages']]
 if 'thumbnail.png' not in j:j['excluded']='No embedded thumbnail';continue
 meta=read(j['meta.json'])['client_meta'];w,h=Image.open(j['thumbnail.png']).size
 bg=tuple(round(255*meta['background_color'][k]) for k in 'rgb')
 def rgb(p):
  im=Image.open(p).convert('RGBA')
  assert 0<=im.width-w<=1 and 0<=im.height-h<=1
  return Image.alpha_composite(Image.new('RGBA',(w,h),bg+(255,)),im.crop((0,0,w,h))).convert('RGB')
 ref=rgb(j['thumbnail.png']);region=read('matched/'+name+'.OpenPencil.json');j['viewport']=dict(metadata=meta,page=region['page'],scale=region['scale'])
 if not o['totalNodes']:j['excluded']='Blank document'
 imgs=[ref];labels=['Embedded preview']
 for a in apps:
  key=name+'.'+a;path='matched/'+key+'.png';im=rgb(path)
  r=j[a];r['defaultExport']=read('logs/'+key+'.render.json');r['region']=read('matched/'+key+'.json');r['regionPNG']=path;r['rawSize']=Image.open(path).size
  if 'excluded' in j:continue
  delta=np.abs(np.asarray(ref,dtype=np.int16)-np.asarray(im,dtype=np.int16))
  diff=Image.fromarray(np.minimum(delta*4,255).astype('uint8'));dp='diffs/'+key+'.png';diff.save(dp)
  r['metrics']=dict(mae=round(float(delta.mean()),4),pctOver16=round(float((delta.max(axis=2)>16).mean()*100),4),diff=dp)
  imgs.extend([im,diff]);labels.extend([a,'4x diff  %.2f%%'%r['metrics']['pctOver16']])
 if 'excluded' in j:continue
 wide=max(145,w);strip=Image.new('RGB',(5*(wide+6),h+30),'#eeeeee');d=ImageDraw.Draw(strip)
 for i,im in enumerate(imgs):
  x=i*(wide+6);strip.paste(im,(x,26));d.text((x+2,5),labels[i],fill='black')
 sp='diffs/'+name+'.comparison.png';strip.save(sp);j['strip']=sp
 body.append(f'<section><h3><a href="{j["source"]}">{name}</a></h3><p>{report["observations"].get(name,"")}</p><a href="{sp}"><img src="{sp}"></a></section>')
for a in apps:
 c=report['counts'][a];ms=[j[a]['ms'] for j in rows];metrics=[j[a]['metrics'] for j in rows if 'metrics' in j[a]]
 c.update(medianMs=statistics.median(ms),maxMs=max(ms),scored=len(metrics),medianMAE=statistics.median(m['mae'] for m in metrics),medianPctOver16=statistics.median(m['pctOver16'] for m in metrics),defaultExportFailures=[j['id'] for j in rows if j[a].get('defaultExport',{}).get('exit',0)!=0])
print(report['counts']);print('page mismatches',[j['id'] for j in rows if not j['pageNodeCountsAgree']])
for j in rows:
 if 'strip' in j:print(j['id'],*[j[a]['metrics']['pctOver16'] for a in apps])
Path('report-new.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));Path('report-new.json').replace('report.json')
Path('index.html').write_text('''<!doctype html><meta charset=utf-8><title>FIG import comparison</title><style>body{max-width:1250px;margin:3em auto;padding:0 24px;font:16px/1.5 system-ui;color:#232536}img{max-width:100%}section{border-top:1px solid #ddd;padding:1em 0}a{color:#2455ac}h3{margin:0}</style><h1>FIG import comparison</h1><p>FigCraft 0.21.0 and OpenPencil 0.18.0 each opened 25 of 25 unique files. Two were empty. The gallery shows 21 nonblank embedded previews. <a href="report.json">Full results and sources</a></p><p>Each row shows the embedded preview, FigCraft, its difference, OpenPencil, and its difference. The percentage counts pixels with any RGB channel off by more than 16 on a 0–255 scale. Difference images amplify error fourfold. Click to inspect original pixels.</p><p>Embedded previews can be stale or produced by the same tool. These comparisons measure agreement with the archive, not independent Figma fidelity.</p>'''+''.join(body))

from run import *
for j in json.load(open('manifest.json')):
 if 'thumbnail.png' not in j:continue
 key=j['id']+'.FigCraft';out='matched/'+key+'.png'
 region=json.load(open('matched/'+j['id']+'.OpenPencil.json'))
 meta=json.load(open(j['meta.json']))['client_meta'];rect=meta['render_coordinates']
 page=json.load(open('logs/'+key+'.json'))['pages'][region['index']]
 assert page['name']==region['page']
 steps=[dict(command='page.select',params=dict(id=page['id'])),{'command':'node.create','as':'area','params':dict(type='slice',**rect)},dict(command='file.export',params=dict(ids=[{'$ref':'area'}],path=out,format='png',scale=region['scale'],contentsOnly=False))]
 script='logs/'+key+'.steps.json';Path(script).write_text(json.dumps(steps))
 r=run([apps['FigCraft'],'run',script,'--in',j['file']],'logs/'+key+'.slice')
 Path('matched/'+key+'.json').write_text(json.dumps(r))
 if r['exit']:raise RuntimeError((key,r))

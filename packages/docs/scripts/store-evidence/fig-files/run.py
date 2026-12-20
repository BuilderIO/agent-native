from pathlib import Path
import time,os,json,subprocess,hashlib
env=dict(HOME=str(Path('guest').resolve()),PATH=os.environ['PATH'],FIGCRAFT_NO_SYSTEM_FONTS='1',NO_COLOR='1',TMPDIR=str(Path('guest').resolve()))
apps={'FigCraft':str(next(Path('.').glob('figcraft-cli-*/figcraft-cli'))),'OpenPencil':'node_modules/.bin/openpencil'}
def run(args,log):
 t=time.monotonic()
 try:
  p=subprocess.run(args,capture_output=True,text=True,env=env,timeout=30)
  ms=round((time.monotonic()-t)*1000,2)
  Path(log).write_text(p.stdout);Path(log+'.err').write_text(p.stderr)
  return dict(exit=p.returncode,ms=ms,log=log,diagnostic=p.stderr[-1200:])
 except subprocess.TimeoutExpired:return dict(exit=None,ms=30000,diagnostic='timeout')
if __name__=='__main__':
 rows=json.load(open('manifest.json'))
 report=dict(versions={'FigCraft':'0.21.0','OpenPencil':'0.18.0'},timing='Cold CLI elapsed ms including startup, import, info and JSON serialization. One sequential invocation per app per file.',results=rows)
 for row in rows:
  assert hashlib.sha256(Path(row['file']).read_bytes()).hexdigest()==row['sha256']
  for app,exe in apps.items():
   r=row[app]=run([exe,'info',row['file'],'--json'],'logs/'+row['id']+'.'+app+'.json')
   try:
    d=json.load(open(r['log']));r['opened']=r['exit']==0 and bool(d);r['info']=d
   except Exception:r['opened']=False
   print(row['id'],app,r['opened'],r['ms'],r['diagnostic'][:100],flush=True)
  report['counts']={a:dict(attempted=sum(a in x for x in rows),opened=sum(x.get(a,{}).get('opened',False) for x in rows)) for a in apps}
  Path('tmp.json').write_text(json.dumps(report,indent=2));os.replace('tmp.json','report.json')

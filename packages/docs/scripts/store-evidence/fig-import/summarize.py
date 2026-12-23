import json,statistics,sys
for f in json.load(open(sys.argv[1]))['files']:
 print(f['name'],len(f['trials']))
 for product in ['FigCraft','OpenPencil']:
  rows=[t[product] for t in f['trials'][1:]]
  print(product,round(statistics.median(r['ms'] for r in rows),1) if rows else '',str(f['trials'][0][product])[:350])

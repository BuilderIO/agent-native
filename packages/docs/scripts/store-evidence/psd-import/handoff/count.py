import csv,json
from collections import Counter
from pathlib import Path
from hashlib import sha256

data=list(csv.DictReader(Path('reopen.tsv').open(),delimiter='\t'))
assert len(data)==52
summary=[]
for name in sorted(set(row['file'] for row in data)):
    original,returned=[row for row in data if row['file']==name]
    assert original['result']=='opened' and original['marker']=='0' and returned['step']=='returned'
    read=returned['result']=='opened'
    marker=read and returned['marker']=='1'
    same_dimensions=read and all(original[k]==returned[k] for k in ('width','height'))
    types=read and original['otherLayerTypes']==returned['otherLayerTypes']
    depth=read and original['bits']==returned['bits']
    digest=sha256(Path('out','check-'+name).read_bytes()).hexdigest()
    summary.append(dict(id=name[:-4],opened=read,marker=marker,dimensions=same_dimensions,layerTypes=types,depth=depth,sha256=digest))
    if not all((read,marker,same_dimensions,types,depth)):
        print(name,original['bits'],returned['bits'],original['otherLayerTypes'],returned['otherLayerTypes'])
totals={key:sum(r[key] for r in summary) for key in ['opened','marker','dimensions','layerTypes','depth']}
print(totals)
Path('results.json').write_text(json.dumps(dict(totals=totals,results=summary),indent=2)+'\n')

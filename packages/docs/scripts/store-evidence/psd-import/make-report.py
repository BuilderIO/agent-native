"""Check that each timed export has the intended format and size before reporting medians."""
from pathlib import Path
from PIL import Image
import csv,json,statistics
web=[json.loads(row) for row in Path("large-web.jsonl").read_text().splitlines()]
adobe=list(csv.DictReader(Path('large-adobe.tsv').open(),delimiter='\t'))
assert len(web)==len(adobe)==6
for n,(w,a) in enumerate(zip(web,adobe)):
    assert w['round']==int(a['round'])==n
    for ext,fmt,field in [('jpg','JPEG','jpegBytes'),('png','PNG','pngBytes')]:
        for path,size in [(Path('web',f'Summit{n}.{ext}'),w[ext]['bytes']),(Path(f'large{n}.{ext}'),int(a[field]))]:
            assert path.stat().st_size==size
            with Image.open(path) as im:
                assert im.format==fmt and im.size==(3600,2400)
                im.verify()
def median(values):
    return round(statistics.median(values[1:]),1)
fields=['openMs','invertMs','pngMs','jpegMs']
out=dict(photoshop={key:median([float(r[key]) for r in adobe]) for key in fields},photocraft={key:median([r[k]['ms'] for r in web]) for key,k in zip(fields,['open','invert','png','jpg'])},width=3600,height=2400,layers=11,bytes=Path('Summit.psd').stat().st_size,measuredRuns=5,warmup=1)
print(out)
Path('large.json').write_text(json.dumps(out,indent=2)+'\n')

import numpy as np
a = np.asarray(Image.open('large0.png').convert('RGB'), dtype=np.int16)
b = np.asarray(Image.open('web/Summit0.png').convert('RGB'), dtype=np.int16)
delta = np.abs(a-b).max(axis=2)
print('First PNG pair:', int((delta > 0).sum()), 'changed,', int((delta > 8).sum()), 'over eight, largest channel difference', int(delta.max()))

"""Run in the workflow folder after the desktop and browser exports."""
from pathlib import Path
import csv, json, statistics
from PIL import Image
import numpy as np
adobe = list(csv.DictReader(Path("desktop.tsv").open(),delimiter="\t"))
web = [json.loads(row) for row in Path("web.jsonl").read_text().splitlines()]
assert len(adobe) == len(web) == 6
def pixels(app, trial):
    file = Path(app + str(trial["round"]) + ".png")
    assert file.stat().st_size == int(trial["bytes"])
    with Image.open(file) as im:
        assert im.format == "PNG" and im.size == (3600,2400)
        return np.asarray(im.convert("RGB"),dtype=np.int16)
summary = {}
for app, rows in [("photoshop",adobe),("photocraft",web)]:
    values = [float(r["totalMs"]) for r in rows[1:]]
    summary[app] = dict(medianMs=statistics.median(values),minMs=min(values),maxMs=max(values))
    base = pixels(app, rows[0])
    for i,item in enumerate(rows):
        assert int(item['round']) == i and np.array_equal(base, pixels(app,item))
d=np.abs(pixels("photoshop",adobe[0])-pixels("photocraft",web[0])).max(axis=2)
summary['export']=dict(pixels=int(d.size),different=int((d>0).sum()),over8=int((d>8).sum()),maxDelta=int(d.max()))
print(summary)
Path('summary.json').write_text(json.dumps(summary,indent=2)+'\n')

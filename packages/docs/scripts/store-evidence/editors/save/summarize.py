import json,statistics
from pathlib import Path
d={"date":"2026-12-19","cpu":"Apple M4 Max","os":"macOS 27.2 arm64","MiB":10,"runs":{},"medians":{}}
for app in ("Zed","Lapce","CodeEdit"):
    rows=[x.split() for x in Path(app+".txt").read_text().splitlines()]
    assert len(rows)==12
    assert all(i==int(r[0]) and r[2]=="true" and int(r[3])==10485761+i for i,r in enumerate(rows))
    d['runs'][app]=[float(r[1]) for r in rows]
for app,f in [('VS','results'),('OSS','oss')]:
    row=json.loads(Path('vscode/local-'+f+'.json').read_text())
    assert 'error' not in row and len(row['runs'])==12
    d['runs'][app]=row['runs']
for app,rows in d['runs'].items():
    d['medians'][app]=round(statistics.median(rows[1:]),2)
print(json.dumps(d,indent=2))

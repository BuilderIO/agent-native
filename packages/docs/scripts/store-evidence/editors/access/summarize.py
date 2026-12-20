"""Convert output from one batch.sh run into an auditable measurement file."""
import json, statistics, pathlib
names = {"VS": "1.148.0", "Zed": "1.33.0", "CodeEdit": "0.3.6", "Lapce": "0.4.6"}
rows = []
for i,line in enumerate(pathlib.Path("access.log").read_text().splitlines()):
    app, pid, ms, focus, control, alive, stopped = line.split()
    assert app in names and float(ms)>0
    assert (focus,control,alive,stopped)==("false","true","true","true")
    rows.append(dict(app=app,ms=round(float(ms),2),warmup=i < 4))
assert len(rows)==24
for i in range(0,24,4):
    assert {r["app"] for r in rows[i:i+4]}==set(names)
medians = {app:statistics.median(r["ms"] for r in rows if not r["warmup"] and r["app"]==app) for app in names}
print(json.dumps(dict(date="2026-12-19",cpu="Apple M4 Max",platform="macOS 27.2 arm64",MiB=10,endpoint="Launch request to first observed file access time change",versions=names,runs=rows,medians=medians),indent=2))

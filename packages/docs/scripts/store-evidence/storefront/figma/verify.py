"""Summarize observed Figma exports and replay the portable artifact checks."""
from collections import Counter
from pathlib import Path
from statistics import median
from xml.etree import ElementTree
import hashlib
import json

root = Path(__file__).parent

def fields(name):
    tree = ElementTree.parse(root / name)
    texts = ["".join(x.itertext()).strip() for x in tree.iter("{http://www.w3.org/2000/svg}text")]
    fonts = sorted({x.get("font-family") for x in tree.iter() if x.get("font-family")})
    return texts, fonts

def normalized(strings):
    return Counter(" ".join(x.split()) for x in strings)

runs = {}
for line in (root / "benchmark.txt").read_text().splitlines():
    ext, value = line.split()
    runs.setdefault(ext, []).append(float(value))
assert set(runs) == {"png", "svg", "jpg", "pdf"}
assert all(len(v) == 8 and min(v)>0 for v in runs.values())
before, source_fonts = fields("shop.svg")
after, exported_fonts = fields("Figma-shop.svg")
assert len(before) == len(after) == 62
assert normalized(before) == normalized(after)
assert (root / "positions-undo.png").read_bytes() == (root / "positions-before.png").read_bytes()
assert (root / "positions-before.png").read_bytes() != (root / "positions-after.png").read_bytes()
print(json.dumps({
    "measured": "2026-12-19",
    "platform": "Apple M4 Max, Chrome 159.0.8154.108, Figma Design web",
    "elapsedMs": {k:dict(warmup=v[0], n=7, median=median(v[1:]), minimum=min(v[1:]), maximum=max(v[1:])) for k,v in runs.items()},
    "textElements": len(after),
    "labelsChangedOnlyInWhitespace": sum((Counter(before)-Counter(after)).values()),
    "sourceFonts":source_fonts, "exportedFonts": exported_fonts,
    "undoRestoredCrop": True,
    "sha256": {name:hashlib.sha256((root / name).read_bytes()).hexdigest() for name in ("buttons.fig", "shop.svg","Figma-shop.svg","Figma-shop.png")}
}, indent=2))

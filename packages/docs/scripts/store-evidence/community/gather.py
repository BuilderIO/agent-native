"""Recheck the published HN sample. Run python3 gather.py from this directory."""
import collections
import html
import json
from pathlib import Path
import re
import urllib.request

root = Path(__file__).parent
for product, stats in json.loads((root / "hn-sample.json").read_text()).items():
    rows = json.loads((root / f"hn-{product.lower()}.json").read_text())
    with urllib.request.urlopen(stats["search"], timeout=40) as response:
        hits = json.load(response)["hits"]
    matches = {}
    for hit in hits:
        text = html.unescape(re.sub(r"<[^>]+>", " ", hit.get("comment_text") or ""))
        if not re.search(r"\b" + product + r"\b", text, re.I):
            continue
        matches["https://news.ycombinator.com/item?id=" + hit["objectID"]] = hit
        if len(matches) == 200:
            break
    if list(matches) != [row["url"] for row in rows]:
        print(product, "The live index changed. Review additions, deletions and edits before republishing.")
        continue
    assert len(rows) == stats["mentions"]
    assert len({h["author"] for h in matches.values()}) == stats["accounts"]
    assert len({h["story_id"] for h in matches.values()}) == stats["threads"]
    counted = {}
    totals = collections.Counter()
    for row in rows:
        hit = matches[row["url"]]
        assert hit["created_at"] == row["date"]
        if "sentiment" in row:
            assert hit["author"] not in counted
            counted[hit["author"]] = row["url"]
            totals[row["sentiment"]] += 1
        if "supersededBy" in row:
            assert counted[hit["author"]] == row["supersededBy"]
    assert len(counted) == stats["firsthand"]
    assert len({matches[u]["story_id"] for u in counted.values()}) == stats["firsthandThreads"]
    for label in ["positive", "mixed", "negative"]:
        assert totals[label] == stats[label]
    print(product, len(rows), "matches,", len(counted), "accounts with a verdict,", dict(totals))

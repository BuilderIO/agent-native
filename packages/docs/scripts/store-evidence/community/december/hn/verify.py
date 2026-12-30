"""python3 verify.py [optional directory of archived Algolia query responses]"""
import collections, html, json, re, sys, urllib.request
from pathlib import Path

root = Path(__file__).parent
summary = {}
for name in "Photoshop Figma VSCode Zed Lapce Miro Excalidraw Mermaid CodeEdit code-server".split():
    query = name + ("&queryType=prefixNone" if name == "Miro" else "")
    url = "https://hn.algolia.com/api/v1/search_by_date?query=" + query + "&typoTolerance=false&tags=comment&hitsPerPage=1000&numericFilters=created_at_i%3C1797638400"
    if len(sys.argv) > 1:
        data = json.loads((Path(sys.argv[1]) / (name + ".json")).read_text())
    else:
        with urllib.request.urlopen(url, timeout=30) as response:
            data = json.load(response)
    hits = {h["objectID"]:h for h in data["hits"]}
    sample = json.loads((root / ("hn-" + name.lower() + ".json")).read_text())
    authors, stories, counts = set(), collections.Counter(), collections.Counter()
    for row in sample:
        h = hits[row["url"].split("=")[1]]
        assert h["author"] and h["author"] not in authors
        assert row["date"] == h["created_at"] and row["summary"].strip()
        assert row["sentiment"] in {"positive", "mixed", "negative"}
        body = html.unescape(re.sub("<[^>]*>", " ", h["comment_text"]))
        assert re.search(r"\b" + name + r"\b", body, re.I)
        authors.add(h["author"])
        stories[h["story_id"]] += 1
        counts[row["sentiment"]] += 1
    summary[name] = dict(query=url, updated="2026-12", accounts=len(authors),
                         threads=len(stories), largestThread=max(stories.values(), default=0),
                         earliest=sample[-1]["date"][:10] if sample else None, latest=sample[0]["date"][:10] if sample else None, counts=counts)
print(json.dumps(summary, indent=2))

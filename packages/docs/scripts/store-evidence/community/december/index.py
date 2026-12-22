"""Regenerate compact per-product counts and readable source lists after a review."""
import json
from pathlib import Path
from collections import Counter

root = Path(__file__).parent
def read(file):
    return json.loads((root/file).read_text())
reddit = read("reddit/reports.json") + read("reddit/other.json")
additional = read("additional.json")
sites = {
    "youtube": ("YouTube", "https://www.youtube.com/watch?"),
    "bluesky": ("Bluesky", "https://bsky.app/profile/"),
    "trustpilot": ("Trustpilot", "https://www.trustpilot.com/reviews/"),
    "osd": ("Open Source Design", "https://discourse.opensourcedesign.net/t/"),
    "github": ("GitHub", "https://github.com/robbietilton/Compositor/issues/"),
}
result = {}
names = {"compositor":"Compositor","openpencil":"OpenPencil","photocraft":"PhotoCraft","photoshop":"Photoshop","figcraft":"FigCraft","figma":"Figma","miro":"Miro","mermaid":"Mermaid","excalidraw":"Excalidraw","vscode":"VS Code","code-server":"code-server","lapce":"Lapce","codeedit":"CodeEdit","zed":"Zed"}
for app,name in names.items():
    file = f"hn-{app}.json"
    records = read("../"+file) if app in ("photocraft","figcraft") else read("hn/"+file) if (root/"hn"/file).exists() else []
    # The original screening is preserved. A second reading found two
    # previously excluded comments with explicit personal outcomes.
    if app == "photocraft":
        for row in records:
            if row["url"].endswith("id=49960226"):
                row.update(sentiment="positive", summary="Installed and launched PhotoCraft without needing to register.")
            elif row["url"].endswith("id=50234179"):
                row.update(sentiment="positive", summary="Switched from Photoshop for daily work and found PhotoCraft faster for their tasks.")
    hn = [r for r in records if "sentiment" in r]
    if app in ("lapce", "code-server"):
        hn.extend(read(f"{app}-followup.json"))
        assert len({r["url"] for r in hn}) == len(hn)
        hn.sort(key=lambda row: row["date"], reverse=True)
    rd = [r for r in reddit if r["app"]==app]
    result[app] = {}
    lines = ["# "+name+" · December 2026", "", "[How we selected these reports](README.md)", ""]
    groups = [("hn","Hacker News",hn),("reddit","Reddit",rd)]
    for key,(label,prefix) in sites.items():
        extra = [r for r in additional if r["product"] == name and r["source"] == label]
        if extra:
            assert all(r["url"].startswith(prefix) for r in extra)
            groups.append((key,label,extra))
    for key,label,rows in groups:
        lines += ["## "+label,""]
        if not rows:
            lines += ["Too few firsthand reports for a breakdown."]
        else:
            counts=Counter(r["sentiment"] for r in rows)
            assert set(counts)<={"positive","mixed","negative"}
            values=[counts[x] for x in ("positive","mixed","negative")]
            result[app][key]=values
            lines += [f"{values[0]} positive · {values[1]} mixed · {values[2]} negative",""]
            if key == "reddit":
                def thread(row):
                    return row["url"].split("/comments/")[1].split("/")[0]
                threads = Counter(map(thread, rows))
                largest, size = threads.most_common(1)[0]
                lines += [f"{len(rows)} reports from {len(threads)} discussions.", ""]
                if size > 1 and list(threads.values()).count(size) == 1:
                    link = next(r["url"] for r in rows if thread(r) == largest)
                    rest = Counter(r["sentiment"] for r in rows if thread(r) != largest)
                    assert sum(rest.values()) + size == sum(values)
                    lines += [
                        f"The [largest discussion]({link}) supplied {size} reports. "
                        f"Without it, the other discussions contain {rest['positive']} positive, "
                        f"{rest['mixed']} mixed and {rest['negative']} negative reports.", ""
                    ]
        for row in rows:
            date=row.get("date","")[:10]
            source=(date or "Discussion")+" · "+row["sentiment"]
            assert key in sites or row["url"].startswith(("https://news.ycombinator.com/","https://www.reddit.com/","https://reddit.com/"))
            context = " (" + row["context"] + ")" if row.get("context") else ""
            lines += [f"- [{source}]({row['url']}) · {row['summary']}{context}"]
        lines += [""]
    if app == "miro":
        lines += ["[More workshop experiences from r/agile](reddit/miro-workshops.md) · Separate sample, excluded from the chart.",""]
    (root/(app+".md")).write_text("\n".join(lines))
assert sum(sum(group.get(k, [])) for group in result.values() for k in sites) == len(additional)
(root/"counts.json").write_text(json.dumps(result,indent=2)+"\n")

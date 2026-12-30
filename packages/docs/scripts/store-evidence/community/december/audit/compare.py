import json, re, pathlib
from collections import Counter, defaultdict
BASE = pathlib.Path(__file__).resolve().parent.parent
blind = [json.loads(l) for l in open("verdicts.frozen.jsonl")]
# verify freeze integrity
import hashlib
h = hashlib.sha256(open("verdicts.frozen.jsonl","rb").read()).hexdigest()
assert h == json.load(open("freeze.json"))["sha256"], "freeze hash mismatch"
print("freeze hash verified:", h)

# original labels from hn-*.json (sentiment by HN id) - loaded only now, post-freeze
orig = {}  # (product, id) -> sentiment
FN = {"code-server":"hn-code-server.json","excalidraw":"hn-excalidraw.json","figma":"hn-figma.json","lapce":"hn-lapce.json","mermaid":"hn-mermaid.json","miro":"hn-miro.json","photoshop":"hn-photoshop.json","vscode":"hn-vscode.json","zed":"hn-zed.json"}
for slug, fn in FN.items():
    data = json.load(open(BASE/"hn"/fn))
    for e in data:
        m = re.search(r"id=(\d+)", e["url"])
        orig[(slug, m.group(1))] = e["sentiment"]
# photocraft from md HN-section subheadings (post-freeze parsing)
text = (BASE/"photocraft.md").read_text()
lines = text.splitlines()
start = next(i for i,l in enumerate(lines) if l.lstrip().startswith("#") and "hacker news" in l.lower())
lvl = len(lines[start]) - len(lines[start].lstrip("#"))
end = len(lines)
for j in range(start+1, len(lines)):
    s = lines[j].lstrip()
    if s.startswith("#") and (len(lines[j])-len(s)) <= lvl:
        end = j; break
for m in re.finditer(r"\u00b7\s*(positive|mixed|negative)\]\(https://news\.ycombinator\.com/item\?id=(\d+)\)", "\n".join(lines[start:end])):
    orig[("photocraft", m.group(2))] = m.group(1)
missing = [r for r in blind if (r["product"], r["id"]) not in orig]
print("blind entries without original label:", len(missing), [(r["idx"],r["product"]) for r in missing])
# sanity: original counts per product
oc = Counter()
for (p,i),s in orig.items(): oc[(p,s)]+=1

def kappa(pairs):
    # pairs list of (blind, orig) both in 3-class
    n = len(pairs)
    if n == 0: return None
    labs = ["positive","mixed","negative"]
    po = sum(1 for a,b in pairs if a==b)/n
    cb = Counter(a for a,b in pairs); co = Counter(b for a,b in pairs)
    pe = sum((cb[l]/n)*(co[l]/n) for l in labs)
    return (po-pe)/(1-pe) if pe < 1 else None

rows = []
for r in blind:
    o = orig.get((r["product"], r["id"]))
    rows.append({**r, "original": o, "agree": (o == r["verdict"])})

total = len(rows)
exact = sum(1 for r in rows if r["agree"])
non_excl = [r for r in rows if r["verdict"] != "exclude"]
exact_nonexcl = sum(1 for r in non_excl if r["agree"])
three = [(r["verdict"], r["original"]) for r in rows if r["verdict"]!="exclude" and r["original"] in ("positive","mixed","negative")]
conf = Counter((o,b) for b,o in [(r["verdict"], r["original"]) for r in rows])
per = {}
for p in sorted({r["product"] for r in rows}):
    pr = [r for r in rows if r["product"]==p]
    pe_ = [r for r in pr if r["verdict"]!="exclude"]
    per[p] = {
        "n": len(pr),
        "blind": dict(Counter(r["verdict"] for r in pr)),
        "original": dict(Counter(r["original"] for r in pr)),
        "agree_all": sum(1 for r in pr if r["agree"]),
        "agree_nonexcl": f"{sum(1 for r in pe_ if r['agree'])}/{len(pe_)}",
        "kappa3": (round(kappa([(r['verdict'],r['original']) for r in pe_ if r['original'] in ('positive','mixed','negative')]),3) if [r for r in pe_ if r['original'] in ('positive','mixed','negative')] else None),
    }
summary = {
    "total": total, "exact_agree": exact, "exact_rate_all": round(exact/total,4),
    "blind_exclude": sum(1 for r in rows if r["verdict"]=="exclude"),
    "agree_nonexclude": f"{exact_nonexcl}/{len(non_excl)}", "rate_nonexclude": round(exact_nonexcl/len(non_excl),4) if non_excl else None,
    "kappa_3class_nonexclude": round(kappa(three),4),
    "confusion_original_x_blind": {f"{k[0]}->{k[1]}": v for k,v in sorted(conf.items())},
    "per_product": per,
}
pathlib.Path("comparison.json").write_text(json.dumps({"summary":summary,"rows":rows}, indent=1))
print(json.dumps(summary, indent=1))
# disputed list
disputes = [r for r in rows if not r["agree"]]
print(f"disputes: {len(disputes)}")
for r in disputes:
    print(r["idx"], r["product"], r["id"], "blind="+r["verdict"], "orig="+str(r["original"]))

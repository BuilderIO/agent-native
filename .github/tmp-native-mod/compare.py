"""Compare both first attempts and report persistent failures separately from retries."""
import re
from pathlib import Path


def results(variant):
    root = Path("results", "electron-" + variant)
    text = re.sub(r"\x1b\[[0-9;]*m", "", (root / "full.log").read_text(errors="replace"))
    first = text.split("Rerunning ", 1)[0]
    counts = dict((label, int(n)) for n, label in re.findall(r"^\s*(\d+) (passing|failing|pending)\b", first, re.M))
    if not counts.get("passing"):
        raise SystemExit(f"{variant} did not complete a full run")
    print(f"### {variant} first run")
    print(f"{counts['passing']} passed, {counts.get('failing', 0)} failed, {counts.get('pending', 0)} skipped")
    for line in text.splitlines():
        if line.startswith("::warning title=Flaky test::"):
            print("- Flaky:", line.split("::")[-1])
    persistent = re.search(r"(\d+) failed test\(s\) did not pass in 3 attempts:\n((?:  .+\n)+)", text)
    names = set(persistent[2].strip().split("\n  ")) if persistent else set()
    status = int((root / "status").read_text())
    if bool(names) != bool(status) or (persistent and len(names) != int(persistent[1])):
        raise SystemExit(f"{variant} stopped abnormally. Inspect full.log")
    return names


stock = results("stock")
patched = results("patched")
for label, names in [("Shared failures", stock & patched), ("Stock only", stock - patched), ("Patched only", patched - stock)]:
    print(f"### {label} ({len(names)})")
    for name in sorted(names):
        print("-", name)
root = Path("results/electron-patched")
changed = (root / "changed.txt").read_text().splitlines()
log = (root / "changed.log").read_text(errors="replace")
if not changed or f"Running the {len(changed)} test files of the {len(changed)} files" not in log or not re.search(r"[1-9]\d* passing", log):
    raise SystemExit("Changed test files did not all run")
if patched - stock:
    raise SystemExit("New persistent failures in Agent Workbench")

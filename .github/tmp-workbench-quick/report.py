"""Write fixed facts about one run. No tool output, error text or test name leaves the runner."""
import hashlib
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

variant = sys.argv[1]
source, raw, repo, target = map(Path, sys.argv[2:6])
STEPS = ["base", "patch", "select", "ripgrep", "pnpm", "install", "build", "electron", "tests", "types"]
SETUP_WORDS = ["ETIMEDOUT", "ECONNRESET", "ENOTFOUND", "ENOSPC", "ERR_PNPM_OUTDATED_LOCKFILE", "patch does not apply"]
CATEGORIES = [
    ("timeout", r"Timeout of \d+ms exceeded"),
    ("leaked_disposables", r"undisposed disposables|leaked"),
    ("assertion", r"AssertionError|ERR_ASSERTION"),
    ("type_error", r"TypeError"),
    ("reference_error", r"ReferenceError"),
]


def lines(name):
    path = raw / name
    return path.read_text(errors="replace").splitlines() if path.exists() else []


def tracked(*args):
    return set(subprocess.run(["git", "ls-files", "-z", *args], cwd=repo, check=True, capture_output=True, text=True).stdout.split("\0"))


sources = tracked("src")
listed = (source / "tests.txt").read_text().splitlines()
words = set()
for name in listed:
    if name in sources:
        words |= set(re.findall(r"[A-Za-z_]\w{0,39}", (repo / name).read_text()))


def locations(text):
    """Source positions of stack frames, only for compiled files of tracked sources."""
    frames = []
    for path, line, column in re.findall(r"/out/(vs/[\w./-]+\.js):(\d{1,6}):(\d{1,6})", text):
        if f"src/{path[:-3]}.ts" in sources and (repo / "out" / path).is_file():
            frames.append([f"out/{path}", int(line), int(column)])
    frames = frames[:8]
    if not frames:
        return []
    out = subprocess.run(["node", str(source / "map.mjs")], cwd=repo, input=json.dumps(frames), capture_output=True, text=True, check=True).stdout
    return [f"{entry[0]}:{int(entry[1])}" for entry in json.loads(out) if entry and entry[0] in sources]


def values(text):
    """Differing numbers and booleans, only under property names used in the listed test files."""
    found = []
    for sign, name, value in re.findall(r"^\s*([+-])\s+\"?([A-Za-z_]\w{0,39})\"?: (-?\d{1,7}(?:\.\d{1,4})?|true|false|null|undefined),?$", text, re.M):
        if name in words:
            found.append(f"{sign} {name}: {value}")
    return found[:20]


steps = {}
for line in lines("steps"):
    name, code, seconds = line.split()
    if name in STEPS:
        steps[name] = {"exit": int(code), "seconds": int(seconds)}
expected = [name for name in STEPS if variant == "patched" or name not in ("patch", "types")]
problems = [name for name in expected if name not in steps or steps[name]["exit"]]

changed = [line.split("\t") for line in lines("changed-tests")]
report = {
    "variant": variant,
    "patch_sha256": hashlib.sha256((source / "changes.patch").read_bytes()).hexdigest() if variant == "patched" else None,
    "steps": steps,
    "tests_run_from": [name for name in lines("present") if name in listed],
    "tests_absent": [name for name in lines("absent") if name in listed],
    "original_tests_changed_by_patch": [path for status, path in changed if status != "A" and (path in sources or status == "D")],
}
for name in ("patch", "ripgrep", "pnpm", "install", "build", "electron"):
    if name in steps and steps[name]["exit"]:
        log = "\n".join(lines(f"{name}.log"))
        report.setdefault("setup_errors", {})[name] = {
            "http_status": sorted({int(code) for code in re.findall(r"\b(?:HTTP(?:/[\d.]+)?|status(?: ?code)?|failed:|failed with)[ :=]+([45]\d\d)\b", log, re.I)}),
            "known": [word for word in SETUP_WORDS if word in log],
        }

xml = sorted((raw / "test-results").glob("*-quick-results.xml"))
cases = []
if len(xml) == 1:
    try:
        cases = list(ET.parse(xml[0]).getroot().iter("testcase"))
    except ET.ParseError:
        problems.append("test results are damaged")
failures = []
for case in cases:
    for node in case.iter():
        if node.tag in ("failure", "error"):
            text = f"{node.get('message') or ''}\n{node.text or ''}"
            failures.append({
                "test_id": hashlib.sha256((case.get("name") or "").encode()).hexdigest()[:16],
                "category": next((name for name, pattern in CATEGORIES if re.search(pattern, text)), "other"),
                "at": locations(text),
                "values": values(text),
            })
report["tests"] = {"total": len(cases), "failed": len(failures), "failures": failures[:300]}
if not cases:
    problems.append("no test results")
if failures:
    problems.append("failed tests")

if "types" in steps:
    errors = []
    for line in lines("types.log"):
        match = re.match(r"(src/[\w./-]+\.ts)\((\d+),(\d+)\): error TS(\d{1,5}):", line)
        if match and match[1] in sources:
            errors.append(f"{match[1]}:{int(match[2])}:{int(match[3])} TS{int(match[4])}")
    report["type_errors"] = {"count": sum(bool(re.search(r"error TS\d+", line)) for line in lines("types.log")), "first": errors[:300]}
    if report["type_errors"]["count"]:
        problems.append("type errors")

report["problems"] = problems
target.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
# The same fixed facts, short enough for the run page.
summary = [f"{variant}: {len(cases)} tests, {len(failures)} failed, {report.get('type_errors', {}).get('count', 'no')} type errors"]
summary += [f"{failure['test_id']} {failure['category']} {' '.join(failure['at'][:2])}" for failure in failures[:40]]
summary += report.get("type_errors", {}).get("first", [])[:20]
print("::notice title=Short test run::" + "%0A".join(summary))
sys.exit(1 if problems else 0)

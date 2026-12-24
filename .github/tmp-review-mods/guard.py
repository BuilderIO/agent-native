import os, signal, subprocess, sys
from pathlib import Path

tmp = Path(os.environ["RUNNER_TEMP"])
out = tmp / "evidence"
out.mkdir(exist_ok=True)
with (out / "guard.txt").open("w") as log:
    def report(line):
        print(line, flush=True)
        print(line, file=log, flush=True)
    monitor = subprocess.Popen([tmp / "window", "watch"], stdout=subprocess.PIPE, text=True)
    try:
        first = monitor.stdout.readline().strip()
        report(first)
        if first != "baseline 0":
            sys.exit(1)
        child = subprocess.Popen(["node", ".github/tmp-review-mods/check.mjs"], start_new_session=True)
        import selectors
        sel = selectors.DefaultSelector()
        sel.register(monitor.stdout, selectors.EVENT_READ)
        while child.poll() is None:
            if sel.select(0.15):
                report(monitor.stdout.readline().strip() or "monitor stopped")
                (tmp / "stop").touch()
                if (tmp / "filming").exists():
                    child.send_signal(signal.SIGTERM)
                else:
                    os.killpg(child.pid, signal.SIGTERM)
                try:
                    child.wait(timeout=35)
                except subprocess.TimeoutExpired:
                    os.killpg(child.pid, signal.SIGTERM)
                sys.exit(1)
        final = subprocess.run([tmp / "window", "prompts"], text=True, stdout=subprocess.PIPE)
        report("teardown " + final.stdout.strip())
        if final.returncode:
            sys.exit(1)
        sys.exit(child.returncode or int(monitor.poll() is not None))
    finally:
        monitor.terminate()
        monitor.wait()

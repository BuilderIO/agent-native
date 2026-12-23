import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(
  join(process.env.RUNNER_TEMP!, "tools/package.json"),
);
const { chromium } = require("playwright-core");

/** The file is world readable for sandboxed processes too. A missing field is a failure. */
function status(pid: number, field: string) {
  const line = readFileSync("/proc/" + pid + "/status", "utf8")
    .split("\n")
    .find((row) => row.startsWith(field + ":"));
  assert.ok(line, "Unknown process state");
  return line
    .slice(field.length + 1)
    .trim()
    .split(/\s+/);
}

/**
 * Start Chrome with its sandbox and check the running processes before any
 * content is loaded. Every unknown or unexpected answer closes the browser.
 */
export async function launch(context: object = {}) {
  assert.equal(process.platform, "linux");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    chromiumSandbox: true,
  });
  try {
    const page = await browser.newPage(context);
    const session = await browser.newBrowserCDPSession();
    const { targetInfos } = await session.send("Target.getTargets");
    const pages = targetInfos.filter(
      (target: { type: string }) => target.type === "page",
    );
    assert.equal(pages.length, 1, "Expected exactly one page");
    assert.equal(pages[0].url, "about:blank", "Expected a blank page");
    assert.equal(page.url(), "about:blank", "Expected a blank page");

    const { processInfo } = await session.send("SystemInfo.getProcessInfo");
    const pids = (type: string) =>
      processInfo
        .filter((p: { type: string }) => p.type === type)
        .map((p: { id: number }) => p.id);
    const main = pids("browser");
    const renderers = pids("renderer");
    assert.equal(main.length, 1, "Expected one browser process");
    assert.ok(renderers.length >= 1, "Expected a page process");
    for (const pid of [...main, ...renderers]) {
      assert.ok(Number.isInteger(pid) && pid > 1, "Unknown process");
      const args = readFileSync("/proc/" + pid + "/cmdline", "utf8");
      assert.ok(args.length > 0, "Unknown command line");
      assert.doesNotMatch(
        args,
        /--(no-sandbox|no-zygote-sandbox|disable-setuid-sandbox|disable-namespace-sandbox|disable-seccomp-filter-sandbox|single-process)\b/,
        "A sandbox switch is off",
      );
    }
    for (const pid of renderers) {
      // Filtered system calls, in a process namespace of its own.
      assert.deepEqual(status(pid, "Seccomp"), ["2"], "No system call filter");
      assert.ok(
        status(pid, "NSpid").length > status(main[0], "NSpid").length,
        "No separate process namespace",
      );
      assert.deepEqual(status(pid, "NoNewPrivs"), ["1"], "Privileges open");
    }
    await session.detach();
    console.log("Chrome sandbox active, one blank page before navigation");
    return { browser, page };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const { browser } = await launch();
  await browser.close();
}

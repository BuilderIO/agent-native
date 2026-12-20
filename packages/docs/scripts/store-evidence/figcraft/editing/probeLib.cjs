const { chromium } = require("playwright-core");
const fs = require("fs"),
  path = require("path");
const dist = process.argv[2];
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1360, height: 900 },
    });
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "https://fixture.invalid") return r.abort();
      const f = path.join(dist, u.pathname);
      return fs.existsSync(f) && fs.statSync(f).isFile()
        ? r.fulfill({ path: f })
        : r.abort();
    });
    await p.goto("https://fixture.invalid/index.html?control");
    await p.waitForFunction(
      () => window.figcraft?.request !== undefined,
      null,
      { timeout: 25000 },
    );
    const data = fs
      .readFileSync("artifacts/trialB.figcraft")
      .toString("base64");
    const out = await p.evaluate(`(async () => {
      const cmd = async (command, params = {}) => {
        try { return { ok: true, result: await window.figcraft.request("engine.execute", { command, params }) }; }
        catch (e) { return { ok: false, error: String(e).slice(0, 400) }; }
      };
      const o = {};
      o.open = await cmd("file.open", { name: "trialB.figcraft", data: ${JSON.stringify(data)} });
      o.publish = await cmd("library.publish", {});
      o.addByData = await cmd("library.add", { path: "trialB.figcraft" });
      return o;
    })()`);
    console.log(JSON.stringify(out, null, 2).slice(0, 3000));
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

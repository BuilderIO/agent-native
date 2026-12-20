const fs = require("fs"),
  path = require("path"),
  { chromium } = require("playwright-core");
(async () => {
  const dir = path.resolve(process.argv[2]),
    file = path.resolve(process.argv[3]);
  const b = await chromium.launch();
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1360, height: 900 },
    });
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "https://fixture.invalid") return r.abort();
      const f = path.join(dir, u.pathname);
      return fs.existsSync(f) && fs.statSync(f).isFile()
        ? r.fulfill({ path: f })
        : r.abort();
    });
    await p.goto("https://fixture.invalid/index.html?control");
    await p.waitForFunction(() => window.figcraft?.request);
    await p.evaluate(() => {
      const el = document.createElement("input");
      el.type = "file";
      el.id = "bench-file";
      document.body.append(el);
    });
    await p.locator("#bench-file").setInputFiles(file);
    console.log(
      await p.evaluate(async () => {
        const f = document.querySelector("#bench-file").files[0];
        const data = new Uint8Array(await f.arrayBuffer()).toBase64();
        try {
          return await window.figcraft.request("engine.execute", {
            command: "file.open",
            params: { name: f.name, data },
          });
        } catch (error) {
          return String(error);
        }
      }),
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

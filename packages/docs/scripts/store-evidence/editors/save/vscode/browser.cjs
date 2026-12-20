const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const page = await b.newPage();
    const root = process.argv[2],
      url =
        "http://127.0.0.1:19583/?folder=" + encodeURIComponent(root + "/files");
    await page.route("**/*", (r) =>
      new URL(r.request().url()).hostname === "127.0.0.1"
        ? r.continue()
        : r.abort(),
    );
    await page.goto(url);
    for (let i = 0; i < 90; i++) {
      if (fs.existsSync(root + "/files/report.json")) {
        fs.copyFileSync(root + "/files/report.json", "local-oss.json");
        return;
      }
      if (i % 10 === 4)
        console.error((await page.locator("body").innerText()).slice(-250));
      await page.waitForTimeout(1000);
    }
    throw Error("timeout");
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

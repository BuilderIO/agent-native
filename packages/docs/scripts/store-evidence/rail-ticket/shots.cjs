const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({
    offline: true,
    viewport: { width: 640, height: 360 },
    deviceScaleFactor: 2,
  });
  for (const x of [
    "pass",
    "FigCraft-pass",
    "OpenPencil-pass",
    "Figma-pass",
    "Figma-text",
  ]) {
    await p.setContent(
      '<style>body{margin:0}</style><img src="data:image/svg+xml;base64,' +
        fs.readFileSync(x + ".svg").toString("base64") +
        '">',
    );
    await p.evaluate(() => document.images[0].decode());
    await p.screenshot({ path: x + ".png" });
  }
  await b.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

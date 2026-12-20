const { chromium } = require("playwright-core"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 1440, height: 900 },
    });
    for (const n of [
      "figma",
      "Figma-figma",
      "FigCraft-figma",
      "OpenPencil-figma",
      "figcraft",
      "openpencil",
    ]) {
      const url =
        "data:image/svg+xml;base64," +
        fs.readFileSync(n + ".svg").toString("base64");
      await page.setContent(
        '<style>body{margin:0;background:white}</style><img width="1440" height="900" src="' +
          url +
          '">',
      );
      await page.evaluate(async () => {
        await document.images[0].decode();
        await document.fonts.ready;
      });
      await page.screenshot({ path: n + ".png" });
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

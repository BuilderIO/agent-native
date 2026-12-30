import { collectPageDiagnostics } from "@agent-native/core/design-harness";
import { expect, test } from "@playwright/test";

test("measures clipped text and selected layers before and after a local repair", async ({
  page,
}) => {
  await page.setContent(`<!doctype html>
    <style>
      body { margin: 0; font: 16px/24px monospace }
      #row { overflow: hidden; width: 150px; height: 24px }
      #time { height: 24px; width: 80px; position: relative; top: 16px }
      #narrow { width: 20px; white-space: nowrap; overflow: hidden }
      #scroll { width: 20px; white-space: nowrap; overflow: auto }
    </style>
    <div id="row"><div><div id="time" data-agent-native-node-id="vale">09:35</div></div></div>
    <div id="narrow">North Pier</div>
    <div id="scroll">Cove</div>
    <span id="duplicate">X</span><span data-agent-native-node-id="duplicate">Y</span>`);

  const before = await page.evaluate(collectPageDiagnostics, [
    "vale",
    "narrow",
    "absent",
    "duplicate",
  ]);
  expect(before.targets).toEqual([
    {
      nodeId: "vale",
      status: "resolved",
      bounds: { x: 0, y: 16, width: 80, height: 24 },
    },
    {
      nodeId: "narrow",
      status: "resolved",
      bounds: { x: 0, y: 24, width: 20, height: 24 },
    },
    { nodeId: "absent", status: "missing", bounds: null },
    { nodeId: "duplicate", status: "ambiguous", bounds: null },
  ]);
  expect(before.clippedText.map(({ nodeId }) => nodeId)).toEqual([
    "vale",
    "narrow",
  ]);
  const vale = before.clippedText.find((item) => item.nodeId === "vale");
  const narrow = before.clippedText.find((item) => item.nodeId === "narrow");
  expect(vale?.clippedBy).toBe("#row");
  expect(vale?.clippedPx.bottom).toBeGreaterThan(0);
  expect(narrow?.clippedPx.right).toBeGreaterThan(0);

  await page.addStyleTag({
    content: "#time { top: 0 } #narrow { width: 150px }",
  });
  const after = await page.evaluate(collectPageDiagnostics, ["vale"]);
  expect(after.clippedText).toEqual([]);
  expect(
    after.targets.find((target) => target.nodeId === "vale")?.bounds,
  ).toEqual({
    x: 0,
    y: 0,
    width: 80,
    height: 24,
  });
});

test("distinguishes hidden panels, artwork and scrolling from lost content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(`
    <style>
      body {margin:0}
      #schedule {overflow-x:auto;width:320px}
      #lanes {width:1100px}
      #export {color:navy;background:navy}
      #missing {display:block;width:0;height:0}
      #lost {position:absolute;left:400px;top:350px}
    </style>
    <dialog><button id="close">Close</button></dialog>
    <div hidden><span>Desktop controls</span></div>
    <svg width="28" height="18" viewBox="0 0 28 18">
      <defs><rect id="shape" width="80" height="8"/></defs>
      <use href="#shape"/>
    </svg>
    <div id="schedule"><div id="lanes"><span>Technicians</span></div></div>
    <button id="export"><i aria-hidden="true"></i>Export</button>
    <span id="missing">Unreachable</span>
    <button id="lost">Save</button>
  `);
  const report = await page.evaluate(collectPageDiagnostics, [
    "close",
    "export",
  ]);
  expect(report.lowContrastText).toContainEqual(
    expect.objectContaining({ selector: "#export", text: "Export", ratio: 1 }),
  );
  expect(report.zeroSizeOrOffscreen).toEqual([
    { selector: "#missing", reason: "zero-size" },
  ]);
  expect(report.overflowingElements.map((issue) => issue.selector)).toEqual([
    "#lost",
  ]);
  expect(report.targets.map((target) => target.status)).toEqual([
    "resolved",
    "resolved",
  ]);
});

test("measures contrast of translucent and non-sRGB colors as composited", async ({
  page,
}) => {
  await page.setContent(`
    <style>
      body {margin:0;background:white;font:16px sans-serif}
      #faint {color:rgba(0,0,0,0.45)}
      #oklch {color:oklch(0.72 0.02 250);background:oklch(0.86 0.02 250)}
      #night {background:#111}
      #glass {background:rgba(255,255,255,0.1)}
      #dim {color:#333}
      #lit {color:#eee}
      #gradient {color:#999;background:linear-gradient(#aaa,#888)}
      #faded {opacity:0.3}
      #pattern {background:linear-gradient(#000,#fff)}
      #card {color:#aaa;background:white}
    </style>
    <p id="faint">Secondary caption</p>
    <p id="oklch">Themed label</p>
    <div id="night"><div id="glass">
      <span id="dim">Dim on glass</span>
      <span id="lit">Lit on glass</span>
    </div></div>
    <p id="gradient">Over a gradient</p>
    <div id="faded"><p id="ghost">Faded wrapper</p></div>
    <div id="pattern"><p id="card">Card over a pattern</p></div>
  `);
  const report = await page.evaluate(collectPageDiagnostics, []);
  const bySelector = new Map(
    report.lowContrastText.map((entry) => [entry.selector, entry]),
  );
  expect([...bySelector.keys()].sort()).toEqual([
    "#card",
    "#dim",
    "#faint",
    "#ghost",
    "#oklch",
  ]);
  expect(bySelector.get("#faint")).toMatchObject({
    foreground: "rgb(140, 140, 140)",
    background: "rgb(255, 255, 255)",
    ratio: 3.36,
  });
  expect(bySelector.get("#oklch")?.ratio).toBeLessThan(4.5);
  expect(report.unmeasuredContrastText).toEqual([
    {
      selector: "#gradient",
      text: "Over a gradient",
      reason: "background-image",
    },
  ]);
  expect(bySelector.get("#ghost")).toMatchObject({
    foreground: "rgb(179, 179, 179)",
    background: "rgb(255, 255, 255)",
  });
  expect(bySelector.get("#dim")).toMatchObject({
    foreground: "rgb(51, 51, 51)",
    background: "rgb(41, 41, 41)",
  });
});

test("reports only text cut partway, not deliberate truncation, screen-reader text or closed drawers", async ({
  page,
}) => {
  await page.setContent(`
    <style>
      body {margin:0;font:16px/20px sans-serif}
      .box {width:60px;height:20px;overflow:hidden;white-space:nowrap}
      #ellipsis {text-overflow:ellipsis}
      #clamp {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;white-space:normal;height:auto}
      #sr {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;color:#ccc}
      #drawer {position:relative;width:200px;height:20px;overflow:hidden}
      #drawer-panel {position:absolute;left:220px;width:150px}
      #card {width:200px;height:20px;overflow:hidden}
      #card-title {position:relative;top:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    </style>
    <div class="box" id="ellipsis">Quarterly revenue summary</div>
    <div class="box" id="clamp">One two six ten one two six ten</div>
    <span id="sr">Skip to content</span>
    <div id="drawer"><div id="drawer-panel">Drawer link</div></div>
    <div class="box" id="cut">Quarterly revenue summary</div>
    <div id="card"><div id="card-title">Quarterly revenue</div></div>
  `);
  const report = await page.evaluate(collectPageDiagnostics, []);
  // The title's ellipsis is deliberate, but the card still cuts it vertically.
  expect(report.clippedText.map(({ selector }) => selector)).toEqual([
    "#cut",
    "#card-title",
  ]);
  // A pixel-wide box is never read, so its color is not judged either.
  expect(report.lowContrastText).toEqual([]);
  expect(report.overflowingElements).toEqual([]);
});

test("reports overflow that is visible, not drawers parked outside a clipping ancestor", async ({
  page,
}) => {
  await page.setContent(`
    <style>
      body {margin:0}
      .frame {position:relative;width:200px;height:20px;overflow:hidden}
      .panel {position:absolute;width:150px;height:20px}
      #parked {left:220px}
      #peek {left:150px}
      #list {width:200px;height:40px;overflow-x:hidden;overflow-y:auto}
      #row {width:320px;height:10px}
    </style>
    <div class="frame"><div class="panel" id="parked"></div></div>
    <div class="frame"><div class="panel" id="peek"></div></div>
    <div id="list"><div id="row"></div></div>
  `);
  const report = await page.evaluate(collectPageDiagnostics, []);
  expect(report.overflowingElements).toEqual([
    { selector: "#peek", overflowPx: 100, kind: "container" },
    { selector: "#row", overflowPx: 120, kind: "container" },
  ]);
});

test("measures viewport overflow against the width left beside a scrollbar", async ({
  playwright,
  browserName,
  channel,
}) => {
  // Playwright hides scrollbars by default, which removes the gutter.
  const browser = await playwright[browserName].launch({
    ...(channel ? { channel } : {}),
    ignoreDefaultArgs: ["--hide-scrollbars"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <style>
        body {margin:0}
        ::-webkit-scrollbar {width:15px}
        #full {width:100vw;height:10px}
        #tall {height:2000px}
      </style>
      <div id="full"></div>
      <div id="tall"></div>
    `);
    const report = await page.evaluate(collectPageDiagnostics, []);
    const gutter = await page.evaluate(
      () => window.innerWidth - document.documentElement.clientWidth,
    );
    expect(gutter).toBeGreaterThan(0);
    expect(report.horizontalOverflowPx).toBe(gutter);
    expect(report.overflowingElements).toEqual([
      { selector: "#full", overflowPx: gutter, kind: "viewport-horizontal" },
    ]);
  } finally {
    await browser.close();
  }
});

test("judges off-screen text in document coordinates on a scrolled page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <style>
      body {margin:0}
      #lost {position:absolute;top:-100px}
      #tall {height:3000px}
    </style>
    <p id="intro">Above the fold</p>
    <span id="lost">Lost label</span>
    <div id="tall"></div>
  `);
  await page.evaluate(() => window.scrollTo(0, 1500));
  const report = await page.evaluate(collectPageDiagnostics, []);
  expect(report.zeroSizeOrOffscreen).toEqual([
    { selector: "#lost", reason: "off-screen" },
  ]);
});

test("does not measure text laid over imagery outside its ancestors", async ({
  page,
}) => {
  await page.setContent(`
    <style>
      body {margin:0;font:16px sans-serif}
      #hero {position:relative;width:400px;height:120px}
      #art {position:absolute;left:0;top:0;width:400px;height:120px}
      #headline {position:relative;margin:0;color:#eee}
      #caption {color:#eee}
      #card-hero {position:relative;width:400px;height:120px;margin-top:8px}
      #card {position:relative;width:200px;background:white}
      #card-text {margin:0;color:#eee}
    </style>
    <div id="hero">
      <canvas id="art" width="400" height="120"></canvas>
      <p id="headline">Hero headline</p>
    </div>
    <div id="card-hero">
      <canvas style="position:absolute;left:0;top:0" width="400" height="120"></canvas>
      <div id="card"><p id="card-text">On a white card</p></div>
    </div>
    <p id="caption">Plain caption</p>
  `);
  const report = await page.evaluate(collectPageDiagnostics, []);
  expect(report.unmeasuredContrastText).toEqual([
    {
      selector: "#headline",
      text: "Hero headline",
      reason: "background-image",
    },
  ]);
  // The white card covers the canvas, so its text is measured.
  expect(report.lowContrastText.map(({ selector }) => selector)).toEqual([
    "#card-text",
    "#caption",
  ]);
});

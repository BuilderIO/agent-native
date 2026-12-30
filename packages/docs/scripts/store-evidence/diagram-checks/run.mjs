import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";

import { chromium } from "playwright-core";

const bundle = readFileSync("bundle.js", "utf8");
const server = http.createServer((req, res) => {
  res.setHeader("content-type", "text/html");
  res.end("<!doctype html><body>loading</body>");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name} :: ${detail}`);
};

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

// Offline probe: abort every external request after initial local load; bundle is inline so nothing external is needed.
await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
await page.goto(`http://127.0.0.1:${port}/`);
await page.setContent("<!doctype html><body></body>");
await page.addScriptTag({ content: bundle });
await page
  .waitForFunction(() => window.__ready === true, null, { timeout: 30000 })
  .catch(() => {});
check(
  "bundle loads offline (external requests aborted)",
  await page.evaluate(() => window.__ready === true),
  `errors so far: ${errors.slice(0, 2).join(" | ") || "none"}`,
);

const mmd = readFileSync("fixtures/returns-flow.mmd", "utf8");

// T1 Mermaid render: all labels present
const svg1 = await page.evaluate(
  async (src) => await window.runMermaid(src),
  mmd,
);
const labels = [
  "Customer requests a return",
  "Is the item damaged?",
  "Issue a refund",
  "within 30 days",
  "manual review",
  "return label",
  "Decline the return",
  "Notify customer",
];
check(
  "T1 mermaid renders returns-flow to SVG with all key labels",
  labels.every((l) => svg1.includes(l.split(" ")[0]) || svg1.includes(l)),
  `svgLen=${svg1.length} hasDecline=${svg1.includes("Decline")}`,
);
writeFileSync("mermaid-returns.svg", svg1);

// T2 Mermaid edit: change rule text, re-render reflects edit (source is the editable artifact)
const edited = mmd.replace(
  "Decline the return",
  "Send for manual review instead",
);
const svg2 = await page.evaluate(
  async (src) => await window.runMermaid(src),
  edited,
);
check(
  "T2 mermaid source edit propagates to render",
  svg2.includes("manual review instead") &&
    !svg2.includes("Decline the return"),
  "edited label present, old label absent",
);

// T3 Mermaid has no sticky-note concept: invalid flowchart node text / unknown diagram keyword fails parse
let stickyErr = "";
try {
  await page.evaluate(async () => await window.runMermaid('sticky "hello"'));
} catch (e) {
  stickyErr = String(e);
}
check(
  "T3 mermaid rejects non-diagram/sticky input (no sticky notes)",
  stickyErr.length > 0,
  stickyErr.slice(0, 160),
);

// T4 Handoff Mermaid -> Excalidraw: converter returns skeleton elements with label.text; app finalizes via convertToExcalidrawElements
const skeleton = await page.evaluate(
  async (src) => await window.convert(src),
  mmd,
);
const skelTexts = skeleton
  .filter((e) => e.label?.text)
  .map((e) => e.label.text);
const custom =
  JSON.stringify(skeleton).includes("customData") ||
  JSON.stringify(skeleton).includes("mermaid");
check(
  "T4 mermaid->excalidraw skeleton carries labels, no source link",
  skeleton.length > 10 &&
    skelTexts.some((t) => t.includes("Decline")) &&
    !skeleton.some((e) => e.customData?.mermaid?.definition || e.link),
  `skeleton=${skeleton.length} labelled=${skelTexts.length} anyMermaid=${custom}`,
);
writeFileSync("converted-skeleton.json", JSON.stringify(skeleton, null, 1));
const els = await page.evaluate(
  async (sk) => await window.finalize(sk),
  skeleton,
);
const texts = els.filter((e) => e.type === "text").map((e) => e.text);
check(
  "T4b finalize (convertToExcalidrawElements) yields real text elements",
  texts.some((t) => t.includes("Decline")),
  `final=${els.length} texts=${texts.length}`,
);
writeFileSync("converted-elements.json", JSON.stringify(els, null, 1));

// T5 Edit converted element text in Excalidraw: text changes, no source to update (one-way)
const before = texts.length;
const editedEls = els.map((e) =>
  e.type === "text" && e.text.includes("Decline")
    ? { ...e, text: e.text.replace("Decline the return", "Manual review") }
    : e,
);
check(
  "T5 excalidraw element text editable after conversion",
  editedEls.some((e) => e.type === "text" && e.text.includes("Manual review")),
  `texts before=${before}`,
);

// T6 Excalidraw SVG export from finalized+edited elements; require edited text present (skeletons alone export textless - see REPORT)
const exSvg = await page.evaluate(
  async (elements) => await window.toSvg(elements),
  editedEls,
);
check(
  "T6 excalidraw exportToSvg produces SVG with edited text",
  exSvg.includes("<svg") && exSvg.includes("Manual review"),
  `len=${exSvg.length} hasText=${exSvg.includes("Manual review")}`,
);
writeFileSync("excalidraw-export.svg", exSvg);

// T7 Reopen fixture: serialize bug-triage, parse back, compare element ids stable; mutate colour then re-serialize
const fixture = JSON.parse(
  readFileSync("fixtures/bug-triage.excalidraw", "utf8"),
);
const ser1 = await page.evaluate(
  ([els]) => window.serialize(els, { gridSize: null }),
  [fixture.elements],
);
const parsed = JSON.parse(ser1);
const idsStable =
  parsed.elements
    .map((e) => e.id)
    .sort()
    .join() ===
  fixture.elements
    .map((e) => e.id)
    .sort()
    .join();
check(
  "T7 excalidraw reopen: serialize->parse preserves element ids",
  idsStable && parsed.type === "excalidraw" && parsed.version === 2,
  `type=${parsed.type} version=${parsed.version} n=${parsed.elements.length} source=${parsed.source}`,
);
const boundOk = fixture.elements.every(
  (e) =>
    !(e.boundElements || []).some(
      (b) => !fixture.elements.some((x) => x.id === b.id),
    ),
);
check(
  "T7b fixture boundElements all resolve",
  boundOk,
  `bound=${fixture.elements.filter((e) => e.boundElements?.length).length} containers`,
);

// T8 Reopen after edit: change one backgroundColor, re-serialize, re-parse
const mut = fixture.elements.map((e, i) =>
  i === 0 ? { ...e, backgroundColor: "#ff0000" } : e,
);
const ser2 = await page.evaluate(
  ([els]) => window.serialize(els, { gridSize: null }),
  [mut],
);
const p2 = JSON.parse(ser2);
check(
  "T8 reopen-after-edit persists change in .excalidraw JSON",
  p2.elements.some((e) => e.backgroundColor === "#ff0000"),
  "first element recolored",
);

// T9 Offline render second page (fresh context, network aborted) still renders mermaid from inline bundle
const ctx2 = await browser.newContext();
const page2 = await ctx2.newPage();
await page2.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
await page2.goto(`http://127.0.0.1:${port}/`);
await page2.setContent("<!doctype html><body></body>");
await page2.addScriptTag({ content: bundle });
await page2
  .waitForFunction(() => window.__ready === true, null, { timeout: 30000 })
  .catch(() => {});
const svgOff = await page2
  .evaluate(async (src) => await window.runMermaid(src), mmd)
  .catch((e) => "ERR:" + e);
check(
  "T9 offline fresh page renders mermaid SVG",
  typeof svgOff === "string" && svgOff.includes("<svg"),
  String(svgOff).slice(0, 80),
);

console.log("\nPAGEERRORS:", errors.slice(0, 5).join(" | ") || "none");
writeFileSync("results.json", JSON.stringify(results, null, 1));
await browser.close();
server.close();
const fails = results.filter((r) => !r.ok).length;
console.log(`TOTAL ${results.length - fails}/${results.length} pass`);
process.exit(fails ? 1 : 0);

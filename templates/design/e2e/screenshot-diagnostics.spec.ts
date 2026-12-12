import { expect, test } from "@playwright/test";

import { collectPageDiagnostics } from "../server/lib/screenshot-diagnostics";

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

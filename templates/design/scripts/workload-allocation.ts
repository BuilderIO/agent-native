import { existsSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { basename, join } from "node:path";

import type { Page } from "@playwright/test";

export async function profileRoute(page: Page, navigate: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("HeapProfiler.startSampling", { samplingInterval: 16384 });
  await navigate();
  await page.waitForTimeout(2500);
  const heap = await cdp.send("Runtime.getHeapUsage");
  const dom = await cdp.send("Memory.getDOMCounters");
  const scripts = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((v) => v as PerformanceResourceTiming)
      .filter((v) => new URL(v.name).pathname.endsWith(".js"))
      .map((v) => ({
        file: new URL(v.name).pathname.split("/").pop()!,
        bytes: v.decodedBodySize,
      }))
      .sort((a, b) => b.bytes - a.bytes),
  );
  await cdp.send("HeapProfiler.collectGarbage");
  const postGC = await cdp.send("Runtime.getHeapUsage");
  const { profile } = await cdp.send("HeapProfiler.stopSampling");
  await cdp.detach();
  const maps = new Map<string, SourceMap | null>();
  const aggregate = new Map<string, number>(),
    stacks = new Map<string, number>();
  let total = 0,
    unmapped = 0;
  function visit(node: typeof profile.head, parents: string[]) {
    const f = node.callFrame,
      file = basename(f.url || "");
    if (file && !maps.has(file)) {
      const mapPath = [
        ".output/public/assets",
        "build/client/assets",
        "dist/client/assets",
      ]
        .map((dir) => join(dir, file + ".map"))
        .find(existsSync);
      maps.set(
        file,
        mapPath
          ? new SourceMap(JSON.parse(readFileSync(mapPath, "utf8")))
          : null,
      );
    }
    let entry;
    if (f.lineNumber >= 0 && f.columnNumber >= 0)
      entry = maps.get(file)?.findEntry(f.lineNumber, f.columnNumber);
    const mapped =
      entry &&
      "originalSource" in entry &&
      typeof entry.originalSource === "string" &&
      "originalLine" in entry &&
      typeof entry.originalLine === "number"
        ? {
            originalSource: entry.originalSource,
            originalLine: entry.originalLine,
          }
        : null;
    const source = mapped?.originalSource;
    const label = mapped
      ? mapped.originalSource + ":" + (mapped.originalLine + 1)
      : (file || "(runtime)") + ":" + (f.functionName || "(anonymous)");
    const stack = [label, ...parents.slice(0, 4)];
    if (node.selfSize) {
      total += node.selfSize;
      if (!source) unmapped += node.selfSize;
      const key = source || "(unmapped)";
      aggregate.set(key, (aggregate.get(key) || 0) + node.selfSize);
      const keyStack = stack.join(" <- ");
      stacks.set(keyStack, (stacks.get(keyStack) || 0) + node.selfSize);
    }
    for (const child of node.children) visit(child, stack);
  }
  visit(profile.head, []);
  const top = (m: Map<string, number>, count: number) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, count);
  return {
    heapBeforeForcedCollection: heap,
    heapAfterForcedCollection: postGC,
    dom,
    scriptCount: scripts.length,
    decodedScriptBytes: scripts.reduce((s, r) => s + r.bytes, 0),
    topScripts: scripts.slice(0, 15),
    sampledSurvivingBytes: total,
    unmappedBytes: unmapped,
    mappedSources: [...maps.values()].filter(Boolean).length,
    sources: top(aggregate, 50),
    stacks: top(stacks, 40),
  };
}

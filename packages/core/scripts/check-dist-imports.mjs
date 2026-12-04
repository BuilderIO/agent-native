#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import {
  CLI_FRESHNESS_PAIRS,
  shouldUseSourceFallback,
} from "../bin/launcher.js";

const ENTRY_POINTS = ["dist/client/i18n.js"];

let failed = false;
for (const entry of ENTRY_POINTS) {
  if (!existsSync(entry)) {
    console.error(`[check-dist-imports] missing entry ${entry} — build first`);
    failed = true;
    continue;
  }
  try {
    await import(pathToFileURL(entry).href);
  } catch (error) {
    failed = true;
    console.error(`[check-dist-imports] failed to import ${entry}:`);
    console.error(`  ${error?.message ?? error}`);
  }
}

const tiptapImports = [];
function findTiptapImports(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      findTiptapImports(full);
    } else if (
      entry.name.endsWith(".js") &&
      /["'](?:@tiptap\/|tiptap-markdown["'/])/.test(readFileSync(full, "utf8"))
    ) {
      tiptapImports.push(full);
    }
  }
}
findTiptapImports("dist/client");
if (tiptapImports.length > 0) {
  failed = true;
  console.error(
    `[check-dist-imports] Core client output must not retain Tiptap imports:\n${tiptapImports.map((file) => `  ${file}`).join("\n")}`,
  );
}

const packageRoot = join(import.meta.dirname, "..");
const cliFreshness = CLI_FRESHNESS_PAIRS.map(([source, dist]) => {
  const sourcePath = join(packageRoot, source);
  const distPath = join(packageRoot, dist);
  const sourceExists = existsSync(sourcePath);
  const distExists = existsSync(distPath);
  return {
    source,
    dist,
    sourceExists,
    distExists,
    sourceMtimeMs: sourceExists ? statSync(sourcePath).mtimeMs : 0,
    distMtimeMs: distExists ? statSync(distPath).mtimeMs : 0,
  };
});
const missingCliOutputs = cliFreshness.filter((pair) => !pair.distExists);
if (
  missingCliOutputs.length > 0 ||
  shouldUseSourceFallback({
    isSourceCheckout: true,
    sourceEntryExists: true,
    distEntryExists: true,
    freshness: cliFreshness,
  })
) {
  failed = true;
  console.error(
    `[check-dist-imports] The built CLI must be at least as new as its source, or the launcher runs the source through tsx:\n${cliFreshness.map((pair) => `  ${pair.dist}${pair.distExists ? "" : " (missing)"} vs ${pair.source}`).join("\n")}`,
  );
}

if (failed) process.exit(1);
console.log(
  `[check-dist-imports] SSR entry points import cleanly (${ENTRY_POINTS.join(", ")})`,
);

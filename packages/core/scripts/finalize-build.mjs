#!/usr/bin/env node
import { randomBytes } from "node:crypto";
import {
  readFileSync,
  readdirSync,
  copyFileSync,
  renameSync,
  rmSync,
  cpSync,
  writeFileSync,
  existsSync,
  utimesSync,
} from "node:fs";
import { join, relative } from "node:path";

import { CLI_FRESHNESS_PAIRS } from "../bin/launcher.js";

function pruneSpecArtifacts(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      pruneSpecArtifacts(full);
    } else if (
      /\.(spec|test)\.[cm]?[jt]sx?$/.test(entry.name) ||
      /\.(spec|test)\.d\.ts(\.map)?$/.test(entry.name) ||
      /\.(spec|test)\.[cm]?js\.map$/.test(entry.name)
    ) {
      rmSync(full, { force: true });
    }
  }
}

function stripSourceMapComments(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      stripSourceMapComments(full);
      continue;
    }
    if (!/\.(?:[cm]?js|d\.ts)$/.test(entry.name)) continue;

    const source = readFileSync(full, "utf8");
    const stripped = source.replace(
      /\r?\n\/\/# sourceMappingURL=[^\r\n]*\r?\n?$/u,
      "\n",
    );
    if (stripped !== source) writeFileSync(full, stripped);
  }
}

function collectSourceStems(dir, root = dir, stems = new Set()) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceStems(full, root, stems);
    } else if (/\.[cm]?[jt]sx?$/.test(entry.name)) {
      stems.add(
        relative(root, full)
          .replace(/\.[cm]?[jt]sx?$/, "")
          .replaceAll("\\", "/"),
      );
    }
  }
  return stems;
}

function compiledArtifactStem(file) {
  for (const suffix of [".d.ts.map", ".d.ts", ".js.map", ".js"]) {
    if (file.endsWith(suffix)) return file.slice(0, -suffix.length);
  }
  return null;
}

function pruneStaleCompiledArtifacts(sourceDir, compiledDir) {
  if (!existsSync(compiledDir)) return;
  if (!existsSync(sourceDir)) {
    rmSync(compiledDir, { recursive: true, force: true });
    return;
  }

  const sourceStems = collectSourceStems(sourceDir);
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        visit(full);
        if (readdirSync(full).length === 0) rmSync(full, { recursive: true });
        continue;
      }
      const stem = compiledArtifactStem(
        relative(compiledDir, full).replaceAll("\\", "/"),
      );
      if (stem && !sourceStems.has(stem)) rmSync(full, { force: true });
    }
  };
  visit(compiledDir);
}

if (existsSync("dist")) {
  pruneSpecArtifacts("dist");
  stripSourceMapComments("dist");
  rmSync(join("dist", "styles"), { recursive: true, force: true });
  for (const entry of ["editor", "composer", "rich-markdown-editor"]) {
    pruneStaleCompiledArtifacts(
      join("src", "client", entry),
      join("dist", "client", entry),
    );
  }
  copyFileSync("src/client/motion-text.css", "dist/client/motion-text.css");
}

const distTemplatesDir = "dist/templates";
const templatesTempDir = `${distTemplatesDir}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
const templateSwapMaxAttempts = 5;
const templateSwapRetryDelayMs = 40;

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function looksLikeMaterializedTemplates(dir) {
  if (!existsSync(dir)) return false;
  return readdirSync(dir).length > 0;
}

function swapTemplatesDirIntoPlace(tempDir) {
  for (let attempt = 1; attempt <= templateSwapMaxAttempts; attempt += 1) {
    try {
      rmSync(distTemplatesDir, { recursive: true, force: true });
    } catch {
      // A concurrent build may already be repopulating dist/templates; let
      // the renameSync below decide the outcome instead of failing here.
    }
    try {
      renameSync(tempDir, distTemplatesDir);
      return;
    } catch (error) {
      const code = error && error.code;
      const concurrentWriter =
        code === "ENOTEMPTY" ||
        code === "EEXIST" ||
        code === "ENOENT" ||
        code === "EPERM";
      if (!concurrentWriter) throw error;
      if (looksLikeMaterializedTemplates(distTemplatesDir)) {
        rmSync(tempDir, { recursive: true, force: true });
        return;
      }
      if (attempt < templateSwapMaxAttempts) {
        sleepSync(templateSwapRetryDelayMs * attempt);
        continue;
      }
      throw error;
    }
  }
}

rmSync(templatesTempDir, { recursive: true, force: true });
// The templates' links, such as `.claude/skills`, are relative and stay so;
// by default they'd point at this checkout by full path.
cpSync("src/templates", templatesTempDir, {
  recursive: true,
  verbatimSymlinks: true,
});
pruneSpecArtifacts(templatesTempDir);
swapTemplatesDirIntoPlace(templatesTempDir);
const wsPath = join("..", "..", "pnpm-workspace.yaml");
if (existsSync(wsPath)) {
  const content = readFileSync(wsPath, "utf-8");
  const catalog = {};
  let inCatalog = false;
  for (const line of content.split("\n")) {
    if (/^catalog:\s*$/.test(line)) {
      inCatalog = true;
      continue;
    }
    if (inCatalog) {
      if (/^\S/.test(line)) break;
      const match = line.match(/^\s+"?([^":]+)"?\s*:\s*"?([^"]+)"?\s*$/);
      if (match) catalog[match[1]] = match[2];
    }
  }
  writeFileSync("dist/catalog.json", JSON.stringify(catalog, null, 2) + "\n");
}

const { FRAMEWORK_PACKAGE_VERSIONS_FILE, collectFrameworkPackageVersions } =
  await import("../src/cli/framework-package-versions.ts");
writeFileSync(
  join("dist", FRAMEWORK_PACKAGE_VERSIONS_FILE),
  JSON.stringify(collectFrameworkPackageVersions(".."), null, 2) + "\n",
);

const packageRoot = join(import.meta.dirname, "..");
const builtAt = new Date();
for (const [, dist] of CLI_FRESHNESS_PAIRS) {
  utimesSync(join(packageRoot, dist), builtAt, builtAt);
}

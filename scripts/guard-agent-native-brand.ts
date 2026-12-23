#!/usr/bin/env node

import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { execGuardCommand } from "./lib/changed-lines.mjs";
import { isLegacyModReadme } from "./lib/legacy-mod-readme.js";

const SELF_PATH = "scripts/guard-agent-native-brand.ts";
const LEGACY_ASSET_RE = /\bagent[ \t]+native(?:[ \t]+nightly)?-/gi;
const SPACED_BRAND_RE = /\bagent[ \t]+native(?![-A-Za-z])/gi;
const WRONG_TITLE_CASE_RE = /\bAgent-native\b/g;
const BRAND_PRAGMA_RE = /\/\/\s*agent-native-brand-ok:/i;
const LOGO_SVG_RE =
  /(?:^|\/)(?:agent-native-(?:icon|logo)[^/]*|(?:icon|wordmark)-on-(?:dark|light)|clips-logo|agent-native\.icon\/Assets\/foreground)\.svg$/;
const SVG_PAINT_RE = /(?:fill|stroke|stop-color)="#([\da-f]{3}|[\da-f]{6})"/gi;

export interface BrandFile {
  path: string;
  text: string;
}

function hasBrandPragma(lines: readonly string[], lineNumber: number): boolean {
  return (
    BRAND_PRAGMA_RE.test(lines[lineNumber - 1] ?? "") ||
    BRAND_PRAGMA_RE.test(lines[lineNumber - 2] ?? "")
  );
}

export function findBrandViolations(files: readonly BrandFile[]): string[] {
  const violations: string[] = [];

  for (const file of files) {
    if (file.path === SELF_PATH || isLegacyModReadme(file)) continue;

    // Store patches are exact upstream diffs. Historical package metadata, embedded
    // plug-ins and preference markers also participate in upgrade and removal checks.
    if (/^mods\/.+\.patch$/.test(file.path)) continue;
    const packaged = /^mods\/[^/]+\/[^/]+\/mod\.json$/.test(file.path);
    const lines = file.text.split(/\r?\n/);
    const isLogoSvg = LOGO_SVG_RE.test(file.path);
    for (const [index, line] of lines.entries()) {
      if (
        isLogoSvg &&
        [...line.matchAll(SVG_PAINT_RE)].some(([, color]) => {
          const channels = color
            .toLowerCase()
            .match(color.length === 3 ? /./g : /../g);
          return new Set(channels).size > 1;
        })
      ) {
        violations.push(`${file.path}:${index + 1}`);
        continue;
      }
      if (hasBrandPragma(lines, index + 1)) continue;

      if (packaged && /^\s*"author": "Agent[ ]Native",?$/.test(line)) continue;
      const copy = file.path.startsWith("mods/audacity/")
        ? line.replace(/Nyquist > Agent[ ]Native >/g, "Nyquist >")
        : line;
      const lineWithoutLegacyAssets = copy.replace(LEGACY_ASSET_RE, "legacy-");
      SPACED_BRAND_RE.lastIndex = 0;
      WRONG_TITLE_CASE_RE.lastIndex = 0;
      if (
        SPACED_BRAND_RE.test(lineWithoutLegacyAssets) ||
        WRONG_TITLE_CASE_RE.test(line)
      ) {
        violations.push(`${file.path}:${index + 1}`);
      }
    }
  }

  return violations;
}

function readCandidateFiles(): BrandFile[] {
  const files = execGuardCommand(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z"],
    { encoding: "utf8", maxBuffer: 1 << 28 },
  )
    .split("\0")
    .filter(Boolean);

  return files.flatMap((file) => {
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return [];
    const buffer = readFileSync(file);
    if (buffer.includes(0)) return [];
    return [{ path: file, text: buffer.toString("utf8") }];
  });
}

export function main(): void {
  const files = readCandidateFiles();
  const violations = findBrandViolations(files);
  if (violations.length > 0) {
    console.error(
      [
        "Invalid Agent-Native branding found:",
        "",
        ...violations.map((violation) => `  - ${violation}`),
        "",
        "Use Agent-Native for the product name and monochrome paint in brand SVGs.",
      ].join("\n"),
    );
    process.exitCode = 1;
    return;
  }

  console.log(`guard:agent-native-brand: clean (${files.length} files)`);
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  main();
}

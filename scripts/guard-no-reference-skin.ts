#!/usr/bin/env node

import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { execGuardCommand } from "./lib/changed-lines.mjs";

const SELF_PATHS = new Set([
  "scripts/guard-no-reference-skin.ts",
  "scripts/guard-no-reference-skin.test.ts",
]);
const PATH_RE = /(?:^|\/)skins\/reference(?:\/|$)/;
const TEXT_RE =
  /skins\/reference|(?<!no-)reference-skin\.ts|AGENT_NATIVE_INCLUDE_REFERENCE_SKIN|reference-access|reference-css/;

export interface ReferenceSkinFile {
  path: string;
  text: string;
}

export function findReferenceSkinViolations(
  files: readonly ReferenceSkinFile[],
): string[] {
  const violations: string[] = [];
  for (const file of files) {
    if (SELF_PATHS.has(file.path)) continue;
    if (PATH_RE.test(file.path)) {
      violations.push(file.path);
      continue;
    }
    for (const [index, line] of file.text.split(/\r?\n/).entries()) {
      if (TEXT_RE.test(line)) violations.push(`${file.path}:${index + 1}`);
    }
  }
  return violations;
}

function readCandidateFiles(): ReferenceSkinFile[] {
  const paths = execGuardCommand(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z"],
    { encoding: "utf8", maxBuffer: 1 << 28 },
  )
    .split("\0")
    .filter(Boolean);
  return paths.flatMap((path) => {
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return [];
    if (PATH_RE.test(path)) return [{ path, text: "" }];
    const buffer = readFileSync(path);
    if (buffer.includes(0)) return [];
    return [{ path, text: buffer.toString("utf8") }];
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync("PUBLIC_PIN")) {
    console.log(
      "guard:no-reference-skin: skipped in the private overlay checkout",
    );
    process.exit(0);
  }
  const violations = findReferenceSkinViolations(readCandidateFiles());
  if (violations.length > 0) {
    console.error(
      "The public repo must not contain the private reference skin (Original skin lives only in agent-native-labs):",
    );
    for (const violation of violations) console.error(`  ${violation}`);
    process.exit(1);
  }
  console.log("guard:no-reference-skin: ok");
}

#!/usr/bin/env node
/**
 * guard:graduated-baselines
 *
 * scripts/graduated-baselines.json records, per graduated template and guard,
 * how many findings each file had when the template came over from the private
 * workspace. The guards read it through scripts/lib/graduated-baselines.mjs.
 * This guard checks that the file is well formed and that a branch only ever
 * lowers it.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  diffBaseCommit,
  GUARD_EXIT_COULD_NOT_RUN,
  readCommitFile,
} from "./lib/changed-lines.mjs";
import {
  compareGraduatedBaselines,
  GRADUATED_BASELINE_PATH,
  parseGraduatedBaselines,
} from "./lib/graduated-baselines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function main() {
  let head = {};
  try {
    const file = path.join(root, GRADUATED_BASELINE_PATH);
    if (existsSync(file))
      head = parseGraduatedBaselines(readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`guard:graduated-baselines: ${error.message}`);
    process.exit(1);
  }
  const commit = diffBaseCommit(root);
  if (!commit) {
    console.error("guard:graduated-baselines: could not resolve a merge-base.");
    process.exit(GUARD_EXIT_COULD_NOT_RUN);
  }
  const existed =
    existsSync(path.join(root, ".git")) &&
    tryGit(["cat-file", "-e", `${commit}:${GRADUATED_BASELINE_PATH}`]);
  const base = existed
    ? parseGraduatedBaselines(
        readCommitFile(root, commit, GRADUATED_BASELINE_PATH),
      )
    : {};
  const violations = compareGraduatedBaselines(base, head);
  if (violations.length === 0) {
    console.log("guard:graduated-baselines: OK");
    return;
  }
  console.error("guard:graduated-baselines: this branch raises an allowance:");
  for (const violation of violations) console.error(`  ${violation}`);
  console.error("Fix the finding instead; allowances only go down.");
  process.exit(1);
}

function tryGit(args) {
  return spawnSync("git", args, { cwd: root, stdio: "ignore" }).status === 0;
}

main();

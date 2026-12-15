import path from "node:path";
import { pathToFileURL } from "node:url";

import {
  readShrinkOnlyBaseline,
  runShrinkOnlyBaselineGuard,
  type GuardOutcome,
  type ShrinkOnlyBaseline,
} from "./lib/shrink-only-baseline.js";

const GUARD_NAME = "guard:no-new-read-app-views";

export const BASELINE_PATH = "packages/core/src/mcp/mcp-read-app-views.json";
export const GUARD_PATH = "scripts/guard-no-new-read-app-views.ts";

export function readReadAppViews(root: string): ShrinkOnlyBaseline {
  return readShrinkOnlyBaseline(root, {
    baselinePath: BASELINE_PATH,
    itemNoun: "read-only actions that open the whole app",
  });
}

export function runReadAppViewGuard(cwd: string): GuardOutcome {
  return runShrinkOnlyBaselineGuard(cwd, {
    guardName: GUARD_NAME,
    baselinePath: BASELINE_PATH,
    guardPath: GUARD_PATH,
    idNoun: "read-only actions that open the whole app",
    movedHelp:
      "The baseline path is fixed: the guard compares the file at that path with the merge-base,\n" +
      "and the spec reads the same path. Keep the baseline there; to clear an entry, have the\n" +
      'action answer in text with its link, or show one piece with `embedApp({ display: "inline" })`,\n' +
      "and delete the id.",
    addedTarget: "the read app view baseline",
    addedHelp:
      "The baseline records read-only actions that opened the whole app when that stopped being\n" +
      "allowed, and may only shrink. A read, list or search answers in text with its link. To show\n" +
      'the user one thing, such as a clip or a chart, use `embedApp({ display: "inline" })` on a\n' +
      "route that renders only that piece. When the user asks to open the app, the built-in\n" +
      "open_app tool does it.",
  });
}

function main() {
  const outcome = runReadAppViewGuard(path.resolve(import.meta.dirname, ".."));
  (outcome.code === 0 ? console.log : console.error)(outcome.message);
  process.exit(outcome.code);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}

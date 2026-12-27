#!/usr/bin/env tsx

import { copyFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CLIPS_RECORDING_BOOTSTRAP_MARKER } from "../app/lib/recording-player-bootstrap.js";
import { PRERENDERED_RECORDING_SHELL_PATH } from "../shared/prerendered-public-paths.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_PUBLISH_DIR = path.join(ROOT, "dist");

export const STATIC_RECORDING_SHELL_HTML = "_r-shell.html";
export const STATIC_RECORDING_SHELL_DATA = "_r-shell.data";

const FORBIDDEN_SHELL_PATTERNS: ReadonlyArray<{
  label: string;
  pattern: RegExp;
}> = [
  { label: "video URL", pattern: /\/api\/video\// },
  { label: "thumbnail URL", pattern: /\/api\/thumbnail\// },
  { label: "clip agent discovery block", pattern: /id="clips-agent-context"/ },
  { label: "recording media timestamp", pattern: /\bmediaUpdatedAt\b/ },
  { label: "prerender sentinel path", pattern: /\/r\/_shell\b/ },
];

export function assertImpersonalRecordingShellHtml(html: string): void {
  if (!html.includes(CLIPS_RECORDING_BOOTSTRAP_MARKER)) {
    throw new Error(
      `Prerendered recording shell is missing ${CLIPS_RECORDING_BOOTSTRAP_MARKER}.`,
    );
  }
  if (!html.includes("__reactRouterContext")) {
    throw new Error(
      "Prerendered recording shell is missing React Router hydration context.",
    );
  }
  for (const { label, pattern } of FORBIDDEN_SHELL_PATTERNS) {
    if (pattern.test(html)) {
      throw new Error(
        `Prerendered recording shell must stay impersonal, but matched forbidden ${label} (${pattern}).`,
      );
    }
  }
}

export function emitNetlifyRecordingShell(
  options: { publishDir?: string } = {},
): { htmlTarget: string; dataTarget: string | null } {
  const publishDir = options.publishDir ?? DEFAULT_PUBLISH_DIR;
  const relShellPath = PRERENDERED_RECORDING_SHELL_PATH.replace(/^\/+/, "");
  const sourceHtml = path.join(publishDir, relShellPath, "index.html");
  if (!existsSync(sourceHtml)) {
    throw new Error(
      `Expected prerendered recording shell at ${sourceHtml} before emitting Netlify static /r/* rewrite target.`,
    );
  }

  const html = readFileSync(sourceHtml, "utf8");
  assertImpersonalRecordingShellHtml(html);

  // Copy outside /r/* so Netlify `force = true` rewrites on `/r/*` serve the
  // static file directly without matching the `/r/*` rule again, while leaving
  // the original prerendered file intact for prebuilt client-artifact parity.
  const htmlTarget = path.join(publishDir, STATIC_RECORDING_SHELL_HTML);
  copyFileSync(sourceHtml, htmlTarget);

  const sourceData = path.join(publishDir, `${relShellPath}.data`);
  let dataTarget: string | null = null;
  if (existsSync(sourceData)) {
    dataTarget = path.join(publishDir, STATIC_RECORDING_SHELL_DATA);
    copyFileSync(sourceData, dataTarget);
  }

  return { htmlTarget, dataTarget };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { htmlTarget, dataTarget } = emitNetlifyRecordingShell();
  console.log(
    `[clips-recording-shell] Emitted impersonal static /r/* shell at ${path.basename(htmlTarget)}${dataTarget ? ` and ${path.basename(dataTarget)}` : ""}.`,
  );
}

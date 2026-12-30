import fs from "node:fs";
import path from "node:path";

import {
  renderNetlifyStaticHeaders,
  writeNetlifyStaticHeaders,
} from "@agent-native/core/deploy/netlify-static-headers";

import { DEFAULT_SSR_CACHE_CONTROL } from "../../core/src/shared/cache-control.js";
import { DOCS_BROWSER_CACHE_CONTROL } from "./browser-cache";

type Env = Record<string, string | undefined>;

/** Prerendered pages get the same browser policy as rendered ones. */
function shortenBrowserCache(headers: string): string {
  return headers.replaceAll(
    `\n  Cache-Control: ${DEFAULT_SSR_CACHE_CONTROL}\n`,
    `\n  Cache-Control: ${DOCS_BROWSER_CACHE_CONTROL}\n`,
  );
}

export function renderNetlifyHeaders(env?: Env): string {
  return shortenBrowserCache(renderNetlifyStaticHeaders(env));
}

export function writeNetlifyHeaders(publishDir: string, env?: Env): void {
  writeNetlifyStaticHeaders(publishDir, env);
  const headersPath = path.join(publishDir, "_headers");
  fs.writeFileSync(
    headersPath,
    shortenBrowserCache(fs.readFileSync(headersPath, "utf8")),
  );
}

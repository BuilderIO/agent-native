import { getAppProductionUrl } from "@agent-native/core/server";

import { resolveChunkRecoveryCacheHeaders } from "../../../core/src/shared/cache-control.js";
import {
  isChunkRecoveryAliasPathname,
  stripChunkRecoveryPathSuffix,
} from "../../lib/ssr-cache";

const DOCS_PUBLIC_ORIGIN = "https://www.agent-native.com";
const PAGE_FETCH_TIMEOUT_MS = 5000;

/**
 * The build leaves translated docs out of the server function because their
 * pages are prerendered, so rendering a recovery address for one fails. Answer
 * with the prerendered page instead of sending the visitor to an error page.
 */
export async function recoverPrerenderedPage(
  response: Response,
  requestUrl: URL,
): Promise<Response> {
  if (
    response.status < 500 ||
    !isChunkRecoveryAliasPathname(requestUrl.pathname)
  ) {
    return response;
  }
  // Fetching another recovery address would make the function call itself.
  const pagePath = stripChunkRecoveryPathSuffix(requestUrl.pathname);
  if (isChunkRecoveryAliasPathname(pagePath)) return response;

  const pageUrl = new URL(
    getAppProductionUrl(undefined, { fallback: DOCS_PUBLIC_ORIGIN }),
  );
  pageUrl.pathname = pagePath;
  pageUrl.search = "";
  let page: Response;
  let html: string;
  try {
    page = await fetch(pageUrl, {
      headers: { accept: "text/html" },
      signal: AbortSignal.timeout(PAGE_FETCH_TIMEOUT_MS),
    });
    html = await page.text();
  } catch (error) {
    console.error(`Prerendered page unavailable: ${pageUrl.pathname}`, error);
    return response;
  }
  if (
    page.status !== 200 ||
    !page.headers.get("content-type")?.toLowerCase().includes("text/html")
  ) {
    return response;
  }
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      ...resolveChunkRecoveryCacheHeaders(),
    },
  });
}

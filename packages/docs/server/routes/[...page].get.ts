import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  createH3SSRHandler,
  resolveSsrCacheKeyHeaders,
} from "@agent-native/core/server/ssr-handler";
import {
  createError,
  getRequestHeader,
  getRequestURL,
  setHeader,
  type H3Event,
} from "h3";

import { buildMarkdownResponseHeaders } from "../../../core/src/agent-web/index";
import { isLegacyChunkRecoveryRequest } from "../../../core/src/shared/route-chunk-recovery-bootstrap.js";
import { applyDocsBrowserCacheControl } from "../../lib/browser-cache";
import {
  applyCommunityAppSsrCacheHeaders,
  applyDocsSsrCacheKeyHeaders,
  isCloudGettingStartedPath,
  resolveDocsSsrCacheHeaders,
} from "../../lib/ssr-cache";
import {
  DISCOVERY_LINK_HEADER,
  acceptsMarkdown,
  agentWebAssetContentType,
  appendVary,
  buildMarkdownNotFoundResponse,
} from "../lib/agent-web-responses";
import { fetchMarkdownMirror } from "../lib/markdown-mirror";
import { recoverPrerenderedPage } from "../lib/prerendered-page";

const SITE_URL = "https://www.agent-native.com";
const MARKDOWN_REWRITE_PREFIX = "/__agent-native-markdown";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ssrHandler = createH3SSRHandler(
  () => import("virtual:react-router/server-build"),
);

export default async function docsPageHandler(event: H3Event) {
  const agentWebAsset = readAgentWebAssetForRequest(event);
  if (agentWebAsset) {
    setHeader(event, "content-type", agentWebAsset.contentType);
    setSsrCacheHeaders(event);
    setHeader(event, "link", `<${SITE_URL}/llms.txt>; rel="llms-txt"`);
    return agentWebAsset.content;
  }

  const markdown = await readMarkdownForRequest(event);
  if (markdown) {
    for (const [name, value] of Object.entries(
      buildMarkdownResponseHeaders({
        siteUrl: SITE_URL,
        pagePath: markdown.pagePath,
        markdownPath: `/${markdown.relativePath}`,
        markdown: markdown.content,
      }),
    )) {
      setHeader(event, name, value);
    }
    setSsrCacheHeaders(event);
    setHeader(event, "vary", "Accept, Accept-Encoding");
    for (const [k, v] of Object.entries(resolveSsrCacheKeyHeaders())) {
      setHeader(event, k, v);
    }
    return markdown.content;
  }

  if (markdownRequestPath(event).endsWith(".md")) {
    throw createError({ statusCode: 404, statusMessage: "Markdown not found" });
  }

  const response = await ssrHandler(event);
  if (
    acceptsMarkdown(getRequestHeader(event, "accept")) &&
    response.status === 404
  ) {
    return buildMarkdownNotFoundResponse();
  }
  const requestUrl = getRequestURL(event);
  return responseWithVaryAccept(
    await recoverPrerenderedPage(response, requestUrl),
    requestUrl,
  );
}

function setSsrCacheHeaders(event: H3Event) {
  for (const [name, value] of Object.entries(resolveDocsSsrCacheHeaders())) {
    setHeader(event, name, value);
  }
  for (const [k, v] of Object.entries(resolveSsrCacheKeyHeaders())) {
    setHeader(event, k, v);
  }
}

function responseWithVaryAccept(response: Response, requestUrl: URL): Response {
  const headers = new Headers(response.headers);
  appendVary(headers, ["Accept", "Accept-Encoding"]);
  if (!headers.has("link")) {
    headers.set("link", DISCOVERY_LINK_HEADER);
  }
  const isLegacyRecovery = isLegacyChunkRecoveryRequest(requestUrl);
  applyDocsSsrCacheKeyHeaders(headers, {
    pathname: requestUrl.pathname,
    varyByQuery: isCloudGettingStartedPath(requestUrl),
    varyByLegacyRecovery: isLegacyRecovery,
  });
  applyCommunityAppSsrCacheHeaders(
    headers,
    requestUrl.pathname,
    response.status,
    { isLegacyRecovery },
  );
  applyDocsBrowserCacheControl(headers);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function readAgentWebAssetForRequest(
  event: H3Event,
): { content: string; contentType: string } | undefined {
  const pathname = getRequestURL(event).pathname.replace(/\/+$/, "") || "/";
  const contentType = agentWebAssetContentType(pathname);
  if (!contentType) return undefined;

  const relativePath = pathname.replace(/^\//, "");
  const absolutePath = findPublicFile(relativePath);
  if (!absolutePath) return undefined;

  return {
    content: fs.readFileSync(absolutePath, "utf8"),
    contentType,
  };
}

async function readMarkdownForRequest(
  event: H3Event,
): Promise<
  { content: string; pagePath: string; relativePath: string } | undefined
> {
  const wantsMarkdown = acceptsMarkdown(getRequestHeader(event, "accept"));
  const pathname = markdownRequestPath(event).replace(/\/+$/, "") || "/";
  const isMarkdownPath = pathname.endsWith(".md");
  if (!isMarkdownPath && !wantsMarkdown) return undefined;

  const relativePath = markdownRelativePathForRequest(pathname, isMarkdownPath);
  if (!relativePath) return undefined;

  const content = await readMarkdownContent(relativePath, event);
  if (content === undefined) return undefined;

  return {
    content,
    pagePath: pagePathForMarkdownRequest(pathname, relativePath),
    relativePath,
  };
}

function markdownRequestPath(event: H3Event): string {
  const pathname = getRequestURL(event).pathname;
  if (pathname === MARKDOWN_REWRITE_PREFIX) return "/";
  if (pathname.startsWith(`${MARKDOWN_REWRITE_PREFIX}/`)) {
    return pathname.slice(MARKDOWN_REWRITE_PREFIX.length) || "/";
  }
  return pathname;
}

async function readMarkdownContent(
  relativePath: string,
  event: H3Event,
): Promise<string | undefined> {
  const absolutePath = findPublicFile(relativePath);
  if (absolutePath) return fs.readFileSync(absolutePath, "utf8");

  const mirror = await fetchMarkdownMirror(relativePath, event);
  if (mirror.kind === "found") return mirror.content;
  if (mirror.kind === "absent") return undefined;
  throw createError({ statusCode: 502, statusMessage: mirror.reason });
}

function markdownRelativePathForRequest(
  pathname: string,
  isMarkdownPath: boolean,
): string | undefined {
  let relativePath: string;
  if (isMarkdownPath) {
    relativePath = pathname.replace(/^\//, "");
  } else if (pathname === "/") {
    relativePath = "index.md";
  } else if (pathname === "/docs") {
    relativePath = "docs/index.md";
  } else {
    relativePath = `${pathname.replace(/^\//, "")}.md`;
  }

  const normalized = path.posix.normalize(relativePath);
  if (normalized.startsWith("../") || normalized === "..") return undefined;
  return normalized;
}

function pagePathForMarkdownRequest(
  pathname: string,
  relativePath: string,
): string {
  if (!pathname.endsWith(".md")) return pathname;
  if (relativePath === "index.md") return "/";
  if (relativePath === "docs/index.md") return "/docs";
  return `/${relativePath.replace(/\.md$/, "")}`;
}

function findPublicFile(relativePath: string): string | undefined {
  const roots = publicRootCandidates();
  for (const root of roots) {
    const absolutePath = path.resolve(root, relativePath);
    if (!absolutePath.startsWith(`${root}${path.sep}`)) continue;
    if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
      return absolutePath;
    }
  }
  return undefined;
}

function publicRootCandidates(): string[] {
  const roots = new Set<string>();
  const cwd = process.cwd();
  for (const suffix of [
    ".output/public",
    "build/client",
    "dist/client",
    "dist",
    "public",
  ]) {
    roots.add(path.resolve(cwd, suffix));
  }

  let cursor = __dirname;
  for (let i = 0; i < 8; i++) {
    for (const suffix of [".output/public", "public", "dist", "build/client"]) {
      roots.add(path.resolve(cursor, suffix));
    }
    const next = path.dirname(cursor);
    if (next === cursor) break;
    cursor = next;
  }

  return Array.from(roots);
}

import { normalizeCorsOrigin } from "./cors-origin.js";

export const MCP_EMBED_CORS_ALLOW_HEADERS =
  "Content-Type,Authorization,X-Requested-With,X-Request-Source,X-Content-Save-Origin,X-Agent-Native-Browser-Tab,X-Agent-Native-CSRF,X-Agent-Native-Frontend,X-Agent-Native-Client-Compatibility,X-Agent-Native-Build-Id,X-User-Timezone,X-User-Locale,X-Agent-Native-Session-Id,X-Agent-Native-Client-Platform,X-Agent-Native-Desktop-Verifier,X-Agent-Native-Embed-Target,X-Agent-Native-Embed-Transplant";
/** Response headers the browser client reads from a cross-origin server. */
export const AGENT_NATIVE_CORS_EXPOSE_HEADERS =
  "X-Run-Id,X-Turn-Id,X-Dispatch-Mode,X-Agent-Native-Request-Id,X-Agent-Native-Build-Id,X-Agent-Native-Client-Compatibility,X-Agent-Native-Client-Mismatch,X-Agent-Native-Action-Message,X-Agent-Native-Interactive,X-Agent-Native-Auth-Circuit-Breaker,Retry-After,Server-Timing";
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/**
 * `Access-Control-Allow-Headers` for a preflight from an origin that has
 * already been admitted: the known list plus whatever else the preflight asks
 * for. The origin check is the gate; a hand-kept list alone silently failed
 * every cross-origin call that carried a header nobody had added to it. A
 * malformed request gets the known list only.
 */
export function corsAllowHeadersFor(
  requested: string | null | undefined,
  known: string,
): string {
  const names = String(requested ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  if (!names.every((name) => HEADER_NAME.test(name))) return known;
  const listed = new Set(
    known.split(",").map((name) => name.trim().toLowerCase()),
  );
  const extra = names.filter((name) => {
    const lower = name.toLowerCase();
    if (listed.has(lower)) return false;
    listed.add(lower);
    return true;
  });
  return extra.length ? `${known},${extra.join(",")}` : known;
}

export const EMBED_TRANSPLANT_HEADER = "x-agent-native-embed-transplant";

const CLAUDE_MCP_CONTENT_HOST_RE = /^[a-f0-9]{32}\.claudemcpcontent\.com$/i;
const CHATGPT_MCP_SANDBOX_HOST_RE =
  /^(?:[^.]+\.)?web-sandbox\.oaiusercontent\.com$/i;
const AGENT_NATIVE_FIRST_PARTY_APP_HOST_SUFFIX = ".agent-native.com";
const BUILDER_EMBED_HOST_SUFFIXES = [
  ".builder.io",
  ".builder.my",
  ".builderio.xyz",
  ".builderio.dev",
  ".builder.codes",
] as const;
const MCP_PRODUCT_HOST_ORIGINS = new Set([
  "https://chat.openai.com",
  "https://chatgpt.com",
  "https://claude.ai",
]);
const TRUSTED_NATIVE_APP_ORIGIN_RE =
  /^(?:tauri:\/\/localhost|https?:\/\/tauri\.localhost(?::\d+)?)$/;

export function isExplicitCorsAllowedOrigin(origin: string): boolean {
  const normalizedOrigin = normalizeCorsOrigin(origin);
  return (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .some((allowed) => normalizeCorsOrigin(allowed) === normalizedOrigin);
}

export function isLocalMcpEmbedOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isClaudeMcpContentOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" && CLAUDE_MCP_CONTENT_HOST_RE.test(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isChatGptMcpSandboxOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      CHATGPT_MCP_SANDBOX_HOST_RE.test(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isMcpProductHostOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    return MCP_PRODUCT_HOST_ORIGINS.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export function isAgentNativeFirstPartyAppOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    const hostname = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      hostname.endsWith(AGENT_NATIVE_FIRST_PARTY_APP_HOST_SUFFIX) &&
      hostname.length > AGENT_NATIVE_FIRST_PARTY_APP_HOST_SUFFIX.length
    );
  } catch {
    return false;
  }
}

export function isBuilderIoEmbedOrigin(
  origin: string | null | undefined,
): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    const hostname = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      BUILDER_EMBED_HOST_SUFFIXES.some(
        (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
      )
    );
  } catch {
    return false;
  }
}

export function isMcpEmbedCorsOrigin(
  origin: string | null | undefined,
): boolean {
  return (
    origin === "null" ||
    isLocalMcpEmbedOrigin(origin) ||
    isClaudeMcpContentOrigin(origin) ||
    isChatGptMcpSandboxOrigin(origin) ||
    isMcpProductHostOrigin(origin) ||
    isAgentNativeFirstPartyAppOrigin(origin) ||
    isBuilderIoEmbedOrigin(origin)
  );
}

export function isMcpEmbedTransplantOrigin(
  origin: string | null | undefined,
): boolean {
  return (
    isClaudeMcpContentOrigin(origin) ||
    isChatGptMcpSandboxOrigin(origin) ||
    isMcpProductHostOrigin(origin) ||
    isAgentNativeFirstPartyAppOrigin(origin)
  );
}

export function shouldAllowMcpEmbedCredentials(
  origin: string | null | undefined,
): boolean {
  if (!origin || origin === "null") return false;

  if (
    TRUSTED_NATIVE_APP_ORIGIN_RE.test(origin) ||
    isExplicitCorsAllowedOrigin(origin)
  ) {
    return true;
  }

  return (
    process.env.NODE_ENV === "development" && isLocalMcpEmbedOrigin(origin)
  );
}

// These paths are served straight off the CDN, so the security-headers h3
// middleware never runs for them — anything it sets that must also hold for
// static assets has to be repeated here.
export const MCP_EMBED_STATIC_ASSET_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "X-Content-Type-Options": "nosniff",
} as const;

const STATIC_ASSET_PATTERNS = [
  "/assets/**",
  "/favicon.ico",
  "/favicon.svg",
  "/manifest.json",
  "/icon-180.svg",
  "/icon-192.svg",
  "/icon-512.svg",
  "/agent-native-icon-dark.svg",
  "/agent-native-icon-light.svg",
  "/agent-native-icon-light-512.svg",
  "/agent-native-logo-dark.svg",
  "/agent-native-logo-light.svg",
  "/library-presets/**",
];

function normalizeBasePath(basePath: string | undefined): string {
  const base = (basePath ?? "").trim();
  if (!base || base === "/") return "";
  return base.startsWith("/")
    ? base.replace(/\/+$/g, "")
    : `/${base.replace(/\/+$/g, "")}`;
}

export function mcpEmbedStaticAssetRouteRules(
  basePath?: string,
): Record<string, { headers: typeof MCP_EMBED_STATIC_ASSET_HEADERS }> {
  const base = normalizeBasePath(basePath);
  const rules: Record<
    string,
    { headers: typeof MCP_EMBED_STATIC_ASSET_HEADERS }
  > = {};
  for (const pattern of STATIC_ASSET_PATTERNS) {
    rules[pattern] = { headers: MCP_EMBED_STATIC_ASSET_HEADERS };
    if (base) {
      rules[`${base}${pattern}`] = { headers: MCP_EMBED_STATIC_ASSET_HEADERS };
    }
  }
  return rules;
}

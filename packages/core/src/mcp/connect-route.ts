import { randomUUID } from "node:crypto";

import type { H3Event } from "h3";
import { getMethod, getHeader } from "h3";

import { mcpSettingsMessagesForLocale } from "../localization/mcp-settings-messages.js";
import { resolveLocaleFromRequest } from "../localization/server.js";
import {
  localeDirection,
  normalizeLocaleCode,
  type LocaleCode,
} from "../localization/shared.js";
import { getOrgDomain } from "../org/context.js";
import { getConfiguredAppBasePath } from "../server/app-base-path.js";
import {
  getSession,
  getConfiguredLoginHtml,
  isLoopbackRequest,
} from "../server/auth.js";
import { CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE } from "../server/credential-membership-unavailable.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";
import { publicFrameworkPath } from "../server/framework-route-prefix.js";
import { readBody } from "../server/h3-helpers.js";
import {
  assertLocalDevCredentialIssuable,
  LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE,
  refusesLocalDevCredential,
} from "../server/local-dev-identity.js";
import { FRAMEWORK_INTERNAL_ROUTE_PREFIX } from "../shared/framework-route-prefix.js";
import {
  buildConnectAgentLlmsTxt,
  buildMcpInstallLink,
  derivedMcpServerBaseName,
  getMcpConnectGuides,
  getMcpStaticTokenFallback,
  interpolateMcpConnectTemplate,
  mcpConnectServerName,
  resolveMcpConnectGuideId,
  type McpConnectGuide,
  type McpConnectGuideId,
  type McpConnectIdentity,
} from "../shared/mcp-connect-content.js";
import { deviceFlowClients, trackAgentConnected } from "./agent-connected.js";
import { connectAppLabel, connectEnvironment } from "./connect-app-label.js";
import {
  ensureConnectTables,
  recordMintedToken,
  listTokens,
  revokeToken,
  normalizeServiceName,
  serviceIdentityEmail,
  createDeviceCode,
  getDeviceCode,
  getDeviceCodeByUserCode,
  approveDeviceCode,
  consumeDeviceCode,
  claimDeviceCodeForMint,
  finishDeviceCodeMint,
  expireDeviceCode,
  MCP_CONNECT_OAUTH_CLIENT_ID,
  DEFAULT_TOKEN_TTL_DAYS,
  MIN_TOKEN_TTL_DAYS,
  MAX_TOKEN_TTL_DAYS,
  MAX_SERVICE_TOKEN_TTL_DAYS,
  DEVICE_CODE_TTL_MS,
} from "./connect-store.js";
import {
  McpCredentialIssuanceError,
  withMcpCredentialIssuance,
} from "./credential-issuance.js";
import { getMcpOAuthIssuer, resolveMcpOAuthIssuer } from "./oauth-route.js";
import {
  MCP_OAUTH_DEFAULT_SCOPE,
  signMcpOAuthAccessToken,
} from "./oauth-token.js";
import { type McpOrgOption, resolveMcpOrgChoices } from "./org-choice.js";
import { MCP_PUBLIC_ROUTE_PREFIX } from "./route-paths.js";

const DEVICE_POLL_INTERVAL_S = 3;

const USER_CODE_RE = /^[A-Z2-7]{4}-[A-Z2-7]{4}$/;

export interface McpConnectRouteOptions {
  appId?: string | undefined;
  appName?: string | undefined;
  serverName?: string | undefined;
  /** False when only the identity route is mounted (`mcp.connect: false`). */
  connect?: boolean | undefined;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function issuanceErrorResponse(err: McpCredentialIssuanceError): Response {
  if (err.reason === "not-member") {
    return json({ error: "Choose an organization you belong to." }, 403);
  }
  const response = json(
    { error: CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE },
    503,
  );
  response.headers.set("Retry-After", "5");
  return response;
}

async function prepareConnectIssuance(): Promise<void> {
  try {
    await ensureConnectTables();
  } catch (error) {
    throw new McpCredentialIssuanceError("unavailable", { cause: error });
  }
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function deriveOrigin(event: H3Event): string {
  const forwardedProto = getHeader(event, "x-forwarded-proto");
  const host = getHeader(event, "x-forwarded-host") || getHeader(event, "host");
  const proto =
    forwardedProto?.split(",")[0]?.trim() ||
    (host && /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return host ? `${proto}://${host}` : "";
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const hostname = new URL(origin).hostname;
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "[::1]" ||
      hostname.startsWith("127.")
    );
  } catch {
    return false;
  }
}

function joinAppPath(basePath: string, path: string): string {
  if (!basePath) return path;
  if (path === "/") return basePath;
  return `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * The one name and URL every connect surface hands to an MCP client: this
 * page, the device-flow payload, the settings tab, share dialogs (through the
 * `/identity` subroute) and the `connect` CLI.
 */
export function resolveMcpConnectIdentity(
  appUrl: string,
  options: McpConnectRouteOptions,
): McpConnectIdentity {
  const environment = connectEnvironment();
  const baseName =
    options.serverName?.trim() ||
    derivedMcpServerBaseName(
      connectAppLabel(appUrl, options, environment),
      environment,
    );
  return {
    serverName: mcpConnectServerName(baseName, environment),
    appName: options.appName || connectAppLabel(appUrl, options, environment),
    appUrl,
    mcpUrl: mcpResourceUrl(appUrl),
    environment,
    connect: options.connect !== false,
  };
}

function canUseDevOpenConnect(event: H3Event): boolean {
  // Loopback determined from the real socket peer (isLoopbackRequest →
  // getRequestIP without xForwardedFor), NOT a parsed `Host` header — the
  // header is client-controlled, and it also handles IPv6 `::1`. A
  // misconfigured public deploy with no secret thus can't unlock dev-open
  // by spoofing `Host: localhost`.
  return (
    isLoopbackRequest(event) &&
    isLoopbackOrigin(deriveOrigin(event)) &&
    !readDeployCredentialEnv("A2A_SECRET")?.trim() &&
    !process.env.ACCESS_TOKEN?.trim() &&
    !process.env.ACCESS_TOKENS?.trim()
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function resolveOrgDomain(
  orgId: string | undefined,
): Promise<string | undefined> {
  if (!orgId) return undefined;
  try {
    return (await getOrgDomain(orgId)) ?? undefined;
  } catch {
    return undefined;
  }
}

function clampTtlDays(input: unknown, maxDays = MAX_TOKEN_TTL_DAYS): number {
  const n = Number(input);
  if (!Number.isFinite(n)) return DEFAULT_TOKEN_TTL_DAYS;
  return Math.min(maxDays, Math.max(MIN_TOKEN_TTL_DAYS, Math.floor(n)));
}

/**
 * Mint a connect-scoped JWT and record it. The token value is returned to the
 * caller exactly once and never persisted; only the random `jti` is stored for
 * revocation.
 */
async function mintConnectToken(params: {
  email: string;
  orgId: string | undefined;
  label: string | null;
  ttlDays: number;
  clientName?: string | null;
  /** From `getMcpOAuthIssuer`; its resources are what `verifyAuth` accepts. */
  issuer: string;
  catalogScope?: "full";
  requestOrigin: string;
}): Promise<{ token: string; jti: string }> {
  const orgDomain = await resolveOrgDomain(params.orgId);
  await prepareConnectIssuance();
  return withMcpCredentialIssuance(
    {
      email: params.email,
      orgId: params.orgId,
      requestOrigin: params.requestOrigin,
    },
    async (tx) => {
      const jti = randomUUID();
      const expiresAt =
        (Math.floor(Date.now() / 1000) + params.ttlDays * 86_400) * 1000;
      const token = await signConnectToken({
        ownerEmail: params.email,
        orgId: params.orgId,
        orgDomain,
        issuer: params.issuer,
        expiresIn: expiresAt / 1000,
        jti,
        ...(params.catalogScope === "full" ? { catalogScope: "full" } : {}),
      });
      await recordMintedToken(
        {
          jti,
          ownerEmail: params.email,
          orgId: params.orgId ?? null,
          label: params.label,
          clientName: params.clientName,
          resource: mcpResourceUrl(params.issuer),
          expiresAt,
        },
        tx,
      );
      return { token, jti };
    },
  );
}

/**
 * Connect tokens are MCP OAuth access tokens bound to this app's MCP URL, so
 * they share OAuth's verification path. Do not sign them as A2A JWTs again:
 * that format let cross-app trust rules reinterpret a credential this app
 * issued.
 */
async function signConnectToken(params: {
  ownerEmail: string;
  orgId: string | null | undefined;
  orgDomain: string | undefined;
  issuer: string;
  expiresIn: string | number;
  jti: string;
  catalogScope?: "full";
  service?: true;
}): Promise<string> {
  return signMcpOAuthAccessToken({
    ownerEmail: params.ownerEmail,
    orgId: params.orgId ?? null,
    orgDomain: params.orgDomain ?? null,
    clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
    scope: MCP_OAUTH_DEFAULT_SCOPE,
    resource: mcpResourceUrl(params.issuer),
    issuer: params.issuer,
    grantCreatedAtMs: Date.now(),
    jti: params.jti,
    expiresIn: params.expiresIn,
    ...(params.catalogScope === "full" ? { catalogScope: "full" } : {}),
    ...(params.service ? { service: true } : {}),
  });
}

/**
 * Neither the request nor configuration names this app's public URL, so no
 * audience `verifyAuth` would accept can be resolved. Guessing one would mint a
 * token the app then refuses.
 */
export class OrgServiceTokenAppUrlError extends Error {
  constructor() {
    super(
      "Could not determine the app URL needed to mint a token. Set APP_URL on the deployment.",
    );
    this.name = "OrgServiceTokenAppUrlError";
  }
}

/**
 * Mint an ORG SERVICE token: a connect-scoped, revocable bearer whose subject
 * is the synthetic service identity `svc-<name>@service.<orgId>` instead of a
 * person. Built for CI (e.g. the `PLAN_RECAP_TOKEN` GitHub secret) so the
 * credential survives any individual leaving or revoking their personal
 * tokens, and so rows created by CI are org-scoped (visible to org members)
 * rather than owned by one person.
 *
 * The token value is returned exactly once and never persisted — only the
 * random `jti` is stored, so the standard revocation path
 * (`lookupConnectTokenOrg` in `verifyAuth`) applies to service tokens identically.
 *
 * The `create-org-service-token` action gates on org owner/admin before
 * calling this. Offboarding can remove that admin before the mint, so the
 * creator's role is rechecked under the membership lock offboarding takes,
 * and the token is recorded in the same transaction.
 */
export async function mintOrgServiceToken(params: {
  serviceName: string;
  orgId: string;
  /** The human minting the token — stored for audit, never used as identity. */
  createdBy: string;
  ttlDays?: number;
  /** The caller's request origin, when there is a request. */
  appUrl: string | undefined;
}): Promise<{
  token: string;
  jti: string;
  id: string;
  serviceName: string;
  serviceEmail: string;
  ttlDays: number;
}> {
  assertLocalDevCredentialIssuable(params.createdBy, "request-context");
  const serviceName = normalizeServiceName(params.serviceName);
  const serviceEmail = serviceIdentityEmail(serviceName, params.orgId);
  const orgDomain = await resolveOrgDomain(params.orgId);
  const ttlDays = clampTtlDays(
    params.ttlDays ?? DEFAULT_TOKEN_TTL_DAYS,
    MAX_SERVICE_TOKEN_TTL_DAYS,
  );
  const issuer = resolveMcpOAuthIssuer(params.appUrl || undefined);
  if (!issuer) throw new OrgServiceTokenAppUrlError();
  await prepareConnectIssuance();
  return withMcpCredentialIssuance(
    {
      email: params.createdBy,
      orgId: params.orgId,
      requestOrigin: params.appUrl,
      roles: ["owner", "admin"],
    },
    async (tx) => {
      const jti = randomUUID();
      const token = await signConnectToken({
        ownerEmail: serviceEmail,
        orgId: params.orgId,
        orgDomain,
        issuer,
        expiresIn: `${ttlDays}d`,
        jti,
        service: true,
      });
      const id = await recordMintedToken(
        {
          jti,
          ownerEmail: serviceEmail,
          orgId: params.orgId,
          label: `Service token: ${serviceName}`,
          kind: "service",
          serviceName,
          createdBy: params.createdBy,
        },
        tx,
      );
      return { token, jti, id, serviceName, serviceEmail, ttlDays };
    },
  );
}

function mcpResultPayload(
  identity: McpConnectIdentity,
  auth: {
    token?: string;
    ownerEmail?: string;
    catalogScope?: "full" | null;
  },
) {
  const { appUrl, mcpUrl, serverName } = identity;
  const headers: Record<string, string> = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (!auth.token && auth.ownerEmail) {
    headers["X-Agent-Native-Owner-Email"] = auth.ownerEmail;
    if (auth.catalogScope === "full") {
      headers["X-Agent-Native-MCP-Full-Catalog"] = "1";
    }
  }
  return {
    token: auth.token ?? "",
    mcpUrl,
    serverName,
    mcpServerEntry: {
      type: "http" as const,
      url: mcpUrl,
      ...(Object.keys(headers).length ? { headers } : {}),
    },
    cli: `npx @agent-native/core@latest connect ${appUrl}`,
  };
}

function mcpResourceUrl(appUrl: string): string {
  return `${appUrl}${MCP_PUBLIC_ROUTE_PREFIX}`;
}

function agentNativeMarkSvg(className: string, gradientId: string): string {
  return `<svg class="${className}" width="114" height="66" viewBox="0 0 114 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M24.5537 65.7695H0L15.0859 39.4619L37.708 0L60.4912 39.4619H39.6396L24.5537 65.7695Z" fill="white"/>
  <path d="M89.446 0H114L76.2921 65.7704H51.7383L89.446 0Z" fill="url(#${gradientId})"/>
  <defs>
    <linearGradient id="${gradientId}" x1="101.702" y1="67.4791" x2="113.672" y2="-37.4275" gradientUnits="userSpaceOnUse">
      <stop stop-color="#00B5FF"/>
      <stop offset="1" stop-color="#48FFE4"/>
    </linearGradient>
  </defs>
</svg>`;
}

function tablerTerminalSvg(className: string): string {
  return `<svg class="${className}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
  <path d="M5 7l5 5l-5 5"/>
  <path d="M12 19l7 0"/>
</svg>`;
}

function renderConnectGuide(
  guide: McpConnectGuide,
  activeGuideId: McpConnectGuideId,
  values: Parameters<typeof interpolateMcpConnectTemplate>[1],
  copyLabel: string,
  manualSetupLabel: string,
): string {
  const guideId = escapeHtml(guide.id);
  // With an install link, the step that enters the URL by hand is the
  // fallback, not a step after the link, so it sits behind a disclosure.
  const manualStep = guide.install?.length ? guide.urlStep : undefined;
  const fill = (template: string) =>
    escapeHtml(interpolateMcpConnectTemplate(template, values));
  const installLinks = (guide.install ?? []).map((option) => {
    const link = buildMcpInstallLink(option.client, {
      serverName: values.serverId,
      mcpUrl: values.mcpUrl,
      displayName: values.appName,
    });
    const target = link.opensWebPage
      ? ` target="_blank" rel="noopener noreferrer"`
      : "";
    return `<a class="primary-link compact" href="${escapeHtml(link.href)}"${target}>${escapeHtml(option.label)}</a>`;
  });
  const content = [
    installLinks.length
      ? `<div class="install-links">${installLinks.join("")}</div>`
      : "",
    guide.steps?.length
      ? `<ol>${guide.steps
          .filter((_, index) => index !== manualStep)
          .map((step) => `<li>${fill(step)}</li>`)
          .join("")}</ol>`
      : "",
    manualStep !== undefined && guide.steps?.[manualStep]
      ? `<details class="advanced">
          <summary>${escapeHtml(manualSetupLabel)}<span class="chev" aria-hidden="true"></span></summary>
          <div class="advanced-body"><p>${fill(guide.steps[manualStep])}</p></div>
        </details>`
      : "",
    guide.intro
      ? `<p>${escapeHtml(interpolateMcpConnectTemplate(guide.intro, values))}</p>`
      : "",
    guide.commandTemplate
      ? `<pre id="${guideId}Command">${escapeHtml(interpolateMcpConnectTemplate(guide.commandTemplate, values))}</pre>
        <button type="button" class="primary-link compact" data-copy="${guideId}Command">${escapeHtml(guide.action?.label ?? copyLabel)}</button>`
      : "",
    guide.configTemplate
      ? `<pre id="${guideId}Config">${escapeHtml(interpolateMcpConnectTemplate(guide.configTemplate, values))}</pre>
        <button type="button" class="primary-link compact" data-copy="${guideId}Config">${escapeHtml(guide.action?.label ?? copyLabel)}</button>`
      : "",
    guide.action?.kind === "link" && guide.action.href
      ? `<a class="primary-link" href="${escapeHtml(guide.action.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(guide.action.label)}</a>`
      : "",
    guide.note
      ? `<p class="hint">${escapeHtml(interpolateMcpConnectTemplate(guide.note, values))}</p>`
      : "",
  ].join("\n");

  return `<div class="tab-panel${guide.id === activeGuideId ? " is-active" : ""}" role="tabpanel" id="mcp-guide-panel-${guideId}" aria-labelledby="mcp-guide-tab-${guideId}" data-panel="${guideId}">${content}</div>`;
}

function renderConnectPage(params: {
  connectBasePath: string;
  email: string;
  identity: McpConnectIdentity;
  userCode: string | null;
  catalogScope: "full" | null;
  locale: LocaleCode;
  requestedGuide: string | null;
  organizations: McpOrgOption[];
  defaultOrganizationId: string | undefined;
}): string {
  const {
    connectBasePath,
    email,
    identity,
    userCode,
    catalogScope,
    locale,
    requestedGuide,
    organizations,
    defaultOrganizationId,
  } = params;
  const direction = localeDirection(locale);
  const messages = mcpSettingsMessagesForLocale(locale);
  const connectMessages = messages.mcpConnect;
  const guides = getMcpConnectGuides(locale);
  const staticTokenFallback = getMcpStaticTokenFallback(locale);
  const safeEmail = escapeHtml(email);
  const { appName, appUrl, mcpUrl, serverName: serverId } = identity;
  const safeMcpUrl = escapeHtml(mcpUrl);
  const connectTemplateValues = { appName, appUrl, mcpUrl, serverId };
  const localize = (message: string) =>
    escapeHtml(interpolateMcpConnectTemplate(message, connectTemplateValues));
  const flowMarkSvg = agentNativeMarkSvg(
    "flow-mark",
    "agent-native-connect-flow-gradient",
  );
  const flowTerminalSvg = tablerTerminalSvg("flow-terminal");
  const safeUserCode =
    userCode && USER_CODE_RE.test(userCode) ? escapeHtml(userCode) : "";
  const resolvedGuideId = resolveMcpConnectGuideId(requestedGuide);
  const activeGuideId = guides.some((guide) => guide.id === resolvedGuideId)
    ? resolvedGuideId
    : (guides[0]?.id ?? "claude");
  const guideTabsHtml = guides
    .map(
      (guide) =>
        `<button type="button" class="tab${guide.id === activeGuideId ? " is-active" : ""}" role="tab" id="mcp-guide-tab-${escapeHtml(guide.id)}" data-tab="${escapeHtml(guide.id)}" aria-controls="mcp-guide-panel-${escapeHtml(guide.id)}" aria-selected="${guide.id === activeGuideId ? "true" : "false"}">${escapeHtml(guide.label)}</button>`,
    )
    .join("\n");
  const guidePanelsHtml = guides
    .map((guide) =>
      renderConnectGuide(
        guide,
        activeGuideId,
        connectTemplateValues,
        messages.mcpCopy,
        messages.mcpManualSetup,
      ),
    )
    .join("\n");
  const organizationSelectorHtml =
    safeUserCode && organizations.length > 1
      ? `<div class="field">
        <label for="organizationId">${localize(connectMessages.organization)}</label>
        <div class="select-wrap">
        <select id="organizationId">
          ${organizations
            .map(
              (organization) =>
                `<option value="${escapeHtml(organization.id)}"${organization.id === defaultOrganizationId ? " selected" : ""}>${escapeHtml(organization.name)}${organization.domain ? ` (${escapeHtml(organization.domain)})` : ""}</option>`,
            )
            .join("")}
        </select>
        <span class="chev" aria-hidden="true"></span>
        </div>
      </div>`
      : "";
  const setupHtml = safeUserCode
    ? ""
    : `
  <div class="mcp-url-block">
    <div class="section-label">${localize(connectMessages.urlTitle)}</div>
    <div class="url-row">
      <code id="mcpUrlValue">${safeMcpUrl}</code>
      <button type="button" class="ghost" data-copy="mcpUrlValue" aria-label="${localize(`${messages.mcpCopy} ${connectMessages.urlTitle}`)}">${localize(messages.mcpCopy)}</button>
    </div>
  </div>

  <details id="assistantSetup" class="hosts">
    <summary>
      <span class="connections-title">${localize(messages.mcpClientSetup)}</span>
      <span class="connections-state">${localize(connectMessages.guidesLabel)}</span>
      <span class="chev" aria-hidden="true"></span>
    </summary>
    <div class="hosts-body">
      <div class="section-label">${localize(messages.mcpChooseAssistant)}</div>
      <div class="tabs" role="tablist" aria-label="${localize(messages.mcpChooseAssistant)}">
        ${guideTabsHtml}
      </div>
      ${guidePanelsHtml}
    </div>
  </details>`;
  const tokenAdvancedOptionsHtml = safeUserCode
    ? ""
    : `
      <details class="advanced">
          <summary>
            ${localize(connectMessages.advancedOptions)}
            <span class="chev" aria-hidden="true"></span>
          </summary>
          <div class="advanced-body">
            <div class="field">
              <label for="label">${localize(connectMessages.labelOptional)}</label>
              <input id="label" type="text" placeholder="${localize(connectMessages.labelPlaceholder)}" maxlength="120" />
            </div>
            <div class="field">
              <label for="ttl">${localize(connectMessages.expiresInDays)}</label>
              <input id="ttl" type="number" min="1" max="365" value="${DEFAULT_TOKEN_TTL_DAYS}" />
            </div>
          </div>
        </details>`;
  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}" dir="${direction}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${localize(connectMessages.pageTitle)}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    color-scheme: dark;
    --bg: #09090b; --panel: #121214; --panel-2: #0c0c0e;
    --panel-soft: rgba(255,255,255,0.025);
    --border: rgba(255,255,255,0.075); --border-strong: rgba(255,255,255,0.14);
    --text: #f7f7f8; --muted: #a1a1aa; --subtle: #74747d;
    --accent: #f4f4f5; --accent-fg: #09090b;
    --ring: rgba(250,250,250,0.55);
    --error: #fca5a5; --error-bg: rgba(127,29,29,0.18);
    --ok: #86efac; --ok-bg: rgba(20,83,45,0.12); --ok-border: rgba(134,239,172,0.18);
  }
  html, body { -webkit-font-smoothing: antialiased; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: linear-gradient(180deg, #101013 0%, var(--bg) 58%);
    color: var(--text); display: flex; align-items: center;
    justify-content: center; min-height: 100vh; padding: 1.5rem 1rem;
  }
  .card {
    width: 100%; max-width: 440px;
    background: var(--panel); border: 1px solid var(--border);
    border-radius: 8px; box-shadow: 0 1px 0 rgba(255,255,255,0.04) inset,
      0 30px 90px rgba(0,0,0,0.5);
    padding: 1.25rem;
  }
  .hero { padding: 0 0.75rem; text-align: center; }
  .flow {
    display: flex; align-items: center; justify-content: center;
    gap: 0; margin: 0 auto 1.1rem; width: fit-content;
  }
  .flow .tile {
    width: 42px; height: 42px; border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    background: var(--panel-2); border: 1px solid var(--border-strong);
    color: var(--text); flex-shrink: 0;
  }
  .flow-mark { width: 26px; height: auto; display: block; }
  .flow-terminal { width: 22px; height: 22px; display: block; }
  .flow .conn {
    width: 30px; height: 1px; flex-shrink: 0;
    background: linear-gradient(90deg, transparent, var(--border-strong), transparent);
    background-position: center;
  }
  h1 {
    text-align: center; font-size: 1.45rem; font-weight: 680;
    line-height: 1.25; margin-bottom: 0.7rem;
    letter-spacing: -0.01em;
  }
  .identity {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
    gap: 0.25rem 0.45rem; color: var(--subtle); font-size: 0.78rem;
    line-height: 1.35; margin: 0 auto 1.5rem; max-width: 34ch;
  }
  .identity strong { color: var(--muted); font-weight: 600; }
  .device-strip {
    display: flex; align-items: center; justify-content: space-between;
    gap: 0.75rem; border: 1px solid var(--border);
    border-radius: 8px; padding: 0.5rem 0.65rem; margin: 0 0 0.9rem;
    background: var(--panel-soft); color: var(--muted); line-height: 1.2rem;
  }
  .device-strip .label {
    font-size: 0.76rem; font-weight: 560; color: var(--subtle);
  }
  .device-strip .value {
    font-size: 0.78rem; font-weight: 650;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    letter-spacing: 0.08em; color: var(--muted);
  }
  .scope-notice {
    margin: 0 0 0.9rem; padding: 0.65rem 0.75rem;
    border: 1px solid var(--border-strong); border-radius: 8px;
    color: var(--muted); font-size: 0.8rem; line-height: 1.4;
  }
  button {
    cursor: pointer; font: inherit; font-weight: 600; border: none;
    border-radius: 8px; padding: 0.78rem 1rem;
  }
  button:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
  .primary {
    background: var(--accent); color: var(--accent-fg); width: 100%;
    font-size: 0.95rem;
  }
  .primary:hover:not(:disabled) { background: #e4e4e7; }
  .primary:disabled { opacity: 0.55; cursor: default; }
  .primary.is-loading {
    display: inline-flex; align-items: center; justify-content: center;
    gap: 0.55rem; opacity: 1;
  }
  .primary.is-loading::before {
    content: ""; width: 1rem; height: 1rem; flex: 0 0 auto;
    border-radius: 999px; border: 2px solid rgba(0,0,0,0.22);
    border-top-color: var(--accent-fg);
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .primary.is-loading::before { animation: none; }
  }
  .ghost {
    background: transparent; color: var(--muted);
    border: 1px solid var(--border-strong); padding: 0.35rem 0.7rem;
    font-size: 0.78rem; font-weight: 500; border-radius: 8px;
  }
  .ghost:hover:not(:disabled) { color: var(--text); border-color: var(--subtle); }
  pre {
    background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px;
    padding: 0.9rem; font-size: 0.78rem; line-height: 1.5; overflow-x: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #d4d4d8; margin: 0.5rem 0 1rem;
  }
  /* Advanced disclosure */
  .advanced { margin: 0 0 1rem; }
  .advanced > summary {
    list-style: none; cursor: pointer; user-select: none;
    display: flex; align-items: center; justify-content: space-between; gap: 0.35rem;
    color: var(--subtle); font-size: 0.8rem; font-weight: 500;
    padding: 0.65rem 0; text-align: left;
  }
  .advanced > summary::-webkit-details-marker { display: none; }
  .advanced > summary:hover { color: var(--muted); }
  .advanced > summary:focus-visible { outline: 2px solid var(--ring);
    outline-offset: 2px; border-radius: 6px; }
  .advanced > summary .chev {
    width: 7px; height: 7px; border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor; transform: rotate(45deg);
    transition: transform 0.15s ease; margin: -3px 0.25rem 0 auto;
    flex: 0 0 auto;
  }
  .advanced[open] > summary .chev { transform: rotate(225deg); margin-top: 2px; }
  .advanced-body {
    padding: 0.85rem 0.1rem 0.25rem;
  }
  .field { margin-bottom: 0.9rem; }
  .field:last-child { margin-bottom: 0; }
  .field label { display: block; font-size: 0.78rem; color: var(--muted);
    margin-bottom: 0.35rem; }
  .field input, .field select {
    width: 100%; padding: 0.6rem 0.7rem; font: inherit; color: var(--text);
    background: var(--panel-2); border: 1px solid var(--border-strong);
    border-radius: 8px;
  }
  .select-wrap { position: relative; }
  .select-wrap select {
    appearance: none; -webkit-appearance: none;
    padding: 0.5rem 2.4rem 0.5rem 0.65rem; font-size: 0.78rem;
    line-height: 1.2rem; cursor: pointer;
  }
  .select-wrap .chev {
    position: absolute; top: 50%; right: 1rem; width: 7px; height: 7px;
    border-right: 1.5px solid var(--muted); border-bottom: 1.5px solid var(--muted);
    transform: translateY(-70%) rotate(45deg); pointer-events: none;
    transition: transform 0.15s ease;
  }
  .select-wrap:has(select:open) .chev { transform: translateY(-30%) rotate(225deg); }
  .field input:focus-visible, .field select:focus-visible {
    outline: none; border-color: var(--ring);
    box-shadow: 0 0 0 3px rgba(250,250,250,0.12);
  }
  .connections {
    margin-top: 0; border-top: 1px solid var(--border);
  }
  .connections > summary {
    list-style: none; cursor: pointer; user-select: none;
    display: flex; align-items: center; gap: 0.55rem;
    min-height: 2.75rem; padding: 0.65rem 0;
    color: var(--muted); font-size: 0.82rem;
  }
  .connections > summary::-webkit-details-marker { display: none; }
  .connections > summary:focus-visible {
    outline: 2px solid var(--ring); outline-offset: 2px; border-radius: 6px;
  }
  .connections-title { font-weight: 600; color: var(--muted); }
  .connections-state {
    margin-left: auto; color: var(--subtle); font-size: 0.73rem;
    line-height: 1;
  }
  .connections .chev {
    width: 7px; height: 7px; border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor; transform: rotate(45deg);
    transition: transform 0.15s ease; margin: -3px 0 0 auto;
  }
  .connections > summary > .connections-state:not(.hidden) + .chev {
    margin-left: 0.15rem;
  }
  .connections > summary > .chev { margin-right: 0.25rem; }
  .connections[open] .chev { transform: rotate(225deg); margin-top: 2px; }
  .token-list { padding-top: 0.4rem; }
  .tok { display: flex; align-items: center; justify-content: space-between;
    gap: 0.75rem; padding: 0.6rem 0; border-bottom: 1px solid var(--border);
    font-size: 0.83rem; }
  .tok:last-child { border-bottom: none; }
  .tok .meta { color: var(--subtle); font-size: 0.74rem; margin-top: 0.1rem; }
  .tok.revoked { opacity: 0.45; }
  .pstate { font-size: 0.68rem; padding: 0.05rem 0.4rem; margin-inline-start: 0.4rem;
    border: 1px solid var(--border); border-radius: 999px; color: var(--subtle); }
  .pstate.active { color: var(--ok); }
  .pstate.suspended { color: var(--error); }
  .empty-state {
    color: var(--subtle); font-size: 0.78rem; line-height: 1.45;
    padding: 0.3rem 0 0.45rem;
  }
  .msg { font-size: 0.83rem; padding: 0.7rem 0.8rem; border-radius: 8px;
    margin-bottom: 0.9rem; display: none; line-height: 1.4; }
  .msg.err { display: block; color: var(--error); background: var(--error-bg);
    border: 1px solid rgba(252,165,165,0.16); }
  .msg.ok { display: block; background: var(--ok-bg);
    border: 1px solid var(--ok-border); }
  .msg-title {
    display: block; color: var(--ok); font-size: 0.95rem;
    font-weight: 700; line-height: 1.25;
  }
  .msg-copy {
    display: block; color: rgba(134,239,172,0.72); font-size: 0.78rem;
    line-height: 1.4; margin-top: 0.2rem;
  }
  .result-panel { padding-top: 0.15rem; }
  .result-title {
    color: var(--text); font-size: 0.95rem; font-weight: 650;
    text-align: center; margin-bottom: 0.35rem;
  }
  .result-copy {
    color: var(--muted); font-size: 0.83rem; line-height: 1.45;
    text-align: center; margin: 0 auto 0.85rem; max-width: 34ch;
  }
  .section-label {
    color: var(--subtle); font-size: 0.7rem; font-weight: 650;
    letter-spacing: 0.08em; text-transform: uppercase; margin-top: 0.85rem;
  }
  @media (max-width: 480px) {
    body { align-items: flex-start; padding: 0.75rem; }
    .card { padding: 1rem; }
    .hero { padding: 0; }
    h1 { font-size: 1.3rem; }
    pre { font-size: 0.72rem; }
  }
  /* MCP URL display + per-host tabs (the non-dev path). */
  .mcp-url-block { margin: 0 0 1rem; }
  .url-row {
    display: flex; align-items: center; gap: 0.5rem;
    background: var(--panel-2); border: 1px solid var(--border-strong);
    border-radius: 8px; padding: 0.45rem 0.5rem 0.45rem 0.75rem;
  }
  .url-row code {
    flex: 1 1 auto; min-width: 0; overflow-x: auto; white-space: nowrap;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.78rem; color: var(--text);
  }
  .url-row .ghost { flex: 0 0 auto; }
  .hosts {
    margin: 0; border-top: 1px solid var(--border);
  }
  .hosts > summary {
    list-style: none; cursor: pointer; user-select: none;
    display: flex; align-items: center; gap: 0.55rem;
    min-height: 2.75rem; padding: 0.65rem 0;
    color: var(--muted); font-size: 0.82rem;
  }
  .hosts > summary::-webkit-details-marker { display: none; }
  .hosts > summary:focus-visible {
    outline: 2px solid var(--ring); outline-offset: 2px; border-radius: 6px;
  }
  .hosts > summary .chev {
    width: 7px; height: 7px; border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor; transform: rotate(45deg);
    transition: transform 0.15s ease; margin: -3px 0.25rem 0 0.15rem;
  }
  .hosts[open] > summary .chev { transform: rotate(225deg); margin-top: 2px; }
  .hosts-body { padding: 0.15rem 0 0.25rem; }
  .tabs {
    display: flex; flex-wrap: wrap; gap: 0.25rem;
    border-bottom: 1px solid var(--border); margin-bottom: 0.75rem;
    padding-bottom: 0.4rem;
  }
  .tab {
    background: transparent; color: var(--subtle);
    border: 1px solid transparent;
    padding: 0.35rem 0.65rem; font-size: 0.8rem; font-weight: 600;
    border-radius: 6px;
  }
  .tab:hover { color: var(--muted); background: var(--panel-soft); }
  .tab.is-active {
    color: var(--text); background: var(--panel-2);
    border-color: var(--border-strong);
  }
  .tab-panel { display: none; }
  .tab-panel.is-active { display: block; }
  .tab-panel ol { margin: 0 0 0.6rem 1.1rem; padding: 0; }
  .tab-panel li {
    margin-bottom: 0.3rem; font-size: 0.86rem; line-height: 1.5;
    color: var(--muted);
  }
  .tab-panel li strong { color: var(--text); font-weight: 650; }
  .tab-panel a {
    color: var(--text); text-decoration: underline;
    text-underline-offset: 2px;
  }
  .tab-panel p {
    font-size: 0.84rem; color: var(--muted); margin: 0.4rem 0;
    line-height: 1.5;
  }
  .tab-panel .hint {
    font-size: 0.78rem; color: var(--subtle); margin-top: 0.5rem;
  }
  .tab-panel code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.78rem; color: var(--text);
    background: var(--panel-2); padding: 0.05rem 0.3rem;
    border-radius: 4px;
  }
  .tab-panel pre { margin: 0.4rem 0 0.5rem; }
  /* Per-tab primary CTA — visually distinct from the static-token mint
   * button below. Either a link (Open Claude →) or a copy command button.
   */
  .primary-link {
    display: inline-flex; align-items: center; justify-content: center;
    gap: 0.35rem; min-height: 36px; padding: 0.45rem 0.85rem;
    background: var(--panel-2); color: var(--text);
    border: 1px solid var(--border-strong); border-radius: 8px;
    font-size: 0.86rem; font-weight: 650; text-decoration: none;
    cursor: pointer; width: auto; max-width: 100%; text-align: center;
    margin: 0.5rem 0 0.2rem;
  }
  .tab-panel a.primary-link {
    color: var(--text); text-decoration: none;
  }
  .primary-link:hover {
    background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.2);
  }
  .primary-link.compact { min-width: 0; }
  .primary-link:focus-visible {
    outline: 2px solid var(--ring); outline-offset: 2px;
  }
  .install-links {
    display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.6rem;
  }
  .install-links .primary-link { margin: 0; }
  .copy-flash {
    color: var(--ok) !important;
    border-color: var(--ok-border) !important;
  }
  .static-token-mint .static-token-body { padding-top: 0.5rem; }
  @media (min-width: 560px) {
    .card { max-width: 580px; }
  }
  .hidden { display: none !important; }
</style>
</head>
<body>
<div class="card">
  <div class="hero">
    <div class="flow" role="img" aria-label="${localize(connectMessages.authorizeLabel)}">
      <span class="tile" aria-hidden="true">
        ${flowMarkSvg}
      </span>
      <span class="conn" aria-hidden="true"></span>
      <span class="tile" aria-hidden="true">
        ${flowTerminalSvg}
      </span>
    </div>

    <h1>${safeUserCode ? localize(connectMessages.terminalTitle) : localize(connectMessages.assistantTitle)}</h1>
    <p class="identity">
      <span>${localize(connectMessages.signedInAs)} <strong>${safeEmail}</strong></span>
    </p>
  </div>

  <div id="codeCallout" class="device-strip ${safeUserCode ? "" : "hidden"}">
    <span class="label">${localize(connectMessages.deviceCode)}</span>
    <span class="value" id="userCodeValue">${safeUserCode}</span>
  </div>

  ${safeUserCode && catalogScope === "full" ? `<p class="scope-notice">${localize(connectMessages.fullCatalogRequested)}</p>` : ""}

  ${setupHtml}

  ${
    safeUserCode
      ? `<div id="staticTokenMint">
    <div id="msg" class="msg" role="status" aria-live="polite"></div>
    <div id="mintForm">
      ${organizationSelectorHtml}
      <button id="authorizeBtn" class="primary">${localize(connectMessages.authorizeDevice)}</button>
    </div>
  </div>`
      : `<details id="staticTokenMint" class="connections static-token-mint">
    <summary>
      <span class="connections-title">${escapeHtml(staticTokenFallback.title)}</span>
      <span class="chev" aria-hidden="true"></span>
    </summary>
    <div class="static-token-body">
      <div id="msg" class="msg" role="status" aria-live="polite"></div>
      <div id="mintForm">
        <button id="authorizeBtn" class="primary">${localize(connectMessages.createToken)}</button>
        ${tokenAdvancedOptionsHtml}
      </div>
      <div id="result" class="result-panel hidden">
        <div class="result-title">${escapeHtml(staticTokenFallback.resultTitle)}</div>
        <p class="result-copy" id="resultMsg">${escapeHtml(staticTokenFallback.resultCopy)}</p>
        <div class="section-label">${localize(messages.mcpConfig)}</div>
        <pre id="mcpJson"></pre>
        <details class="advanced">
          <summary>
            ${localize(connectMessages.terminalAlternative)}
            <span class="chev" aria-hidden="true"></span>
          </summary>
          <div class="advanced-body">
            <pre id="cliLine"></pre>
          </div>
        </details>
      </div>
    </div>
  </details>`
  }

  <details id="connections" class="connections">
    <summary>
      <span class="connections-title">${localize(connectMessages.existingConnections)}</span>
      <span id="connectionsState" class="connections-state hidden" aria-live="polite"></span>
      <span class="chev" aria-hidden="true"></span>
    </summary>
    <div id="tokenList" class="token-list"><div class="empty-state">${localize(connectMessages.checkingConnections)}</div></div>
  </details>

  <details id="principals" class="connections hidden">
    <summary>
      <span class="connections-title">${localize(connectMessages.servicePrincipals)}</span>
      <span id="principalsState" class="connections-state hidden" aria-live="polite"></span>
      <span class="chev" aria-hidden="true"></span>
    </summary>
    <div id="principalMsg" class="empty-state hidden" role="status"></div>
    <div id="principalList" class="token-list"></div>
  </details>
</div>
<script>
(function () {
  var BASE = ${JSON.stringify(joinAppPath(connectBasePath, MCP_PUBLIC_ROUTE_PREFIX + "/connect"))};
  var USER_CODE = ${JSON.stringify(safeUserCode || null)};
  var ACTIONS = ${JSON.stringify(
    joinAppPath(
      connectBasePath,
      publicFrameworkPath(`${FRAMEWORK_INTERNAL_ROUTE_PREFIX}/actions`),
    ),
  )};
  var COPY = ${JSON.stringify(connectMessages)};
  var msgEl = document.getElementById("msg");
  var connectionsEl = document.getElementById("connections");
  var connectionsStateEl = document.getElementById("connectionsState");

  // Tab switching for the per-host instructions block.
  var tabBtns = document.querySelectorAll(".tabs .tab");
  var tabPanels = document.querySelectorAll(".tab-panel");
  for (var i = 0; i < tabBtns.length; i++) {
    tabBtns[i].addEventListener("click", function (ev) {
      var btn = ev.currentTarget;
      var name = btn.getAttribute("data-tab");
      for (var j = 0; j < tabBtns.length; j++) {
        var active = tabBtns[j] === btn;
        tabBtns[j].classList.toggle("is-active", active);
        tabBtns[j].setAttribute("aria-selected", active ? "true" : "false");
      }
      for (var k = 0; k < tabPanels.length; k++) {
        tabPanels[k].classList.toggle(
          "is-active",
          tabPanels[k].getAttribute("data-panel") === name,
        );
      }
    });
  }

  // Copy buttons — any element with data-copy="<id>" copies that node's text.
  document.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest && ev.target.closest("[data-copy]");
    if (!btn) return;
    var node = document.getElementById(btn.getAttribute("data-copy"));
    if (!node || !navigator.clipboard) return;
    navigator.clipboard.writeText(node.textContent || "").then(function () {
      var prev = btn.textContent;
      btn.textContent = ${JSON.stringify(messages.mcpCopied)};
      btn.classList.add("copy-flash");
      setTimeout(function () {
        btn.textContent = prev;
        btn.classList.remove("copy-flash");
      }, 1400);
    });
  });
  function showMsg(text, kind, title) {
    msgEl.textContent = "";
    if (title) {
      var titleEl = document.createElement("strong");
      titleEl.className = "msg-title";
      titleEl.textContent = title;
      msgEl.appendChild(titleEl);
      var copyEl = document.createElement("span");
      copyEl.className = "msg-copy";
      copyEl.textContent = text;
      msgEl.appendChild(copyEl);
    } else {
      msgEl.textContent = text;
    }
    msgEl.className = "msg " + (kind || "err");
  }
  function clearMsg() { msgEl.className = "msg"; msgEl.textContent = ""; }

  function setButtonLoading(btn, text) {
    if (!btn.dataset.idleText) btn.dataset.idleText = btn.textContent || "";
    btn.textContent = text;
    btn.classList.add("is-loading");
    btn.setAttribute("aria-busy", "true");
    btn.disabled = true;
  }

  function resetButtonLoading(btn) {
    btn.disabled = false;
    btn.classList.remove("is-loading");
    btn.removeAttribute("aria-busy");
    if (btn.dataset.idleText) btn.textContent = btn.dataset.idleText;
  }

  function renderResult(data) {
    document.getElementById("mintForm").classList.add("hidden");
    var entry = {};
    entry[data.serverName] = data.mcpServerEntry;
    document.getElementById("mcpJson").textContent =
      JSON.stringify({ mcpServers: entry }, null, 2);
    document.getElementById("cliLine").textContent = data.cli;
    document.getElementById("result").classList.remove("hidden");
  }

  async function postJson(path, body) {
    var res = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body || {})
    });
    var data = null;
    try { data = await res.json(); } catch (e) {}
    return { ok: res.ok, status: res.status, data: data };
  }

  function deviceAuthorizationError(response) {
    if (response.status === 404) return COPY.unknownDeviceCode;
    if (response.status === 410) return COPY.expiredDeviceCode;
    if (response.status === 409) return COPY.alreadyUsedDeviceCode;
    if (response.status === 403) return COPY.invalidOrganization;
    return COPY.couldNotAuthorize;
  }

  async function loadTokens() {
    var listEl = document.getElementById("tokenList");
    try {
      var res = await fetch(BASE + "/tokens", { credentials: "same-origin" });
      if (!res.ok) {
        connectionsStateEl.textContent = COPY.unavailable;
        connectionsStateEl.classList.remove("hidden");
        listEl.innerHTML = '<div class="empty-state">' + COPY.couldNotLoadConnections + '</div>';
        return;
      }
      var data = await res.json();
      var tokens = (data && data.tokens) || [];
      if (!tokens.length) {
        connectionsStateEl.textContent = "";
        connectionsStateEl.classList.add("hidden");
        connectionsEl.open = false;
        listEl.innerHTML = '<div class="empty-state">' + COPY.emptyConnections + '</div>';
        return;
      }
      var activeCount = tokens.filter(function (t) { return !t.revokedAt; }).length;
      connectionsStateEl.textContent = activeCount ? String(activeCount) : "";
      connectionsStateEl.classList.toggle("hidden", activeCount === 0);
      listEl.innerHTML = "";
      tokens.forEach(function (t) {
        var div = document.createElement("div");
        div.className = "tok" + (t.revokedAt ? " revoked" : "");
        var when = t.createdAt ? new Date(t.createdAt).toLocaleString() : "";
        var used = t.lastUsedAt ? " · " + COPY.lastUsed + " " + new Date(t.lastUsedAt).toLocaleString() : "";
        var left = document.createElement("div");
        var label = document.createElement("div");
        label.textContent = t.label || COPY.unlabeled;
        var meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = (t.revokedAt ? COPY.revoked + " · " : COPY.created + " ") + when + used;
        left.appendChild(label); left.appendChild(meta);
        div.appendChild(left);
        if (!t.revokedAt) {
          var btn = document.createElement("button");
          btn.className = "ghost";
          btn.textContent = COPY.revoke;
          btn.onclick = async function () {
            btn.disabled = true;
            var r = await postJson("/tokens/revoke", { id: t.id });
            if (r.ok) { loadTokens(); }
            else { btn.disabled = false; showMsg(COPY.couldNotRevoke); }
          };
          div.appendChild(btn);
        }
        listEl.appendChild(div);
      });
    } catch (e) {
      connectionsStateEl.textContent = COPY.unavailable;
      connectionsStateEl.classList.remove("hidden");
      listEl.innerHTML = '<div class="empty-state">' + COPY.couldNotLoadConnections + '</div>';
    }
  }

   // Governance view over the org's service principals. Hidden when the caller
   // has no org (400/401/403); route failures are shown, never read as "none".
  var principalsEl = document.getElementById("principals");
  var principalsStateEl = document.getElementById("principalsState");
  var principalListEl = document.getElementById("principalList");
  var principalMsgEl = document.getElementById("principalMsg");
  var PRINCIPAL_STATES = {
    ungoverned: "principalUngoverned", active: "principalActive",
    suspended: "principalSuspended", retired: "principalRetired"
  };
  var RISK_TIERS = { low: "riskLow", medium: "riskMedium", high: "riskHigh" };

  function principalNote(text) {
    principalMsgEl.textContent = text;
    principalMsgEl.classList.toggle("hidden", !text);
  }

  async function setLifecycle(name, lifecycle, btn) {
    btn.disabled = true;
    var r = await postActionJson("set-service-principal-lifecycle", { serviceName: name, lifecycle: lifecycle });
    await loadPrincipals();
    if (!r.ok) principalNote(COPY.couldNotUpdatePrincipal);
    else if (r.data && r.data.contained === false) principalNote(COPY.containmentIncomplete);
  }

  async function postActionJson(name, body) {
    var res = await fetch(ACTIONS + "/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body)
    });
    var data = null;
    var unreadable = false;
    try { data = await res.json(); } catch (e) { unreadable = true; }
    return { ok: res.ok && !unreadable, status: res.status, data: data };
  }

  async function loadPrincipals() {
    principalNote("");
    try {
      var res = await fetch(ACTIONS + "/list-org-service-tokens", { credentials: "same-origin" });
       if (res.status === 400 || res.status === 401 || res.status === 403) {
        principalsEl.classList.add("hidden");
        return;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      var data = await res.json();
      var principals = (data && data.principals) || [];
      if (!principals.length) {
        principalsEl.classList.add("hidden");
        return;
      }
      principalsEl.classList.remove("hidden");
      var needAction = principals.filter(function (p) { return p.state === "ungoverned"; }).length;
      principalsStateEl.textContent = needAction ? String(needAction) : "";
      principalsStateEl.classList.toggle("hidden", needAction === 0);
      principalListEl.innerHTML = "";
      principals.forEach(function (p) {
        var div = document.createElement("div");
        div.className = "tok" + (p.state === "retired" ? " revoked" : "");
        var left = document.createElement("div");
        var title = document.createElement("div");
        title.textContent = p.serviceName;
        var badge = document.createElement("span");
        badge.className = "pstate " + p.state;
        badge.textContent = COPY[PRINCIPAL_STATES[p.state]] || p.state;
        title.appendChild(badge);
        var meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = p.state === "ungoverned"
          ? COPY.principalUngovernedHint
          : (p.ownerEmail ? COPY.principalOwner + ": " + p.ownerEmail + " · " : "") +
            COPY.principalRisk + ": " + (COPY[RISK_TIERS[p.riskTier]] || p.riskTier);
        left.appendChild(title); left.appendChild(meta);
        div.appendChild(left);
        var next = p.state === "suspended" ? "active" : p.state === "retired" ? null : "suspended";
        if (data.canManage && next) {
          var btn = document.createElement("button");
          btn.className = "ghost";
          btn.textContent = next === "active" ? COPY.resume : COPY.suspend;
          btn.onclick = function () { setLifecycle(p.serviceName, next, btn).catch(function () { btn.disabled = false; principalNote(COPY.couldNotUpdatePrincipal); }); };
          div.appendChild(btn);
        }
        principalListEl.appendChild(div);
      });
    } catch (e) {
      principalsEl.classList.remove("hidden");
      principalsStateEl.textContent = COPY.unavailable;
      principalsStateEl.classList.remove("hidden");
      principalNote(COPY.couldNotLoadConnections);
    }
  }

  document.getElementById("authorizeBtn").onclick = async function () {
    var btn = this;
    setButtonLoading(btn, USER_CODE ? COPY.authorizingDevice : COPY.creatingToken);
    clearMsg();
    try {
      if (USER_CODE) {
        var orgSelect = document.getElementById("organizationId");
        var a = await postJson(
          "/device/authorize",
          orgSelect
            ? { user_code: USER_CODE, org_id: orgSelect.value }
            : { user_code: USER_CODE },
        );
        if (!a.ok) {
          resetButtonLoading(btn);
          showMsg(deviceAuthorizationError(a));
          return;
        }
        showMsg(COPY.finishingConnection, "ok", COPY.deviceAuthorized);
        btn.classList.add("hidden");
        document.getElementById("mintForm").classList.add("hidden");
        var cc = document.getElementById("codeCallout");
        if (cc) cc.classList.add("hidden");
        // The token is minted a few seconds later, when the CLI next polls
        // /device/poll — so a single loadTokens() here runs BEFORE the row
        // exists and the list would wrongly read "No connections yet" until
        // a manual reload. Snapshot the EXISTING non-revoked token ids first
        // so we announce "Connected" only when THIS device's freshly-minted
        // token appears — a user who already has tokens must not get a false
        // success the instant they authorize.
        var priorIds = {};
        try {
          var pr = await fetch(BASE + "/tokens", { credentials: "same-origin" });
          if (pr.ok) {
            var pd = await pr.json();
            ((pd && pd.tokens) || []).forEach(function (t) {
              if (!t.revokedAt) priorIds[t.id] = true;
            });
          }
        } catch (e) {}
        loadTokens();
        var tries = 0;
        var iv = setInterval(async function () {
          tries++;
          try {
            var res = await fetch(BASE + "/tokens", { credentials: "same-origin" });
            if (res.ok) {
              var data = await res.json();
              var fresh = ((data && data.tokens) || []).filter(function (t) {
                return !t.revokedAt && !priorIds[t.id];
              });
              if (fresh.length > 0) {
                clearInterval(iv);
                showMsg(COPY.connectedDescription, "ok", COPY.connected);
                loadTokens();
                return;
              }
            }
          } catch (e) {}
          if (tries >= 30) {
            // No new token appeared in the window — e.g. the loopback
            // dev-open path writes a header-only config and never mints.
            // Don't claim "Connected" (we couldn't confirm a device token);
            // keep the "authorized" message and just refresh the list.
            clearInterval(iv);
            loadTokens();
          }
        }, 2000);
        return;
      } else {
        var labelEl = document.getElementById("label");
        var ttlEl = document.getElementById("ttl");
        var label = labelEl ? labelEl.value || undefined : undefined;
        var ttlDays = ttlEl ? parseInt(ttlEl.value, 10) || undefined : undefined;
        var activeGuide = document.querySelector('[data-tab].is-active');
        var m = await postJson("/token", { label: label, ttlDays: ttlDays, client: activeGuide ? activeGuide.getAttribute("data-tab") : undefined });
        if (!m.ok) {
          resetButtonLoading(btn);
          showMsg(COPY.couldNotCreate);
          return;
        }
        renderResult(m.data);
      }
      loadTokens();
    } catch (e) {
      resetButtonLoading(btn);
      showMsg(COPY.networkError);
    }
  };

  loadTokens();
  if (!USER_CODE) loadPrincipals();
})();
</script>
</body>
</html>`;
}

export async function handleMcpConnect(
  event: H3Event,
  subpath: string,
  options: McpConnectRouteOptions = {},
): Promise<Response> {
  const method = getMethod(event);
  const origin = deriveOrigin(event);
  const basePath = getConfiguredAppBasePath();
  const appUrl = `${origin}${basePath}`;
  // Tokens bind to an audience verifyAuth accepts, and clients installed from
  // the identity sign in through OAuth discovery, so both use its issuer.
  // Reached through an alias of a configured public URL, that is not appUrl.
  const issuer = getMcpOAuthIssuer(event) ?? appUrl;
  // Only subroutes that publish the identity resolve it, before minting
  // anything: a refused name must neither leave a token no response returned
  // nor block listing and revoking existing tokens.
  const resolveIdentity = () => resolveMcpConnectIdentity(issuer, options);
  let requestUrl: URL | null = null;
  try {
    requestUrl = new URL(
      event.node?.req?.url ?? event.path ?? "/",
      "http://an.invalid",
    );
  } catch {
    requestUrl = null;
  }
  const requestedLocale = normalizeLocaleCode(
    requestUrl?.searchParams.get("locale"),
  );
  const locale = resolveLocaleFromRequest({
    acceptLanguage: getHeader(event, "accept-language"),
    preference: requestedLocale ?? undefined,
  }).locale;
  const sub = ("/" + subpath.replace(/^\/+/, "").replace(/\/+$/, "")).replace(
    /^\/$/,
    "",
  );

  if (sub === "") {
    if (method !== "GET" && method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405);
    }
    const identity = resolveIdentity();
    const session = await getSession(event);
    if (!session?.email) {
      const loginPage = getConfiguredLoginHtml(event);
      if (loginPage) return html(loginPage.html, loginPage.status);
      return html(
        renderConnectPage({
          connectBasePath: basePath,
          email: "(no auth configured)",
          identity,
          userCode: null,
          catalogScope: null,
          locale,
          requestedGuide: requestUrl?.searchParams.get("guide") ?? null,
          organizations: [],
          defaultOrganizationId: undefined,
        }),
      );
    }
    let userCode: string | null = null;
    const raw = requestUrl?.searchParams.get("user_code");
    if (raw && USER_CODE_RE.test(raw)) userCode = raw;
    const deviceCode = userCode
      ? await getDeviceCodeByUserCode(userCode)
      : null;
    const catalogScope =
      deviceCode?.status === "pending" &&
      deviceCode.expiresAt != null &&
      deviceCode.expiresAt >= Date.now()
        ? deviceCode.catalogScope
        : null;
    const { organizations, defaultOrganizationId } = userCode
      ? await resolveMcpOrgChoices(event, session)
      : { organizations: [], defaultOrganizationId: undefined };
    return html(
      renderConnectPage({
        connectBasePath: basePath,
        email: session.email,
        identity,
        userCode,
        catalogScope,
        locale,
        requestedGuide: requestUrl?.searchParams.get("guide") ?? null,
        organizations,
        defaultOrganizationId,
      }),
    );
  }

  if (sub === "/identity") {
    if (method !== "GET" && method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405);
    }
    return json(resolveIdentity());
  }

  if (sub === "/llms.txt") {
    if (method !== "GET" && method !== "HEAD") {
      return json({ error: "Method not allowed" }, 405);
    }
    const body =
      method === "HEAD" ? null : buildConnectAgentLlmsTxt(resolveIdentity());
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  if (sub === "/token") {
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    const identity = resolveIdentity();
    const session = await getSession(event);
    if (!session?.email) return json({ error: "Unauthorized" }, 401);
    if (refusesLocalDevCredential(session.email, event)) {
      return json({ error: LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE }, 403);
    }
    if (
      !readDeployCredentialEnv("A2A_SECRET")?.trim() &&
      canUseDevOpenConnect(event)
    ) {
      return json(mcpResultPayload(identity, { ownerEmail: session.email }));
    }
    const body = ((await readBody(event).catch(() => ({}))) ?? {}) as {
      label?: unknown;
      ttlDays?: unknown;
      fullCatalog?: unknown;
      client?: unknown;
    };
    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 120)
        : null;
    const ttlDays = clampTtlDays(body.ttlDays);
    const catalogScope: "full" | undefined =
      body.fullCatalog === true || body.fullCatalog === "true"
        ? "full"
        : undefined;
    try {
      const { defaultOrganizationId } = await resolveMcpOrgChoices(
        event,
        session,
      );
      const { token } = await mintConnectToken({
        email: session.email,
        orgId: defaultOrganizationId,
        label,
        ttlDays,
        clientName:
          typeof body.client === "string" ? body.client.slice(0, 120) : null,
        issuer,
        requestOrigin: origin,
        ...(catalogScope ? { catalogScope } : {}),
      });
      await trackAgentConnected({
        email: session.email,
        origin: issuer,
        appId: options.appId,
        client: typeof body.client === "string" ? body.client : null,
        method: "mcp",
      });
      return json(mcpResultPayload(identity, { token }));
    } catch (err) {
      if (err instanceof McpCredentialIssuanceError)
        return issuanceErrorResponse(err);
      return json({ error: "Failed to mint token." }, 500);
    }
  }

  if (sub === "/device/start") {
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      let parsedBody: unknown;
      try {
        parsedBody = await readBody(event);
      } catch {
        return json({ error: "Invalid request body." }, 400);
      }
      if (
        parsedBody != null &&
        (typeof parsedBody !== "object" || Array.isArray(parsedBody))
      ) {
        return json({ error: "Invalid request body." }, 400);
      }
      const body = (parsedBody ?? {}) as {
        fullCatalog?: unknown;
        client?: unknown;
        purpose?: unknown;
      };
      if (
        body.fullCatalog !== undefined &&
        typeof body.fullCatalog !== "boolean"
      ) {
        return json({ error: "fullCatalog must be a boolean." }, 400);
      }
      if (
        body.client !== undefined &&
        (typeof body.client !== "string" || body.client.length > 500)
      ) {
        return json({ error: "Invalid request body." }, 400);
      }
      if (
        body.purpose !== undefined &&
        body.purpose !== "agent" &&
        body.purpose !== "credential"
      ) {
        return json({ error: "Invalid request body." }, 400);
      }
      const row = await createDeviceCode(
        body.fullCatalog === true ? "full" : null,
        {
          ...(typeof body.client === "string" ? { client: body.client } : {}),
          ...(body.purpose === "agent" || body.purpose === "credential"
            ? { purpose: body.purpose }
            : {}),
        },
      );
      const verificationUri = `${issuer}${MCP_PUBLIC_ROUTE_PREFIX}/connect`;
      return json({
        device_code: row.deviceCode,
        user_code: row.userCode,
        verification_uri: verificationUri,
        verification_uri_complete: `${verificationUri}?user_code=${row.userCode}`,
        interval: DEVICE_POLL_INTERVAL_S,
        expires_in: Math.floor(DEVICE_CODE_TTL_MS / 1000),
      });
    } catch (err: any) {
      if (err?.message === "RATE_LIMITED") {
        return json({ error: "Rate limited. Try again shortly." }, 429);
      }
      return json({ error: "Could not start device flow." }, 500);
    }
  }

  if (sub === "/device/authorize") {
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    const session = await getSession(event);
    if (!session?.email) return json({ error: "Unauthorized" }, 401);
    if (refusesLocalDevCredential(session.email, event)) {
      return json({ error: LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE }, 403);
    }
    const body = ((await readBody(event).catch(() => ({}))) ?? {}) as {
      user_code?: unknown;
      org_id?: unknown;
    };
    const userCode =
      typeof body.user_code === "string" ? body.user_code.trim() : "";
    if (!USER_CODE_RE.test(userCode)) {
      return json({ error: "Invalid user code." }, 400);
    }
    const requestedOrgId =
      typeof body.org_id === "string" && body.org_id ? body.org_id : undefined;
    const { organizations, defaultOrganizationId } = await resolveMcpOrgChoices(
      event,
      session,
      requestedOrgId,
    );

    if (
      requestedOrgId !== undefined &&
      !organizations.some(({ id }) => id === requestedOrgId)
    ) {
      return json({ error: "Choose an organization you belong to." }, 403);
    }
    const selectedOrgId = requestedOrgId ?? defaultOrganizationId ?? null;
    let result;
    try {
      await prepareConnectIssuance();
      result = await withMcpCredentialIssuance(
        {
          email: session.email,
          orgId: selectedOrgId,
          requestOrigin: origin,
        },
        (tx) => approveDeviceCode(userCode, session.email, selectedOrgId, tx),
      );
    } catch (err) {
      if (err instanceof McpCredentialIssuanceError)
        return issuanceErrorResponse(err);
      return json({ error: "Failed to mint token." }, 500);
    }
    if (result === "not_found") {
      return json({ error: "Unknown device code." }, 404);
    }
    if (result === "expired") {
      return json({ error: "This device code has expired." }, 410);
    }
    if (result === "already") {
      return json({ error: "This device code was already used." }, 409);
    }
    return json({ status: "approved" });
  }

  if (sub === "/device/poll") {
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    const identity = resolveIdentity();
    const body = ((await readBody(event).catch(() => ({}))) ?? {}) as {
      device_code?: unknown;
    };
    const deviceCode =
      typeof body.device_code === "string" ? body.device_code : "";
    if (!deviceCode) return json({ error: "device_code required" }, 400);
    const row = await getDeviceCode(deviceCode);
    if (!row) return json({ status: "not_found" }, 404);
    if (row.status === "consumed") return json({ status: "consumed" });
    if (
      row.status === "expired" ||
      (row.expiresAt != null && row.expiresAt < Date.now())
    ) {
      if (row.status !== "expired") void expireDeviceCode(deviceCode);
      return json({ status: "expired" });
    }
    if (
      row.status === "pending" ||
      row.status === "minting" ||
      !row.ownerEmail
    ) {
      return json({ status: "pending" });
    }
    if (refusesLocalDevCredential(row.ownerEmail, event)) {
      return json(
        { status: "error", error: LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE },
        403,
      );
    }
    try {
      const devOpen =
        !readDeployCredentialEnv("A2A_SECRET")?.trim() &&
        canUseDevOpenConnect(event);
      const orgDomain = await resolveOrgDomain(row.orgId ?? undefined);
      await prepareConnectIssuance();
      let connected = false;
      const response = await withMcpCredentialIssuance(
        {
          email: row.ownerEmail,
          orgId: row.orgId,
          requestOrigin: origin,
        },
        async (tx) => {
          const jti = randomUUID();
          const claimed = devOpen
            ? await consumeDeviceCode(deviceCode, jti, tx)
            : await claimDeviceCodeForMint(deviceCode, jti, tx);
          if (!claimed) {
            const fresh = await getDeviceCode(deviceCode, tx);
            if (fresh?.status === "consumed")
              return json({ status: "consumed" });
            if (
              fresh?.status === "expired" ||
              (fresh?.expiresAt != null && fresh.expiresAt < Date.now())
            )
              return json({ status: "expired" });
            return json({ status: "pending" });
          }
          if (
            claimed.ownerEmail !== row.ownerEmail ||
            claimed.orgId !== row.orgId
          ) {
            throw new McpCredentialIssuanceError("not-member");
          }
          if (devOpen) {
            return json({
              status: "approved",
              ...mcpResultPayload(identity, {
                ownerEmail: row.ownerEmail!,
                catalogScope: claimed.catalogScope,
              }),
            });
          }
          const expiresAt =
            (Math.floor(Date.now() / 1000) + DEFAULT_TOKEN_TTL_DAYS * 86_400) *
            1000;
          const token = await signConnectToken({
            ownerEmail: claimed.ownerEmail!,
            orgId: claimed.orgId,
            orgDomain,
            issuer,
            expiresIn: expiresAt / 1000,
            jti,
            ...(claimed.catalogScope
              ? { catalogScope: claimed.catalogScope }
              : {}),
          });
          await recordMintedToken(
            {
              jti,
              ownerEmail: claimed.ownerEmail!,
              orgId: claimed.orgId,
              label: "Device connection",
              clientName: claimed.client,
              resource: mcpResourceUrl(issuer),
              expiresAt,
            },
            tx,
          );
          if (!(await finishDeviceCodeMint(deviceCode, jti, tx))) {
            throw new McpCredentialIssuanceError("unavailable");
          }
          connected = true;
          return json({
            status: "approved",
            ...mcpResultPayload(identity, { token }),
          });
        },
      );
      if (connected && row.purpose !== "credential") {
        await trackAgentConnected({
          email: row.ownerEmail,
          origin: issuer,
          appId: options.appId,
          client: deviceFlowClients(row.client ?? null),
          method: "mcp",
        });
      }
      return response;
    } catch (err) {
      if (err instanceof McpCredentialIssuanceError)
        return issuanceErrorResponse(err);
      return json({ status: "error", error: "Failed to mint token." }, 500);
    }
  }

  if (sub === "/tokens") {
    if (method !== "GET") return json({ error: "Method not allowed" }, 405);
    const session = await getSession(event);
    if (!session?.email) return json({ error: "Unauthorized" }, 401);
    const rows = await listTokens(session.email);
    return json({
      tokens: rows.map((r) => ({
        id: r.id,
        label: r.label,
        createdAt: r.createdAt,
        lastUsedAt: r.lastUsedAt,
        revokedAt: r.revokedAt,
      })),
    });
  }

  if (sub === "/tokens/revoke") {
    if (method !== "POST") return json({ error: "Method not allowed" }, 405);
    const session = await getSession(event);
    if (!session?.email) return json({ error: "Unauthorized" }, 401);
    const body = ((await readBody(event).catch(() => ({}))) ?? {}) as {
      id?: unknown;
    };
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return json({ error: "id required" }, 400);
    const revoked = await revokeToken(session.email, id);
    return json({ ok: revoked });
  }

  return json({ error: "Not found" }, 404);
}

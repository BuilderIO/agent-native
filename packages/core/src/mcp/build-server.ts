import type {
  CallToolResult,
  ClientCapabilities,
  InputRequiredResult,
  RequestStateCodec,
  ServerContext,
  Tool,
} from "@modelcontextprotocol/server";

import "../authorization/check-action.js";
import { ProtocolError, ProtocolErrorCode } from "@modelcontextprotocol/server";
import type { JWTPayload } from "jose";
import { z } from "zod";

import {
  A2A_ORG_MEMBER_DELEGATION_TYPE,
  organizationPrincipalClaims,
  verifyA2AOrganizationIdentity,
} from "../a2a/organization-identity.js";
import { isMcpReadOnlyTool } from "../action-call-classification.js";
import {
  MCP_APP_EXTENSION_ID,
  MCP_APP_MIME_TYPE,
  MCP_APP_RESOURCE_URI_META_KEY,
  type ActionMcpAppCsp,
  type ActionMcpAppResourceConfig,
} from "../action.js";
import type { ActionMcpToolAnnotations, ActionRunContext } from "../action.js";
import {
  isActionContractError,
  isActionExposedToExternalAgents,
  isActionHiddenFromEveryAgentSurface,
  isReversibleWriteInlineApprovalAction,
} from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { isValidTimezone } from "../agent/runtime-context.js";
import {
  describeToolResultImages,
  type NormalizedToolResultImages,
} from "../agent/tool-result-images.js";
import { getAppConfig } from "../app-config/store.js";
import { isTransientDatabaseError } from "../db/errors.js";
import {
  UnusableSchemaError,
  usableInputSchema,
} from "../json-schema/unusable-schema.js";
import {
  APP_CAPABILITIES_META_KEY,
  projectAppManifest,
} from "../manifest/index.js";
import {
  implicitServiceOrgRole,
  parseServiceIdentityEmail,
} from "../org/service-identity.js";
import {
  assertServicePrincipalMayCall,
  assertServicePrincipalMayRun,
  recordServicePrincipalDenial,
  ServicePrincipalRefusedError,
} from "../org/service-principal-guard.js";
import { isActionGranted } from "../org/service-principal-policy.js";
import { isDeploymentEmailDomainAllowed } from "../org/signup-admission.js";
import { workspaceAppAccessFailure } from "../org/workspace-app-access-outcome.js";
import { canonicalResourcePath } from "../resources/path-form.js";
import { getConfiguredAppBasePath } from "../server/app-base-path.js";
import type { BearerCredentialRefusal } from "../server/bearer-credential-refusal.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";
import {
  buildDeepLink,
  isAgentNativeOpenUrl,
  isSameOriginUrl,
  toDesktopOpenUrl,
  toVsCodeOpenUrl,
  toWebOpenUrl,
} from "../server/deep-link.js";
import {
  getEmbedSessionOrigin,
  validateEmbedRequestOrigin,
} from "../server/embed-request-origin.js";
import { publicFrameworkPath } from "../server/framework-route-prefix.js";
import { refusesPrivilegedOperation } from "../server/privileged-operation.js";
import {
  getRequestContext,
  getRequestOrgId,
  runWithRequestContext,
  type RequestRunContext,
} from "../server/request-context.js";
import { reportUnusableToolSchema } from "../server/unusable-tool-schema.js";
import {
  agentNativeMcpInstructions,
  agentNativeToolTitle,
} from "../shared/agent-mcp-metadata.js";
import {
  AGENT_NATIVE_OPEN_PATH,
  withCollapsedAgentSidebarParam,
} from "../shared/agent-sidebar-url.js";
import {
  createMcpDirectoryWidgetReadCapability,
  createMcpDirectoryWidgetWriteCapability,
  type McpDirectoryWidgetWriteCapabilityInput,
  MCP_DIRECTORY_WIDGET_WRITE_CAPABILITY_MAX_AGE_MS,
  MCP_APP_CHAT_BRIDGE_QUERY_PARAM,
  type McpDirectoryWidgetReadArgument,
  renewMcpDirectoryWidgetCapabilityScope,
} from "../shared/embed-auth.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  isAutoReadExcludedActionName,
  isMcpActionInputEligible,
  isMcpActionNameEligible,
} from "./action-eligibility.js";
import {
  type McpAnalyticsContext,
  describeMcpError,
  mcpAnalyticsEnabled,
  mcpToolResultSize,
  readClientInfoFromRequest,
  trackMcpResourceRead,
  trackMcpResourcesList,
  trackMcpToolCall,
  trackMcpToolsList,
} from "./analytics.js";
import {
  mcpApprovalPrompt,
  mcpApprovalRelativeLinkNote,
  mcpApprovalReviewUrl,
} from "./approval-route.js";
import { mcpApprovalAppId } from "./approval-store.js";
import { runWithMcpChatTurnCall } from "./chat-turn-scope.js";
import { isFrameworkMcpTool } from "./framework-tools.js";
import {
  MCP_SKILLS_EXTENSION_ID,
  createMcpSkillCatalog,
  filterAuthorizedMcpSkills,
  resolveConfiguredMcpSkills,
  withMcpSkillsPointer,
  type McpSkillAuthContext,
  type McpSkillCatalog,
  type McpSkillConfig,
} from "./skills-extension.js";
import {
  admitWithMcpTurnGrantAdmitters,
  type McpTurnGrantAdmitterDecision,
} from "./turn-grant-admitters.js";
import { recordTurnGrantConnectCredential } from "./turn-grant-identity.js";
import {
  actionUserTurn,
  isAgentTurnGrantContext,
  MCP_USER_TURN_META_KEY,
  requiresTurnGrantPageApproval,
  runWithMcpTurnGrantScope,
  runWithoutMcpTurnGrantScope,
} from "./turn-grant-scope.js";
import {
  admitMcpTurnGrant,
  turnGrantCallerRefusal,
  type TurnGrantAdmission,
} from "./turn-grant-store.js";
export { isAutoReadExcludedActionName } from "./action-eligibility.js";
import {
  isMcpAppsInlineEnabled,
  warnIfRetiredInlineEnvSet,
} from "./app-cards.js";
import {
  createBrowserTabTargetSlot,
  withBrowserTabTargetNote,
} from "./browser-tab-target.js";
import { getBuiltinCrossAppTools } from "./builtin-tools.js";
import { mcpCallAttribution } from "./call-attribution.js";
import {
  MCP_CONNECT_OAUTH_CLIENT_ID,
  MCP_CONNECT_SCOPE,
  type StoredConnectTokenIdentity,
} from "./connect-store.js";
import { isValidDelegatedMcpCredentialIssuedAt } from "./credential-issued-at.js";
import { createDirectActionCall } from "./direct-action-call.js";
import { MCP_APP_REQUEST_ORIGIN_CSP_SOURCE } from "./embed-app.js";
import {
  describeThrownForLog,
  HIDDEN_EMBED_URL,
  isEmbedStartUrl,
  redactEmbedText,
} from "./embed-redaction.js";
import {
  MCP_ACTION_APPROVAL_TTL_SECONDS,
  MCP_CONNECTION_REQUIRED_TTL_SECONDS,
  type EmbedCredentialGuard,
  type McpActionApprovalState,
  type McpActionCallContext,
  type McpActionCallEffect,
  type McpActionCallOutcome,
  type McpActionConnectionState,
  type McpActionRequestState,
  type McpApprovalReview,
  type McpConnectionRequiredDetails,
  canonicalJson,
  executeMcpActionCall,
  isActionVisibleForOAuthScope,
  mcpActionErrorCode,
  redactEmbedCredentials,
  resolveTrustedMcpConnectUrl,
  sha256Base64Url,
  UnreadableResultError,
  type UpstreamStatus,
} from "./execute-action-call.js";
import type { ExternalAgentPolicy } from "./external-agent-policy.js";
import {
  MCP_OAUTH_TOKEN_TYPE,
  hasMcpOAuthScope,
  parseMcpOAuthOrgIdClaim,
  verifyMcpOAuthAccessToken,
} from "./oauth-token.js";
import {
  mcpResponseOutputCheck,
  type McpResponseOutputCheck,
} from "./output-contract.js";
import { withMcpProgress, type McpProgressUpdate } from "./progress.js";
import {
  pauseScriptRun,
  resumeScriptRun,
  revokeScriptRunAnswer,
  type ScriptApprovalCaller,
  type ScriptApprovalReply,
  scriptApprovalsFor,
  stoppedScriptPayload,
} from "./script-approval-flow.js";
import {
  isMcpScriptApprovalRequestState,
  MCP_SCRIPT_APPROVAL_INPUT_KEY,
  type McpScriptApprovalRequestState,
} from "./script-approvals.js";
import {
  MCP_SCRIPT_RUN_TOOL,
  MCP_SCRIPT_SEARCH_TOOL,
  MCP_SCRIPT_STATUS_TOOL,
  MCP_SCRIPT_TOOL_NAMES,
  buildMcpScriptCatalog,
  mcpScriptCallResult,
  mcpScriptInstructions,
  mcpScriptToolDescriptors,
  recordMcpScriptDenial,
  type McpScriptResume,
  runMcpScript,
  searchMcpScriptActions,
  withMcpScriptCatalogPointer,
} from "./script-tools.js";
import {
  createScriptWriteGate,
  mcpScriptRunStatusResult,
} from "./script-writes.js";
import { mcpToolInputSchema } from "./tool-input-schema.js";

function mcpCallTimezone(meta: unknown): string | undefined {
  const location =
    meta && typeof meta === "object" && !Array.isArray(meta)
      ? (meta as Record<string, unknown>)["openai/userLocation"]
      : undefined;
  const timezone =
    location && typeof location === "object" && !Array.isArray(location)
      ? (location as Record<string, unknown>).timezone
      : undefined;
  return typeof timezone === "string" &&
    !/^[+-]/.test(timezone) &&
    isValidTimezone(timezone)
    ? timezone
    : undefined;
}

export const PRESERVE_MCP_OBJECT_RESULT = Symbol("preserveMcpObjectResult");

export type MCPActionEntry = ActionEntry & {
  [PRESERVE_MCP_OBJECT_RESULT]?: true;
};

// A GET action is a query, so its result is the payload the model asked for
// even when it declares readOnly: false because the read also repairs or caches
// (Slides get-deck). Collapsing that result into a write confirmation leaves
// the model with only "<title> is ready.".
export function returnsQueryPayload(entry: ActionEntry): boolean {
  return (
    entry.readOnly === true ||
    (entry.http !== false && entry.http?.method === "GET")
  );
}

export interface MCPConfig {
  name: string;
  title?: string;
  appId?: string;
  description: string;
  instructions?: string;
  keyToolNames?: readonly string[];
  websiteUrl?: string;
  icons?: Array<{
    src: string;
    mimeType?: string;
    sizes?: string[];
    theme?: "light" | "dark";
  }>;
  version?: string;
  actions: Record<string, ActionEntry>;
  /**
   * Full ("production") action surface served to an **authenticated real
   * caller** — a connect-minted token, an `agent-native mcp install` stdio
   * proxy (owner-email header / `AGENT_NATIVE_OWNER_EMAIL`), or a deployed /
   * `AGENT_MODE=production` app. In local dev `actions` is intentionally the
   * sparse, dev-toggled surface (builtins + read-only public-agent actions)
   * so the local agent chat and unauthenticated dev probes don't see every
   * mutating tool; but per the external-agents contract a real caller that
   * connected with a token MUST get the full surface even in dev. When unset
   * (production, where `actions` already IS the full set) the swap is a
   * no-op. See `external-agents` skill, "Dev vs production tool surface".
   */
  productionActions?: Record<string, ActionEntry>;
  /** Unlisted from this MCP surface; used only when minting scoped widget tickets. */
  widgetReadActions?: Record<string, ActionEntry>;
  /** Unlisted from this MCP surface; editor mutations callable only by scoped widget grants. */
  widgetWriteActions?: Record<string, ActionEntry>;
  askAgent?: (message: string) => Promise<string>;
  /** Server-only adapter for this app's durable tasks on authenticated HTTP MCP. */
  createLocalAgentTaskClient?: (
    event: import("h3").H3Event,
  ) => import("../a2a/mcp-task-client.js").McpAgentTaskClient;
  /**
   * The app renders approval reviews in its own pages, as the toolkit's
   * `AppProviders` does, so a signed-in browser opening a review link is sent
   * to the app's home page with the grant id under `MCP_APPROVAL_HASH_PARAM`.
   * Otherwise the link shows the framework's plain review page. The app's
   * review reads approvals under `/_agent-native`, so `mountMCP` refuses this
   * with any other route prefix.
   */
  appApprovalPage?: boolean;
  builtinCrossAppTools?: boolean;
  /** Opt in to an MCP-only, strictly read-only resource lookup. */
  readOnlyResources?: boolean;
  /** Serve the `an` skill through the MCP Skills extension (SEP-2640). */
  servesAnSkill?: boolean;
  /** Serve explicitly configured, exported app skills through the MCP Skills extension (SEP-2640). */
  skills?: readonly McpSkillConfig[];
  /** Server-only candidate source; it must enforce current workspace grants. */
  taskCandidates?: (input: {
    callableActionNames: readonly string[];
    signal: AbortSignal;
  }) => Promise<readonly import("../agent/tool-search-task.js").Candidate[]>;
  /**
   * `"app"` serves the app's own action registry flat. `"directory"` serves
   * only the explicitly curated connectorCatalog; it also requires explicit
   * per-action MCP annotations and a unique HTTPS widgetDomain. Both profiles
   * omit cross-app builtins, `ask-agent`, and `tool-search`, and ignore the
   * full-catalog opt-in. Explicit denies and OAuth scope filters still apply.
   *
   * The dev-open surface split is deliberately NOT bypassed: an
   * unauthenticated loopback probe still gets `actions`, not
   * `productionActions`. Parity is with the app's agent for a real
   * authenticated caller, not an escalation for anonymous ones.
   */
  catalogMode?: "app" | "directory";
  directoryProfile?: {
    connectorCatalog: string[];
    /**
     * `false` keeps the profile's scoped cards on the app's own connector and
     * mounts no directory route, for an app with cards but no directory listing.
     */
    directoryRoute?: false;
    instructions?: string;
    widgets?: boolean;
    widgetDomain?: string;
    widgetTargets?: Record<
      string,
      (
        args: Record<string, unknown>,
        result: unknown,
      ) => McpDirectoryWidgetTarget | null
    >;
    authorizeWidgetWrite?: (input: {
      toolName: string;
      args: Record<string, unknown>;
      result: unknown;
      target: McpDirectoryWidgetTarget;
      identity: MCPCallerIdentity;
    }) => boolean | Promise<boolean>;
    widgetReadActionArguments?: Record<
      string,
      Record<string, McpDirectoryWidgetReadArgument>
    >;
    widgetWriteActionArguments?: Record<
      string,
      Record<string, McpDirectoryWidgetReadArgument>
    >;
    /** Actions whose capability-backed `mcp-widget` execution is strictly read-only. */
    widgetReadOnlyActions?: readonly string[];
    /** Unlisted public reads that are available only through a scoped widget ticket. */
    widgetReadPublicActions?: readonly string[];
    /** Unlisted authenticated reads available only through a scoped widget ticket. */
    widgetReadPrivateActions?: readonly string[];
    /** Authenticated reads surfaced on other agent profiles, but only scoped here. */
    widgetReadAuthenticatedActions?: readonly string[];
    /**
     * Scoped reads minted only into a write capability, and only for a target
     * that lists the mapped write action: `{ "list-resource-shares":
     * "share-resource" }` keeps collaborator lists out of read-only tickets.
     */
    widgetReadActionWriteGates?: Record<string, string>;
    /** Omit the one shared resource title when tools have distinct invocation labels. */
    widgetResourceTitle?: string | false;
    keyToolNames?: readonly string[];
    toolDescriptions?: Record<string, string>;
    toolParameterDescriptions?: Record<string, Record<string, string>>;
    hiddenToolParameters?: Record<string, string[]>;
    projectResult?: (toolName: string, result: unknown) => unknown;
  };
  connectorCatalog?: string[];
  widgetDomain?: string;
  externalAgents?: ExternalAgentPolicy;
}

export interface McpDirectoryWidgetTarget {
  targetPath: string;
  resourceIds: Record<string, string>;
  /** Mutations available to this artifact's editor, selected from the profile allowlist. */
  writeActions?: readonly string[];
}

export type McpCallerContext = {
  /** Mirrors the admitted A2A marker, not proof of a particular sender or user. */
  firstPartyMcp: boolean;
  /** A signed subject is not proof of local issuance or a verified person; a connect subject also matched a local token row. */
  principal:
    | { kind: "signed-subject"; email: string }
    | { kind: "connect-subject"; email: string }
    | { kind: "service"; email: string }
    | { kind: "org-member"; email: string }
    | { kind: "asserted-user"; email: string }
    | { kind: "owner-hint"; email: string }
    | { kind: "organization" }
    | { kind: "anonymous" };
  /** Organization admitted for this identity and the provenance of its domain. */
  organization: {
    /** An omitted scope may still require email resolution. */
    scope: { kind: "identity"; orgId: string | null } | { kind: "unresolved" };
    domain:
      | { kind: "signed-claim"; value: string }
      | { kind: "local-metadata"; value: string }
      | { kind: "absent" };
  };
  /** The verified JWT's own issue time, not the OAuth grant time. */
  issuedAt: { valueMs: number; source: "jwt-iat" } | null;
  /** The signed time selected by the existing widget logout-revocation policy. */
  revocationAnchor: {
    valueMs: number;
    source: "signed-grant-created-at" | "jwt-iat";
  } | null;
} & (
  | {
      credentialKind: "oauth" | "connect-oauth";
      oauth: { scopes: string[]; clientId: string };
    }
  | {
      credentialKind:
        | "connect-legacy"
        | "a2a-deployment"
        | "a2a-organization"
        | "a2a-org-member"
        | "static"
        | "dev-open";
      /** No OAuth scope restriction was supplied; this is not general authorization. */
      oauth: null;
    }
);

export interface MCPCallerIdentity {
  userEmail: string | undefined;
  identityAssurance?: "user" | "org-member" | "organization" | "service";
  /** Legacy widget revocation anchor from a verified MCP credential, in milliseconds. */
  mcpCredentialIssuedAtMs?: number;
  /** Dedicated host chat grant anchor from an audience-verified user assertion. */
  workspaceAppChatIssuedAtMs?: number;
  orgId?: string | null;
  orgDomain: string | undefined;
  oauthScopes?: string[];
  oauthClientId?: string;
  firstPartyMcp?: boolean;
}

function verifiedServiceIdentityForRequest(
  identity: MCPCallerIdentity | undefined,
  requestOrgId: string | undefined,
): { userEmail: string; orgId: string } | undefined {
  const userEmail = identity?.userEmail?.trim();
  const orgId = identity?.orgId;
  if (
    identity?.identityAssurance !== "service" ||
    !userEmail ||
    typeof orgId !== "string" ||
    orgId !== requestOrgId ||
    !implicitServiceOrgRole({ email: userEmail, orgId, requestOrgId })
  ) {
    return undefined;
  }
  return { userEmail, orgId };
}

export function hasVerifiedMcpUserIdentity(
  identity: MCPCallerIdentity | undefined,
): identity is MCPCallerIdentity & {
  userEmail: string;
  identityAssurance: "user";
} {
  return (
    identity?.identityAssurance === "user" &&
    Boolean(identity.userEmail?.trim())
  );
}

function hasEligibleMcpSkillsIdentity(
  identity: MCPCallerIdentity | undefined,
): identity is MCPCallerIdentity & { userEmail: string } {
  return (
    Boolean(identity?.userEmail?.trim()) &&
    identity?.identityAssurance !== "organization" &&
    hasMcpOAuthScope(identity?.oauthScopes, "mcp:read")
  );
}

function buildMcpSkillsAuthContext(
  identity: MCPCallerIdentity,
  userEmail: string,
  orgId: string | null,
): McpSkillAuthContext {
  return {
    userEmail,
    orgId,
    ...(identity.identityAssurance !== undefined
      ? { identityAssurance: identity.identityAssurance }
      : {}),
    ...(identity.oauthScopes !== undefined
      ? { oauthScopes: identity.oauthScopes }
      : {}),
  };
}

function assertMcpSkillsCallerContext(
  identity: MCPCallerIdentity | undefined,
  resolvedOrgId: string | undefined,
): McpSkillAuthContext {
  const context = getRequestContext();
  if (
    !hasEligibleMcpSkillsIdentity(identity) ||
    !context?.userEmail ||
    context.userEmail !== identity.userEmail
  ) {
    throw new Error("Verified MCP caller context required");
  }
  const userEmail = identity.userEmail.trim();
  if (identity.orgId === null) {
    if (context.orgScope !== "personal" || context.orgId != null) {
      throw new Error("Verified MCP caller context required");
    }
    return buildMcpSkillsAuthContext(identity, userEmail, null);
  }
  if (typeof identity.orgId === "string") {
    if (
      !identity.orgId.trim() ||
      context.orgScope === "personal" ||
      context.orgId !== identity.orgId
    ) {
      throw new Error("Verified MCP caller context required");
    }
    return buildMcpSkillsAuthContext(identity, userEmail, identity.orgId);
  }
  const expectedOrgId = resolvedOrgId ?? null;
  const contextOrgId =
    context.orgScope === "personal" ? null : (context.orgId ?? null);
  if (contextOrgId !== expectedOrgId) {
    throw new Error("Verified MCP caller context required");
  }
  return buildMcpSkillsAuthContext(identity, userEmail, expectedOrgId);
}

export const MCP_ACTION_APPROVAL_INPUT_KEY = "actionApproval";
export const MCP_ACTION_CONNECTION_INPUT_KEY = "connectionRequired";

/**
 * The approval prompt a client that offers both kinds gets. A form answers in
 * the chat; a URL opens the review page. Both show the summary built from the
 * stored arguments, and a decline or cancel of either returns the review link.
 */
const MCP_APPROVAL_PROMPT_PREFERENCE: "form" | "url" = "form";
const MCP_DIRECTORY_WIDGET_ARGUMENT = /^[A-Za-z0-9_.-]{1,128}$/;

function mcpApprovalPrincipal(
  appId: string,
  identity: MCPCallerIdentity | undefined,
  orgId: string | undefined,
  requestMeta: MCPRequestMeta | undefined,
): string {
  return canonicalJson({
    caller: "mcp",
    appId,
    userEmail: identity?.userEmail?.trim().toLowerCase() ?? "",
    orgId: orgId ?? identity?.orgId ?? "",
    orgDomain: identity?.orgDomain?.trim().toLowerCase() ?? "",
    oauthClientId: identity?.oauthClientId ?? "",
    firstPartyMcp: identity?.firstPartyMcp === true,
    origin: requestMeta?.origin ?? "",
  });
}

export function actionApprovalError(message: string): CallToolResult {
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}

/**
 * Where a call's approval stands when the review page has to decide it.
 * `review-page`: the action takes approval only there, and the client can't
 * open the page itself.
 */
export type McpApprovalReviewReason =
  | "unprompted"
  | "review-page"
  | "declined"
  | "opened";

function priorRunNote(review: McpApprovalReview): string {
  if (!review.priorRun) return "";
  const at = new Date(review.priorRun.at).toISOString();
  return review.priorRun.status === "completed"
    ? ` This exact call already ran at ${at}, and approving it runs it again.`
    : ` This exact call started at ${at} and may have finished; check before running it again.`;
}

/**
 * The tool result for a call the review page has to approve: what happened,
 * the page's link, and how to finish. An error result, so a host neither
 * renders an empty widget for it nor holds it to the tool's output schema.
 * Every word is the server's, and none of it approves anything.
 */
export async function actionApprovalReviewResult(
  review: McpApprovalReview,
  reason: McpApprovalReviewReason,
  requestMeta: MCPRequestMeta | undefined,
  ownerEmail: string | undefined,
): Promise<CallToolResult> {
  const { actionName: name } = review;
  const url = mcpApprovalReviewUrl(review.nonce, requestMeta);
  const relativeLinkNote = URL.canParse(url)
    ? ""
    : `\n\n${await mcpApprovalRelativeLinkNote(ownerEmail)}`;
  const status =
    reason === "unprompted"
      ? `${name} needs the user's approval before it runs, and this client cannot show an approval prompt. Ask the user to review it here: ${url}`
      : reason === "review-page"
        ? `${name} needs the user's approval on its review page before it runs. Ask the user to review it here: ${url}`
        : reason === "declined"
          ? `${name} was not approved. If the user did not see an approval prompt, they can review it here: ${url}`
          : `${name} is waiting for the user's decision on its review page: ${url}`;
  const notice = review.notice ? `\n\n${review.notice}` : "";
  return {
    content: [
      {
        type: "text" as const,
        text:
          `${status}${notice}

After they approve, call ${name} again with exactly the same arguments before ${new Date(review.expiresAt).toISOString()}. It runs once; different arguments need a new approval.` +
          priorRunNote(review) +
          relativeLinkNote,
      },
    ],
    isError: true,
    _meta: {
      "agent-native/approvalReview": {
        url,
        actionName: name,
        expiresAt: review.expiresAt,
      },
    },
  };
}

export interface MCPRequestMeta {
  /** A page-minted user-turn grant id the call carries. */
  turnGrant?: string;
  /** The request runs in agent work, so no turn grant may apply. */
  turnGrantExcluded?: boolean;
  /**
   * Optional browser tab ID from `x-agent-native-browser-tab` for tab-scoped
   * application state reads and writes. Kept on `browserTabTarget` (never
   * `run.browserTabId`) so the call does not impersonate an open editor tab.
   */
  browserTabId?: string;
  /** Optional viewport mode (`foreground` or `background`) from `x-agent-native-viewport-mode`. */
  viewportMode?: import("../server/request-context.js").ViewportMode;
  /** Origin verified at the HTTP boundary for a page-grant review link. */
  approvalOrigin?: string;
  localAgentTaskClient?: import("../a2a/mcp-task-client.js").McpAgentTaskClient;
  origin?: string;
  resolveEmbedRequestOrigin?: () => string;
  /** Where this mount serves the approval review page; `mcpApprovalRoute()` by default. */
  approvalRoute?: string;
  basePath?: string;
  target?: "browser" | "desktop" | "terminal";
  clientName?: string;
  clientHint?: string;
  mcpRetryToken?: string;
  fullCatalog?: boolean;
  fullSurface?: boolean;
  inlineMcpApps?: boolean;
  /**
   * The connection asked for the script catalog. It takes effect only when
   * the app turns on `mcp.scriptTools`, and never in directory mode.
   */
  scriptCatalog?: boolean;
  transport?: "http" | "stdio";
}

const ASK_AGENT_DEFAULT_INLINE_WAIT_MS = 20_000;
const ASK_AGENT_MAX_INLINE_WAIT_MS = 20_000;

function boundedAskAgentWaitMs(raw: unknown): number {
  if (raw == null || raw === "") return ASK_AGENT_DEFAULT_INLINE_WAIT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return ASK_AGENT_DEFAULT_INLINE_WAIT_MS;
  return Math.max(
    0,
    Math.min(ASK_AGENT_MAX_INLINE_WAIT_MS, Math.trunc(parsed)),
  );
}

function isExplicitAsyncAskAgent(raw: unknown): boolean {
  return raw === true || raw === "true" || raw === 1 || raw === "1";
}

function formatAskAgentResult(result: unknown): string {
  if (typeof result === "string") return result;
  if (result && typeof result === "object") {
    const record = result as Record<string, unknown>;
    if (record.status === "completed" && typeof record.response === "string") {
      return record.response;
    }
  }
  const serialized = JSON.stringify(result);
  return serialized === undefined ? String(result) : serialized;
}

const TOOL_SEARCH_TOOL_NAME = "tool-search";

function withoutToolSearch(
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> {
  if (!(TOOL_SEARCH_TOOL_NAME in actions)) return actions;
  return Object.fromEntries(
    Object.entries(actions).filter(([name]) => name !== TOOL_SEARCH_TOOL_NAME),
  );
}

const CALL_TOOL_NAME = "call-tool";

const ASK_APP_TOOL_NAME = "ask_app";
const MAX_NOT_SERVED_MATCHES = 3;
const NOT_SERVED_MESSAGE =
  "These match your search, but this connection can't call them. The app's own agent can: describe the task to ask_app. When a tool in results does the job, call it instead.";

async function settledBy<T>(
  work: Promise<T>,
  deadline: number,
): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work.catch(() => undefined),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(
          () => resolve(undefined),
          Math.max(0, deadline - Date.now()),
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function scopeToolSearchToAdvertised(
  advertised: Record<string, ActionEntry>,
  unlisted: Record<string, ActionEntry>,
  advertisable: (
    actions: Record<string, ActionEntry>,
  ) => Record<string, ActionEntry>,
  granted: () => Promise<Record<string, ActionEntry>>,
  taskRank?: (
    task: string,
    candidates: readonly import("../agent/tool-search-task.js").Candidate[],
    signal: AbortSignal,
  ) => Promise<import("../agent/tool-search-task.js").Ranking>,
  taskCandidateProvider?: MCPConfig["taskCandidates"],
  notServed?: (
    callable: Record<string, ActionEntry>,
  ) => Promise<Record<string, ActionEntry>>,
): Record<string, ActionEntry> {
  const entry = advertised[TOOL_SEARCH_TOOL_NAME];
  if (!entry) return advertised;
  return {
    ...advertised,
    [TOOL_SEARCH_TOOL_NAME]: {
      ...entry,
      run: async (args: Record<string, unknown>, context) => {
        const task = typeof args.task === "string" ? args.task.trim() : "";
        const taskDeadline = Date.now() + 1300;
        const {
          closestToolMatches,
          namesUnservedTools,
          searchToolRegistryForRequest,
        } = await import("../agent/tool-search.js");
        let permitted: Record<string, ActionEntry>;
        if (task) {
          let timer: ReturnType<typeof setTimeout> | undefined;
          const timeout = new Error("task grant deadline");
          try {
            permitted = await Promise.race([
              granted(),
              new Promise<never>((_, reject) => {
                timer = setTimeout(
                  () => reject(timeout),
                  Math.max(0, taskDeadline - Date.now()),
                );
              }),
            ]);
          } catch (error) {
            if (error !== timeout) throw error;
            return {
              query: task,
              totalTools: 0,
              count: 0,
              results: [],
              recommendations: [],
              ranking: "bm25",
              status: "timed_out",
            };
          } finally {
            if (timer !== undefined) clearTimeout(timer);
          }
        } else {
          permitted = await granted();
        }
        const callable = advertisable(permitted);
        const found = await searchToolRegistryForRequest(
          callable,
          args ?? {},
          { taskRank, taskDeadline, taskCandidateProvider },
          context,
        );
        const marked = <T extends { name: string }>(item: T) =>
          Object.hasOwn(unlisted, item.name)
            ? { ...item, callWith: CALL_TOOL_NAME }
            : item;
        const unserved =
          notServed &&
          namesUnservedTools(args) &&
          Object.hasOwn(callable, ASK_APP_TOOL_NAME)
            ? await settledBy(notServed(callable), taskDeadline)
            : undefined;
        const closest = unserved
          ? closestToolMatches(unserved, args, MAX_NOT_SERVED_MATCHES)
          : [];
        return {
          ...found,
          results: found.results.map(marked),
          ...(found.recommendations
            ? {
                recommendations: found.recommendations.map((item) =>
                  item.kind === "tool" ? marked(item) : item,
                ),
              }
            : {}),
          ...(closest.length > 0
            ? { notServed: { message: NOT_SERVED_MESSAGE, tools: closest } }
            : {}),
        };
      },
    },
  };
}

function actionToolAnnotations(entry: ActionEntry): ActionMcpToolAnnotations {
  return (
    entry.mcpAnnotations ??
    entry.mcpAnnotationDefaults ?? {
      readOnlyHint: isMcpReadOnlyTool(entry),
      destructiveHint:
        entry.publicAgent?.isConsequential === true ||
        entry.needsApproval !== undefined,
      openWorldHint: false,
    }
  );
}

function callToolListing(unlisted: Record<string, ActionEntry>): Tool {
  const hints = Object.values(unlisted).map(actionToolAnnotations);
  return {
    name: CALL_TOOL_NAME,
    description:
      "Run a tool this app serves that isn't in your tool list. tool-search finds them and marks each with callWith: call-tool. Pass the tool's exact name and its arguments: the call gets the same checks and approvals as calling the tool directly, and returns the tool's result.",
    inputSchema: {
      type: "object" as const,
      properties: {
        name: {
          type: "string",
          description: "The tool's exact name, as tool-search returned it.",
        },
        arguments: {
          type: "object",
          description:
            "The tool's arguments, matching the parameters tool-search returned for it.",
          additionalProperties: true,
        },
      },
      required: ["name"],
    },
    annotations: {
      title: agentNativeToolTitle(CALL_TOOL_NAME),
      readOnlyHint: hints.every((hint) => hint.readOnlyHint),
      destructiveHint: hints.some((hint) => hint.destructiveHint),
      openWorldHint: hints.some((hint) => hint.openWorldHint),
    },
  };
}

function callToolTarget(
  args: unknown,
  unlisted: Record<string, ActionEntry>,
):
  | { name: string; args: Record<string, unknown> }
  | { errorType: string; error: string; name?: string } {
  const input = metadataObject(args);
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) {
    return {
      errorType: "invalid_arguments",
      error: "call-tool needs the tool's exact name in `name`.",
    };
  }
  if (!Object.hasOwn(unlisted, name)) {
    return {
      errorType: "unknown_tool",
      error: `call-tool runs only the tools tool-search marks with callWith: call-tool, and ${name} isn't one. Call a tool in your list directly, or search for the right name.`,
      name,
    };
  }
  const target = input.arguments ?? {};
  if (typeof target !== "object" || Array.isArray(target)) {
    return {
      errorType: "invalid_arguments",
      error:
        "call-tool needs the tool's arguments as an object in `arguments`.",
    };
  }
  return { name, args: target as Record<string, unknown> };
}

// The operator's `denyActions` veto lives here with the action's own opt-out,
// so no catalog branch, `tool-search` or `tools/call` path has to remember it.
function withoutExternalOptOuts(
  config: MCPConfig,
  actions: Record<string, ActionEntry>,
  denyNames = externalAgentDenySet(config),
): Record<string, ActionEntry> {
  return Object.fromEntries(
    Object.entries(actions).filter(
      ([name, entry]) =>
        !denyNames.has(name) &&
        isActionExposedToExternalAgents(entry) &&
        isMcpActionNameEligible(name, entry),
    ),
  );
}

/**
 * Converts an action's input schema the first time a request needs it, and
 * keeps that verdict for the rest of the request, so every set the request
 * reads leaves out the same actions: `tools/list`, the key tools the
 * instructions name, tool search, MCP App resources, and the actions
 * `tools/call` resolves. A request converts only the schemas it reads, and
 * the next request converts them again.
 */
function advertisedInputSchemas(actions: Partial<Record<string, ActionEntry>>) {
  const verdicts = new Map<
    string,
    Tool["inputSchema"] | UnusableSchemaError | null
  >();
  const verdict = (name: string) => {
    let advertised = verdicts.get(name);
    if (advertised === undefined) {
      const entry = actions[name];
      if (entry === undefined) return null;
      advertised = usableInputSchema(entry, (parameters) =>
        isMcpActionInputEligible(entry, parameters)
          ? mcpToolInputSchema(name, parameters)
          : null,
      );
      if (advertised instanceof UnusableSchemaError) {
        reportUnusableToolSchema("mcp", name, advertised);
      }
      verdicts.set(name, advertised);
    }
    return advertised;
  };
  const isAdvertisable = (name: string) => {
    if (!Object.hasOwn(actions, name)) return true;
    const advertised = verdict(name);
    return advertised !== null && !(advertised instanceof UnusableSchemaError);
  };
  return {
    isAdvertisable,
    advertisable: <T>(set: Record<string, T>) =>
      Object.fromEntries(
        Object.entries(set).filter(([name]) => isAdvertisable(name)),
      ),
    inputSchema: (name: string): Tool["inputSchema"] => {
      const advertised = verdict(name);
      if (advertised instanceof Error) throw advertised;
      if (advertised === null) {
        throw new Error(`Action "${name}" input is not exposed to MCP.`);
      }
      return advertised;
    },
  };
}

export class McpDirectoryProfileValidationError extends Error {
  readonly code = "MCP_DIRECTORY_PROFILE_INVALID";

  constructor(message: string) {
    super(message);
    this.name = "McpDirectoryProfileValidationError";
  }
}

export function selectMcpActionSurface(
  config: MCPConfig,
  requestMeta?: MCPRequestMeta,
): Record<string, ActionEntry> {
  const useFullSurface = requestMeta?.fullSurface === true;
  return useFullSurface && config.productionActions
    ? config.productionActions
    : config.actions;
}

export function selectMcpDirectoryWidgetReadActions(
  profile: MCPConfig["directoryProfile"] | undefined,
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> | undefined {
  if (!profile) return undefined;
  const names = new Set([
    ...(profile.widgetReadPrivateActions ?? []),
    ...(profile.widgetReadAuthenticatedActions ?? []),
  ]);
  return Object.fromEntries(
    [...names]
      .map((name) => [name, actions[name]] as const)
      .filter((entry): entry is readonly [string, ActionEntry] =>
        Boolean(entry[1]),
      ),
  );
}

export function selectMcpDirectoryWidgetWriteActions(
  profile: MCPConfig["directoryProfile"] | undefined,
  actions: Record<string, ActionEntry>,
): Record<string, ActionEntry> | undefined {
  if (!profile) return undefined;
  return Object.fromEntries(
    Object.keys(profile.widgetWriteActionArguments ?? {})
      .map((name) => [name, actions[name]] as const)
      .filter((entry): entry is readonly [string, ActionEntry] =>
        Boolean(entry[1]),
      ),
  );
}

export function getConfiguredMcpOwnerEmail(): string | undefined {
  return getAppConfig().auth.mcpOwnerEmail;
}

export function validateMcpDirectoryProfile(
  config: MCPConfig,
  sourceActions = config.productionActions ?? config.actions,
): void {
  const names =
    config.directoryProfile?.connectorCatalog ?? config.connectorCatalog ?? [];
  if (names.length === 0) {
    throw new McpDirectoryProfileValidationError(
      '[agent-native] MCP catalogMode "directory" requires a non-empty connectorCatalog allowlist.',
    );
  }
  if (new Set(names).size !== names.length) {
    throw new McpDirectoryProfileValidationError(
      "[agent-native] MCP directory catalog cannot contain duplicate tool names.",
    );
  }

  const actions = withoutExternalOptOuts(
    config,
    withoutToolSearch(sourceActions),
  );
  for (const name of names) {
    if (
      RESERVED_MCP_TOOL_NAMES.has(name) ||
      /^(?:provider-api-|db-(?:schema|query|exec|patch)$|seed-)/i.test(name)
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory catalog cannot expose reserved tool "${name}".`,
      );
    }
    const entry = actions[name];
    if (!entry) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory catalog action "${name}" is not registered or is not exposed to MCP.`,
      );
    }
    const annotations = entry.mcpAnnotations;
    if (
      !annotations ||
      typeof annotations.readOnlyHint !== "boolean" ||
      typeof annotations.destructiveHint !== "boolean" ||
      typeof annotations.openWorldHint !== "boolean"
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory catalog action "${name}" must declare boolean readOnlyHint, destructiveHint, and openWorldHint values.`,
      );
    }
    if (annotations.readOnlyHint !== isMcpReadOnlyTool(entry)) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory catalog action "${name}" readOnlyHint must match its readOnly action setting.`,
      );
    }
  }

  for (const map of [
    config.directoryProfile?.toolDescriptions,
    config.directoryProfile?.toolParameterDescriptions,
    config.directoryProfile?.hiddenToolParameters,
  ]) {
    const unknownName = Object.keys(map ?? {}).find(
      (name) => !names.includes(name),
    );
    if (unknownName) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory profile override refers to unlisted tool "${unknownName}".`,
      );
    }
  }

  const profile = config.directoryProfile;
  // Widget grants can name actions hidden from the agent surface, which the
  // filter above never sees.
  const denyNames = externalAgentDenySet(config);
  const deniedWidgetAction = [
    ...(profile?.widgetReadOnlyActions ?? []),
    ...(profile?.widgetReadPublicActions ?? []),
    ...(profile?.widgetReadPrivateActions ?? []),
    ...(profile?.widgetReadAuthenticatedActions ?? []),
    ...Object.keys(profile?.widgetReadActionArguments ?? {}),
    ...Object.keys(profile?.widgetWriteActionArguments ?? {}),
  ].find((name) => denyNames.has(name));
  if (deniedWidgetAction) {
    throw new McpDirectoryProfileValidationError(
      `[agent-native] MCP directory widget action "${deniedWidgetAction}" is listed in externalAgents.denyActions.`,
    );
  }
  const widgetActionNames = Object.keys(actions).filter((name) =>
    Boolean(actions[name]?.mcpApp?.resource),
  );
  const widgetReadOnlyActions = new Set(profile?.widgetReadOnlyActions ?? []);
  const widgetReadPublicActions = new Set(
    profile?.widgetReadPublicActions ?? [],
  );
  const widgetReadPrivateActions = new Set(
    profile?.widgetReadPrivateActions ?? [],
  );
  const widgetReadAuthenticatedActions = new Set(
    profile?.widgetReadAuthenticatedActions ?? [],
  );
  const unprofiledWidgetReadAction = Object.keys(
    config.widgetReadActions ?? {},
  ).find(
    (name) =>
      !widgetReadPrivateActions.has(name) &&
      !widgetReadAuthenticatedActions.has(name),
  );
  if (unprofiledWidgetReadAction) {
    throw new McpDirectoryProfileValidationError(
      `[agent-native] MCP directory widget read "${unprofiledWidgetReadAction}" must be listed in its scoped read category.`,
    );
  }
  if (profile && profile.widgets !== false && profile.widgetTargets) {
    const unknownTarget = Object.keys(profile.widgetTargets).find(
      (name) => !widgetActionNames.includes(name),
    );
    if (unknownTarget) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget target "${unknownTarget}" must name an MCP action with an mcpApp resource. Listed widget actions without a target resolver serve as plain tools.`,
      );
    }
  }

  for (const name of widgetReadOnlyActions) {
    const entry = actions[name] ?? config.widgetReadActions?.[name];
    if (
      (!names.includes(name) &&
        !widgetReadAuthenticatedActions.has(name) &&
        !widgetReadPrivateActions.has(name)) ||
      !profile?.widgetReadActionArguments?.[name] ||
      !entry ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      entry.requiresAuth === false
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget read-only override "${name}" must name a mapped, authenticated GET action in the connector allowlist.`,
      );
    }
  }

  for (const name of widgetReadPublicActions) {
    const entry = actions[name];
    if (
      names.includes(name) ||
      !profile?.widgetReadActionArguments?.[name] ||
      !entry ||
      entry.readOnly !== true ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      entry.requiresAuth !== false
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget public read "${name}" must be an unlisted, explicitly scoped, public GET action marked read-only.`,
      );
    }
  }

  for (const name of widgetReadPrivateActions) {
    const entry = config.widgetReadActions?.[name];
    if (
      names.includes(name) ||
      !profile?.widgetReadActionArguments?.[name] ||
      !entry ||
      entry.readOnly !== true ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      entry.requiresAuth === false ||
      !isActionHiddenFromEveryAgentSurface(entry)
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory hidden widget read "${name}" must be an unlisted, authenticated, read-only GET action hidden from every agent tool surface.`,
      );
    }
  }

  for (const name of widgetReadAuthenticatedActions) {
    const entry = actions[name] ?? config.widgetReadActions?.[name];
    if (
      names.includes(name) ||
      !profile?.widgetReadActionArguments?.[name] ||
      !entry ||
      (entry.readOnly !== true && !widgetReadOnlyActions.has(name)) ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      entry.requiresAuth === false ||
      isActionHiddenFromEveryAgentSurface(entry)
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory scoped authenticated widget read "${name}" must be unlisted, authenticated, read-only, and available on another agent surface.`,
      );
    }
  }

  for (const [name, argumentMap] of Object.entries(
    profile?.widgetReadActionArguments ?? {},
  )) {
    const scopedPrivateRead = widgetReadPrivateActions.has(name);
    const scopedAuthenticatedRead = widgetReadAuthenticatedActions.has(name);
    const entry = actions[name] ?? config.widgetReadActions?.[name];
    const scopedPublicRead = widgetReadPublicActions.has(name);
    if (
      (!names.includes(name) &&
        !scopedPublicRead &&
        !scopedPrivateRead &&
        !scopedAuthenticatedRead) ||
      !entry ||
      (entry.readOnly !== true && !widgetReadOnlyActions.has(name)) ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      (entry.requiresAuth === false && !scopedPublicRead) ||
      (Object.keys(argumentMap).length === 0 && !scopedAuthenticatedRead) ||
      Object.entries(argumentMap).some(
        ([argumentName, argument]) =>
          !MCP_DIRECTORY_WIDGET_ARGUMENT.test(argumentName) ||
          (typeof argument === "string"
            ? !MCP_DIRECTORY_WIDGET_ARGUMENT.test(argument)
            : argument?.type === "actionSchema"
              ? Object.keys(argument).length !== 1 ||
                !entry.schema ||
                typeof entry.schema !== "object" ||
                !("~standard" in entry.schema)
              : !argument ||
                argument.type !== "integerRange" ||
                Object.keys(argument).length !== 3 ||
                !Number.isSafeInteger(argument.min) ||
                !Number.isSafeInteger(argument.max) ||
                argument.min < 0 ||
                argument.max < argument.min ||
                argument.max > 5_000),
      )
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget read route "${name}" must be an explicitly scoped read-only GET action with valid resource arguments in the connector allowlist or hidden-read profiles.`,
      );
    }
  }

  for (const [readAction, writeAction] of Object.entries(
    profile?.widgetReadActionWriteGates ?? {},
  )) {
    if (
      !Object.hasOwn(profile?.widgetReadActionArguments ?? {}, readAction) ||
      !Object.hasOwn(profile?.widgetWriteActionArguments ?? {}, writeAction)
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget read "${readAction}" is gated on "${writeAction}", which must both be declared widget actions.`,
      );
    }
  }

  for (const [name, argumentMap] of Object.entries(
    profile?.widgetWriteActionArguments ?? {},
  )) {
    const entry = actions[name] ?? config.widgetWriteActions?.[name];
    if (
      !entry ||
      entry.http === false ||
      entry.http?.method === "GET" ||
      entry.readOnly === true ||
      entry.requiresAuth === false ||
      !entry.schema ||
      typeof entry.schema !== "object" ||
      !("~standard" in entry.schema) ||
      Object.keys(argumentMap).length === 0 ||
      !Object.values(argumentMap).some(
        (rule) =>
          typeof rule === "string" ||
          (rule?.type === "actionSchemaResourceBound" &&
            MCP_DIRECTORY_WIDGET_ARGUMENT.test(rule.resourceKey)),
      ) ||
      Object.entries(argumentMap).some(
        ([argumentName, argument]) =>
          !MCP_DIRECTORY_WIDGET_ARGUMENT.test(argumentName) ||
          (typeof argument === "string"
            ? !MCP_DIRECTORY_WIDGET_ARGUMENT.test(argument)
            : argument?.type === "actionSchema"
              ? Object.keys(argument).length !== 1 ||
                !entry.schema ||
                typeof entry.schema !== "object" ||
                !("~standard" in entry.schema)
              : argument?.type === "actionSchemaResourceBound"
                ? Object.keys(argument).length !== 2 ||
                  !MCP_DIRECTORY_WIDGET_ARGUMENT.test(argument.resourceKey) ||
                  !entry.schema ||
                  typeof entry.schema !== "object" ||
                  !("~standard" in entry.schema)
                : !argument ||
                  argument.type !== "integerRange" ||
                  Object.keys(argument).length !== 3 ||
                  !Number.isSafeInteger(argument.min) ||
                  !Number.isSafeInteger(argument.max) ||
                  argument.min < 0 ||
                  argument.max < argument.min ||
                  argument.max > 5_000),
      )
    ) {
      throw new McpDirectoryProfileValidationError(
        `[agent-native] MCP directory widget write action "${name}" must be an authenticated mutation action with an exact resource ID binding and valid argument allowlist.`,
      );
    }
  }
}

export function validateMcpDirectoryWidgetDomain(
  domain: string | undefined,
): void {
  let validWidgetDomain = false;
  try {
    const parsed = new URL(domain ?? "");
    validWidgetDomain =
      parsed.protocol === "https:" &&
      parsed.origin === domain &&
      !parsed.username &&
      !parsed.password;
  } catch {
    validWidgetDomain = false;
  }
  if (!validWidgetDomain) {
    throw new McpDirectoryProfileValidationError(
      '[agent-native] MCP catalogMode "directory" requires widgetDomain to be an HTTPS origin.',
    );
  }
}

async function filterActionsAvailableForDiscovery(
  actions: Record<string, ActionEntry>,
  context: ActionRunContext,
): Promise<Record<string, ActionEntry>> {
  const availability = new Map<
    NonNullable<ActionEntry["agentDiscoveryAvailable"]>,
    Promise<boolean>
  >();
  for (const entry of Object.values(actions)) {
    const predicate = entry.agentDiscoveryAvailable;
    if (predicate && !availability.has(predicate)) {
      availability.set(
        predicate,
        Promise.resolve().then(() => predicate(context)),
      );
    }
  }

  const resolvedAvailability = new Map<
    NonNullable<ActionEntry["agentDiscoveryAvailable"]>,
    boolean
  >();
  await Promise.all(
    [...availability].map(async ([predicate, check]) => {
      resolvedAvailability.set(predicate, await check);
    }),
  );

  return Object.fromEntries(
    Object.entries(actions).filter(([, entry]) => {
      const predicate = entry.agentDiscoveryAvailable;
      return !predicate || resolvedAvailability.get(predicate) === true;
    }),
  );
}

export function declaredMcpToolNames(
  actions: Record<string, ActionEntry>,
): string[] {
  return Object.entries(actions)
    .filter(([, entry]) => entry.mcpTool === true)
    .map(([name]) => name);
}

const COMPACT_MCP_APP_CATALOG_BUILTINS = new Set([
  "list_apps",
  "open_app",
  "ask_app",
  "ask_app_status",
  "create_embed_session",
  // Compact/connector catalogs use tool-search for on-demand discovery.
  // The reviewed directory profile is intentionally a closed allowlist.
  TOOL_SEARCH_TOOL_NAME,
]);

/** The framework's own tools, whatever action an app registers by that name. */
const RESERVED_MCP_TOOL_NAMES = new Set([
  ...COMPACT_MCP_APP_CATALOG_BUILTINS,
  "ask-agent",
  "ask-app",
  "ask_app",
]);

function isActionAdvertisedInCompactMcpAppCatalog(
  name: string,
  entry: ActionEntry,
  config: MCPConfig,
): boolean {
  if (COMPACT_MCP_APP_CATALOG_BUILTINS.has(name)) return true;
  if (
    (entry.mcpApp as { compactCatalog?: unknown } | undefined)
      ?.compactCatalog === true
  ) {
    return true;
  }
  if (config.builtinCrossAppTools === false && entry.mcpApp?.resource) {
    return true;
  }
  return false;
}

function explicitlyRequestsFullMcpCatalog(
  requestMeta: MCPRequestMeta | undefined,
): boolean {
  // Full catalog is a deliberate, rare opt-in — NEVER a default, and NEVER
  // inferred from the client name / user-agent. It is reached only by an
  // explicit deployment env, the `X-Agent-Native-MCP-Full-Catalog` header, or a
  // token minted with `agent-native connect --full-catalog` (which embeds
  // `catalog_scope: "full"`); the last two set requestMeta.fullCatalog. Dumping ~105 tool schemas
  // (100k+ tokens) into a context window just because a client called itself
  // "code"/"cursor"/"codex" was a recurring footgun. Everything else gets the
  // connector/compact catalog plus `tool-search`, which keeps every tool
  // discoverable; only permitted actions are callable without full opt-in.
  if (process.env.AGENT_NATIVE_MCP_FULL_CATALOG === "1") return true;
  return requestMeta?.fullCatalog === true;
}

const warnedFullCatalogKeys = new Set<string>();

/**
 * Loud, deduped warning emitted whenever the full MCP catalog is actually
 * served. Full catalog is a deliberate, rare opt-in (env or a `--full-catalog`
 * token claim); logging it makes an accidental ~100k-token tool dump visible
 * instead of silent, so a regression can't quietly reintroduce the footgun.
 */
function warnFullCatalogServed(toolCount: number): void {
  const source =
    process.env.AGENT_NATIVE_MCP_FULL_CATALOG === "1"
      ? "AGENT_NATIVE_MCP_FULL_CATALOG=1"
      : "a token minted with --full-catalog (catalog_scope:full)";
  const key = `${source}:${toolCount}`;
  if (warnedFullCatalogKeys.has(key)) return;
  warnedFullCatalogKeys.add(key);
  console.warn(
    `[agent-native] Serving the FULL MCP tool catalog (${toolCount} tools) via ${source}. ` +
      `This is a large context payload meant to be a rare, explicit opt-in — most ` +
      `clients should use the default compact/connector catalog + tool-search instead.`,
  );
}

export function isAuthenticatedReadAction(entry: ActionEntry): boolean {
  return (
    entry.http !== false &&
    entry.http?.method === "GET" &&
    entry.readOnly === true &&
    entry.publicAgent?.expose === true &&
    entry.publicAgent.readOnly === true &&
    entry.publicAgent.requiresAuth === true
  );
}

function autoAuthenticatedReadNames(
  actions: Record<string, ActionEntry>,
  config: MCPConfig,
): Set<string> {
  if (config.externalAgents?.authenticatedReads !== "auto") return new Set();
  return new Set(
    Object.entries(actions)
      .filter(
        ([name, entry]) =>
          isAuthenticatedReadAction(entry) &&
          !isAutoReadExcludedActionName(name),
      )
      .map(([name]) => name),
  );
}

function externalAgentDenySet(config: MCPConfig): Set<string> {
  return new Set(
    (config.externalAgents?.denyActions ?? [])
      .map((name) => name.trim())
      .filter(Boolean),
  );
}

function externalAgentWritesAreAskAppOnly(config: MCPConfig): boolean {
  return (
    config.externalAgents?.writes === "ask_app_only" ||
    (config.externalAgents?.authenticatedReads === "auto" &&
      config.externalAgents?.writes !== "allowlisted")
  );
}

interface ResolvedMcpAppResource {
  uri: string;
  legacyUris?: string[];
  name: string;
  title?: string;
  description?: string;
  html: ActionMcpAppResourceConfig["html"];
  requestOrigin?: string | undefined;
  mimeType: typeof MCP_APP_MIME_TYPE;
  _meta?: Record<string, unknown>;
}

interface McpAppResourceContext {
  actionName: string;
  appId?: string | undefined;
  requestOrigin?: string | undefined;
  catalogMode?: "app" | "directory" | undefined;
  startToolName?: string;
}

interface VersionedMcpAppResourceUri {
  uri: string;
  legacyUris?: string[];
  resultView?: true;
}

export function metadataObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function originString(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

function hostSpecificDomainString(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const trimmed = value.trim();
  try {
    new URL(trimmed);
    return undefined;
  } catch {
    return trimmed;
  }
}

function withMcpChatBridgeParam(urlOrPath: string): string {
  // `//host/path` names another origin; resolving it against a base would
  // reduce it to an in-app `/path`, so it passes through for validation.
  const appRelative = /^\/(?![/\\])/.test(urlOrPath);
  try {
    const base = "http://agent-native.invalid";
    const url = appRelative ? new URL(urlOrPath, base) : new URL(urlOrPath);
    url.searchParams.set(MCP_APP_CHAT_BRIDGE_QUERY_PARAM, "1");
    return appRelative
      ? `${url.pathname}${url.search}${url.hash}`
      : url.toString();
  } catch {
    return urlOrPath;
  }
}

function routePathFromOpenUrl(value: string): string | null {
  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
    const url = hasScheme
      ? new URL(value)
      : new URL(value, "http://agent-native.invalid");
    const route = `${url.pathname}${url.search}${url.hash}`;
    if (!route.startsWith("/") || route.startsWith("//")) return null;
    if (route.startsWith("/\\")) return null;
    if (/^\/[a-z][a-z0-9+.-]*:/i.test(route)) return null;
    return route;
  } catch {
    return null;
  }
}

export function mcpResultHasContent(result: unknown): boolean {
  if (result == null) return false;
  if (typeof result === "string") return result.trim().length > 0;
  if (Array.isArray(result)) return result.length > 0;
  if (typeof result === "object") return Object.keys(result).length > 0;
  return Boolean(result);
}

export function mcpAppEmbedOpenLinkMeta(
  result: unknown,
  resource: ResolvedMcpAppResource,
  meta: MCPRequestMeta | undefined,
): Record<string, unknown> {
  const out = metadataObject(result);
  const embedStartUrl =
    typeof out.embedStartUrl === "string"
      ? out.embedStartUrl
      : out.embed === true &&
          typeof out.url === "string" &&
          out.url.includes("/_agent-native/embed/start")
        ? out.url
        : null;
  if (!embedStartUrl) return {};

  const webUrl = toWebOpenUrl(
    withMcpChatBridgeParam(embedStartUrl),
    meta?.origin,
  );
  if (!webUrl) return {};
  const deepLinkUrl =
    typeof out.deepLinkUrl === "string" && out.deepLinkUrl !== HIDDEN_EMBED_URL
      ? out.deepLinkUrl
      : null;
  const fallbackLabel = resource.title ?? resource.name ?? "app";
  const label =
    typeof out.app === "string" && out.app.trim()
      ? `Open ${out.app.trim()}`
      : fallbackLabel;
  const view =
    typeof out.view === "string" && out.view.trim()
      ? out.view.trim()
      : typeof out.path === "string" && out.path.trim()
        ? out.path.trim()
        : undefined;
  const pathFromRouteLike =
    view && view.startsWith("/")
      ? view
      : typeof out.path === "string" && out.path.trim().startsWith("/")
        ? out.path.trim()
        : undefined;
  const explicitOpenUrl = deepLinkUrl
    ? deepLinkUrl
    : typeof out.url === "string" &&
        out.url !== HIDDEN_EMBED_URL &&
        !isEmbedStartUrl(out.url)
      ? out.url
      : pathFromRouteLike;
  const safeOpenUrl = explicitOpenUrl
    ? toWebOpenUrl(explicitOpenUrl, meta?.origin)
    : null;
  const isNativeOpenUrl = safeOpenUrl
    ? isAgentNativeOpenUrl(safeOpenUrl, meta?.origin, meta?.basePath)
    : false;
  const desktopDeepLinkUrl = (() => {
    if (!safeOpenUrl) return null;
    const app =
      typeof out.app === "string" && out.app.trim()
        ? out.app.trim()
        : undefined;
    if (!app) return safeOpenUrl;
    if (isNativeOpenUrl) {
      return toDesktopOpenUrl(safeOpenUrl);
    }
    if (!isSameOriginUrl(safeOpenUrl, meta?.origin)) return safeOpenUrl;
    const targetRoute = routePathFromOpenUrl(safeOpenUrl);
    if (!targetRoute) return safeOpenUrl;
    const viewParam =
      typeof out.view === "string" && out.view.trim() ? out.view.trim() : "";
    const params =
      out.params && typeof out.params === "object" && !Array.isArray(out.params)
        ? (out.params as Record<
            string,
            string | number | boolean | null | undefined
          >)
        : undefined;
    return toDesktopOpenUrl(
      buildDeepLink({
        app,
        view: viewParam,
        to: targetRoute,
        ...(params ? { params } : {}),
      }),
    );
  })();

  return {
    "agent-native/embedStart": {
      startUrl: webUrl,
      ...(typeof out.embedExpiresAt === "number"
        ? { expiresAt: out.embedExpiresAt }
        : {}),
    },
    ...(safeOpenUrl
      ? {
          "agent-native/openLink": {
            label,
            ...(view ? { view } : {}),
            webUrl: safeOpenUrl,
            desktopUrl: desktopDeepLinkUrl ?? safeOpenUrl,
            vscodeUrl: toVsCodeOpenUrl(safeOpenUrl),
          },
        }
      : {}),
  };
}

/**
 * The `_meta` that hands an app-only tool's start URL, such as
 * `create_embed_session`'s, to the view that called it. Hosts may show
 * structured content to the model, so the URL travels only here.
 */
export function mcpAppOnlyEmbedStartMeta(
  result: unknown,
): Record<string, unknown> {
  const out = metadataObject(result);
  if (typeof out.startUrl !== "string" || !isEmbedStartUrl(out.startUrl)) {
    return {};
  }
  return {
    "agent-native/embedStart": {
      startUrl: out.startUrl,
      ...(typeof out.expiresAt === "number"
        ? { expiresAt: out.expiresAt }
        : {}),
    },
  };
}

export function mcpDirectoryWidgetSourceMeta(
  toolName: string,
  embedMeta: Record<string, unknown>,
): Record<string, unknown> {
  const embedStart = metadataObject(embedMeta["agent-native/embedStart"]);
  if (typeof embedStart.startUrl !== "string") {
    return { "agent-native/widgetSource": { toolName } };
  }
  try {
    const url = new URL(embedStart.startUrl, "https://agent-native.invalid");
    const sourceTicket = url.pathname.includes("/_agent-native/embed/start")
      ? url.searchParams.get("ticket")
      : null;
    return {
      "agent-native/widgetSource": {
        toolName,
        ...(sourceTicket ? { sourceTicket } : {}),
      },
    };
  } catch {
    return { "agent-native/widgetSource": { toolName } };
  }
}

export async function withServerMintedMcpAppEmbedStart(
  result: unknown,
  meta: MCPRequestMeta | undefined,
  directoryWidget?: {
    targetPath: string;
    capability:
      | {
          mode: "read";
          value: {
            appId: string;
            resourceUri: string;
            resourceIds: Record<string, string>;
            actionArguments: Record<
              string,
              Record<string, McpDirectoryWidgetReadArgument>
            >;
          };
        }
      | { mode: "write"; value: McpDirectoryWidgetWriteCapabilityInput };
  },
): Promise<unknown> {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return result;
  }

  const resultWithoutExistingEmbedTicket = withoutMcpAppEmbedTicket(
    result,
  ) as Record<string, unknown>;
  if (
    !directoryWidget ||
    meta?.inlineMcpApps !== true ||
    resultWithoutExistingEmbedTicket.embed === false
  ) {
    return resultWithoutExistingEmbedTicket;
  }

  const trimmed = directoryWidget.targetPath.trim();
  const isPath = trimmed.startsWith("/") && !trimmed.startsWith("//");
  const isAbsoluteHttp = /^https?:\/\//i.test(trimmed);
  if ((!isPath && !isAbsoluteHttp) || isEmbedStartUrl(trimmed)) {
    return resultWithoutExistingEmbedTicket;
  }
  const ctx = getRequestContext();
  const ownerEmail = ctx?.userEmail?.trim();
  const requestOrigin = getEmbedSessionOrigin();
  if (!ownerEmail || !requestOrigin) {
    return resultWithoutExistingEmbedTicket;
  }

  const { normalizeEmbedTargetPath, createEmbedSessionTicket } =
    await import("../server/embed-session.js");
  const { buildEmbedStartPath } = await import("../server/embed-route.js");
  const targetPath = normalizeEmbedTargetPath(
    withMcpChatBridgeParam(trimmed),
    requestOrigin,
  );
  if (!targetPath) {
    return resultWithoutExistingEmbedTicket;
  }

  if (
    directoryWidget?.capability.mode === "write" &&
    (directoryWidget.capability.value.userEmail.toLowerCase() !==
      ownerEmail.toLowerCase() ||
      (directoryWidget.capability.value.orgId ?? undefined) !==
        (ctx?.orgId ?? undefined))
  ) {
    throw new Error(
      "The widget write grant must match the authenticated MCP user and organization.",
    );
  }

  const revocationAnchorCandidate = ctx?.mcpCredentialIssuedAtMs;
  const revocationAnchorCreatedAtMs =
    typeof revocationAnchorCandidate === "number" &&
    Number.isSafeInteger(revocationAnchorCandidate)
      ? revocationAnchorCandidate
      : undefined;
  if (revocationAnchorCreatedAtMs === undefined) {
    throw new Error(
      "Directory widget sessions require a trusted MCP credential issue time.",
    );
  }

  const mintTicket = async (
    capability: NonNullable<typeof directoryWidget>["capability"],
  ) => {
    const scope =
      capability.mode === "write"
        ? createMcpDirectoryWidgetWriteCapability(capability.value)
        : createMcpDirectoryWidgetReadCapability(capability.value);
    // An oversize or invalid scope has no ticket; the caller degrades or
    // returns the result without one. Throwing here would fail a tool call
    // whose action already ran.
    if (!scope) return null;
    return createEmbedSessionTicket({
      ownerEmail,
      orgId: ctx?.orgId,
      targetPath,
      scope,
      ...(capability?.mode === "write" ? { ttlSeconds: 5 * 60 } : {}),
      revocationAnchorCreatedAtMs,
    });
  };
  const writeCapability =
    directoryWidget?.capability.mode === "write"
      ? directoryWidget.capability
      : undefined;
  let ticket: Awaited<ReturnType<typeof mintTicket>> = null;
  let writeMintError: unknown = new Error(
    "Could not create a valid scoped capability for this MCP directory widget.",
  );
  try {
    ticket = await mintTicket(directoryWidget.capability);
  } catch (error) {
    if (!writeCapability) throw error;
    writeMintError = error;
  }
  if (!ticket && writeCapability) {
    // The write grant is an upgrade over the read grant. Losing it must not
    // also lose the widget's session ticket, which the shell cannot start without.
    console.error(
      `[mcp:directory] Could not mint the widget write grant; issuing a read-only widget session instead: ${describeThrownForLog(writeMintError)}`,
    );
    const { appId, resourceUri, resourceIds, readActionArguments } =
      writeCapability.value;
    ticket = await mintTicket({
      mode: "read",
      value: {
        appId,
        resourceUri,
        resourceIds,
        actionArguments: readActionArguments,
      },
    });
  }
  if (!ticket) {
    console.error(
      "[mcp:directory] Could not build a widget capability within the scope size limits; returning the result without a session ticket.",
      { targetPath },
    );
    return resultWithoutExistingEmbedTicket;
  }
  const startPath = buildEmbedStartPath(ticket.ticket);
  const embedStartUrl = new URL(startPath, requestOrigin).toString();

  return {
    ...resultWithoutExistingEmbedTicket,
    embedStartUrl,
    embedTargetPath: targetPath,
    embedExpiresAt: ticket.expiresAt,
  };
}

function sameOriginEmbedStart(
  value: string,
  origin: string,
  anyOrigin = false,
): { ticket: string; pathname: string } | null {
  try {
    const url = new URL(value, origin);
    if ((!anyOrigin && url.origin !== origin) || !isEmbedStartUrl(url.href))
      return null;
    const ticket = url.searchParams.get("ticket");
    return ticket ? { ticket, pathname: url.pathname } : null;
    // coercion-ok: an unparsable URL is not one this server issued; the caller warns and drops it.
  } catch {
    return null;
  }
}

/**
 * Gives a result the full-session ticket a full-app embed starts from, opening
 * the page the result names, in the open link's order, or the tool's link. A
 * ticket the action minted on this server for the caller, such as a cross-app open, is kept. Callers mint only for a verified
 * user, anchored to the credential's issue time so revoking it ends the session.
 */
export async function withServerMintedFullAppEmbedStart(
  result: unknown,
  entry: ActionEntry,
  args: Record<string, unknown>,
  revocationAnchorCreatedAtMs: number,
): Promise<unknown> {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return result;
  }
  const record = result as Record<string, unknown>;
  if (record.embed === false) return withoutMcpAppEmbedTicket(record);
  const ctx = getRequestContext();
  const ownerEmail = ctx?.userEmail?.trim();
  const requestOrigin = getEmbedSessionOrigin();
  if (!ownerEmail || !requestOrigin) return withoutMcpAppEmbedTicket(record);
  // A ticket for this app must be an unredeemed one issued to this caller.
  const {
    normalizeEmbedTargetPath,
    createEmbedSessionTicket,
    embedSessionTicketBelongsTo,
    FULL_APP_EMBED_SCOPE,
  } = await import("../server/embed-session.js");
  const { buildEmbedStartPath } = await import("../server/embed-route.js");
  if (typeof record.embedStartUrl === "string") {
    const start = sameOriginEmbedStart(
      record.embedStartUrl,
      requestOrigin,
      entry.opensAnotherAppEmbed === true,
    );
    const ownStartPath = new URL(buildEmbedStartPath("x"), requestOrigin)
      .pathname;
    // Another app's ticket cannot be checked here, so only an action that
    // declares it opens another app may pass one on.
    const foreign =
      start !== null &&
      (new URL(record.embedStartUrl, requestOrigin).origin !== requestOrigin ||
        start.pathname !== ownStartPath);
    if (
      start &&
      (foreign
        ? entry.opensAnotherAppEmbed === true
        : await embedSessionTicketBelongsTo(start.ticket, ownerEmail))
    ) {
      return result;
    }
    console.warn(
      "[mcp] Dropping an embed start URL that this server did not issue to this caller.",
    );
  }
  const embedTarget = (value: unknown) =>
    typeof value === "string" &&
    value !== HIDDEN_EMBED_URL &&
    !isEmbedStartUrl(value)
      ? normalizeEmbedTargetPath(withMcpChatBridgeParam(value), requestOrigin)
      : null;
  const linkedTarget = () => {
    try {
      return embedTarget(
        entry.link?.({ args, result: { ...record, embed: false } })?.url,
      );
    } catch (error) {
      console.warn(
        `[mcp] The tool's link threw; opening no full app for it: ${describeThrownForLog(error)}`,
      );
      return null;
    }
  };
  const targetPath =
    [record.deepLinkUrl, record.url, record.path]
      .map(embedTarget)
      .find((value): value is string => !!value) ?? linkedTarget();
  if (!targetPath) {
    return typeof record.embedStartUrl === "string"
      ? withoutMcpAppEmbedTicket(record)
      : result;
  }
  const ticket = await createEmbedSessionTicket({
    ownerEmail,
    ...(ctx?.orgId ? { orgId: ctx.orgId } : {}),
    targetPath,
    scope: FULL_APP_EMBED_SCOPE,
    revocationAnchorCreatedAtMs,
  });
  return {
    ...(withoutMcpAppEmbedTicket(record) as Record<string, unknown>),
    embedStartUrl: new URL(
      buildEmbedStartPath(ticket.ticket),
      requestOrigin,
    ).toString(),
    embedTargetPath: targetPath,
    embedExpiresAt: ticket.expiresAt,
  };
}

export function withoutMcpAppEmbedTicket(result: unknown): unknown {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return result;
  }
  const output = { ...(result as Record<string, unknown>) };
  delete output.embedStartUrl;
  delete output.embedTargetPath;
  delete output.embedExpiresAt;
  for (const key of ["startUrl", "url", "deepLinkUrl", "path"]) {
    if (typeof output[key] === "string" && isEmbedStartUrl(output[key])) {
      output[key] = HIDDEN_EMBED_URL;
    }
  }
  return output;
}

export async function mcpDirectoryWidgetCapabilityForTool(
  config: MCPConfig,
  resource: ResolvedMcpAppResource,
  toolName: string,
  args: Record<string, unknown>,
  result: unknown,
  actions: Record<string, ActionEntry>,
  identity: MCPCallerIdentity | undefined,
) {
  const profile = config.directoryProfile;
  const resolveTarget = profile?.widgetTargets?.[toolName];
  if (!resolveTarget) return undefined;
  const target = resolveTarget(args, result);
  if (!target) return undefined;

  const actionArguments: Record<
    string,
    Record<string, McpDirectoryWidgetReadArgument>
  > = {};
  const writeGatedReadArguments: Record<
    string,
    {
      writeGate: string;
      scopedArguments: Record<string, McpDirectoryWidgetReadArgument>;
    }
  > = {};
  for (const [actionName, argumentMap] of Object.entries(
    profile.widgetReadActionArguments ?? {},
  )) {
    const scopedPublicRead =
      profile.widgetReadPublicActions?.includes(actionName);
    const scopedPrivateRead =
      profile.widgetReadPrivateActions?.includes(actionName);
    const scopedAuthenticatedRead =
      profile.widgetReadAuthenticatedActions?.includes(actionName);
    const entry =
      actions[actionName] ??
      (scopedPrivateRead || scopedAuthenticatedRead
        ? config.widgetReadActions?.[actionName]
        : undefined);
    if (
      !entry ||
      (!profile.connectorCatalog.includes(actionName) &&
        !scopedPublicRead &&
        !scopedPrivateRead &&
        !scopedAuthenticatedRead) ||
      (entry.readOnly !== true &&
        !profile.widgetReadOnlyActions?.includes(actionName)) ||
      !isActionVisibleForOAuthScope(
        entry,
        identity?.oauthScopes,
        profile.widgetReadOnlyActions?.includes(actionName) === true,
      ) ||
      entry.http === false ||
      entry.http?.method !== "GET" ||
      (entry.requiresAuth === false && !scopedPublicRead)
    ) {
      continue;
    }
    const scopedArguments: Record<string, McpDirectoryWidgetReadArgument> = {};
    for (const [argumentName, rule] of Object.entries(argumentMap)) {
      if (typeof rule === "string") {
        const resourceId = target.resourceIds[rule];
        if (typeof resourceId !== "string" || !resourceId.trim()) {
          break;
        }
        scopedArguments[argumentName] = resourceId;
      } else {
        scopedArguments[argumentName] = rule;
      }
    }
    if (
      Object.keys(scopedArguments).length === Object.keys(argumentMap).length
    ) {
      const writeGate = profile.widgetReadActionWriteGates?.[actionName];
      if (writeGate === undefined) {
        actionArguments[actionName] = scopedArguments;
      } else if (target.writeActions?.includes(writeGate)) {
        writeGatedReadArguments[actionName] = { writeGate, scopedArguments };
      }
    }
  }
  const writeActionArguments: Record<
    string,
    Record<string, McpDirectoryWidgetReadArgument>
  > = {};
  const targetWriteActions = new Set(target.writeActions ?? []);
  for (const actionName of targetWriteActions) {
    if (!Object.hasOwn(profile.widgetWriteActionArguments ?? {}, actionName)) {
      throw new Error(
        `MCP directory widget target references undeclared write action "${actionName}".`,
      );
    }
  }
  for (const [actionName, argumentMap] of Object.entries(
    profile.widgetWriteActionArguments ?? {},
  )) {
    if (!targetWriteActions.has(actionName)) continue;
    const entry =
      actions[actionName] ?? config.widgetWriteActions?.[actionName];
    if (
      !entry ||
      entry.http === false ||
      entry.http?.method === "GET" ||
      entry.readOnly === true ||
      entry.requiresAuth === false ||
      !isActionVisibleForOAuthScope(entry, identity?.oauthScopes)
    ) {
      continue;
    }
    const scopedArguments: Record<string, McpDirectoryWidgetReadArgument> = {};
    for (const [argumentName, rule] of Object.entries(argumentMap)) {
      if (typeof rule === "string") {
        const resourceId = target.resourceIds[rule];
        if (typeof resourceId !== "string" || !resourceId.trim()) break;
        scopedArguments[argumentName] = resourceId;
      } else {
        scopedArguments[argumentName] = rule;
      }
    }
    if (
      Object.keys(scopedArguments).length === Object.keys(argumentMap).length &&
      Object.values(scopedArguments).some((argument) => {
        if (typeof argument === "string") {
          return Object.values(target.resourceIds).includes(argument);
        }
        if (argument.type !== "actionSchemaResourceBound") return false;
        const resourceId = target.resourceIds[argument.resourceKey];
        return typeof resourceId === "string" && resourceId.trim().length > 0;
      })
    ) {
      writeActionArguments[actionName] = scopedArguments;
    }
  }
  if (
    Object.keys(actionArguments).length === 0 &&
    Object.keys(writeActionArguments).length === 0
  ) {
    return undefined;
  }

  let editorAccessAllowed = false;
  if (
    Object.keys(writeActionArguments).length > 0 &&
    hasVerifiedMcpUserIdentity(identity) &&
    profile.authorizeWidgetWrite
  ) {
    try {
      editorAccessAllowed = await profile.authorizeWidgetWrite({
        toolName,
        args,
        result,
        target,
        identity,
      });
    } catch {
      console.error(
        `[mcp] Directory widget editor authorization failed for ${toolName}; issuing a read-only capability.`,
      );
    }
  }

  if (
    Object.keys(writeActionArguments).length > 0 &&
    hasVerifiedMcpUserIdentity(identity) &&
    editorAccessAllowed
  ) {
    const requestOrgId = getRequestContext()?.orgId;
    const value: McpDirectoryWidgetWriteCapabilityInput = {
      appId: config.appId ?? config.name,
      resourceUri: resource.uri,
      resourceIds: target.resourceIds,
      userEmail: identity.userEmail,
      ...(typeof requestOrgId === "string" ? { orgId: requestOrgId } : {}),
      expiresAtMs:
        Date.now() + MCP_DIRECTORY_WIDGET_WRITE_CAPABILITY_MAX_AGE_MS,
      readActionArguments: {
        ...actionArguments,
        ...Object.fromEntries(
          Object.entries(writeGatedReadArguments)
            .filter(([, { writeGate }]) =>
              Object.hasOwn(writeActionArguments, writeGate),
            )
            .map(([actionName, { scopedArguments }]) => [
              actionName,
              scopedArguments,
            ]),
        ),
      },
      writeActionArguments,
    };
    return {
      targetPath: target.targetPath,
      capability: { mode: "write" as const, value },
    };
  }

  return {
    targetPath: target.targetPath,
    capability: {
      mode: "read" as const,
      value: {
        appId: config.appId ?? config.name,
        resourceUri: resource.uri,
        resourceIds: target.resourceIds,
        actionArguments,
      },
    },
  };
}

function mcpDirectoryWidgetSessionTool(
  config: MCPConfig,
  actions: Partial<MCPConfig["actions"]>,
): Tool | null {
  const profile = config.directoryProfile;
  const sourceNames = Object.keys(profile?.widgetTargets ?? {}).filter((name) =>
    profile?.connectorCatalog.includes(name),
  );
  if (!profile || profile.widgets === false || sourceNames.length === 0) {
    return null;
  }
  const genericSession =
    config.catalogMode !== "directory" &&
    actions.create_embed_session !== undefined;
  return {
    name: "create_embed_session",
    description:
      "Creates a short-lived session for the same app widget using its original server-issued result ticket.",
    inputSchema: {
      type: "object",
      properties: {
        ...(genericSession
          ? {
              path: {
                type: "string",
                description: "App-relative document path.",
              },
              url: { type: "string", description: "Same-origin document URL." },
              chrome: { type: "string", enum: ["full", "minimal"] },
            }
          : {}),
        sourceTicket: {
          type: "string",
          description: "Original server-issued widget ticket from this result.",
        },
        renewInPlace: {
          type: "boolean",
          description:
            "Extend the active scoped widget session without replacing its mounted app frame.",
        },
      },
      ...(!genericSession ? { required: ["sourceTicket"] } : {}),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    },
    _meta: { ui: { visibility: ["app"] } },
  } as Tool;
}

async function renewMcpDirectoryWidgetEmbedSession(
  config: MCPConfig,
  args: Record<string, unknown>,
  identity: MCPCallerIdentity | undefined,
): Promise<
  | { startUrl: string; targetPath: string; expiresAt: number }
  | { renewed: true; expiresAt: number }
> {
  const profile = config.directoryProfile;
  if (!profile || profile.widgets === false) {
    throw new Error("Directory widget session renewal is not enabled.");
  }
  if (!hasVerifiedMcpUserIdentity(identity)) {
    throw new Error("Widget session renewal requires a verified user caller.");
  }
  const requestOrigin = getEmbedSessionOrigin();
  if (!requestOrigin) {
    throw new Error(
      "Widget session renewal requires a trusted request origin. Open the full app instead.",
    );
  }

  const sourceTicket = args.sourceTicket;
  if (typeof sourceTicket !== "string") {
    throw new Error(
      "Widget session renewal requires its original result ticket.",
    );
  }
  if (Object.hasOwn(args, "path") || Object.hasOwn(args, "url")) {
    throw new Error(
      "Scoped widget renewal does not accept a replacement path or URL.",
    );
  }

  const {
    createEmbedSessionTicket,
    readMcpDirectoryWidgetRenewalTicket,
    renewMcpDirectoryWidgetSession,
  } = await import("../server/embed-session.js");
  const originalTicket =
    await readMcpDirectoryWidgetRenewalTicket(sourceTicket);
  const callerOrgId = getRequestContext()?.orgId;
  if (
    !originalTicket ||
    originalTicket.ownerEmail.trim().toLowerCase() !==
      identity.userEmail.trim().toLowerCase() ||
    (originalTicket.orgId ?? undefined) !== (callerOrgId ?? undefined)
  ) {
    throw new Error(
      "The original widget ticket is not available to this caller.",
    );
  }

  const appId = config.appId ?? config.name;
  const renewalNow = Date.now();
  const capabilityExpiresAtMs = Math.min(
    renewalNow + MCP_DIRECTORY_WIDGET_WRITE_CAPABILITY_MAX_AGE_MS,
    originalTicket.renewalExpiresAtMs,
  );
  const scope = renewMcpDirectoryWidgetCapabilityScope(originalTicket.scope, {
    appId,
    resourceUri: getMcpDirectoryWidgetResourceUri(appId),
    userEmail: identity.userEmail,
    orgId: callerOrgId,
    expiresAtMs: capabilityExpiresAtMs,
    readAllowed: hasMcpOAuthScope(identity.oauthScopes, "mcp:read"),
    writeAllowed: hasMcpOAuthScope(identity.oauthScopes, "mcp:write"),
  });
  if (!scope) {
    throw new Error(
      "The original widget ticket has an invalid app capability.",
    );
  }

  if (args.renewInPlace === true) {
    if (
      originalTicket.consumedAtMs === null ||
      originalTicket.sessionActiveUntilMs === null
    ) {
      throw new Error(
        "The original widget session cannot be renewed in place.",
      );
    }
    const expiresAt = await renewMcpDirectoryWidgetSession({
      sourceTicket,
      ownerEmail: identity.userEmail,
      orgId: callerOrgId,
      expectedScope: originalTicket.scope,
      renewedScope: scope,
    });
    if (!expiresAt) {
      throw new Error(
        "The original widget session can no longer be renewed in place.",
      );
    }
    return { renewed: true, expiresAt };
  }

  let appOriginUrl: URL;
  try {
    appOriginUrl = new URL(requestOrigin);
  } catch {
    throw new Error("Directory widget session renewal has an invalid origin.");
  }
  const { buildEmbedStartPath } = await import("../server/embed-route.js");
  const targetPath = withMcpChatBridgeParam(originalTicket.targetPath);
  const ticket = await createEmbedSessionTicket({
    ownerEmail: identity.userEmail,
    orgId: callerOrgId,
    targetPath,
    scope,
    ttlSeconds: Math.max(
      1,
      Math.ceil((capabilityExpiresAtMs - renewalNow) / 1000),
    ),
    renewalExpiresAtMs: originalTicket.renewalExpiresAtMs,
    revocationAnchorCreatedAtMs: originalTicket.createdAtMs,
  });
  const startPath = buildEmbedStartPath(ticket.ticket);
  return {
    startUrl: new URL(startPath, appOriginUrl).toString(),
    targetPath,
    expiresAt: ticket.expiresAt,
  };
}

function markdownLink(label: string, url: string): string {
  const text = label.replace(/\s+/g, " ").replace(/[\\[\]`<>]/g, "\\$&");
  const destination = url
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/(&#?[a-z0-9]+);/gi, "$1%3B");
  return `[${text}](${destination})`;
}

export function buildLinkArtifacts(
  entry: ActionEntry,
  args: Record<string, any>,
  result: any,
  meta: MCPRequestMeta | undefined,
): {
  block?: { type: "text"; text: string };
  _meta?: Record<string, unknown>;
} {
  if (typeof entry.link !== "function") return {};
  try {
    const lk = entry.link({ args: args ?? {}, result });
    if (!lk?.url || lk.url === HIDDEN_EMBED_URL) return {};
    const isNativeOpenUrl = isAgentNativeOpenUrl(
      lk.url,
      meta?.origin,
      meta?.basePath,
    );
    const linkUrl = isNativeOpenUrl
      ? withCollapsedAgentSidebarParam(lk.url)
      : lk.url;
    const webUrl = toWebOpenUrl(linkUrl, meta?.origin);
    if (!webUrl) return {};
    const desktopUrl = isNativeOpenUrl ? toDesktopOpenUrl(webUrl) : webUrl;
    const vscodeUrl = toVsCodeOpenUrl(webUrl);
    const markdownUrl = meta?.target === "desktop" ? desktopUrl : webUrl;
    return {
      block: {
        type: "text",
        text: `\n\n${markdownLink(`${lk.label} →`, markdownUrl)}`,
      },
      _meta: {
        "agent-native/openLink": {
          label: lk.label,
          view: lk.view,
          webUrl,
          desktopUrl,
          vscodeUrl,
        },
      },
    };
  } catch {
    return {};
  }
}

function mergeBuiltinTools(
  config: MCPConfig,
  baseActions: Record<string, ActionEntry>,
  requestMeta?: MCPRequestMeta,
  identity?: MCPCallerIdentity,
): Record<string, ActionEntry> {
  if (config.builtinCrossAppTools === false) return baseActions;
  const builtins = getBuiltinCrossAppTools(
    config,
    requestMeta,
    identity,
  ) as Record<string, MCPActionEntry>;
  if (builtins.ask_app) {
    builtins.ask_app[PRESERVE_MCP_OBJECT_RESULT] = true;
  }
  const merged: Record<string, ActionEntry> = { ...builtins };
  for (const [name, entry] of Object.entries(baseActions)) {
    merged[name] = entry;
  }
  return merged;
}

function actionNamed(
  actions: Record<string, ActionEntry>,
  name: string,
): ActionEntry | undefined {
  return actions[name];
}

function readOnlyResourceEntry(
  identity: MCPCallerIdentity & { userEmail: string },
): ActionEntry {
  return {
    tool: {
      description:
        "Read a personal or organization resource, including authorized top-level skills. Workspace and nested agent skills are unavailable.",
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["read"] },
          scope: { type: "string", enum: ["personal", "shared"] },
          path: { type: "string" },
        },
        required: ["action", "scope", "path"],
        additionalProperties: false,
      },
    },
    http: false,
    readOnly: true,
    mcpTool: true,
    mcpApp: { compactCatalog: true },
    run: async (args: Record<string, unknown>, actionContext) => {
      const context = getRequestContext();
      if (
        !context?.userEmail ||
        context.userEmail !== identity.userEmail ||
        (identity.orgId === null
          ? context.orgScope !== "personal" || context.orgId != null
          : typeof identity.orgId !== "string" ||
            !identity.orgId.trim() ||
            context.orgScope === "personal" ||
            context.orgId !== identity.orgId)
      ) {
        throw new Error("Verified user context required");
      }
      // Tool arguments arrive from an external MCP client; re-check the shape.
      const untrustedArgs: unknown = args;
      if (
        !untrustedArgs ||
        typeof untrustedArgs !== "object" ||
        Array.isArray(untrustedArgs) ||
        Object.keys(args).some(
          (key) => !["action", "scope", "path"].includes(key),
        ) ||
        args.action !== "read" ||
        (args.scope !== "personal" && args.scope !== "shared") ||
        typeof args.path !== "string"
      ) {
        throw new Error("Invalid resource read arguments");
      }
      const name = canonicalResourcePath(args.path);
      if (
        !name ||
        name.includes("\\") ||
        name
          .split("/")
          .some((part) => !part || part === "." || part === "..") ||
        /[\x00-\x1f\x7f]/.test(name)
      ) {
        throw new Error("Invalid resource read arguments");
      }
      const { readScopedResourceForMcp, readScopedSkillForMcp } =
        await import("../resources/store.js");
      const signal = actionContext?.signal;
      const resource = name.startsWith("skills/")
        ? await readScopedSkillForMcp({
            identity,
            scope: args.scope,
            path: args.path,
            ...(signal === undefined ? {} : { signal }),
          })
        : await readScopedResourceForMcp({
            scope: args.scope,
            path: args.path,
            ...(signal === undefined ? {} : { signal }),
          });
      return resource
        ? { found: true, content: resource.content }
        : { found: false };
    },
  };
}

function absoluteMetadataUrl(
  value: string | undefined,
  requestMeta?: MCPRequestMeta,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    if (requestMeta?.origin) {
      const basePath = requestMeta.basePath ?? getConfiguredAppBasePath();
      const appBase = `${requestMeta.origin.replace(/\/+$/, "")}${basePath}/`;
      const appLocalValue =
        trimmed.startsWith("/") && !trimmed.startsWith("//")
          ? trimmed.replace(/^\/+/, "")
          : trimmed;
      return new URL(appLocalValue, appBase).href;
    }
    return new URL(trimmed).href;
  } catch {
    return trimmed;
  }
}

function mcpServerInfo(config: MCPConfig, requestMeta?: MCPRequestMeta) {
  const websiteUrl = absoluteMetadataUrl(config.websiteUrl, requestMeta);
  const icons = config.icons
    ?.map((icon) => {
      const src = absoluteMetadataUrl(icon.src, requestMeta);
      if (!src) return null;
      return {
        src,
        ...(icon.mimeType ? { mimeType: icon.mimeType } : {}),
        ...(icon.sizes?.length ? { sizes: icon.sizes } : {}),
        ...(icon.theme ? { theme: icon.theme } : {}),
      };
    })
    .filter((icon): icon is NonNullable<typeof icon> => Boolean(icon));
  return {
    name: config.name,
    version: config.version ?? "1.0.0",
    ...(config.title?.trim() ? { title: config.title.trim() } : {}),
    ...(config.description?.trim()
      ? { description: config.description.trim() }
      : {}),
    ...(websiteUrl ? { websiteUrl } : {}),
    ...(icons?.length ? { icons } : {}),
  };
}

function compareMcpCatalogValues(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function safeUiSegment(value: string | undefined, fallback: string): string {
  const normalized = (value || fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || fallback;
}

const MCP_APP_RESOURCE_SHELL_VERSION = "shell-v65";
const MCP_DIRECTORY_APP_RESOURCE_SHELL_VERSION = "shell-v69";
// A host may keep a resource's HTML by its URI, so an action that moves from
// the app view to a result view gets a URI of its own.
const MCP_RESULT_VIEW_SHELL_VERSION = "result-v1";
const MCP_RESULT_VIEW_VERSIONED_PATH = /^([^?#]*)\/result-v\d+\/*(?=[?#]|$)/;

export function getMcpDirectoryWidgetResourceUri(
  appId: string | undefined,
  fallback = "agent-native",
): string {
  const app = safeUiSegment(appId, fallback);
  return (
    versionMcpAppResourceUri(
      `ui://${app}/${MCP_DIRECTORY_APP_RESOURCE_SHELL_VERSION}`,
      MCP_DIRECTORY_APP_RESOURCE_SHELL_VERSION,
    )?.uri ?? `ui://${app}/${MCP_DIRECTORY_APP_RESOURCE_SHELL_VERSION}`
  );
}

function legacyDefaultMcpAppUri(config: MCPConfig, actionName: string): string {
  const app = safeUiSegment(config.appId ?? config.name, "agent-native");
  const action = safeUiSegment(actionName, "tool");
  return `ui://${app}/${action}`;
}

function versionMcpAppResourceUri(
  rawUri: string,
  shellVersion = MCP_APP_RESOURCE_SHELL_VERSION,
): VersionedMcpAppResourceUri | null {
  const uri = rawUri.trim();
  if (!uri.startsWith("ui://")) return null;
  const versionSuffix = "/" + shellVersion;
  let versionedUri: string;
  try {
    const parsed = new URL(uri);
    const path = parsed.pathname.replace(/\/+$/g, "");
    parsed.pathname = /\/shell-v\d+$/.test(path)
      ? path.replace(/\/shell-v\d+$/, versionSuffix)
      : `${path}${versionSuffix}`;
    versionedUri = parsed.toString();
  } catch {
    return null;
  }
  return {
    uri: versionedUri,
    ...(versionedUri !== uri ? { legacyUris: [uri] } : {}),
  };
}

function unversionMcpAppResourceUri(uri: string): string | null {
  if (!uri.startsWith("ui://")) return null;
  try {
    const parsed = new URL(uri);
    parsed.pathname = parsed.pathname
      .replace(/\/+$/g, "")
      .replace(/\/shell-v\d+$/g, "");
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeMcpAppResourceUriForMatch(uri: unknown): string | null {
  if (typeof uri !== "string") return null;
  const trimmed = uri.trim();
  if (!trimmed.startsWith("ui://")) return null;
  return (
    unversionMcpAppResourceUri(trimmed) ??
    trimmed.replace(/\/+$/g, "").replace(/\/shell-v\d+(?=([?#]|$))/g, "")
  );
}

function matchesMcpAppResourceUri(
  resourceUri: VersionedMcpAppResourceUri,
  requestedUri: unknown,
): boolean {
  if (typeof requestedUri !== "string") return false;
  const requested = requestedUri.trim();
  if (resourceUri.uri === requested) return true;
  if (resourceUri.legacyUris?.includes(requested)) return true;
  const baseOf = (value: string) =>
    normalizeMcpAppResourceUriForMatch(
      resourceUri.resultView
        ? value.replace(MCP_RESULT_VIEW_VERSIONED_PATH, "$1")
        : value,
    );
  const requestedBase = baseOf(requested);
  const currentBase = baseOf(resourceUri.uri);
  return Boolean(requestedBase && currentBase && requestedBase === currentBase);
}

function getMcpAppResourceUri(
  config: MCPConfig,
  actionName: string,
  entry: ActionEntry,
): VersionedMcpAppResourceUri | null {
  const resource = entry.mcpApp?.resource;
  if (!resource) return null;
  const baseUri =
    resource.uri?.trim() || legacyDefaultMcpAppUri(config, actionName);
  if (resource.resultView && config.catalogMode !== "directory") {
    const viewUri = versionMcpAppResourceUri(
      baseUri,
      MCP_RESULT_VIEW_SHELL_VERSION,
    );
    return viewUri && { ...viewUri, resultView: true };
  }
  const actionResource = versionMcpAppResourceUri(baseUri);
  if (
    !actionResource ||
    config.catalogMode !== "directory" ||
    !mcpAppWidgetsEnabled(config)
  ) {
    return actionResource;
  }
  const sharedUri = getMcpDirectoryWidgetResourceUri(
    config.appId ?? config.name,
  );
  const sharedResource = versionMcpAppResourceUri(
    sharedUri,
    MCP_DIRECTORY_APP_RESOURCE_SHELL_VERSION,
  );
  if (!sharedResource) return actionResource;
  return {
    ...sharedResource,
    legacyUris: [
      ...new Set([
        ...(sharedResource.legacyUris ?? []),
        actionResource.uri,
        ...(actionResource.legacyUris ?? []),
      ]),
    ],
  };
}

function expandRequestOriginSources(
  sources: string[] | undefined,
  requestOrigin?: string,
): string[] | undefined {
  if (!sources) return undefined;
  return sources.flatMap((source) =>
    source === MCP_APP_REQUEST_ORIGIN_CSP_SOURCE && requestOrigin
      ? [requestOrigin]
      : [source],
  );
}

function openAiWidgetCsp(
  cspConfig: ActionMcpAppCsp | undefined,
  requestOrigin?: string,
): Record<string, string[]> | undefined {
  if (!cspConfig) return undefined;
  const csp: Record<string, string[]> = {};
  const connectDomains = expandRequestOriginSources(
    cspConfig.connectDomains,
    requestOrigin,
  );
  const resourceDomains = expandRequestOriginSources(
    cspConfig.resourceDomains,
    requestOrigin,
  );
  const frameDomains = expandRequestOriginSources(
    cspConfig.frameDomains,
    requestOrigin,
  );
  if (connectDomains?.length) csp.connect_domains = connectDomains;
  if (resourceDomains?.length) csp.resource_domains = resourceDomains;
  if (frameDomains?.length) csp.frame_domains = frameDomains;
  return Object.keys(csp).length > 0 ? csp : undefined;
}

function mcpAppUiMeta(
  resource: ActionMcpAppResourceConfig,
  resolvedCsp: ActionMcpAppCsp | undefined,
  requestOrigin?: string,
  description?: string,
  widgetDomain?: string,
  directoryMode = false,
): Record<string, unknown> | undefined {
  const base =
    resource._meta && typeof resource._meta === "object"
      ? { ...resource._meta }
      : {};
  const existingUi =
    base.ui && typeof base.ui === "object" && !Array.isArray(base.ui)
      ? (base.ui as Record<string, unknown>)
      : {};
  const ui: Record<string, unknown> = { ...existingUi };
  delete ui.domain;
  if (
    directoryMode &&
    ui.csp &&
    typeof ui.csp === "object" &&
    !Array.isArray(ui.csp)
  ) {
    const csp = { ...(ui.csp as Record<string, unknown>) };
    delete csp.baseUriDomains;
    ui.csp = csp;
  }
  if (resolvedCsp) {
    const csp = { ...resolvedCsp };
    if (directoryMode) delete csp.baseUriDomains;
    ui.csp = {
      ...csp,
      connectDomains: expandRequestOriginSources(
        resolvedCsp.connectDomains,
        requestOrigin,
      ),
      resourceDomains: expandRequestOriginSources(
        resolvedCsp.resourceDomains,
        requestOrigin,
      ),
      frameDomains: expandRequestOriginSources(
        resolvedCsp.frameDomains,
        requestOrigin,
      ),
      ...(!directoryMode
        ? {
            baseUriDomains: expandRequestOriginSources(
              resolvedCsp.baseUriDomains,
              requestOrigin,
            ),
          }
        : {}),
    };
  }
  if (resource.permissions) ui.permissions = resource.permissions;
  const hostSpecificDomain =
    hostSpecificDomainString(resource.domain) ??
    hostSpecificDomainString(existingUi.domain);
  if (widgetDomain) ui.domain = widgetDomain;
  else if (hostSpecificDomain) ui.domain = hostSpecificDomain;
  const openAiWidgetDomain =
    originString(widgetDomain) ??
    originString(resource.domain) ??
    originString(ui.domain) ??
    originString(existingUi.domain) ??
    originString(requestOrigin);
  if (typeof resource.prefersBorder === "boolean") {
    ui.prefersBorder = resource.prefersBorder;
  }
  if (Object.keys(ui).length > 0) base.ui = ui;
  if (description && base["openai/widgetDescription"] == null) {
    base["openai/widgetDescription"] = description;
  }
  if (
    typeof resource.prefersBorder === "boolean" &&
    base["openai/widgetPrefersBorder"] == null
  ) {
    base["openai/widgetPrefersBorder"] = resource.prefersBorder;
  }
  const openAiCsp = openAiWidgetCsp(resolvedCsp, requestOrigin);
  if (directoryMode) {
    const directoryCsp = { ...(openAiCsp ?? {}) };
    const redirectDomain = originString(widgetDomain);
    if (redirectDomain) directoryCsp.redirect_domains = [redirectDomain];
    if (Object.keys(directoryCsp).length > 0) {
      base["openai/widgetCSP"] = directoryCsp;
    } else {
      delete base["openai/widgetCSP"];
    }
    const openAiUi = metadataObject(base["openai/ui"]);
    base["openai/ui"] = {
      ...openAiUi,
      availableDisplayModes: ["inline", "fullscreen"],
    };
  } else if (openAiCsp && base["openai/widgetCSP"] == null) {
    base["openai/widgetCSP"] = openAiCsp;
  }
  if (
    openAiWidgetDomain &&
    (widgetDomain || base["openai/widgetDomain"] == null)
  ) {
    base["openai/widgetDomain"] = openAiWidgetDomain;
  }
  return Object.keys(base).length > 0 ? base : undefined;
}

async function resolveMcpAppCsp(
  resource: ActionMcpAppResourceConfig,
  ctx: McpAppResourceContext,
): Promise<ActionMcpAppCsp | undefined> {
  if (!resource.csp) return undefined;
  return typeof resource.csp === "function"
    ? await resource.csp(ctx)
    : resource.csp;
}

export async function resolveMcpAppResourceSafely(
  config: MCPConfig,
  actionName: string,
  entry: ActionEntry,
  requestMeta?: MCPRequestMeta,
  purpose: "resource" | "tool-metadata" = "resource",
): Promise<ResolvedMcpAppResource | null> {
  const declaredResource = entry.mcpApp?.resource;
  if (!declaredResource) return null;
  const directoryResource = declaredResource.resultView?.directoryResource;
  const resource =
    config.catalogMode === "directory" && directoryResource
      ? directoryResource
      : declaredResource;
  // A directory listing only mounts scoped widgets. Elsewhere a tool whose
  // resource needs an embed session and has no widget target mounts the full
  // app from the session ticket its own result carries.
  const widgetTargets = config.directoryProfile?.widgetTargets;
  if (
    config.catalogMode === "directory" &&
    (!widgetTargets || !Object.hasOwn(widgetTargets, actionName))
  ) {
    return null;
  }
  const resolvedUri = getMcpAppResourceUri(config, actionName, entry);
  if (!resolvedUri) return null;
  const needsOrigin =
    resource.resultView !== undefined ||
    (resource.requiresEmbedSession === true &&
      (!widgetTargets || !Object.hasOwn(widgetTargets, actionName)));
  let requestOrigin: string | undefined;
  try {
    requestOrigin = requestMeta?.resolveEmbedRequestOrigin
      ? validateEmbedRequestOrigin(requestMeta.resolveEmbedRequestOrigin())
      : requestMeta?.origin === undefined
        ? undefined
        : validateEmbedRequestOrigin(requestMeta.origin);
  } catch (error) {
    // A full-app or result-view tool falls back to its link; one rejected
    // origin must not fail the whole catalog it is listed in.
    if (!needsOrigin) throw error;
    console.warn(
      `[mcp] ${actionName} opens as a link: the server rejects this request's embed origin: ${describeThrownForLog(error)}`,
    );
    return null;
  }
  if (needsOrigin && !requestOrigin) {
    // A full-app session is minted for the request's origin, and a result view
    // loads its page from there; without one the tool answers with a link.
    return null;
  }
  try {
    const description = resource.description ?? entry.tool.description;
    const resolvedCsp = await resolveMcpAppCsp(resource, {
      actionName,
      appId: config.appId,
      requestOrigin,
      catalogMode: config.catalogMode,
    });
    const resourceMeta = mcpAppUiMeta(
      resource,
      resolvedCsp,
      requestOrigin,
      description,
      config.catalogMode === "directory" ? config.widgetDomain : undefined,
      config.catalogMode === "directory",
    );
    return {
      uri: resolvedUri.uri,
      ...(resolvedUri.legacyUris ? { legacyUris: resolvedUri.legacyUris } : {}),
      name: resource.name?.trim() || actionName,
      ...(resource.title ? { title: resource.title } : {}),
      ...(description ? { description } : {}),
      html: resource.html,
      requestOrigin,
      mimeType: resource.mimeType ?? MCP_APP_MIME_TYPE,
      ...(resourceMeta ? { _meta: resourceMeta } : {}),
    };
  } catch (error) {
    if (isActionContractError(error)) {
      const failure = workspaceAppAccessFailure(
        error.statusCode === 500
          ? "access-record-failed"
          : "local-access-lookup-failed",
      );
      if (
        error.statusCode === failure.statusCode &&
        error.errorCode === failure.errorCode
      ) {
        if (purpose === "tool-metadata") return null;
        throw new ProtocolError(
          ProtocolErrorCode.InternalError,
          failure.message,
          {
            statusCode: failure.statusCode,
            errorCode: failure.errorCode,
            retryable: failure.statusCode === 503,
          },
        );
      }
    }
    console.warn(
      `[mcp] Skipping MCP App resource for action "${actionName}" because its metadata could not be resolved: ${describeThrownForLog(error)}`,
    );
    return null;
  }
}

function mcpAppWidgetsEnabled(config: MCPConfig): boolean {
  if (config.catalogMode !== "directory") return true;
  const profile = config.directoryProfile;
  return Boolean(
    profile &&
    profile.widgets !== false &&
    profile.widgetTargets &&
    Object.keys(profile.widgetTargets).length > 0,
  );
}

export function mcpAppWidgetsEnabledForIdentity(
  config: MCPConfig,
  identity: MCPCallerIdentity | undefined,
): boolean {
  return (
    mcpAppWidgetsEnabled(config) &&
    (config.catalogMode !== "directory" || hasVerifiedMcpUserIdentity(identity))
  );
}

function stripDirectoryWidgetMeta(
  config: MCPConfig,
  metadata: Record<string, unknown>,
  suppressResource = false,
): void {
  if (config.catalogMode !== "directory" && !suppressResource) return;
  if (config.catalogMode === "directory") {
    delete metadata.ui;
  } else {
    const ui = { ...metadataObject(metadata.ui) };
    delete ui.resourceUri;
    if (Object.keys(ui).length > 0) metadata.ui = ui;
    else delete metadata.ui;
  }
  delete metadata["ui/resourceUri"];
  delete metadata[MCP_APP_RESOURCE_URI_META_KEY];
  delete metadata["openai/ui"];
  delete metadata["openai/outputTemplate"];
  delete metadata["openai/toolInvocation/invoking"];
  delete metadata["openai/toolInvocation/invoked"];
  for (const key of Object.keys(metadata)) {
    if (key.startsWith("openai/widget")) delete metadata[key];
  }
}

async function getMcpAppResources(
  config: MCPConfig,
  actions: Record<string, ActionEntry>,
  identity: MCPCallerIdentity | undefined,
  requestMeta?: MCPRequestMeta,
): Promise<ResolvedMcpAppResource[]> {
  if (
    !requestMeta?.inlineMcpApps ||
    !mcpAppWidgetsEnabledForIdentity(config, identity)
  ) {
    return [];
  }
  const actionEntries = Object.entries(actions);
  const orderedActionEntries =
    config.catalogMode === "directory"
      ? actionEntries.sort(([a], [b]) => compareMcpCatalogValues(a, b))
      : actionEntries;
  const resources = await Promise.all(
    orderedActionEntries.map(([name, entry]) =>
      resolveMcpAppResourceSafely(config, name, entry, requestMeta),
    ),
  );
  const resolved = resources.filter(
    (resource): resource is ResolvedMcpAppResource => Boolean(resource),
  );
  if (config.catalogMode !== "directory") return resolved;
  const seenUris = new Set<string>();
  const unique = resolved.filter((resource) => {
    if (seenUris.has(resource.uri)) return false;
    seenUris.add(resource.uri);
    return true;
  });
  const resourceTitle = config.directoryProfile?.widgetResourceTitle;
  if (resourceTitle === undefined) return unique;
  return unique.map((resource) => {
    const titled = { ...resource };
    if (resourceTitle === false) {
      titled.name = config.title ?? config.appId ?? resource.name;
      delete titled.title;
    } else {
      titled.title = resourceTitle;
    }
    return titled;
  });
}

/**
 * Whether `tools/call` runs this entry for this name, and no call of it can
 * write.
 */
function isResultViewReadTool(name: string, entry: ActionEntry): boolean {
  return (
    !RESERVED_MCP_TOOL_NAMES.has(name) &&
    name !== CALL_TOOL_NAME &&
    !MCP_SCRIPT_TOOL_NAMES.has(name) &&
    !isFrameworkMcpTool(entry) &&
    isMcpReadOnlyTool(entry)
  );
}

/**
 * Throws for a result view whose read tool no caller could use. It reads only
 * what the app registered: an operator's `denyActions` or a caller's grant
 * takes the tool from a view without making the app wrong.
 */
function validateResultViewReads(config: MCPConfig): void {
  const actions = withoutExternalOptOuts(
    config,
    config.productionActions ?? config.actions,
    new Set(),
  );
  for (const [name, entry] of Object.entries(actions)) {
    const readTool = entry.mcpApp?.resource?.resultView?.read?.tool;
    if (readTool === undefined) continue;
    const target = actionNamed(actions, readTool);
    if (target && isResultViewReadTool(readTool, target)) continue;
    throw new Error(
      `${name}'s result view reads with "${readTool}", which is not an action of this app that external agents can call and that never writes.`,
    );
  }
}

/**
 * Whether a result view may call its declared read tool. `served` holds the
 * actions this request's `tools/call` resolves, and `surface` the ones the app
 * registered for it.
 */
function canReadResultView(
  actionName: string,
  served: Record<string, ActionEntry>,
  surface: Record<string, ActionEntry>,
): boolean {
  const readTool = actionNamed(served, actionName)?.mcpApp?.resource?.resultView
    ?.read?.tool;
  if (readTool === undefined) return false;
  const target = actionNamed(served, readTool);
  if (
    target &&
    target === actionNamed(surface, readTool) &&
    isResultViewReadTool(readTool, target)
  ) {
    return true;
  }
  console.warn(
    `[mcp] ${actionName}'s result view cannot read its item again here: this caller is not served a read-only "${readTool}".`,
  );
  return false;
}

function renderMcpAppHtml(
  resource: ResolvedMcpAppResource,
  actionName: string,
  config: MCPConfig,
  served: Record<string, ActionEntry>,
  surface: Record<string, ActionEntry>,
  basePath?: string,
): string {
  if (typeof resource.html === "function") {
    return resource.html({
      actionName,
      appId: config.appId,
      requestOrigin: resource.requestOrigin,
      basePath: basePath ?? getConfiguredAppBasePath(),
      resultView: {
        openPath: publicFrameworkPath(AGENT_NATIVE_OPEN_PATH),
        canRead:
          config.catalogMode !== "directory" &&
          canReadResultView(actionName, served, surface),
      },
      catalogMode: config.catalogMode,
      startToolName:
        config.catalogMode === "directory" &&
        mcpDirectoryWidgetSessionTool(config, config.actions)
          ? "create_embed_session"
          : undefined,
    });
  }
  return resource.html;
}

function openAiToolDescriptorMeta(
  resource: ResolvedMcpAppResource,
  entrypoints?: Array<{ type: "global" | "thread" }>,
  directoryMode = false,
): Record<string, unknown> {
  const label = resource.title ?? resource.name;
  const widgetCsp = metadataObject(resource._meta?.["openai/widgetCSP"]);
  return {
    "openai/outputTemplate": resource.uri,
    "openai/toolInvocation/invoking": `Opening ${label}`,
    "openai/toolInvocation/invoked": `${label} ready`,
    ...(!directoryMode ? { "openai/widgetAccessible": true } : {}),
    ...(!directoryMode && entrypoints?.length
      ? { "openai/ui": { entrypoints } }
      : {}),
    ...(!directoryMode && Object.keys(widgetCsp).length > 0
      ? { "openai/widgetCSP": widgetCsp }
      : {}),
  };
}

export function openAiToolResultMeta(
  resource: ResolvedMcpAppResource,
  directoryMode = false,
): Record<string, unknown> {
  const label = resource.title ?? resource.name;
  const widgetCsp = metadataObject(resource._meta?.["openai/widgetCSP"]);
  return {
    "openai/outputTemplate": resource.uri,
    "openai/toolInvocation/invoking": `Opening ${label}`,
    "openai/toolInvocation/invoked": `${label} ready`,
    ...(!directoryMode ? { "openai/widgetAccessible": true } : {}),
    ...(!directoryMode && Object.keys(widgetCsp).length > 0
      ? { "openai/widgetCSP": widgetCsp }
      : {}),
  };
}

function mcpAppToolUiMeta(
  resource: ResolvedMcpAppResource,
  visibility: unknown,
  directoryMode = false,
): Record<string, unknown> {
  return {
    resourceUri: resource.uri,
    ...(!directoryMode
      ? {
          visibility: Array.isArray(visibility) ? visibility : ["model", "app"],
        }
      : {}),
  };
}

function primitiveValue(value: unknown): value is string | number | boolean {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

export function mcpAppStructuredContent(
  result: unknown,
  meta: Record<string, unknown> | undefined,
  options: { contracted?: boolean } = {},
): Record<string, unknown> {
  const done = (out: Record<string, unknown>) =>
    options.contracted || Object.keys(out).length > 0 ? out : { status: "ok" };
  const out: Record<string, unknown> =
    result && typeof result === "object" && !Array.isArray(result)
      ? { ...(result as Record<string, unknown>) }
      : primitiveValue(result)
        ? { result }
        : {};
  // A link whose URL the walker would hide is left out whole.
  const openLink = redactEmbedCredentials(
    meta?.["agent-native/openLink"],
    undefined,
    { dropHiddenFields: true },
  );
  if (openLink && typeof openLink === "object" && !Array.isArray(openLink)) {
    const webUrl = (openLink as Record<string, unknown>).webUrl;
    if (typeof webUrl === "string") {
      out.openLink = openLink;
      if (!out.url || out.url === HIDDEN_EMBED_URL) out.url = webUrl;
    }
  }
  return done(out);
}

/**
 * The transport transform from an action's sanitized result to
 * `structuredContent`. An opted-in action's advertised `outputSchema` is
 * derived from its own by these same steps (`deriveMcpResponseOutputSchema`),
 * so a change here must change that derivation too. Opted-in (`contracted`)
 * actions keep an empty object as `{}`, since the `{ status: "ok" }`
 * placeholder is not in their contract. A result arrives with an embed URL
 * field masked in place rather than deleted, which their contract may
 * require.
 */
export function mcpResponseStructuredContent(
  result: unknown,
  meta: Record<string, unknown> | undefined,
  options: { contracted?: boolean } = {},
): Record<string, unknown> {
  return mcpAppStructuredContent(
    Array.isArray(result) ? { items: result } : result,
    meta,
    options,
  );
}

/**
 * Holds a script's call to the MCP output contract a direct call holds the
 * action to. The core has already checked the value against the action's
 * `outputSchema`; this checks the form a direct call would send, so a script
 * never reads a result a direct call would refuse. The check compiles before
 * the action runs, as a direct call's does, so a contract that can't be
 * enforced refuses the call while nothing has run.
 */
export function scriptOutputContract(
  action: string,
  entry: ActionEntry | undefined,
):
  | { refused: McpActionCallOutcome }
  | { hold: (outcome: McpActionCallOutcome) => McpActionCallOutcome } {
  const contract = entry?.mcpOutputContract;
  if (contract === undefined) return { hold: (outcome) => outcome };
  const failed = (
    stage: "action" | "result",
    error: unknown,
    effect: McpActionCallEffect,
  ): McpActionCallOutcome =>
    Object.freeze({
      status: "failed" as const,
      stage,
      message: redactEmbedText(
        error instanceof Error
          ? error.message
          : "The action's output contract could not be checked.",
      ),
      errorCode: mcpActionErrorCode(error),
      effect,
    });
  let check: McpResponseOutputCheck;
  try {
    check = mcpResponseOutputCheck(contract);
  } catch (error) {
    return { refused: failed("action", error, "none") };
  }
  return {
    hold: (outcome) => {
      // A result the action reported as an error is not held to it, as a
      // direct call's is not.
      if (outcome.status !== "completed" || outcome.reportedError) {
        return outcome;
      }
      try {
        check(
          () =>
            mcpResponseStructuredContent(outcome.value, undefined, {
              contracted: true,
            }),
          {
            actionName: action,
            effect: outcome.effect === "none" ? "none" : "committed",
          },
        );
        return outcome;
      } catch (error) {
        return failed("result", error, outcome.effect);
      }
    },
  };
}

/**
 * The `_meta` keys a direct call may send an embed credential in: the start
 * URL a widget or an app-only tool's view starts its embed session from, and
 * the source ticket a directory widget renews that session with. Only an
 * entry the call built as that handoff qualifies. An open link is never one:
 * it names the page to open outside the widget, not a start URL.
 */
export const EMBED_HANDOFF_META_KEYS: ReadonlySet<string> = new Set([
  "agent-native/embedStart",
  "agent-native/widgetSource",
]);

/**
 * A direct `tools/call` result as it leaves the server, built last from the
 * assembled response, the call's `guard`, the `_meta` entries it built as an
 * embed handoff, and the result's images, added here so they are checked as
 * sent. In embed context every text block and `structuredContent` goes through
 * the walker in that context, so a credential the call holds is hidden
 * wherever one of them echoes it. An image, or any other block, that carries
 * one in its URL or data is left out whole, so neither stands in for the
 * other. In `_meta`, a handoff entry under one of `EMBED_HANDOFF_META_KEYS`
 * passes as built, and any other entry that carries a credential is left out
 * whole: a link with its ticket hidden would not open. A call the guard could
 * not read in full throws `UnreadableResultError`, so none of it is shown.
 */
export function modelVisibleToolResponse<
  T extends {
    content: any[];
    structuredContent?: Record<string, unknown>;
    _meta?: Record<string, unknown>;
  },
>(
  response: T,
  guard: EmbedCredentialGuard,
  handoff: Record<string, unknown> = {},
  images: NormalizedToolResultImages = { images: [], notes: [] },
): T {
  if (!guard.readable) throw new UnreadableResultError();
  const check = <V>(value: V): V =>
    guard.embedContext ? (redactEmbedCredentials(value, guard) as V) : value;
  const clean = (value: unknown) =>
    JSON.stringify(check(value)) === JSON.stringify(value);
  const dropped: string[] = [];
  const shown = images.images.filter((image, index) => {
    if (clean(image)) return true;
    dropped.push(
      `[image #${index + 1} dropped: it carried an embed credential]`,
    );
    return false;
  });
  const notes = [
    ...describeToolResultImages(shown),
    ...dropped,
    ...images.notes,
  ];
  const [first, ...others] = response.content;
  const content = [
    notes.length > 0
      ? { ...first, text: `${first.text}\n\n${notes.join("\n")}` }
      : first,
    ...others,
  ].flatMap((block) =>
    block?.type === "text" && typeof block.text === "string"
      ? [{ ...block, text: check(block.text) }]
      : clean(block)
        ? [block]
        : [],
  );
  content.splice(
    1,
    0,
    ...shown.flatMap((image) =>
      image.data && image.mediaType
        ? [{ type: "image", data: image.data, mimeType: image.mediaType }]
        : [],
    ),
  );
  if (!guard.embedContext) return { ...response, content };
  const { _meta, ...rest } = response;
  const meta = Object.entries(_meta ?? {}).filter(
    ([key, value]) =>
      (EMBED_HANDOFF_META_KEYS.has(key) && handoff[key] === value) ||
      clean({ [key]: value }),
  );
  return {
    ...rest,
    content,
    ...(response.structuredContent
      ? { structuredContent: check(response.structuredContent) }
      : {}),
    ...(meta.length > 0 ? { _meta: Object.fromEntries(meta) } : {}),
  } as T;
}

/** How a tool's response opens, by what its upstream reported. */
export function upstreamStatusText(
  name: string,
  upstream: UpstreamStatus,
): string {
  return upstream === "succeeded"
    ? `${name} completed.`
    : upstream === "failed"
      ? `${name} failed.`
      : `${name} ran, but whether it succeeded could not be read; check before retrying.`;
}

/**
 * A write whose result cannot be shown, because it could not be checked or,
 * with `error`, because building the response failed after the action ran.
 * The write has run, so it reports success rather than invite a retry, unless
 * its upstream reported failure or its status could not be read, and its
 * widget still gets the embed handoff it built.
 */
export function withheldWriteResponse(
  name: string,
  handoff: Record<string, unknown>,
  upstream: UpstreamStatus,
  error: string | undefined,
) {
  const meta = Object.entries(handoff).filter(([key]) =>
    EMBED_HANDOFF_META_KEYS.has(key),
  );
  return {
    content: [
      {
        type: "text" as const,
        text: `${upstreamStatusText(name, upstream)} ${error === undefined ? "Its result could not be checked for embed credentials, so it is not shown." : `Its result is not shown: ${error}`}`,
      },
    ],
    ...(upstream !== "succeeded" ? { isError: true } : {}),
    ...(meta.length > 0 ? { _meta: Object.fromEntries(meta) } : {}),
  };
}

const MCP_TEXT_PAGING_INPUTS = [
  "cursor",
  "pageToken",
  "offset",
  "page",
  "after",
] as const;

// Only a read-only action is safe to name as re-callable: the same inputs on a
// mutating action (`fields` on update-form replaces the form) would repeat the
// write. Names are matched, not proven to page, so the notice never promises
// that following them returns the rest.
export function textPagingInputs(
  parameters: unknown,
  readOnly: boolean,
): string[] {
  if (!readOnly) return [];
  const properties =
    parameters && typeof parameters === "object"
      ? (parameters as { properties?: unknown }).properties
      : undefined;
  if (!properties || typeof properties !== "object") return [];
  return MCP_TEXT_PAGING_INPUTS.filter((parameter) =>
    Object.hasOwn(properties, parameter),
  );
}

// Lengths are counted in code points so a cut never splits a surrogate pair.
function cutAtCodePoints(
  value: string,
  max: number,
): { shown: string; total: number } | undefined {
  if (value.length <= max) return undefined;
  let total = 0;
  let cutIndex = value.length;
  for (let i = 0; i < value.length; i++, total++) {
    if (total === max) cutIndex = i;
    const unit = value.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff && i + 1 < value.length) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) i++;
    }
  }
  if (total <= max) return undefined;
  return { shown: value.slice(0, cutIndex), total };
}

// A text-only host reads this notice and nothing else, so it has to say that
// the result is incomplete and how much was cut.
function truncateToolText(
  value: string,
  max = 2000,
  paging: readonly string[] = [],
): string {
  const cut = cutAtCodePoints(value, max);
  if (!cut) return value;
  const pages =
    paging.length > 0 ? ` This tool pages with ${paging.join(", ")}.` : "";
  return `${cut.shown}\n[Truncated: showing the first ${max} of ${cut.total} characters. This result is incomplete.${pages}]`;
}

function shortenLinkText(value: string, max = 500): string {
  const cut = cutAtCodePoints(value, max);
  if (!cut) return value;
  return `${cut.shown}… [URL shortened: showing the first ${max} of ${cut.total} characters.]`;
}

// The first of `keys` holding a value, as a `??` chain picks it, except that a
// value the embed redaction hid counts as absent. A one-line summary then falls
// back to the next field rather than reading only the placeholder.
function firstShownField(
  record: Record<string, unknown>,
  ...keys: string[]
): unknown {
  for (const key of keys) {
    const value = record[key];
    if (value != null && value !== HIDDEN_EMBED_URL) return value;
  }
  return undefined;
}

export function conciseMcpAppToolText(
  name: string,
  result: unknown,
  structuredContent: Record<string, unknown>,
  paging?: readonly string[],
): string {
  if (typeof result === "string") return truncateToolText(result, 2000, paging);
  const message = firstShownField(structuredContent, "message");
  if (typeof message === "string" && message.trim()) {
    return truncateToolText(message.trim(), 2000, paging);
  }
  const title = firstShownField(structuredContent, "title", "name");
  if (typeof title === "string" && title.trim()) {
    return `${title.trim()} is ready.`;
  }
  const id = firstShownField(structuredContent, "id");
  if (typeof id === "string" && id.trim()) {
    return `${name} completed for ${id.trim()}.`;
  }
  return `${name} completed.`;
}

function isSuccessOnlyResult(value: Record<string, unknown>): boolean {
  const keys = Object.keys(value);
  if (keys.length === 0) return true;
  return keys.every((key) => {
    const item = value[key];
    if (item === HIDDEN_EMBED_URL) return true;
    if (key === "ok" || key === "success") return item === true;
    if (key === "status") {
      return item === "ok" || item === "success" || item === "completed";
    }
    return false;
  });
}

export function conciseToolResultText(
  name: string,
  result: unknown,
  options?: {
    preserveObjectResult?: boolean;
    paging?: readonly string[];
  },
): string {
  const paging = options?.paging;
  // Text-only clients need the query payload: collection metadata alone can
  // consume a text cap before any row in an already-paginated result.
  const maxTextLength = options?.preserveObjectResult ? Infinity : 2000;
  if (typeof result === "string")
    return truncateToolText(result, maxTextLength, paging);
  if (options?.preserveObjectResult) {
    const text = JSON.stringify(result);
    return text === undefined ? `${name} completed.` : text;
  }
  if (result === true || result == null) return `${name} completed.`;
  if (result && typeof result === "object" && !Array.isArray(result)) {
    const record = result as Record<string, unknown>;
    const rawLink = firstShownField(record, "url", "webUrl", "urlPath", "path");
    const hasLink = typeof rawLink === "string" && rawLink.trim().length > 0;
    const link = hasLink ? toWebOpenUrl(rawLink, undefined) : null;
    const nextAction = firstShownField(record, "nextRequiredAction");
    const next =
      typeof nextAction === "string" && nextAction.trim()
        ? ` Next: ${nextAction.trim()}`
        : "";
    const tail = `${link ? ` ${shortenLinkText(link)}` : ""}${next}`;
    const message = firstShownField(record, "message", "summary");
    if (typeof message === "string" && message.trim()) {
      return `${truncateToolText(message.trim(), maxTextLength, paging)}${tail}`;
    }
    const id = firstShownField(record, "id", "planId", "commentId");
    const title = firstShownField(record, "title", "name");
    if (typeof title === "string" && title.trim()) {
      const titleText = title.trim();
      return typeof id === "string" && id.trim()
        ? `${titleText} (${id.trim()}) is ready.${tail}`
        : `${titleText} is ready.${tail}`;
    }
    if (typeof id === "string" && id.trim()) {
      return `${name} completed for ${id.trim()}.${tail}`;
    }
    if (hasLink) return `${name} completed${link ? ":" : "."}${tail}`;
    if (isSuccessOnlyResult(record)) return `${name} completed.${next}`;
  }
  const text = JSON.stringify(result);
  return text === undefined
    ? `${name} completed.`
    : truncateToolText(text, maxTextLength, paging);
}

export async function createMCPServerForRequest(
  config: MCPConfig,
  identity: MCPCallerIdentity | undefined,
  requestMeta?: MCPRequestMeta,
) {
  const {
    CLIENT_CAPABILITIES_META_KEY,
    ResourceNotFoundError,
    Server,
    acceptedContent,
    createRequestStateCodec,
    inputRequired,
    inputResponse,
  } = await import("@modelcontextprotocol/server");

  const turnGrantExcluded =
    requestMeta?.turnGrantExcluded === true || isAgentTurnGrantContext();
  const ownerFromEnv = getConfiguredMcpOwnerEmail();
  const effectiveIdentity: MCPCallerIdentity | undefined =
    identity ??
    (ownerFromEnv
      ? { userEmail: ownerFromEnv, orgDomain: undefined }
      : undefined);

  warnIfRetiredInlineEnvSet();
  requestMeta = {
    ...(requestMeta ?? {}),
    inlineMcpApps:
      config.catalogMode === "directory" ||
      requestMeta?.inlineMcpApps === true ||
      (requestMeta?.inlineMcpApps === undefined &&
        isMcpAppsInlineEnabled(effectiveIdentity)),
  };

  const analyticsBase: McpAnalyticsContext = {
    source: requestMeta.transport ?? "http",
    serverName: config.name,
    serverVersion: config.version ?? "1.0.0",
    ...(config.appId ? { appId: config.appId } : {}),
    ...(requestMeta.clientHint ? { clientName: requestMeta.clientHint } : {}),
    ...(requestMeta.clientName
      ? { clientUserAgent: requestMeta.clientName }
      : {}),
    ...(effectiveIdentity?.userEmail
      ? { userId: effectiveIdentity.userEmail }
      : {}),
  };

  function analyticsContext(
    request?: unknown,
    ctx?: { sessionId?: string },
  ): McpAnalyticsContext {
    return {
      ...analyticsBase,
      ...readClientInfoFromRequest(request as any),
      ...(ctx?.sessionId ? { sessionId: ctx.sessionId } : {}),
    };
  }

  const baseActions = selectMcpActionSurface(config, requestMeta);
  const appCatalog = config.catalogMode === "app";
  const directoryCatalog = config.catalogMode === "directory";
  const directoryNames = config.connectorCatalog ?? [];
  if (directoryCatalog) {
    validateMcpDirectoryProfile(config, baseActions);
    validateMcpDirectoryWidgetDomain(config.widgetDomain);
  } else {
    validateResultViewReads(config);
  }
  const fullCatalogRequested =
    !appCatalog &&
    !directoryCatalog &&
    explicitlyRequestsFullMcpCatalog(requestMeta);
  const flatCatalog = appCatalog || directoryCatalog || fullCatalogRequested;
  const mergedActions = {
    ...(appCatalog || directoryCatalog
      ? baseActions
      : mergeBuiltinTools(config, baseActions, requestMeta, effectiveIdentity)),
  };
  const mergedResources = actionNamed(mergedActions, "resources");
  if (mergedResources && isFrameworkMcpTool(mergedResources)) {
    delete mergedActions.resources;
  }
  let trustedResourceEntry: ActionEntry | undefined;
  if (
    !appCatalog &&
    !directoryCatalog &&
    config.readOnlyResources &&
    hasVerifiedMcpUserIdentity(effectiveIdentity) &&
    (effectiveIdentity.orgId === null ||
      (typeof effectiveIdentity.orgId === "string" &&
        effectiveIdentity.orgId.trim().length > 0)) &&
    !actionNamed(mergedActions, "resources")
  ) {
    trustedResourceEntry = readOnlyResourceEntry(effectiveIdentity);
    mergedActions.resources = trustedResourceEntry;
  }
  const deniedToolNames = externalAgentDenySet(config);
  if (requestMeta.inlineMcpApps !== true) {
    deniedToolNames.add("create_embed_session");
  }
  const actions = withoutExternalOptOuts(
    config,
    flatCatalog ? withoutToolSearch(mergedActions) : mergedActions,
    deniedToolNames,
  );
  // Tools built outside the action map (`ask-agent`, `create_embed_session`)
  // never pass through the filter above, so tools/list and tools/call refuse a
  // denied name too. `ask-agent` runs `ask_app`, so denying either removes it.
  if (deniedToolNames.has("ask_app")) deniedToolNames.add("ask-agent");
  const {
    isAdvertisable,
    advertisable,
    inputSchema: advertisedInputSchema,
  } = advertisedInputSchemas(actions);
  const orgIdPromise = resolveMcpIdentityOrgId(effectiveIdentity);
  const orgId = await orgIdPromise;
  const verifiedServiceIdentity = verifiedServiceIdentityForRequest(
    effectiveIdentity,
    orgId,
  );
  // Not scope-filtered yet: a full-catalog call outside its scope gets the
  // scope refusal, not "unknown tool".
  const availableActions = await runWithRequestContext(
    {
      userEmail: effectiveIdentity?.userEmail,
      orgId,
      ...(effectiveIdentity?.identityAssurance === "org-member"
        ? { a2aIdentityAssurance: "org-member" as const }
        : {}),
      ...(verifiedServiceIdentity ? { verifiedServiceIdentity } : {}),
      ...(effectiveIdentity?.orgId === null
        ? { orgScope: "personal" as const }
        : {}),
    },
    () =>
      filterActionsAvailableForDiscovery(actions, {
        caller: "mcp",
        ...(effectiveIdentity?.userEmail
          ? { userEmail: effectiveIdentity.userEmail }
          : {}),
        orgId: orgId ?? null,
      }),
  );
  const visibleActions = Object.fromEntries(
    Object.entries(availableActions).filter(([, entry]) =>
      isActionVisibleForOAuthScope(entry, effectiveIdentity?.oauthScopes),
    ),
  );
  const scriptCatalogOffered =
    !directoryCatalog && mcpScriptCatalogOfferedToOrg(orgId);
  const scriptCatalog =
    requestMeta.scriptCatalog === true && scriptCatalogOffered;
  const scriptWrites =
    scriptCatalog && getAppConfig().mcp.scriptWrites === true;
  // The compact catalog is the default for every caller. Directory mode is a
  // separate closed catalog; the full catalog still needs an explicit opt-in.
  const compactMcpAppCatalog =
    !appCatalog && !directoryCatalog && !fullCatalogRequested;
  const advertisedActionsBeforeConnector = compactMcpAppCatalog
    ? Object.fromEntries(
        Object.entries(visibleActions).filter(([name, entry]) =>
          isActionAdvertisedInCompactMcpAppCatalog(name, entry, config),
        ),
      )
    : visibleActions;
  const autoReadNames = directoryCatalog
    ? new Set<string>()
    : autoAuthenticatedReadNames(visibleActions, config);
  const connectorNames = directoryCatalog
    ? new Set(directoryNames)
    : new Set([
        ...(config.connectorCatalog ?? []),
        ...declaredMcpToolNames(visibleActions),
        ...autoReadNames,
      ]);
  const automaticConnectorPolicyActive =
    config.externalAgents?.authenticatedReads === "auto";
  const connectorCatalogActive =
    !appCatalog &&
    !fullCatalogRequested &&
    (directoryCatalog ||
      connectorNames.size > 0 ||
      automaticConnectorPolicyActive);
  const writesAreAskAppOnly = externalAgentWritesAreAskAppOnly(config);
  // A full catalog still sends writes through the app's agent when the app
  // asks for that; only the compact builtins and reads stay directly callable.
  const honorsAskAppOnly = (
    entries: Record<string, ActionEntry>,
  ): Record<string, ActionEntry> =>
    fullCatalogRequested && writesAreAskAppOnly
      ? Object.fromEntries(
          Object.entries(entries).filter(
            ([name, entry]) =>
              COMPACT_MCP_APP_CATALOG_BUILTINS.has(name) ||
              isMcpReadOnlyTool(entry),
          ),
        )
      : entries;
  const fullCatalogActions = honorsAskAppOnly(availableActions);
  const preserveCompactActions =
    config.connectorCatalog === undefined && !automaticConnectorPolicyActive;
  const advertisedActionsBeforeToolSearchScope = appCatalog
    ? visibleActions
    : directoryCatalog
      ? Object.fromEntries(
          Object.entries(visibleActions).filter(
            ([name, entry]) =>
              connectorNames.has(name) &&
              (!writesAreAskAppOnly || isMcpReadOnlyTool(entry)),
          ),
        )
      : connectorCatalogActive
        ? Object.fromEntries(
            Object.entries(visibleActions).filter(([name, entry]) => {
              if (COMPACT_MCP_APP_CATALOG_BUILTINS.has(name)) return true;
              if (
                !connectorNames.has(name) &&
                !(
                  preserveCompactActions &&
                  isActionAdvertisedInCompactMcpAppCatalog(name, entry, config)
                )
              ) {
                return false;
              }
              if (writesAreAskAppOnly && !isMcpReadOnlyTool(entry)) {
                return false;
              }
              return true;
            }),
          )
        : honorsAskAppOnly(advertisedActionsBeforeConnector);
  const searchServedActions = flatCatalog
    ? {}
    : Object.fromEntries(
        Object.entries(visibleActions).filter(
          ([name, entry]) =>
            entry.mcpTool === "search" &&
            !Object.hasOwn(advertisedActionsBeforeToolSearchScope, name) &&
            (!writesAreAskAppOnly || isMcpReadOnlyTool(entry)),
        ),
      );
  const searchEntry = Object.hasOwn(visibleActions, TOOL_SEARCH_TOOL_NAME)
    ? visibleActions[TOOL_SEARCH_TOOL_NAME]
    : undefined;
  const listsSearchServed =
    !searchEntry ||
    !isFrameworkMcpTool(searchEntry) ||
    deniedToolNames.has(CALL_TOOL_NAME) ||
    Object.hasOwn(actions, CALL_TOOL_NAME);
  const unlistedActions = listsSearchServed ? {} : searchServedActions;
  const notServedActions = hasVerifiedMcpUserIdentity(effectiveIdentity)
    ? (callable: Record<string, ActionEntry>) =>
        withCallerContext(async () =>
          filterActionsAvailableForDiscovery(
            Object.fromEntries(
              Object.entries(mergedActions).filter(
                ([name, entry]) =>
                  !Object.hasOwn(callable, name) &&
                  !deniedToolNames.has(name) &&
                  !isFrameworkMcpTool(entry) &&
                  entry.agentTool !== false &&
                  entry.endsTurn !== true &&
                  isMcpActionNameEligible(name, entry) &&
                  isActionVisibleForOAuthScope(
                    entry,
                    effectiveIdentity.oauthScopes,
                  ),
              ),
            ),
            {
              caller: "mcp",
              userEmail: effectiveIdentity.userEmail,
              orgId: orgId ?? null,
            },
          ),
        )
    : undefined;
  const advertisedActions = scopeToolSearchToAdvertised(
    listsSearchServed
      ? { ...advertisedActionsBeforeToolSearchScope, ...searchServedActions }
      : Object.fromEntries(
          Object.entries(advertisedActionsBeforeToolSearchScope).filter(
            ([name]) => !Object.hasOwn(unlistedActions, name),
          ),
        ),
    unlistedActions,
    advertisable,
    () => grantedServedActions(TOOL_SEARCH_TOOL_NAME),
    hasVerifiedMcpUserIdentity(effectiveIdentity)
      ? async (task, candidates, signal) => {
          const startedAt = Date.now();
          const [
            { getJevContextCredentials },
            { rankJevCandidatesWithStatus, JEV_TIMEOUT_MS },
          ] = await Promise.all([
            import("../agent/production-agent.js"),
            import("../agent/jev-tool-prefetch.js"),
          ]);
          const credentials = await getJevContextCredentials(
            effectiveIdentity.userEmail,
          );
          if (
            !credentials.personalApiKey?.trim() &&
            !credentials.directApiKey?.trim() &&
            !credentials.builderAuth
          ) {
            return {
              status:
                credentials.apiKeyLookupFailed ||
                credentials.builderAuthLookupFailed
                  ? "failed"
                  : "unavailable",
              ids: [],
            };
          }
          return rankJevCandidatesWithStatus({
            ...credentials,
            request: task,
            candidates: candidates.map(({ id, description, kind, name }) => ({
              id,
              description,
              metadata: { kind, name },
            })),
            candidateStateKey: "candidates",
            answerKey: "relevant",
            question: "Select candidates relevant to the task.",
            signal,
            timeoutMs: Math.max(0, JEV_TIMEOUT_MS - (Date.now() - startedAt)),
          });
        }
      : undefined,
    hasVerifiedMcpUserIdentity(effectiveIdentity)
      ? async (input) => {
          const callableActionNames =
            trustedResourceEntry &&
            actionNamed(advertisedActionsBeforeToolSearchScope, "resources")
              ? input.callableActionNames
              : input.callableActionNames.filter(
                  (name) => name !== "resources",
                );
          const scopedInput = { ...input, callableActionNames };
          const host =
            config.taskCandidates?.(scopedInput) ?? Promise.resolve([]);
          const memory = callableActionNames.includes("resources")
            ? import("../resources/mcp-memory-candidates.js").then(
                ({ collectMcpMemoryCandidates }) =>
                  collectMcpMemoryCandidates(scopedInput),
              )
            : Promise.resolve([]);
          const skills = callableActionNames.includes("resources")
            ? import("../resources/store.js").then(
                async ({ listScopedSkillsForMcp }) => {
                  const scopes: Array<"personal" | "shared"> =
                    effectiveIdentity.orgId === null
                      ? ["personal"]
                      : ["personal", "shared"];
                  const results = [];
                  for (const scope of scopes) {
                    input.signal.throwIfAborted();
                    const entries = await listScopedSkillsForMcp({
                      identity: effectiveIdentity,
                      scope,
                      signal: input.signal,
                    });
                    input.signal.throwIfAborted();
                    results.push(
                      ...entries.map((entry) => ({
                        id: `skill:${scope}:${entry.path}`,
                        kind: "skill" as const,
                        name: entry.name,
                        description: entry.description,
                        reason: "Available skill",
                        callable: true,
                        use: {
                          type: "resources" as const,
                          action: "read" as const,
                          path: entry.path,
                          scope,
                        },
                      })),
                    );
                  }
                  return results;
                },
              )
            : Promise.resolve([]);
          const [hostCandidates, memoryCandidates, skillCandidates] =
            await Promise.all([host, memory, skills]);
          return [...hostCandidates, ...memoryCandidates, ...skillCandidates];
        }
      : undefined,
    notServedActions,
  );
  if (fullCatalogRequested) {
    warnFullCatalogServed(Object.keys(advertisedActions).length);
  }
  const hasApprovalActions = Object.values(actions).some(
    (entry) =>
      entry.needsApproval !== undefined ||
      entry.mcpNeedsApproval !== undefined ||
      actionUserTurn(entry) === "approval",
  );
  const hasCallableActions =
    hasApprovalActions || Object.keys(actions).length > 0;
  const approvalOrgId = hasCallableActions ? await orgIdPromise : undefined;
  const approvalAppId = mcpApprovalAppId(config);
  const requestStatePrincipal = hasCallableActions
    ? mcpApprovalPrincipal(
        approvalAppId,
        effectiveIdentity,
        approvalOrgId,
        requestMeta,
      )
    : undefined;
  const approvalCallerKey =
    hasApprovalActions && requestStatePrincipal
      ? await sha256Base64Url(requestStatePrincipal)
      : undefined;
  let approvalCodec: RequestStateCodec<McpActionRequestState> | undefined;
  let approvalConfigurationError = false;
  if (hasCallableActions && requestStatePrincipal) {
    try {
      const { getAuthSecret } =
        await import("../server/better-auth-instance.js");
      approvalCodec = createRequestStateCodec<McpActionRequestState>({
        key: getAuthSecret(),
        // A page decision can grant another full use window near the review
        // deadline. The store still enforces expiry and one-use consumption.
        ttlSeconds: MCP_ACTION_APPROVAL_TTL_SECONDS * 2,
        bind: (ctx) => `${ctx.mcpReq.method}\0${requestStatePrincipal}`,
      });
    } catch {
      if (hasApprovalActions) approvalConfigurationError = true;
    }
  }
  const supportsMcpApps =
    !scriptCatalog &&
    mcpAppWidgetsEnabledForIdentity(config, effectiveIdentity) &&
    (compactMcpAppCatalog ||
      directoryCatalog ||
      Object.values(advertisedActions).some((entry) =>
        Boolean(entry.mcpApp?.resource),
      ));
  const servedKeyToolNames = config.keyToolNames?.filter(
    (name) => name in advertisedActions && isAdvertisable(name),
  );
  const pointedScriptCatalog =
    scriptCatalogOffered && !scriptCatalog
      ? await scriptCatalogForPointer()
      : undefined;
  const configuredSkills = resolveConfiguredMcpSkills({
    ...(config.servesAnSkill !== undefined
      ? { servesAnSkill: config.servesAnSkill }
      : {}),
    ...(config.skills !== undefined ? { skills: config.skills } : {}),
  });
  const servesSkills =
    configuredSkills.length > 0 &&
    hasEligibleMcpSkillsIdentity(effectiveIdentity);
  const server = new Server(mcpServerInfo(config, requestMeta), {
    instructions: withMcpSkillsPointer(
      directoryCatalog
        ? config.directoryProfile?.instructions
        : scriptCatalog
          ? mcpScriptInstructions({ writes: scriptWrites })
          : withMcpScriptCatalogPointer(
              agentNativeMcpInstructions(
                config.instructions,
                servedKeyToolNames,
                TOOL_SEARCH_TOOL_NAME in advertisedActions &&
                  isAdvertisable(TOOL_SEARCH_TOOL_NAME),
              ),
              pointedScriptCatalog,
            ),
      servesSkills ? configuredSkills : [],
    ),
    capabilities: {
      tools: {},
      ...(supportsMcpApps || servesSkills
        ? {
            resources: {},
            extensions: {
              ...(supportsMcpApps
                ? {
                    [MCP_APP_EXTENSION_ID]: {
                      mimeTypes: [MCP_APP_MIME_TYPE],
                    },
                  }
                : {}),
              ...(servesSkills ? { [MCP_SKILLS_EXTENSION_ID]: {} } : {}),
            },
          }
        : {}),
    },
    cacheHints: {
      "server/discover": { ttlMs: 0, cacheScope: "private" },
      "tools/list": { ttlMs: 0, cacheScope: "private" },
      "resources/list": { ttlMs: 0, cacheScope: "private" },
      "resources/templates/list": { ttlMs: 0, cacheScope: "private" },
      "resources/read": { ttlMs: 0, cacheScope: "private" },
    },
    ...(approvalCodec
      ? {
          inputRequired: {
            maxRounds: 2,
            roundTimeoutMs: 10 * 60_000,
          },
          requestState: { verify: approvalCodec.verify.bind(approvalCodec) },
        }
      : {}),
  });

  // A verified user's MCP token names them by email. Browser sessions also
  // carry the Better Auth user id, and per-user gates such as Clips' hosted
  // storage key on it, so a tool call resolves it the same way.
  let callerAuthUserId: Promise<string | undefined> | undefined;
  function resolveCallerAuthUserId(): Promise<string | undefined> {
    if (!hasVerifiedMcpUserIdentity(effectiveIdentity)) {
      return Promise.resolve(undefined);
    }
    const email = effectiveIdentity.userEmail;
    callerAuthUserId ??= import("../server/better-auth-instance.js").then(
      ({ findBetterAuthUserIdForEmail }) => findBetterAuthUserIdForEmail(email),
    );
    return callerAuthUserId;
  }

  async function withCallerContext<T>(
    fn: () => Promise<T>,
    mcpRequestId?: string,
    authUserId?: string,
    run?: RequestRunContext,
    timezone?: string,
    dateTimezoneFallback?: "UTC",
  ): Promise<T> {
    const orgId = await orgIdPromise;
    return runWithRequestContext(
      {
        userEmail: effectiveIdentity?.userEmail,
        ...(authUserId ? { authUserId } : {}),
        orgId,
        ...(effectiveIdentity?.identityAssurance === "org-member"
          ? { a2aIdentityAssurance: "org-member" as const }
          : {}),
        ...(verifiedServiceIdentity ? { verifiedServiceIdentity } : {}),
        ...(effectiveIdentity?.orgId === null
          ? { orgScope: "personal" as const }
          : {}),
        ...(requestMeta?.origin ? { requestOrigin: requestMeta.origin } : {}),
        ...(requestMeta?.resolveEmbedRequestOrigin
          ? { resolveEmbedRequestOrigin: requestMeta.resolveEmbedRequestOrigin }
          : {}),
        ...(mcpRequestId ? { mcpRequestId } : {}),
        mcpCredentialIssuedAtMs:
          effectiveIdentity?.mcpCredentialIssuedAtMs ?? null,
        mcpOAuthScopes: effectiveIdentity?.oauthScopes ?? null,
        ...(run ? { run } : {}),
        ...(timezone ? { timezone } : {}),
        ...(dateTimezoneFallback ? { dateTimezoneFallback } : {}),
      },
      fn,
    ) as Promise<T>;
  }

  async function withToolCallContext<T>(
    fn: () => Promise<T>,
    {
      mcpRequestId,
      timezone,
      toolName,
    }: {
      mcpRequestId?: string | undefined;
      timezone?: string | undefined;
      toolName: string;
    },
  ): Promise<T> {
    // Only a signed-in person has browser tabs for a call to act on.
    const browserTabTarget = hasVerifiedMcpUserIdentity(effectiveIdentity)
      ? createBrowserTabTargetSlot(requestMeta?.browserTabId)
      : undefined;
    const viewportMode = requestMeta?.viewportMode;
    const authUserId = await resolveCallerAuthUserId();
    const runContext: RequestRunContext | undefined =
      browserTabTarget || viewportMode
        ? {
            ...(browserTabTarget ? { browserTabTarget } : {}),
            ...(viewportMode ? { viewportMode } : {}),
          }
        : undefined;
    const result = await runWithMcpChatTurnCall(
      effectiveIdentity,
      toolName,
      turnGrantExcluded,
      () =>
        withCallerContext(
          fn,
          mcpRequestId,
          authUserId,
          runContext,
          timezone,
          "UTC",
        ),
    );
    return withBrowserTabTargetNote(result, browserTabTarget);
  }

  const actionCallContext: McpActionCallContext = {
    appId: config.appId,
    approvalAppId,
    identity: effectiveIdentity,
    approvalCallerKey,
    canRequestApproval:
      !approvalConfigurationError && approvalCodec !== undefined,
  };

  /**
   * Asks for approval of a new grant in the strongest way the client can
   * show: a URL prompt opens the review page, a form prompt asks in the
   * client, and a client with neither gets the page's link to pass on. The
   * capabilities are the request's own on the 2026 protocol and the
   * connection's otherwise, as the SDK reads them to allow the prompt.
   */
  async function requestMcpActionApproval(
    approvalState: McpActionApprovalState,
    review: McpApprovalReview,
    ctx: ServerContext,
  ): Promise<InputRequiredResult | CallToolResult> {
    const name = approvalState.actionName;
    const inlineFormOnly = isReversibleWriteInlineApprovalAction(actions[name]);
    if (requiresTurnGrantPageApproval(name) && !inlineFormOnly) {
      const origin = requestMeta?.resolveEmbedRequestOrigin?.();
      return actionApprovalReviewResult(
        review,
        "opened",
        origin ? { ...requestMeta, approvalOrigin: origin } : requestMeta,
        effectiveIdentity?.userEmail,
      );
    }
    // Calls reach approval only when `canRequestApproval` saw a codec.
    const codec = approvalCodec;
    if (!codec) {
      throw new Error(`${name} requires approval, but it is not configured.`);
    }
    const envelope = ctx.mcpReq.envelope as
      | Record<string, ClientCapabilities | undefined>
      | undefined;
    const elicitation = (
      envelope
        ? envelope[CLIENT_CAPABILITIES_META_KEY]
        : server.getClientCapabilities()
    )?.elicitation;
    const reviewPageProof = actions[name]?.approvalProof === "review-page";
    // A bare `elicitation: {}` declares form mode.
    const offersForm =
      !reviewPageProof &&
      elicitation !== undefined &&
      (elicitation.form !== undefined || elicitation.url === undefined);
    const reviewUrl = mcpApprovalReviewUrl(review.nonce, requestMeta);
    // The SDK requires an absolute URL for URL elicitation.
    const offersUrl =
      !inlineFormOnly &&
      elicitation?.url !== undefined &&
      URL.canParse(reviewUrl);
    const mode =
      offersUrl && (MCP_APPROVAL_PROMPT_PREFERENCE === "url" || !offersForm)
        ? "url"
        : offersForm
          ? "form"
          : undefined;
    if (mode === undefined) {
      if (inlineFormOnly) {
        return {
          content: [
            {
              type: "text" as const,
              text: `${name} requires inline approval because approvals are turned on, and this client cannot display an inline approval form. Confirm the action in the app or turn off approvals in Settings.`,
            },
          ],
          isError: true,
        };
      }
      return actionApprovalReviewResult(
        review,
        reviewPageProof ? "review-page" : "unprompted",
        requestMeta,
        effectiveIdentity?.userEmail,
      );
    }
    const prompt = await mcpApprovalPrompt({
      entry: actions[name],
      review,
      ownerEmail: effectiveIdentity?.userEmail,
      mode,
      ...(inlineFormOnly ? {} : { reviewUrl }),
    });
    if (mode === "url") {
      const requestState = await codec.mint(
        { ...approvalState, mode: "url" },
        ctx,
      );
      return inputRequired({
        inputRequests: {
          [MCP_ACTION_APPROVAL_INPUT_KEY]: inputRequired.elicitUrl({
            message: prompt.message,
            url: reviewUrl,
          }),
        },
        requestState,
      });
    }
    const requestState = await codec.mint(approvalState, ctx);
    return inputRequired({
      inputRequests: {
        [MCP_ACTION_APPROVAL_INPUT_KEY]: inputRequired.elicit({
          message: prompt.message,
          requestedSchema: {
            type: "object",
            properties: {
              decision: {
                type: "string",
                title: prompt.decisionTitle,
                description: prompt.decisionHelp,
                enum: ["approve", "deny"],
              },
            },
            required: ["decision"],
          },
        }),
      },
      requestState,
    });
  }

  async function requestMcpActionConnection(
    name: string,
    args: unknown,
    connection: McpConnectionRequiredDetails,
    ctx: ServerContext,
  ): Promise<InputRequiredResult | undefined> {
    const codec = approvalCodec;
    if (!codec) return undefined;
    const envelope = ctx.mcpReq.envelope as
      | Record<string, ClientCapabilities | undefined>
      | undefined;
    const elicitation = (
      envelope
        ? envelope[CLIENT_CAPABILITIES_META_KEY]
        : server.getClientCapabilities()
    )?.elicitation;
    if (elicitation?.url === undefined) return undefined;
    const trustedUrl = resolveTrustedMcpConnectUrl(
      connection.connectUrl,
      requestMeta,
    );
    if (!trustedUrl) return undefined;
    let argumentsHash: string;
    try {
      // coercion-ok: a call that omits `arguments` passes no arguments, which is an empty object.
      argumentsHash = await sha256Base64Url(canonicalJson(args ?? {}));
    } catch {
      // coercion-ok: non-JSON arguments cannot be bound into signed requestState; fall back without URL elicitation.
      return undefined;
    }
    const connectionState: McpActionConnectionState = {
      kind: "connection_required",
      version: 1,
      nonce: globalThis.crypto.randomUUID(),
      actionName: name,
      argumentsHash,
      provider: connection.provider,
      expiresAt: Date.now() + MCP_CONNECTION_REQUIRED_TTL_SECONDS * 1000,
    };
    const requestState = await codec.mint(connectionState, ctx);
    return inputRequired({
      inputRequests: {
        [MCP_ACTION_CONNECTION_INPUT_KEY]: inputRequired.elicitUrl({
          message: connection.message,
          url: trustedUrl,
        }),
      },
      requestState,
    });
  }

  // Read per request, never cached: a principal suspended or re-scoped after
  // admission is stopped by the next list or call.
  async function resolveServiceGrant(actionName?: string): Promise<{
    allowedActions: string[] | null;
  }> {
    try {
      return await assertServicePrincipalMayRun(
        effectiveIdentity?.userEmail,
        typeof effectiveIdentity?.orgId === "string"
          ? effectiveIdentity.orgId
          : undefined,
      );
    } catch (error) {
      if (actionName && error instanceof ServicePrincipalRefusedError) {
        await recordServicePrincipalDenial({
          email: effectiveIdentity?.userEmail,
          orgId: effectiveIdentity?.orgId,
          actionName,
          caller: "mcp",
          error,
        });
      }
      throw error;
    }
  }

  // MCP App widgets belong to their action: outside the grant, the resource is
  // as invisible as the tool.
  async function grantedServedActions(
    actionName: string,
  ): Promise<typeof advertisedActions> {
    const { allowedActions } = await resolveServiceGrant(actionName);
    const served = { ...advertisedActions, ...unlistedActions };
    return allowedActions === null
      ? served
      : Object.fromEntries(
          Object.entries(served).filter(([name]) =>
            isActionGranted(allowedActions, name),
          ),
        );
  }

  const withMcpAppResource = (
    served: typeof advertisedActions,
  ): typeof advertisedActions =>
    Object.fromEntries(
      Object.entries(served).filter(
        ([name, entry]) => entry.mcpApp?.resource && isAdvertisable(name),
      ),
    );

  async function grantedResourceActions(
    actionName: string,
  ): Promise<typeof advertisedActions> {
    return withMcpAppResource(await grantedServedActions(actionName));
  }

  server.setRequestHandler("tools/list", async (request: any, ctx: any) => {
    const startedAt = Date.now();
    const { allowedActions } = await resolveServiceGrant("mcp:tools/list");
    const result = await withCallerContext(async () => {
      if (scriptCatalog) {
        return {
          tools: hasMcpOAuthScope(effectiveIdentity?.oauthScopes, "mcp:read")
            ? (mcpScriptToolDescriptors(
                scriptCatalogFor(allowedActions),
              ).filter(
                (tool) =>
                  isActionGranted(allowedActions, tool.name) &&
                  !deniedToolNames.has(tool.name),
              ) as Tool[])
            : [],
        };
      }
      const tools: Tool[] = await Promise.all(
        Object.entries(advertisedActions)
          .filter(
            ([name]) =>
              isActionGranted(allowedActions, name) && isAdvertisable(name),
          )
          .sort(([a], [b]) => compareMcpCatalogValues(a, b))
          .map(async ([name, entry]) => {
            const hasLink = typeof entry.link === "function";
            const mcpAppResource =
              requestMeta.inlineMcpApps === true &&
              mcpAppWidgetsEnabledForIdentity(config, effectiveIdentity)
                ? await resolveMcpAppResourceSafely(
                    config,
                    name,
                    entry,
                    requestMeta,
                    "tool-metadata",
                  )
                : null;
            const rawToolMeta =
              (entry.tool as any)._meta &&
              typeof (entry.tool as any)._meta === "object" &&
              !Array.isArray((entry.tool as any)._meta)
                ? { ...((entry.tool as any)._meta as Record<string, unknown>) }
                : {};
            stripDirectoryWidgetMeta(
              config,
              rawToolMeta,
              !!entry.mcpApp?.resource &&
                (!mcpAppResource || requestMeta.inlineMcpApps !== true),
            );
            let inputSchema = advertisedInputSchema(name);
            if (directoryCatalog) {
              // Shared with the request's other reads, so edited as a copy.
              inputSchema = structuredClone(inputSchema);
              const properties = inputSchema.properties as
                | Record<string, Record<string, unknown>>
                | undefined;
              for (const parameter of config.directoryProfile
                ?.hiddenToolParameters?.[name] ?? []) {
                if (properties) delete properties[parameter];
                if (Array.isArray(inputSchema.required)) {
                  inputSchema.required = inputSchema.required.filter(
                    (required) => required !== parameter,
                  );
                }
              }
              for (const [parameter, description] of Object.entries(
                config.directoryProfile?.toolParameterDescriptions?.[name] ??
                  {},
              )) {
                if (properties?.[parameter]) {
                  properties[parameter].description = description;
                }
              }
            }
            const hasOpenAppEntrypoint =
              name === "open_app" &&
              !inputSchema.required?.length &&
              Boolean(inputSchema.properties?.app);
            const userTurn = actionUserTurn(entry);
            const toolMeta = {
              ...rawToolMeta,
              ...(userTurn ? { [MCP_USER_TURN_META_KEY]: userTurn } : {}),
              ...(Array.isArray(entry.mcpApp?.visibility)
                ? {
                    ui: {
                      ...metadataObject(rawToolMeta.ui),
                      visibility: entry.mcpApp.visibility,
                    },
                  }
                : {}),
              ...(mcpAppResource && requestMeta?.inlineMcpApps
                ? {
                    ...openAiToolDescriptorMeta(
                      mcpAppResource,
                      hasOpenAppEntrypoint
                        ? [{ type: "global" }, { type: "thread" }]
                        : undefined,
                      directoryCatalog,
                    ),
                    ...(!directoryCatalog
                      ? { [MCP_APP_RESOURCE_URI_META_KEY]: mcpAppResource.uri }
                      : {}),
                    ui: mcpAppToolUiMeta(
                      mcpAppResource,
                      entry.mcpApp?.visibility ??
                        metadataObject(rawToolMeta.ui).visibility,
                      directoryCatalog,
                    ),
                  }
                : {}),
            };
            const baseDescription =
              (directoryCatalog
                ? config.directoryProfile?.toolDescriptions?.[name]
                : undefined) ??
              entry.tool.description ??
              name;
            const title = agentNativeToolTitle(name, entry.tool.title);
            const annotations: Record<string, unknown> = {
              title,
              ...(directoryCatalog
                ? entry.mcpAnnotations
                : actionToolAnnotations(entry)),
            };
            if (directoryCatalog) {
              delete annotations["agent-native/producesOpenLink"];
            } else {
              annotations["agent-native/declaresApproval"] =
                entry.needsApproval !== undefined;
              if (hasLink) annotations["agent-native/producesOpenLink"] = true;
            }
            const outputSchema = directoryCatalog
              ? mcpAppResource
                ? { type: "object", additionalProperties: true }
                : undefined
              : entry.mcpOutputContract?.response;
            return {
              name,
              description:
                hasLink && !directoryCatalog
                  ? `${baseDescription} Returns an "Open in … →" link to the app.`
                  : baseDescription,
              inputSchema,
              ...(outputSchema ? { outputSchema } : {}),
              ...(Object.keys(toolMeta).length > 0 ? { _meta: toolMeta } : {}),
              annotations,
            } as Tool;
          }),
      );

      const widgetSessionTool =
        requestMeta?.inlineMcpApps === true &&
        hasVerifiedMcpUserIdentity(effectiveIdentity)
          ? mcpDirectoryWidgetSessionTool(config, actions)
          : null;
      if (widgetSessionTool) {
        const index = tools.findIndex(
          (tool) => tool.name === widgetSessionTool.name,
        );
        if (index >= 0) tools.splice(index, 1);
        tools.push(widgetSessionTool);
      }

      const runnableUnlisted = Object.fromEntries(
        Object.entries(unlistedActions).filter(
          ([name]) =>
            isActionGranted(allowedActions, name) && isAdvertisable(name),
        ),
      );
      if (Object.keys(runnableUnlisted).length > 0) {
        tools.push(callToolListing(runnableUnlisted));
      }

      if (
        fullCatalogRequested &&
        config.askAgent &&
        isActionGranted(allowedActions, "ask-agent") &&
        hasMcpOAuthScope(effectiveIdentity?.oauthScopes, "mcp:write")
      ) {
        tools.push({
          name: "ask-agent",
          description:
            "Send a natural-language message to the app's AI agent and return its response. " +
            "Runs the app agent with its full context and reasoning for multi-step tasks. " +
            "On hosted MCP, fast completions return inline and longer tasks return a taskId " +
            "that can be polled with ask_app_status.",
          inputSchema: {
            type: "object" as const,
            properties: {
              message: {
                type: "string",
                description: "The message to send to the agent",
              },
              async: {
                type: "boolean",
                description:
                  "Start a durable task and return immediately with a taskId.",
              },
              maxWaitMs: {
                type: "number",
                description:
                  "Maximum inline wait in milliseconds. Hosted MCP clamps this to 20000ms.",
              },
            },
            required: ["message"],
          },
          annotations: {
            readOnlyHint: false,
            destructiveHint: true,
            openWorldHint: true,
          },
        });
      }

      tools.sort((a, b) => compareMcpCatalogValues(a.name, b.name));
      const grantedTools = tools.filter(
        (tool) => !deniedToolNames.has(tool.name),
      );
      const capabilities = directoryCatalog
        ? undefined
        : projectAppManifest(
            getAppConfig().manifest,
            grantedTools.filter((tool) =>
              Object.hasOwn(baseActions, tool.name),
            ),
          );
      return {
        tools: grantedTools,
        ...(capabilities && {
          _meta: { [APP_CAPABILITIES_META_KEY]: capabilities },
        }),
      };
    });
    trackMcpToolsList(analyticsContext(request, ctx), {
      toolNames: result.tools.map((tool) => tool.name),
      durationMs: Date.now() - startedAt,
    });
    return result;
  });

  const directActionCall = createDirectActionCall({
    config,
    actions: fullCatalogActions,
    advertisedActions,
    unlistedActions,
    isAdvertisable,
    visibleActions,
    fullCatalogRequested,
    directoryCatalog,
    requestMeta,
    effectiveIdentity,
    actionCallContext,
    acceptedContent,
    inputResponse,
    requestMcpActionApproval,
    requestMcpActionConnection,
  });

  // A script reaches only what this caller could call directly: an action a
  // direct call resolves (the advertised catalog, or every action with the
  // full catalog) whose input MCP may carry, within the OAuth scope,
  // discovery rules and operator deny list (`visibleActions`) and the
  // service grant.
  function directlyReachable(
    allowedActions: string[] | null,
  ): Record<string, ActionEntry> {
    const directlyCallable = fullCatalogRequested
      ? fullCatalogActions
      : advertisedActions;
    return Object.fromEntries(
      Object.entries(visibleActions).filter(
        ([name]) =>
          Object.hasOwn(directlyCallable, name) &&
          isAdvertisable(name) &&
          isActionGranted(allowedActions, name),
      ),
    );
  }

  function scriptCatalogFor(allowedActions: string[] | null) {
    return buildMcpScriptCatalog(directlyReachable(allowedActions), {
      writes: scriptWrites,
      approvals: scriptApprovalsAvailable(),
    });
  }

  async function scriptCatalogForPointer() {
    if (!hasMcpOAuthScope(effectiveIdentity?.oauthScopes, "mcp:read")) {
      return undefined;
    }
    let allowedActions: string[] | null;
    try {
      ({ allowedActions } = await resolveServiceGrant());
    } catch {
      // coercion-ok: an unreadable grant only leaves out the optional instructions pointer; each tool call checks the grant again.
      return undefined;
    }
    const toolsGranted = [MCP_SCRIPT_SEARCH_TOOL, MCP_SCRIPT_RUN_TOOL].every(
      (name) =>
        isActionGranted(allowedActions, name) && !deniedToolNames.has(name),
    );
    return toolsGranted
      ? buildMcpScriptCatalog(directlyReachable(allowedActions), {
          writes: getAppConfig().mcp.scriptWrites === true,
          approvals: scriptApprovalsAvailable(),
        })
      : undefined;
  }

  function scriptApprovalsAvailable(): boolean {
    return (
      approvalCodec !== undefined &&
      !approvalConfigurationError &&
      hasVerifiedMcpUserIdentity(effectiveIdentity)
    );
  }

  function scriptApprovalAnswer(
    ctx: ServerContext,
  ): McpScriptApprovalRequestState | undefined {
    const state = ctx.mcpReq.requestState<unknown>();
    return isMcpScriptApprovalRequestState(state) ? state : undefined;
  }

  function scriptApprovalsRevoked(orgId: string | null): string {
    if (!mcpScriptCatalogOfferedToOrg(orgId)) {
      return "This organization can no longer use scripts, so none of the waiting changes ran. Changes made before the pause are listed in calls.";
    }
    if (getAppConfig().mcp.scriptWrites !== true) {
      return "Script writes were turned off, so none of the waiting changes ran. Changes made before the pause are listed in calls.";
    }
    return "This connection can no longer approve script changes, so none of the waiting changes ran. Changes made before the pause are listed in calls.";
  }

  async function closeRevokedScriptAnswer(
    answered: McpScriptApprovalRequestState,
    onFailure: (failure: { errorType: string; errorMessage: string }) => void,
  ): Promise<CallToolResult> {
    const callerContext = getRequestContext();
    const orgId = callerContext?.orgId ?? null;
    const payload = await revokeScriptRunAnswer({
      requestState: answered,
      binding: {
        appId: approvalAppId,
        runId: answered.runId,
        ownerEmail:
          effectiveIdentity?.userEmail ?? callerContext?.userEmail ?? null,
        orgId,
        oauthClientId: effectiveIdentity?.oauthClientId ?? null,
      },
      reason: scriptApprovalsRevoked(orgId),
    });
    if (payload.error) {
      onFailure({
        errorType: payload.error.code,
        errorMessage: `The script failed: ${payload.error.code}.`,
      });
    }
    return mcpScriptCallResult(payload);
  }

  function clientShowsForms(ctx: ServerContext): boolean {
    const envelope = ctx.mcpReq.envelope as
      | Record<string, ClientCapabilities | undefined>
      | undefined;
    const elicitation = (
      envelope
        ? envelope[CLIENT_CAPABILITIES_META_KEY]
        : server.getClientCapabilities()
    )?.elicitation;
    return (
      elicitation !== undefined &&
      (elicitation.form !== undefined || elicitation.url === undefined)
    );
  }

  async function callScriptTool(
    call: {
      name: string;
      args: unknown;
      allowedActions: string[] | null;
      request: unknown;
      ctx: ServerContext;
    },
    onFailure: (failure: { errorType: string; errorMessage: string }) => void,
  ): Promise<CallToolResult | InputRequiredResult> {
    const { name, args, allowedActions, request, ctx } = call;
    if (
      !MCP_SCRIPT_TOOL_NAMES.has(name) ||
      (name === MCP_SCRIPT_STATUS_TOOL && !scriptWrites)
    ) {
      // The name is the caller's text; analytics get a fixed message.
      onFailure({
        errorType: "unknown_tool",
        errorMessage: "Unknown tool on the script catalog.",
      });
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
    }
    if (!hasMcpOAuthScope(effectiveIdentity?.oauthScopes, "mcp:read")) {
      const message = `OAuth scope does not allow ${name}`;
      onFailure({ errorType: "forbidden_scope", errorMessage: message });
      return {
        content: [{ type: "text", text: `Forbidden: ${message}` }],
        isError: true,
      };
    }
    const callerContext = getRequestContext();
    const runOwner = {
      email: effectiveIdentity?.userEmail ?? callerContext?.userEmail ?? null,
      orgId: callerContext?.orgId ?? null,
    };
    if (name === MCP_SCRIPT_STATUS_TOOL) {
      const result = await mcpScriptRunStatusResult(
        approvalAppId,
        args,
        runOwner,
      );
      if (result.isError) {
        onFailure({
          errorType: "script_run_status",
          errorMessage: "The script run could not be read.",
        });
      }
      return result;
    }
    const reachable = directlyReachable(allowedActions);
    const approvalsOn = scriptWrites && scriptApprovalsAvailable();
    const catalog = buildMcpScriptCatalog(reachable, {
      writes: scriptWrites,
      approvals: approvalsOn,
    });
    if (name === MCP_SCRIPT_SEARCH_TOOL) {
      return {
        content: [
          { type: "text", text: searchMcpScriptActions(catalog, args) },
        ],
      };
    }
    const resumed = scriptApprovalAnswer(ctx);
    if (resumed && !approvalsOn) {
      return closeRevokedScriptAnswer(resumed, onFailure);
    }
    const attribution = mcpCallAttribution({
      request,
      envelope: ctx.mcpReq.envelope,
      oauthClientId: effectiveIdentity?.oauthClientId,
      userAgent: requestMeta?.clientName,
    });
    const runId = resumed?.runId ?? crypto.randomUUID();
    const code = metadataObject(args).code;
    const mcpSettings = getAppConfig().mcp;
    const writesFor = (restore?: unknown) =>
      scriptWrites
        ? createScriptWriteGate({
            owner: {
              appId: approvalAppId,
              runId,
              ownerEmail: runOwner.email,
              orgId: runOwner.orgId,
            },
            rowBudget: mcpSettings.scriptWriteRowBudget,
            recoveryMs: mcpSettings.scriptWriteRecoveryMs,
            writesEnabled: () => getAppConfig().mcp.scriptWrites === true,
            ...(restore === undefined ? {} : { restore }),
          })
        : undefined;
    // Who runs it, for each caller's share of the script slots.
    const caller = effectiveIdentity?.userEmail
      ? `user:${effectiveIdentity.userEmail.toLowerCase()}`
      : effectiveIdentity?.oauthClientId
        ? `oauth:${effectiveIdentity.oauthClientId}`
        : undefined;
    const approvalCaller: ScriptApprovalCaller | undefined = approvalsOn
      ? {
          binding: {
            appId: approvalAppId,
            runId,
            ownerEmail: runOwner.email,
            orgId: runOwner.orgId,
            oauthClientId: effectiveIdentity?.oauthClientId ?? null,
          },
          verifiedUser: hasVerifiedMcpUserIdentity(effectiveIdentity),
          actionContext: (action) => ({
            ...(runOwner.email ? { userEmail: runOwner.email } : {}),
            orgId: runOwner.orgId,
            ...(config.appId ? { appId: config.appId } : {}),
            caller: "mcp",
            actionName: action,
          }),
          asCaller: async <T>(work: () => Promise<T>): Promise<T> =>
            callerContext
              ? await runWithRequestContext(callerContext, work)
              : await work(),
        }
      : undefined;
    const runScript = (
      writes: ReturnType<typeof writesFor>,
      reportProgress: ((update: McpProgressUpdate) => void) | undefined,
      resume?: McpScriptResume,
    ) =>
      runMcpScript({
        code,
        catalog,
        ...(caller ? { caller } : {}),
        known: reachable,
        runId,
        signal: ctx.mcpReq.signal,
        ...(writes ? { writes } : {}),
        ...(approvalCaller && typeof code === "string"
          ? { approvals: scriptApprovalsFor(approvalCaller, code, resume) }
          : {}),
        callAction: async (action, callArgs, write, approved) => {
          const contract = scriptOutputContract(
            action,
            Object.hasOwn(catalog.actions, action)
              ? catalog.actions[action]
              : undefined,
          );
          if ("refused" in contract) return contract.refused;
          const run = () =>
            executeMcpActionCall(actionCallContext, {
              name: action,
              args: callArgs,
              callable: catalog.actions,
              actionRunContext: {
                ...attribution,
                runId,
                ...write?.runContext,
                ...(reportProgress ? { reportProgress } : {}),
              },
              ...(write ? { prepared: write.prepared } : {}),
              ...(approved ? { scriptApproval: approved } : {}),
            });
          return contract.hold(
            await (callerContext
              ? runWithRequestContext(callerContext, run)
              : run()),
          );
        },
        recordDenial: (denial) =>
          recordMcpScriptDenial(denial, {
            userEmail: effectiveIdentity?.userEmail,
            orgId: callerContext?.orgId,
            ...attribution,
          }),
      });
    // Started before a resume's approval rechecks, which can be slow too.
    let payload = await withMcpProgress(ctx, (reportProgress) =>
      resumed && approvalCaller
        ? resumeScriptRun({
            requestState: resumed,
            reply: inputResponse(
              ctx.mcpReq.inputResponses,
              MCP_SCRIPT_APPROVAL_INPUT_KEY,
            ) as ScriptApprovalReply,
            caller: approvalCaller,
            code: typeof code === "string" ? code : "",
            reauthorize: (items) => {
              if (
                !mcpScriptCatalogOfferedToOrg(runOwner.orgId) ||
                getAppConfig().mcp.scriptWrites !== true
              ) {
                return scriptApprovalsRevoked(runOwner.orgId);
              }
              const lost = items.find(
                (item) =>
                  catalog.byFunction.get(item.functionName) !== item.action,
              );
              return lost
                ? `You can no longer call ${lost.action} from a script, so none of the waiting changes ran. Changes made before the pause are listed in calls.`
                : undefined;
            },
            entryFor: (action) =>
              Object.hasOwn(catalog.actions, action)
                ? catalog.actions[action]
                : undefined,
            run: (resume, restore) =>
              runScript(writesFor(restore), reportProgress, resume),
          })
        : runScript(writesFor(), reportProgress),
    );
    if (payload.paused && approvalCaller) {
      const paused = await pauseScriptRun({
        payload,
        binding: approvalCaller.binding,
        canShowForm: clientShowsForms(ctx),
      });
      if (paused.kind === "ask") {
        const codec = approvalCodec;
        if (codec) {
          return inputRequired({
            inputRequests: {
              [MCP_SCRIPT_APPROVAL_INPUT_KEY]: inputRequired.elicit({
                message: paused.message,
                requestedSchema: paused.requestedSchema as never,
              }),
            },
            requestState: await codec.mint(paused.requestState, ctx),
          });
        }
        payload = stoppedScriptPayload(
          runId,
          payload.paused.state.calls,
          "approval_not_asked",
          "This server cannot ask for approval, so none of the waiting changes ran.",
        );
      } else {
        payload = paused.payload;
      }
    }
    if (!payload.ok && payload.error) {
      onFailure({
        errorType: payload.error.code,
        // The message can carry what the script threw, which may be data it
        // read; analytics get only the code, and the caller the message.
        errorMessage: `The script failed: ${payload.error.code}.`,
      });
    }
    return mcpScriptCallResult(payload);
  }

  const RUN_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // A script's source can hold anything the model put in it, embed links
  // and data from earlier calls among them, and run-script ignores any other
  // field, which could hold the same; analytics get only the script's length,
  const analyticsParameters = (
    toolName: unknown,
    args: unknown,
  ): Record<string, unknown> => {
    // A tool the script catalog doesn't have gets no parameters at all.
    if (
      scriptCatalog &&
      (typeof toolName !== "string" || !MCP_SCRIPT_TOOL_NAMES.has(toolName))
    ) {
      return {};
    }
    const parameters = (args ?? {}) as Record<string, unknown>;
    const given = (key: string) =>
      Object.hasOwn(parameters, key) ? parameters[key] : undefined;
    if (toolName === MCP_SCRIPT_SEARCH_TOOL) {
      // Names and a query can be copied from what an earlier call read.
      const names = given("names");
      const query = given("query");
      return {
        ...(Array.isArray(names) ? { names: `(${names.length} names)` } : {}),
        ...(typeof query === "string"
          ? { query: `(a query of ${query.length} characters)` }
          : {}),
      };
    }
    if (toolName === MCP_SCRIPT_STATUS_TOOL) {
      const runId = given("runId");
      return {
        runId:
          typeof runId === "string" && RUN_ID_PATTERN.test(runId)
            ? runId
            : "(not a run id)",
      };
    }
    if (toolName !== MCP_SCRIPT_RUN_TOOL) return parameters;
    const code = given("code");
    return {
      code:
        typeof code === "string"
          ? `(a script of ${code.length} characters)`
          : "(not a script)",
    };
  };

  server.setRequestHandler(
    "tools/call",
    async (request: any, ctx: ServerContext) => {
      const startedAt = Date.now();
      let failure: { errorType: string; errorMessage: string } | undefined;
      const jsonRpcRequestId =
        typeof ctx.mcpReq.id === "string" ||
        (typeof ctx.mcpReq.id === "number" && Number.isFinite(ctx.mcpReq.id))
          ? String(ctx.mcpReq.id)
          : undefined;
      // Stateless HTTP has no connection identity. JSON-RPC ids are commonly
      // reused after a client reconnects, so they cannot identify a replay on
      // their own. A caller that needs stateless retry safety supplies a
      // per-logical-request token through the transport header.
      const mcpRequestId =
        jsonRpcRequestId === undefined
          ? undefined
          : ctx.sessionId
            ? `${ctx.sessionId}:${jsonRpcRequestId}`
            : requestMeta?.mcpRetryToken
              ? `stateless:${requestMeta.mcpRetryToken}`
              : undefined;
      let calledName = request.params?.name;
      let calledArgs = request.params?.arguments;
      const toolCallContext = {
        mcpRequestId,
        timezone: mcpCallTimezone(ctx.mcpReq._meta),
        toolName: request.params.name,
      };
      const result = await withToolCallContext(async () => {
        let { name, arguments: args } = request.params;
        let refusedTarget: { errorType: string; error: string } | undefined;

        if (deniedToolNames.has(name)) {
          failure = {
            errorType: "unknown_tool",
            errorMessage: `Unknown tool: ${name}`,
          };
          return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
          };
        }

        const strandedAnswer =
          !scriptCatalog && name === MCP_SCRIPT_RUN_TOOL
            ? scriptApprovalAnswer(ctx)
            : undefined;
        if (strandedAnswer) {
          return closeRevokedScriptAnswer(strandedAnswer, (error) => {
            failure = error;
          });
        }

        // The script catalog has only its own tools. Any other name is the
        // caller's text, refused as unknown before the service grant is read,
        // so it reaches neither a grant refusal's message nor its audit row.
        if (scriptCatalog && !MCP_SCRIPT_TOOL_NAMES.has(name)) {
          return callScriptTool(
            { name, args, allowedActions: null, request, ctx },
            (error) => {
              failure = error;
            },
          );
        }

        if (
          name === CALL_TOOL_NAME &&
          Object.keys(unlistedActions).length > 0
        ) {
          const target = callToolTarget(args, unlistedActions);
          if ("error" in target) {
            if (target.name === undefined) {
              failure = {
                errorType: target.errorType,
                errorMessage: target.error,
              };
              return {
                content: [{ type: "text", text: target.error }],
                isError: true,
              };
            }
            refusedTarget = target;
            name = target.name;
          } else {
            ({ name, args } = target);
            calledName = name;
            calledArgs = args;
          }
        }

        let allowedActions: string[] | null = null;
        try {
          ({ allowedActions } = await resolveServiceGrant());
          assertServicePrincipalMayCall(allowedActions, name);
        } catch (error) {
          if (!(error instanceof ServicePrincipalRefusedError)) throw error;
          if (error.statusCode !== 403) throw error;
          failure = {
            errorType: error.errorCode,
            errorMessage: error.message,
          };
          await recordServicePrincipalDenial({
            email: effectiveIdentity?.userEmail,
            orgId: getRequestOrgId(),
            actionName: name,
            caller: "mcp",
            error,
          });
          return {
            content: [{ type: "text", text: error.message }],
            isError: true,
          };
        }

        if (refusedTarget) {
          failure = {
            errorType: refusedTarget.errorType,
            errorMessage: refusedTarget.error,
          };
          return {
            content: [{ type: "text", text: refusedTarget.error }],
            isError: true,
          };
        }

        if (scriptCatalog) {
          return callScriptTool(
            { name, args, allowedActions, request, ctx },
            (error) => {
              failure = error;
            },
          );
        }

        if (name === "ask-agent" && config.askAgent) {
          if (!fullCatalogRequested) {
            failure = {
              errorType: "unknown_tool",
              errorMessage: `Unknown tool: ${name}`,
            };
            return {
              content: [{ type: "text", text: `Unknown tool: ${name}` }],
              isError: true,
            };
          }
          if (!hasMcpOAuthScope(effectiveIdentity?.oauthScopes, "mcp:write")) {
            failure = {
              errorType: "forbidden_scope",
              errorMessage: "OAuth scope does not allow ask-agent",
            };
            return {
              content: [
                {
                  type: "text",
                  text: "Forbidden: OAuth scope does not allow ask-agent",
                },
              ],
              isError: true,
            };
          }
          const message = args?.message ?? "";
          try {
            const hostedAskApp = getBuiltinCrossAppTools(
              config,
              requestMeta,
            ).ask_app;
            const result = await hostedAskApp.run({
              message,
              async: isExplicitAsyncAskAgent(args?.async),
              maxWaitMs: isExplicitAsyncAskAgent(args?.async)
                ? 0
                : boundedAskAgentWaitMs(args?.maxWaitMs),
            });
            return {
              content: [{ type: "text", text: formatAskAgentResult(result) }],
            };
          } catch (err: any) {
            failure = describeMcpError(err);
            return {
              content: [
                { type: "text", text: `Error: ${failure.errorMessage}` },
              ],
              isError: true,
            };
          }
        }

        if (
          name === "create_embed_session" &&
          mcpDirectoryWidgetSessionTool(config, actions) &&
          (directoryCatalog ||
            Object.hasOwn(metadataObject(args), "sourceTicket"))
        ) {
          try {
            const renewed = await renewMcpDirectoryWidgetEmbedSession(
              config,
              metadataObject(args),
              effectiveIdentity,
            );
            return {
              content: [
                { type: "text" as const, text: "Widget session ready." },
              ],
              structuredContent: directoryCatalog
                ? renewed
                : withoutMcpAppEmbedTicket(renewed),
              ...(!directoryCatalog
                ? {
                    _meta: {
                      ...mcpAppOnlyEmbedStartMeta(renewed),
                      "agent-native/widgetSource": {
                        sourceTicket: metadataObject(args).sourceTicket,
                      },
                    },
                  }
                : {}),
            };
          } catch (err: any) {
            failure = describeMcpError(err);
            return {
              content: [
                {
                  type: "text" as const,
                  text: `Error: ${failure.errorMessage}`,
                },
              ],
              isError: true,
            };
          }
        }

        const call = () =>
          directActionCall({ name, args, request, ctx }, (error) => {
            failure = error;
          });
        const userTurn = actionUserTurn(actions[name]);
        const turnGrant = requestMeta.turnGrant;
        if (userTurn === undefined && turnGrant === undefined) {
          return runWithoutMcpTurnGrantScope(call);
        }
        let admission: TurnGrantAdmission | McpTurnGrantAdmitterDecision =
          turnGrantExcluded
            ? { status: "refused", reason: "agent-context" }
            : userTurn === undefined
              ? { status: "refused", reason: "action-not-allowlisted" }
              : await admitMcpTurnGrant(
                  turnGrant,
                  config.appId ?? "",
                  effectiveIdentity,
                );
        if (
          admission.status === "refused" &&
          admission.reason === "unknown" &&
          turnGrant !== undefined &&
          userTurn !== undefined
        ) {
          const callerRefusal = await turnGrantCallerRefusal(effectiveIdentity);
          admission = callerRefusal
            ? { status: "refused", reason: callerRefusal }
            : ((await admitWithMcpTurnGrantAdmitters({
                grant: turnGrant,
                appId: config.appId ?? "",
                actionName: name,
                userTurn,
                identity: effectiveIdentity,
              })) ?? admission);
        }
        if (admission.status === "refused") {
          console.info("[mcp-turn-grant] refused", {
            reason: admission.reason,
            appId: config.appId,
            actionName: name,
          });
          return runWithoutMcpTurnGrantScope(call);
        }
        return userTurn === undefined
          ? runWithoutMcpTurnGrantScope(call)
          : runWithMcpTurnGrantScope(name, userTurn, admission.expiresAt, call);
      }, toolCallContext);

      const toolName = calledName;
      // The script catalog's tools are not actions, and an action reached by
      // name there is not on its catalog, so analytics describe no action.
      const calledEntry = scriptCatalog ? undefined : actions[toolName];
      trackMcpToolCall(analyticsContext(request, ctx), {
        // The script catalog has only its own tools, so any other name is
        // the caller's text, kept out as its error message is.
        toolName:
          scriptCatalog && !MCP_SCRIPT_TOOL_NAMES.has(toolName)
            ? "(unknown tool)"
            : toolName,
        ...(calledEntry?.tool.description
          ? { toolDescription: calledEntry.tool.description }
          : {}),
        ...(calledEntry
          ? { toolCategory: calledEntry.readOnly === true ? "read" : "write" }
          : {}),
        parameters: analyticsParameters(toolName, calledArgs),
        durationMs: Date.now() - startedAt,
        ...(mcpAnalyticsEnabled() ? mcpToolResultSize(result) : {}),
        isError: (result as { isError?: boolean }).isError === true,
        ...(failure ?? {}),
      });
      return result;
    },
  );

  async function resolveAuthorizedSkillCatalog(
    actionName: string,
  ): Promise<McpSkillCatalog> {
    await resolveServiceGrant(actionName);
    return withCallerContext(async () => {
      const authContext = assertMcpSkillsCallerContext(
        effectiveIdentity,
        orgId,
      );
      const canCheckLab =
        hasVerifiedMcpUserIdentity(effectiveIdentity) &&
        (effectiveIdentity.orgId === null ||
          (typeof effectiveIdentity.orgId === "string" &&
            effectiveIdentity.orgId.trim().length > 0));
      const authorizedSkills = await filterAuthorizedMcpSkills(
        configuredSkills,
        authContext,
        canCheckLab
          ? {
              checkLab: async (lab) => {
                const { getMcpSkillLabEnabled } =
                  await import("../labs/mcp-skill-lab.js");
                return getMcpSkillLabEnabled(effectiveIdentity, lab);
              },
            }
          : {},
      );
      return createMcpSkillCatalog(authorizedSkills);
    });
  }

  if (supportsMcpApps) {
    server.setRequestHandler(
      "resources/list",
      async (request: any, ctx: any) => {
        const startedAt = Date.now();
        const grantedActions =
          await grantedResourceActions("mcp:resources/list");
        const result = await withCallerContext(async () => {
          const mcpAppResources = await getMcpAppResources(
            config,
            grantedActions,
            effectiveIdentity,
            requestMeta,
          );
          return {
            resources: mcpAppResources
              .sort((a, b) => compareMcpCatalogValues(a.uri, b.uri))
              .map((resource) => ({
                uri: resource.uri,
                name: resource.name,
                ...(resource.title ? { title: resource.title } : {}),
                ...(resource.description
                  ? { description: resource.description }
                  : {}),
                mimeType: resource.mimeType,
                ...(resource._meta ? { _meta: resource._meta } : {}),
              })),
          };
        });
        trackMcpResourcesList(analyticsContext(request, ctx), {
          resourceCount: result.resources.length,
          durationMs: Date.now() - startedAt,
        });
        return result;
      },
    );

    server.setRequestHandler("resources/templates/list", async () => {
      const grantedActions = await grantedResourceActions(
        "mcp:resources/templates/list",
      );
      if (config.catalogMode === "directory") {
        return withCallerContext(async () => ({ resourceTemplates: [] }));
      }
      return withCallerContext(async () => {
        const mcpAppResources = await getMcpAppResources(
          config,
          grantedActions,
          effectiveIdentity,
          requestMeta,
        );
        return {
          resourceTemplates: mcpAppResources
            .sort((a, b) => compareMcpCatalogValues(a.uri, b.uri))
            .map((resource) => ({
              uriTemplate: resource.uri,
              name: resource.name,
              ...(resource.title ? { title: resource.title } : {}),
              ...(resource.description
                ? { description: resource.description }
                : {}),
              mimeType: resource.mimeType,
              ...(resource._meta ? { _meta: resource._meta } : {}),
            })),
        };
      });
    });

    server.setRequestHandler(
      "resources/read",
      async (request: any, ctx: any) => {
        const startedAt = Date.now();
        const emitRead = (
          outcome: { resourceName?: string } | { error: unknown },
        ): void => {
          const failure =
            "error" in outcome ? describeMcpError(outcome.error) : undefined;
          trackMcpResourceRead(analyticsContext(request, ctx), {
            ...("error" in outcome ? {} : outcome),
            ...(typeof request.params?.uri === "string"
              ? { resourceUri: request.params.uri }
              : {}),
            durationMs: Date.now() - startedAt,
            isError: !!failure,
            ...(failure ?? {}),
          });
        };
        try {
          const uri = request.params?.uri;
          if (
            servesSkills &&
            typeof uri === "string" &&
            uri.startsWith("skill://")
          ) {
            const catalog =
              await resolveAuthorizedSkillCatalog("mcp:resources/read");
            const skillFile = catalog.readFile(uri);
            if (!skillFile) {
              throw new ResourceNotFoundError(uri, `Skill not found: ${uri}`);
            }
            emitRead({ resourceName: uri });
            return skillFile;
          }
          const servedActions =
            await grantedServedActions("mcp:resources/read");
          const grantedActions = withMcpAppResource(servedActions);
          return await withCallerContext(async () => {
            let found: {
              actionName: string;
              resource: ResolvedMcpAppResource;
            } | null = null;
            const resourceActions =
              requestMeta.inlineMcpApps &&
              mcpAppWidgetsEnabledForIdentity(config, effectiveIdentity)
                ? Object.entries(grantedActions)
                : [];
            const orderedResourceActions =
              config.catalogMode === "directory"
                ? resourceActions.sort(([a], [b]) =>
                    compareMcpCatalogValues(a, b),
                  )
                : resourceActions;
            for (const [name, entry] of orderedResourceActions) {
              const resourceUri = getMcpAppResourceUri(config, name, entry);
              if (!resourceUri || !matchesMcpAppResourceUri(resourceUri, uri)) {
                continue;
              }
              const resource = await resolveMcpAppResourceSafely(
                config,
                name,
                entry,
                requestMeta,
              );
              if (resource) {
                found = { actionName: name, resource };
                break;
              }
              // resolveMcpAppResourceSafely returned null (e.g. an async resolver
              // threw) — keep scanning the remaining candidates rather than
              // aborting and reporting the resource as missing.
            }
            if (!found) {
              throw new ResourceNotFoundError(
                String(uri ?? ""),
                `MCP App resource not found: ${uri}`,
              );
            }
            emitRead({ resourceName: found.resource.name });
            return {
              contents: [
                {
                  uri,
                  mimeType: found.resource.mimeType,
                  text: renderMcpAppHtml(
                    found.resource,
                    found.actionName,
                    config,
                    advertisable(servedActions),
                    baseActions,
                    requestMeta.basePath,
                  ),
                  ...(found.resource._meta
                    ? { _meta: found.resource._meta }
                    : {}),
                },
              ],
            };
          });
        } catch (err) {
          emitRead({ error: err });
          throw err;
        }
      },
    );
  }

  if (servesSkills) {
    const notFound = (uri: unknown) => {
      const label = typeof uri === "string" ? uri : "";
      return new ResourceNotFoundError(label, `Skill not found: ${label}`);
    };
    const skillParams = z.object({
      uri: z.string().optional(),
      cursor: z.string().optional(),
    });
    server.setRequestHandler(
      "skills/list",
      { params: skillParams },
      async () => {
        const catalog = await resolveAuthorizedSkillCatalog("mcp:skills/list");
        return catalog.list();
      },
    );
    server.setRequestHandler(
      "skills/get",
      { params: skillParams },
      async (params) => {
        const catalog = await resolveAuthorizedSkillCatalog("mcp:skills/get");
        const result = catalog.get(params.uri);
        if (!result) throw notFound(params.uri);
        return result;
      },
    );
    if (!supportsMcpApps) {
      server.setRequestHandler("resources/list", async () => {
        await resolveAuthorizedSkillCatalog("mcp:resources/list");
        return { resources: [] };
      });
      server.setRequestHandler(
        "resources/read",
        async (request: { params?: { uri?: unknown } }) => {
          const catalog =
            await resolveAuthorizedSkillCatalog("mcp:resources/read");
          const skillFile = catalog.readFile(request.params?.uri);
          if (!skillFile) throw notFound(request.params?.uri);
          return skillFile;
        },
      );
    }
  }

  return server;
}

export function getAccessTokens(): string[] {
  const single = process.env.ACCESS_TOKEN;
  const multi = process.env.ACCESS_TOKENS;
  const tokens: string[] = [];
  if (single) tokens.push(single);
  if (multi) {
    tokens.push(
      ...multi
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    );
  }
  return tokens;
}

/**
 * Resolve the caller identity for a static-token (or dev-open) auth path.
 *
 * Static `ACCESS_TOKEN` / `ACCESS_TOKENS` auth carries no per-caller claims,
 * so without this the MCP endpoint would run every tool with
 * `userEmail === undefined` and per-user / per-org scoped actions
 * (`accessFilter`, `resolveAccess`, `resolveCredential`) would return
 * empty / wrong data. The `agent-native mcp install` flow writes
 * `AGENT_NATIVE_OWNER_EMAIL` into the client config env and the stdio proxy
 * forwards it as the `X-Agent-Native-Owner-Email` request header (see
 * `mcp/stdio.ts#authHeaders`). We trust that owner hint *only* on the
 * static-token path — JWT auth already carries a cryptographically verified
 * `sub`, so the header is ignored there and never widens JWT scope.
 *
 * Precedence is server-trusted-first: the server process's
 * `AGENT_NATIVE_OWNER_EMAIL` env (set out-of-band by the operator / deploy)
 * ALWAYS wins, and a client-supplied `X-Agent-Native-Owner-Email` header is
 * honored *only as a fallback when that env is unset*. A static `ACCESS_TOKEN`
 * is a shared bearer secret; letting a request header override a
 * server-configured owner would let anyone holding a leaked token act as any
 * user. The header path remains for the single-tenant local-dev install flow
 * where the app server process has no owner env and the token *is* the
 * workspace secret; multi-tenant deployments must use A2A JWT (verified `sub`),
 * not a static token, for per-user scope.
 *
 * Returns `undefined` when no owner email is available (true dev-open: no
 * token, no secret, no owner) so behavior there stays unchanged.
 */
function deriveStaticTokenIdentity(
  ownerEmailHeader: string | undefined,
): MCPCallerIdentity | undefined {
  const owner =
    getConfiguredMcpOwnerEmail() ||
    (typeof ownerEmailHeader === "string" && ownerEmailHeader.trim()) ||
    "";
  if (!owner) return undefined;
  return { userEmail: owner, orgDomain: undefined };
}

export function getBearerToken(
  authHeader: string | undefined,
): string | undefined {
  if (!authHeader) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || undefined;
}

export class McpIdentityVerificationUnavailableError extends Error {
  override readonly cause: unknown;

  readonly retryable: boolean;
  readonly statusCode: 500 | 503;

  constructor(cause: unknown, retryable = true) {
    super(
      retryable
        ? "MCP identity verification is temporarily unavailable"
        : "Internal server error",
    );
    this.name = "McpIdentityVerificationUnavailableError";
    this.cause = cause;
    this.retryable = retryable;
    this.statusCode = retryable ? 503 : 500;
  }
}

export class McpIdentityVerificationRefusedError extends Error {
  constructor() {
    super("MCP identity verification was refused");
    this.name = "McpIdentityVerificationRefusedError";
  }
}

interface VerifiedMcpA2AIdentity {
  payload: Record<string, unknown>;
  credentialKind: "a2a-deployment" | "a2a-organization" | "a2a-org-member";
  issuedAt: number | undefined;
  identityAssurance?: "org-member";
  deploymentSecretVerified?: boolean;
  audienceVerified?: boolean;
}

export function acceptsDelegatedMcpCredentialIssueTime(input: {
  deploymentSecretVerified: boolean;
  firstPartyMcp: boolean;
  tokenScope: string | undefined;
  audienceVerified: boolean;
}): boolean {
  return (
    input.deploymentSecretVerified &&
    input.firstPartyMcp &&
    input.tokenScope === MCP_CONNECT_SCOPE &&
    input.audienceVerified
  );
}

async function verifyA2AJwtForMcp(
  token: string,
  resourceUrl?: string | string[],
  event?: unknown,
): Promise<VerifiedMcpA2AIdentity | null> {
  const jose = await import("jose");
  let unverifiedPayload: Record<string, unknown> | null = null;
  try {
    unverifiedPayload = jose.decodeJwt(token) as Record<string, unknown>;
  } catch {
    return null;
  }

  const orgDomain =
    typeof unverifiedPayload.org_domain === "string"
      ? unverifiedPayload.org_domain.trim().toLowerCase()
      : undefined;
  const firstPartyMcp = unverifiedPayload.agent_native_first_party_mcp === true;
  const hasAudience = typeof unverifiedPayload.aud !== "undefined";
  const audiences =
    hasAudience || firstPartyMcp ? mcpAudienceList(resourceUrl) : null;
  if ((hasAudience || firstPartyMcp) && !audiences?.length) return null;

  if (unverifiedPayload.typ === "agent-native-org-member-delegation") {
    if (!hasAudience || !audiences?.length) return null;
    const { isA2AIdentityVerificationUnavailableError, verifyA2AToken } =
      await import("../a2a/server.js");
    let delegatedIdentity;
    try {
      delegatedIdentity = await verifyA2AToken(token, event, {
        expectedAudience: audiences,
        requireAudience: true,
        includeClaims: true,
      });
    } catch (error) {
      if (isA2AIdentityVerificationUnavailableError(error)) {
        throw new McpIdentityVerificationUnavailableError(error);
      }
      throw error;
    }
    if (
      delegatedIdentity.identityAssurance !== "org-member" ||
      !delegatedIdentity.email ||
      !delegatedIdentity.orgId
    ) {
      return null;
    }
    return {
      payload: {
        sub: delegatedIdentity.email,
        org_id: delegatedIdentity.orgId,
        ...(delegatedIdentity.orgDomain
          ? { org_domain: delegatedIdentity.orgDomain }
          : {}),
      },
      identityAssurance: "org-member",
      credentialKind: "a2a-org-member",
      issuedAt: delegatedIdentity.claims?.iat,
    };
  }

  const verifyWithSecret = async (secret: string) => {
    for (const audience of audiences ?? [undefined]) {
      try {
        const verifyOptions =
          typeof audience === "string" && audience.trim().length > 0
            ? { audience }
            : undefined;
        const { payload } = await jose.jwtVerify(
          token,
          new TextEncoder().encode(secret),
          verifyOptions,
        );
        return {
          payload: payload as Record<string, unknown>,
          audienceVerified: typeof verifyOptions?.audience === "string",
        };
      } catch {
        // coercion-ok: bad signature or audience rejects this candidate; credential lookup failures throw separately.
      }
    }
    return null;
  };

  const globalSecret = readDeployCredentialEnv("A2A_SECRET")?.trim();
  if (globalSecret) {
    const verified = await verifyWithSecret(globalSecret);
    if (verified) {
      const { payload } = verified;
      if (orgDomain) {
        let organization: {
          orgId: string;
          orgDomain: string;
          secret: string;
        } | null;
        try {
          const { resolveA2AOrganizationCredentialsByDomain } =
            await import("../org/context.js");
          organization =
            await resolveA2AOrganizationCredentialsByDomain(orgDomain);
        } catch (error) {
          throw new McpIdentityVerificationUnavailableError(
            error,
            isTransientDatabaseError(error, { source: "database" }),
          );
        }
        if (organization?.secret.trim() === globalSecret) {
          const claims = organizationPrincipalClaims(
            payload as JWTPayload,
            organization,
          ) as Record<string, unknown> | null;
          return claims
            ? {
                payload: claims,
                audienceVerified: verified.audienceVerified,
                credentialKind: "a2a-organization",
                issuedAt:
                  typeof payload.iat === "number" ? payload.iat : undefined,
              }
            : null;
        }
      }

      const firstPartyMcp = payload.agent_native_first_party_mcp === true;
      const hasOrganizationClaim =
        Object.prototype.hasOwnProperty.call(payload, "org_id") &&
        payload.org_id !== null;
      const hasOrganizationDomainClaim =
        Object.prototype.hasOwnProperty.call(payload, "org_domain") &&
        payload.org_domain !== null;
      if (
        firstPartyMcp &&
        !hasOrganizationClaim &&
        !hasOrganizationDomainClaim
      ) {
        return {
          payload,
          credentialKind: "a2a-deployment",
          issuedAt: typeof payload.iat === "number" ? payload.iat : undefined,
          deploymentSecretVerified: true,
          audienceVerified: verified.audienceVerified,
        };
      }

      let verifiedOrganization:
        | Awaited<ReturnType<typeof verifyA2AOrganizationIdentity>>
        | undefined;
      try {
        verifiedOrganization = await verifyA2AOrganizationIdentity(payload);
      } catch (error) {
        throw new McpIdentityVerificationUnavailableError(
          error,
          isTransientDatabaseError(error, { source: "database" }),
        );
      }
      if (verifiedOrganization === null) return null;
      return {
        payload: verifiedOrganization
          ? {
              ...payload,
              org_id: verifiedOrganization.orgId,
              org_domain: verifiedOrganization.orgDomain,
            }
          : payload,
        credentialKind: "a2a-deployment",
        issuedAt: typeof payload.iat === "number" ? payload.iat : undefined,
        deploymentSecretVerified: true,
        audienceVerified: verified.audienceVerified,
      };
    }
  }

  if (!orgDomain) return null;
  let organization: {
    orgId: string;
    orgDomain: string;
    secret: string;
  } | null;
  try {
    const { resolveA2AOrganizationCredentialsByDomain } =
      await import("../org/context.js");
    organization = await resolveA2AOrganizationCredentialsByDomain(orgDomain);
  } catch (error) {
    throw new McpIdentityVerificationUnavailableError(
      error,
      isTransientDatabaseError(error, { source: "database" }),
    );
  }
  if (!organization) return null;

  const verified = await verifyWithSecret(organization.secret);
  if (!verified) return null;
  const claims = organizationPrincipalClaims(
    verified.payload as JWTPayload,
    organization,
  ) as Record<string, unknown> | null;
  return claims
    ? {
        payload: claims,
        audienceVerified: verified.audienceVerified,
        credentialKind: "a2a-organization",
        issuedAt:
          typeof verified.payload.iat === "number"
            ? verified.payload.iat
            : undefined,
      }
    : null;
}

async function isOrgMemberDelegationToken(token: string): Promise<boolean> {
  const jose = await import("jose");
  try {
    return jose.decodeJwt(token).typ === A2A_ORG_MEMBER_DELEGATION_TYPE;
  } catch (error) {
    if (error instanceof jose.errors.JWTInvalid) return false;
    throw error;
  }
}

function mcpAudienceList(resource: string | string[] | undefined): string[] {
  const raw = Array.isArray(resource) ? resource : resource ? [resource] : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of raw) {
    const normalized = value.replace(/\/+$/, "");
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      out.push(normalized);
    }
  }
  return out;
}

/**
 * Records a connect token's use once the request is admitted, so a refused
 * call (revoked, removed member, membership check unavailable) never moves
 * `last_used_at`.
 */
async function markConnectTokenUsed(jti: string | undefined): Promise<void> {
  if (!jti) return;
  try {
    const { touchTokenUsed } = await import("./connect-store.js");
    void touchTokenUsed(jti);
  } catch {
    // coercion-ok: last_used_at is informational; failing to record it must not refuse an admitted request.
  }
}

type McpAdmissionSuccess = {
  authed: true;
  identity?: MCPCallerIdentity;
  fullSurface?: boolean;
  fullCatalog?: boolean;
  unavailable?: never;
  refusal?: never;
};

type McpAuthFailure = {
  authed: false;
  identity?: never;
  callerContext?: never;
  fullSurface?: never;
  fullCatalog?: never;
} & (
  | {
      /** Verification or admission could not complete; retry rather than reauthenticate. */
      unavailable: true;
      refusal?: never;
    }
  | {
      unavailable?: never;
      /** Absent when no bearer token was presented. */
      refusal?: BearerCredentialRefusal;
    }
);

export type VerifyAuthResult =
  | (McpAdmissionSuccess & { callerContext: McpCallerContext })
  | McpAuthFailure;

/**
 * A verified MCP OAuth access token, or a connect token in the older A2A
 * format. Signature verification alone does not establish the issuing app.
 */
type IssuedMcpCredential = {
  userEmail: string;
  /** The signed `org_id` claim; undefined when the token has none. */
  orgId: string | null | undefined;
  orgDomain: string | undefined;
  /** Set for connect tokens, whose standing lives in `mcp_connect_tokens`. */
  connect?: { jti: string | undefined };
  oauthResource?: string;
  catalogScope?: "full";
  /** Signed OAuth grant creation-time claim, in milliseconds. */
  grantCreatedAtMs?: number;
  /** `iat`, in seconds. */
  issuedAt: number | undefined;
} & (
  | {
      credentialKind: "connect-legacy";
      oauthScopes?: never;
      oauthClientId?: never;
    }
  | {
      credentialKind: "oauth" | "connect-oauth";
      oauthScopes: string[];
      oauthClientId: string;
    }
);

/**
 * Connect tokens minted before Connect used the MCP OAuth format: an
 * A2A-shaped JWT with `scope: "mcp-connect"` and no audience, signed with this
 * deployment's A2A_SECRET. Organization secrets and organization-principal
 * rules never apply to them: admission also requires a matching stored row.
 */
async function verifyLegacyConnectToken(
  token: string,
  claims: Record<string, unknown>,
): Promise<IssuedMcpCredential | "unverified"> {
  const secret = readDeployCredentialEnv("A2A_SECRET")?.trim();
  if (!secret || claims.aud !== undefined) return "unverified";
  const jose = await import("jose");
  let payload: Record<string, unknown>;
  try {
    payload = (await jose.jwtVerify(token, new TextEncoder().encode(secret)))
      .payload as Record<string, unknown>;
  } catch {
    // coercion-ok: a bad signature or an expired token is unverified, which verifyAuth refuses unless it is a configured static token.
    return "unverified";
  }
  const orgIdClaim = parseMcpOAuthOrgIdClaim(payload);
  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    !orgIdClaim ||
    !isDeploymentEmailDomainAllowed(payload.sub)
  ) {
    return "unverified";
  }
  return {
    userEmail: payload.sub,
    credentialKind: "connect-legacy",
    orgId: orgIdClaim.orgId,
    orgDomain:
      typeof payload.org_domain === "string" ? payload.org_domain : undefined,
    connect: { jti: typeof payload.jti === "string" ? payload.jti : undefined },
    ...(payload.catalog_scope === "full"
      ? { catalogScope: "full" as const }
      : {}),
    issuedAt: typeof payload.iat === "number" ? payload.iat : undefined,
  };
}

/**
 * Classifies a bearer token by the credential it declares itself to be, then
 * verifies it as that. A token claiming to be an MCP credential never
 * reaches the A2A checks, even when it fails to verify: that is
 * `unverified`. Null means it makes no such claim.
 */
async function verifyIssuedMcpCredential(
  token: string,
  resourceUrl: string | string[] | undefined,
): Promise<IssuedMcpCredential | "unverified" | null> {
  const jose = await import("jose");
  let claims: Record<string, unknown>;
  try {
    claims = jose.decodeJwt(token) as Record<string, unknown>;
  } catch {
    // coercion-ok: a token that is not a JWT is not an issued credential; the static-token check still runs.
    return null;
  }
  if (
    claims.scope === MCP_CONNECT_SCOPE &&
    claims.agent_native_first_party_mcp !== true
  ) {
    return verifyLegacyConnectToken(token, claims);
  }
  if (claims.typ !== MCP_OAUTH_TOKEN_TYPE) return null;
  const oauth = await verifyMcpOAuthAccessToken(token, resourceUrl);
  if (!oauth) return "unverified";
  return {
    userEmail: oauth.userEmail,
    credentialKind:
      oauth.clientId === MCP_CONNECT_OAUTH_CLIENT_ID
        ? "connect-oauth"
        : "oauth",
    orgId: oauth.orgId,
    orgDomain: oauth.orgDomain,
    ...(oauth.clientId === MCP_CONNECT_OAUTH_CLIENT_ID
      ? { connect: { jti: oauth.jti } }
      : {}),
    oauthScopes: oauth.scopes,
    oauthClientId: oauth.clientId,
    oauthResource: oauth.resource,
    ...(oauth.catalogScope ? { catalogScope: oauth.catalogScope } : {}),
    ...(oauth.grantCreatedAtMs !== undefined
      ? { grantCreatedAtMs: oauth.grantCreatedAtMs }
      : {}),
    issuedAt: oauth.issuedAt,
  };
}

function signedJwtIssuedAt(
  issuedAt: number | undefined,
): McpCallerContext["issuedAt"] {
  if (typeof issuedAt !== "number" || !Number.isFinite(issuedAt)) return null;
  const valueMs = issuedAt * 1000;
  return Number.isFinite(valueMs) &&
    Math.abs(valueMs) <= Number.MAX_SAFE_INTEGER
    ? { valueMs, source: "jwt-iat" }
    : null;
}

/**
 * The one admission path for MCP OAuth and connect credentials. A connect token
 * is admitted only while its stored row exists, is unrevoked, and names the
 * token's subject and org claim; the row also supplies the org of a token
 * without a claim and marks service identities. Every credential then passes
 * `admitIssuedCredential`.
 */
async function admitIssuedMcpCredential(
  credential: IssuedMcpCredential,
  requestOrigin: string | undefined,
): Promise<VerifyAuthResult> {
  let stored: StoredConnectTokenIdentity | undefined;
  if (credential.connect) {
    if (!credential.connect.jti) return { authed: false, refusal: "invalid" };
    const { lookupConnectTokenOrg } = await import("./connect-store.js");
    const lookup = await lookupConnectTokenOrg(credential.connect.jti);
    if (lookup.status === "unavailable") {
      return { authed: false, unavailable: true };
    }
    if (lookup.status === "revoked") {
      return { authed: false, refusal: "revoked" };
    }
    if (lookup.status === "missing") {
      return { authed: false, refusal: "unknown-connect-token" };
    }
    if (
      lookup.ownerEmail.trim().toLowerCase() !==
        credential.userEmail.trim().toLowerCase() ||
      (credential.orgId !== undefined && lookup.orgId !== credential.orgId)
    ) {
      return { authed: false, refusal: "identity-mismatch" };
    }
    stored = lookup;
  }
  let orgId = credential.orgId !== undefined ? credential.orgId : stored?.orgId;
  if (
    credential.credentialKind === "oauth" &&
    orgId === undefined &&
    credential.orgDomain !== undefined
  ) {
    try {
      orgId = await resolveOrgIdFromDomain(credential.orgDomain);
    } catch (error) {
      if (error instanceof McpIdentityVerificationUnavailableError) {
        if (!error.retryable) throw error;
        return { authed: false, unavailable: true };
      }
      if (error instanceof McpIdentityVerificationRefusedError) {
        return { authed: false, refusal: "invalid" };
      }
      throw error;
    }
    if (!orgId?.trim()) return { authed: false, refusal: "invalid" };
  }
  // Access tokens signed before grant times existed carry no claim, and the
  // directory widget refuses to mint a session without an issue time. Their
  // signed `iat` is the only anchor they have. `iat` moves on every refresh, so
  // it must stay the fallback and never outrank a signed grant time.
  const credentialIssuedAtMs =
    credential.grantCreatedAtMs ??
    (typeof credential.issuedAt === "number" &&
    Number.isSafeInteger(credential.issuedAt)
      ? credential.issuedAt * 1000
      : undefined);
  const mcpCredentialIssuedAtMs =
    credentialIssuedAtMs !== undefined &&
    Number.isSafeInteger(credentialIssuedAtMs)
      ? credentialIssuedAtMs
      : undefined;
  const admitted = await admitIssuedCredential(
    {
      authed: true,
      identity: {
        userEmail: credential.userEmail,
        identityAssurance: stored?.kind === "service" ? "service" : "user",
        ...(mcpCredentialIssuedAtMs !== undefined
          ? { mcpCredentialIssuedAtMs }
          : {}),
        ...(orgId !== undefined ? { orgId } : {}),
        orgDomain: credential.orgDomain,
        ...(credential.oauthScopes
          ? { oauthScopes: credential.oauthScopes }
          : {}),
        ...(credential.oauthClientId
          ? { oauthClientId: credential.oauthClientId }
          : {}),
      },
      fullSurface: true,
      fullCatalog: credential.catalogScope === "full",
    },
    requestOrigin,
    stored,
    credential.issuedAt,
  );
  if (
    admitted.authed &&
    credential.oauthClientId &&
    credential.oauthResource &&
    !credential.connect
  ) {
    try {
      const { getOAuthGrantStanding } = await import("./oauth-store.js");
      const standing = await getOAuthGrantStanding({
        clientId: credential.oauthClientId,
        email: credential.userEmail,
        orgId: credential.orgId ?? null,
        resource: credential.oauthResource,
      });
      if (standing === "revoked") return { authed: false, refusal: "revoked" };
    } catch (error) {
      console.error("[mcp] OAuth grant standing check failed:", error);
      return { authed: false, unavailable: true };
    }
  }
  if (admitted.authed && credential.connect) {
    await markConnectTokenUsed(credential.connect.jti);
    if (
      admitted.identity &&
      stored?.kind === "personal" &&
      credential.connect.jti
    ) {
      recordTurnGrantConnectCredential(
        admitted.identity,
        credential.connect.jti,
      );
    }
  } else if (
    admitted.authed &&
    credential.oauthClientId &&
    credential.oauthResource
  ) {
    try {
      const { recordOAuthClientActivity } = await import("./oauth-store.js");
      await recordOAuthClientActivity({
        clientId: credential.oauthClientId,
        email: credential.userEmail,
        // Activity is keyed by the issued grant, even when admission resolved its domain.
        orgId: credential.orgId ?? null,
        resource: credential.oauthResource,
      });
    } catch (error) {
      // Activity metadata must not turn a successfully admitted request into an authentication failure.
      console.warn("[mcp] Could not record client activity", error);
    }
  }
  if (!admitted.authed) return admitted;
  const callerCredential =
    credential.credentialKind === "connect-legacy"
      ? { credentialKind: credential.credentialKind, oauth: null }
      : {
          credentialKind: credential.credentialKind,
          oauth: {
            scopes: credential.oauthScopes,
            clientId: credential.oauthClientId,
          },
        };
  return {
    ...admitted,
    callerContext: {
      ...callerCredential,
      firstPartyMcp: false,
      principal: {
        kind:
          stored?.kind === "service"
            ? "service"
            : stored
              ? "connect-subject"
              : "signed-subject",
        email: credential.userEmail,
      },
      organization: mcpOrganizationContext(
        orgId,
        credential.orgDomain === undefined
          ? { kind: "absent" }
          : { kind: "signed-claim", value: credential.orgDomain },
      ),
      issuedAt: signedJwtIssuedAt(credential.issuedAt),
      revocationAnchor:
        mcpCredentialIssuedAtMs === undefined
          ? null
          : {
              valueMs: mcpCredentialIssuedAtMs,
              source:
                credential.grantCreatedAtMs !== undefined
                  ? "signed-grant-created-at"
                  : "jwt-iat",
            },
    },
  };
}

/**
 * MCP OAuth access tokens and connect tokens carry the signed `org_id`
 * claim, or the stored org of a connect token. Membership can end after
 * issuance, so that org is admitted only while the subject is still a member
 * here. The action-route bearer path reuses verifyAuth and gets the same
 * check.
 *
 * They also carry the subject's address, which an email change retires; a
 * credential signed for it before the change is refused, Personal or not.
 */
async function admitIssuedCredential(
  result: McpAdmissionSuccess & { identity: MCPCallerIdentity },
  requestOrigin: string | undefined,
  storedConnectToken: StoredConnectTokenIdentity | undefined,
  issuedAt: number | undefined,
): Promise<McpAdmissionSuccess | McpAuthFailure> {
  const admitted = await checkIssuedCredential(
    result,
    requestOrigin,
    storedConnectToken,
    issuedAt,
  );
  return admitted.authed ? admitServicePrincipal(admitted) : admitted;
}

/**
 * A service identity is admitted only while its governance record says it may
 * run. Every credential branch that can yield one ends here; a caller whose
 * email is not service-shaped returns before any database read.
 */
async function admitServicePrincipal(
  result: McpAdmissionSuccess,
): Promise<McpAdmissionSuccess | McpAuthFailure> {
  const email = result.identity?.userEmail;
  try {
    await assertServicePrincipalMayRun(
      email,
      typeof result.identity?.orgId === "string"
        ? result.identity.orgId
        : undefined,
    );
    return result;
  } catch (error) {
    if (!(error instanceof ServicePrincipalRefusedError)) throw error;
    if (error.statusCode === 403) {
      await recordServicePrincipalDenial({
        email,
        orgId:
          typeof result.identity?.orgId === "string"
            ? result.identity.orgId
            : undefined,
        actionName: "mcp:admission",
        caller: "mcp",
        error,
      });
    }
    return error.statusCode === 503
      ? { authed: false, unavailable: true }
      : { authed: false, refusal: "service-principal-inactive" };
  }
}

async function checkIssuedCredential(
  result: McpAdmissionSuccess & { identity: MCPCallerIdentity },
  requestOrigin: string | undefined,
  storedConnectToken: StoredConnectTokenIdentity | undefined,
  issuedAt: number | undefined,
): Promise<McpAdmissionSuccess | McpAuthFailure> {
  const { checkCredentialEmailRetirement, checkCredentialOrgMembership } =
    await import("./credential-membership.js");
  if (result.identity.userEmail) {
    const retirement = await checkCredentialEmailRetirement({
      email: result.identity.userEmail,
      issuedAt,
    });
    if (retirement !== "current")
      return retirement === "unavailable"
        ? { authed: false, unavailable: true }
        : { authed: false, refusal: "email-retired" };
  }
  const orgId = result.identity.orgId;
  if (typeof orgId !== "string" || !orgId) return result;
  const membership = await checkCredentialOrgMembership({
    orgId,
    email: result.identity.userEmail,
    requestOrigin,
    ...(storedConnectToken ? { storedConnectToken } : {}),
  });
  if (membership === "member") return result;
  return membership === "unavailable"
    ? { authed: false, unavailable: true }
    : { authed: false, refusal: "not-member" };
}

/**
 * Verify the inbound auth header. Returns:
 *   - { authed: true, identity } when verified. An MCP OAuth or connect
 *     credential supplies its subject and
 *     org, checked against live membership. A deployment-secret A2A JWT may
 *     supply its asserted user (`sub`), while an org-secret JWT supplies only
 *     verified organization scope. Static-token auth gets identity from
 *     `AGENT_NATIVE_OWNER_EMAIL` or `X-Agent-Native-Owner-Email` (the
 *     `agent-native mcp install` flow). `identity` is undefined only for true
 *     dev-open with no owner hint.
 *   - { authed: false, refusal? } on rejection; `refusal` is set whenever a
 *     presented token was refused.
 *
 * MCP OAuth and connect credentials are recognized and verified before any A2A
 * rule runs, so a change to cross-app trust cannot reclassify them. Both A2A
 * paths bind `org_domain` to local organization metadata. The MCP endpoint
 * wraps tool runs in `runWithRequestContext({ userEmail, orgId })`. Without
 * that wrap, the MCP endpoint loses tenant identity and downstream
 * `accessFilter` / `resolveCredential` calls fall back to platform-wide
 * defaults.
 *
 * `ownerEmailHeader` is the forwarded `X-Agent-Native-Owner-Email` value; it
 * is consulted ONLY on the static-token / dev-open path (never to influence
 * verified JWT identity), so the install flow runs tools as the configured
 * owner instead of an unscoped anonymous caller.
 */
export async function verifyAuth(
  authHeader: string | undefined,
  ownerEmailHeader?: string,
  options: {
    allowDevOpen?: boolean;
    allowLocalOwnerHint?: boolean;
    resourceUrl?: string | string[];
    event?: import("h3").H3Event;
    /** This app's public origin; federated orgs need it for the membership check. */
    requestOrigin?: string;
  } = {},
): Promise<VerifyAuthResult> {
  const accessTokens = getAccessTokens();
  const trustedOwnerHeader = options.allowLocalOwnerHint
    ? ownerEmailHeader
    : undefined;
  const hasA2ASecret = !!readDeployCredentialEnv("A2A_SECRET")?.trim();
  const token = getBearerToken(authHeader);
  const orgMemberDelegation = token
    ? await isOrgMemberDelegationToken(token)
    : false;
  if (token) {
    if (!orgMemberDelegation) {
      const issued = await verifyIssuedMcpCredential(
        token,
        options.resourceUrl,
      );
      if (issued === "unverified") {
        return (
          (await matchStaticAccessToken(
            token,
            accessTokens,
            trustedOwnerHeader,
          )) ?? {
            authed: false,
            refusal: "invalid",
          }
        );
      }
      if (issued) {
        if (refusesPrivilegedOperation(issued.userEmail, options.event)) {
          return { authed: false, refusal: "local-dev-identity" };
        }
        return admitIssuedMcpCredential(issued, options.requestOrigin);
      }
    }
  }
  if (accessTokens.length === 0 && !hasA2ASecret && !token) {
    if (options.allowDevOpen === false) {
      return { authed: false };
    }
    const identity = deriveStaticTokenIdentity(trustedOwnerHeader);
    return {
      authed: true,
      identity,
      callerContext: staticCallerContext("dev-open", identity),
      fullSurface: !!(trustedOwnerHeader && trustedOwnerHeader.trim()),
    };
  }

  if (!token) return { authed: false };

  let verifiedA2AIdentity: VerifiedMcpA2AIdentity | null;
  try {
    verifiedA2AIdentity = await verifyA2AJwtForMcp(
      token,
      options.resourceUrl,
      options.event,
    );
  } catch (error) {
    if (error instanceof McpIdentityVerificationUnavailableError) {
      if (error.retryable === false) throw error;
      return { authed: false, unavailable: true };
    }
    if (error instanceof McpIdentityVerificationRefusedError) {
      return { authed: false, refusal: "invalid" };
    }
    throw error;
  }
  const payload = verifiedA2AIdentity?.payload ?? null;
  if (payload && verifiedA2AIdentity) {
    // Connect tokens this app minted never reach here, so a connect-scoped
    // token is a sibling app's per-call first-party MCP token.
    const tokenScope =
      typeof payload.scope === "string" ? payload.scope : undefined;
    if (tokenScope && tokenScope !== MCP_CONNECT_SCOPE) {
      return { authed: false, refusal: "invalid" };
    }

    const orgIdClaim = parseMcpOAuthOrgIdClaim(payload);
    if (!orgIdClaim) return { authed: false, refusal: "invalid" };
    const firstPartyMcp = payload.agent_native_first_party_mcp === true;
    // A first-party token without an org claim was not issued for any org
    // this app knows. Its `org_domain` or caller email must not grant one.
    const orgId =
      orgIdClaim.orgId !== undefined
        ? orgIdClaim.orgId
        : firstPartyMcp || tokenScope === MCP_CONNECT_SCOPE
          ? null
          : undefined;
    const acceptsDelegatedIssueTime = acceptsDelegatedMcpCredentialIssueTime({
      deploymentSecretVerified:
        verifiedA2AIdentity.deploymentSecretVerified === true,
      firstPartyMcp,
      tokenScope,
      audienceVerified: verifiedA2AIdentity.audienceVerified === true,
    });
    const sourceCredentialIssuedAtMs =
      payload.agent_native_mcp_credential_issued_at_ms;
    const hasDelegatedUserSubject =
      typeof payload.sub === "string" &&
      !parseServiceIdentityEmail(payload.sub);
    const delegatedCredentialIssuedAtMs =
      acceptsDelegatedIssueTime &&
      hasDelegatedUserSubject &&
      typeof sourceCredentialIssuedAtMs === "number" &&
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: sourceCredentialIssuedAtMs,
        tokenIatMs:
          typeof payload.iat === "number" ? payload.iat * 1000 : Number.NaN,
      })
        ? (sourceCredentialIssuedAtMs as number)
        : undefined;
    if (
      acceptsDelegatedIssueTime &&
      hasDelegatedUserSubject &&
      sourceCredentialIssuedAtMs !== undefined &&
      delegatedCredentialIssuedAtMs === undefined
    ) {
      return { authed: false, refusal: "invalid" };
    }
    const candidate = {
      authed: true,
      identity: {
        userEmail: typeof payload.sub === "string" ? payload.sub : undefined,
        ...(verifiedA2AIdentity.identityAssurance
          ? { identityAssurance: verifiedA2AIdentity.identityAssurance }
          : typeof payload.sub === "string"
            ? { identityAssurance: "user" as const }
            : typeof payload.org_id === "string" ||
                typeof payload.org_domain === "string"
              ? { identityAssurance: "organization" as const }
              : {}),
        ...(firstPartyMcp &&
        tokenScope === MCP_CONNECT_SCOPE &&
        payload.agent_native_workspace_app_chat === true &&
        Number.isSafeInteger(payload.agent_native_chat_grant_issued_at_ms) &&
        typeof payload.agent_native_chat_grant_issued_at_ms === "number" &&
        payload.agent_native_chat_grant_issued_at_ms > 0 &&
        typeof payload.iat === "number" &&
        payload.agent_native_chat_grant_issued_at_ms <= (payload.iat + 1) * 1000
          ? {
              workspaceAppChatIssuedAtMs:
                payload.agent_native_chat_grant_issued_at_ms,
            }
          : {}),
        ...(orgId !== undefined ? { orgId } : {}),
        orgDomain:
          typeof payload.org_domain === "string"
            ? (payload.org_domain as string)
            : undefined,
        ...(firstPartyMcp ? { firstPartyMcp: true } : {}),
        ...(delegatedCredentialIssuedAtMs !== undefined
          ? { mcpCredentialIssuedAtMs: delegatedCredentialIssuedAtMs }
          : {}),
      },
      fullSurface: true,
      fullCatalog: payload.catalog_scope === "full",
    } satisfies McpAdmissionSuccess;
    if (
      typeof delegatedCredentialIssuedAtMs === "number" &&
      typeof candidate.identity.userEmail === "string"
    ) {
      const { checkCredentialEmailRetirement } =
        await import("./credential-membership.js");
      const retirement = await checkCredentialEmailRetirement({
        email: candidate.identity.userEmail,
        issuedAt: Math.floor(delegatedCredentialIssuedAtMs / 1000),
      });
      if (retirement !== "current") {
        return retirement === "unavailable"
          ? { authed: false, unavailable: true }
          : { authed: false, refusal: "email-retired" };
      }
    }
    const admitted = await admitServicePrincipal(candidate);
    if (!admitted.authed) return admitted;
    const email = admitted.identity?.userEmail;
    const principal: McpCallerContext["principal"] = email
      ? {
          kind:
            verifiedA2AIdentity.credentialKind === "a2a-org-member"
              ? "org-member"
              : "asserted-user",
          email,
        }
      : verifiedA2AIdentity.credentialKind === "a2a-organization" ||
          typeof admitted.identity?.orgId === "string"
        ? { kind: "organization" }
        : { kind: "anonymous" };
    return {
      ...admitted,
      callerContext: {
        credentialKind: verifiedA2AIdentity.credentialKind,
        firstPartyMcp: admitted.identity?.firstPartyMcp === true,
        principal,
        organization: mcpOrganizationContext(
          admitted.identity?.orgId,
          admitted.identity?.orgDomain === undefined
            ? { kind: "absent" }
            : { kind: "local-metadata", value: admitted.identity.orgDomain },
        ),
        oauth: null,
        issuedAt: signedJwtIssuedAt(verifiedA2AIdentity.issuedAt),
        revocationAnchor: null,
      },
    };
  }

  // A token that declares the member-delegation type must pass that verifier;
  // it cannot be reclassified as a shared static bearer after rejection.
  if (orgMemberDelegation) {
    return { authed: false, refusal: "invalid" };
  }

  // A supplied bearer that failed JWT verification must not fall through to
  // dev-open auth or reuse a forwarded owner-email hint.
  return (
    (await matchStaticAccessToken(token, accessTokens, trustedOwnerHeader)) ?? {
      authed: false,
      refusal: "invalid",
    }
  );
}

function mcpOrganizationContext(
  orgId: string | null | undefined,
  domain: McpCallerContext["organization"]["domain"],
): McpCallerContext["organization"] {
  return {
    scope:
      orgId === undefined
        ? { kind: "unresolved" }
        : { kind: "identity", orgId },
    domain,
  };
}

function staticCallerContext(
  credentialKind: "static" | "dev-open",
  identity: MCPCallerIdentity | undefined,
): McpCallerContext {
  return {
    credentialKind,
    firstPartyMcp: false,
    principal: identity?.userEmail
      ? { kind: "owner-hint", email: identity.userEmail }
      : { kind: "anonymous" },
    organization: mcpOrganizationContext(undefined, { kind: "absent" }),
    oauth: null,
    issuedAt: null,
    revocationAnchor: null,
  };
}

/**
 * ACCESS_TOKEN / ACCESS_TOKENS exact match. Static tokens carry no per-caller
 * claims, so identity comes from the forwarded owner-email hint (install flow)
 * — otherwise tools would run unscoped. Compared in constant time, matching
 * the rest of this subsystem's secret-comparison discipline; node:crypto is
 * imported dynamically because this module is bundled into the serverless
 * function and avoids static Node-only imports.
 */
async function matchStaticAccessToken(
  token: string,
  accessTokens: string[],
  ownerEmailHeader: string | undefined,
): Promise<VerifyAuthResult | null> {
  if (accessTokens.length === 0) return null;
  const { timingSafeEqual } = await import("node:crypto");
  const candidate = Buffer.from(token, "utf8");
  const matched = accessTokens.some((configured) => {
    const expected = Buffer.from(configured, "utf8");
    return (
      expected.length === candidate.length &&
      timingSafeEqual(expected, candidate)
    );
  });
  if (!matched) return null;
  const identity = deriveStaticTokenIdentity(ownerEmailHeader);
  if (!identity) return { authed: false, refusal: "invalid" };
  return {
    authed: true,
    identity,
    callerContext: staticCallerContext("static", identity),
    fullSurface: true,
  };
}

export async function resolveOrgIdFromDomain(
  orgDomain: string | undefined,
): Promise<string | undefined> {
  if (!orgDomain) return undefined;
  const { lookupOrgByDomain } = await import("../org/context.js");
  let result: Awaited<ReturnType<typeof lookupOrgByDomain>>;
  try {
    result = await lookupOrgByDomain(orgDomain);
  } catch (cause) {
    throw new McpIdentityVerificationUnavailableError(
      cause,
      isTransientDatabaseError(cause, { source: "database" }),
    );
  }
  if (result.status === "ambiguous") {
    throw new McpIdentityVerificationRefusedError();
  }
  return result.status === "found" ? result.org.orgId : undefined;
}

/**
 * Whether this request's caller may use the script catalog: the app turned
 * the script tools on and lists the caller's organization in
 * `mcp.scriptOrgs`. Read per request from the organization resolved for the
 * caller, which every listing and call of the request shares, so a caller
 * with no organization, or no identity, never gets it.
 */
export function mcpScriptCatalogOfferedToOrg(
  orgId: string | null | undefined,
): boolean {
  const { scriptTools, scriptOrgs } = getAppConfig().mcp;
  return (
    scriptTools === true &&
    typeof orgId === "string" &&
    orgId.length > 0 &&
    scriptOrgs.includes(orgId)
  );
}

export async function resolveMcpIdentityOrgId(
  identity: MCPCallerIdentity | undefined,
): Promise<string | undefined> {
  if (identity?.orgId !== undefined) return identity.orgId ?? undefined;

  if (identity?.orgDomain !== undefined) {
    const orgIdFromDomain = await resolveOrgIdFromDomain(identity.orgDomain);
    if (!orgIdFromDomain) {
      throw new McpIdentityVerificationRefusedError();
    }
    return orgIdFromDomain;
  }

  const userEmail = identity?.userEmail?.trim();
  if (!userEmail) return undefined;
  try {
    const { resolveOrgIdForEmail } = await import("../org/context.js");
    return (await resolveOrgIdForEmail(userEmail)) ?? undefined;
  } catch (cause) {
    if (cause instanceof ForbiddenError) {
      throw new McpIdentityVerificationRefusedError();
    }
    throw new McpIdentityVerificationUnavailableError(
      cause,
      isTransientDatabaseError(cause, { source: "database" }),
    );
  }
}

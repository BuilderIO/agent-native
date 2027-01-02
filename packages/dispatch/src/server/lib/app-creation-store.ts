import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  canonicalA2AAudience,
  getGlobalA2ASecret,
  signA2AToken,
} from "@agent-native/core/a2a";
import {
  ActionContractError,
  isActionContractError,
  noteExternalWrite,
} from "@agent-native/core/action";
import { describeErrorWithCauses } from "@agent-native/core/agent/engine/error-detail";
import { getAppConfig } from "@agent-native/core/app-config";
import { getDbExec, isTransientDatabaseError } from "@agent-native/core/db";
import { and, eq, inArray } from "@agent-native/core/db/schema";
import {
  checkWorkspaceAppAccessFromRowsOutcome,
  type WorkspaceAppAccessCheck,
  getOrgA2ASecret,
  getOrgDomain,
  checkWorkspaceAppAccess,
  workspaceAppAccessFailure,
  isWorkspaceAccessRecordFailure,
  type WorkspaceAppAccessUnavailable,
  workspaceAccessFailureDiagnostic,
  workspaceApps,
} from "@agent-native/core/org";
import {
  CredentialStoreUnavailableError,
  FeatureNotConfiguredError,
  createBuilderProject,
  getBuilderBranchProjectId,
  getBuilderWorkspaceUrl,
  getConfiguredAppBasePath,
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
  inferWorkspaceAppRootHomePath,
  isIntegrationCallerRequest,
  readConfiguredWorkspaceAppHomePath,
  readOrgMemberRole,
  resolveAppRuntimeUrl,
  resolveBuilderRequestAuthorization,
  resolveVercelDeploymentProtectionHeaders,
  isBuilderApiTimeoutError,
  normalizeBuilderAgentAttachments,
  type BuilderAgentAttachment,
} from "@agent-native/core/server";
import { getOrgSetting } from "@agent-native/core/settings";
import {
  getSetting,
  mutateSetting,
  putSetting,
} from "@agent-native/core/settings";
import {
  BUILDER_CONNECT_PROVIDER,
  BUILDER_CONNECT_PROVIDER_LABEL,
  assertValidWorkspaceAppId,
  connectRequiredResult,
  normalizeWorkspaceAppHomePath,
  parseAgentProfileMetadata,
  titleFromChatFirstAppPrompt,
  type ConnectRequiredCard,
} from "@agent-native/core/shared";
import { resolveAccessMany } from "@agent-native/core/sharing";
import {
  resolveScaffoldWorkspaceAppPaths,
  resolveWorkspaceAppPaths,
} from "@agent-native/core/workspace-app-paths";

import { getDb } from "../../db/index.js";
import { isWorkspaceSsoAppUrl } from "../../shared/workspace-sso.js";
import { getDispatchDefaultOwnerEmail } from "./admin-config.js";
import { identityKeyForIncoming } from "./dispatch-integrations.js";
import {
  currentOrgId,
  currentOwnerEmail,
  recordAudit,
  resolveLinkedOwner,
} from "./dispatch-store.js";
import {
  projectEnvironmentUrl,
  requestEnvironmentLane,
} from "./environment-lane.js";
import { invalidateOrgAppsDirectoryCache } from "./org-apps-directory-cache.js";
import { createRequest, listSecretOptions } from "./vault-store.js";
import { WORKSPACE_APPS_ACTION_PATH } from "./workspace-app-action-auth.js";
import {
  grantWorkspaceResourcesToApp,
  listWorkspaceResourceOptions,
  type WorkspaceResourceOption,
} from "./workspace-resources-store.js";

const SETTINGS_KEY = "dispatch-app-creation-settings";
const DEFAULT_BUILDER_WORKSPACE_PROJECT_NAME = "Agent-Native Workspace";
const APP_CREATION_SETTINGS_AUTHORIZATION_MESSAGE =
  "Only organization owners and admins can update app creation settings.";
const WORKSPACE_APP_METADATA_AUTHORIZATION_MESSAGE =
  "Only organization owners and admins can update workspace app details.";
const APP_CREATION_SETTINGS_REQUIRED_MESSAGE =
  "An organization owner or admin must configure the Builder workspace project before members can create apps.";
const WORKSPACE_APP_METADATA_SETTINGS_KEY = "workspace-app-metadata";
const WORKSPACE_APP_DEFAULT_VISIBILITY_KEY = "workspace-app-default-visibility";
const WORKSPACE_APPS_ENV_KEY = "AGENT_NATIVE_WORKSPACE_APPS_JSON";
const WORKSPACE_APPS_MANIFEST_FILE = "workspace-apps.json";
const WORKSPACE_APPS_GATEWAY_PATH = "/_workspace/apps";
const WORKSPACE_APPS_GATEWAY_TIMEOUT_MS = 2_500;
// A cold gateway misses the first deadline or answers with a gateway error
// while it boots; one more attempt usually reaches the warm instance.
const WORKSPACE_APPS_GATEWAY_RETRY_DELAY_MS = 500;
const TRANSIENT_WORKSPACE_GATEWAY_ERROR_CODES = new Set([
  "workspace_gateway_timeout",
  "workspace_gateway_unavailable",
  "workspace_gateway_http_502",
  "workspace_gateway_http_503",
  "workspace_gateway_http_504",
]);
const MAX_PENDING_APPS = 50;
const PENDING_WORKSPACE_APP_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const AGENT_CARD_PATH = "/.well-known/agent-card.json";
const AGENT_CARD_FETCH_TIMEOUT_MS = 1_500;
const DEFAULT_WORKSPACE_APP_AUDIENCE = "internal";
const DEFAULT_BUILDER_APP_ORIGIN = "https://builder.io";
const DEFAULT_BUILDER_API_HOST = "https://api.builder.io";
// ai-services races first-branch naming against a 30s DEFAULT_BRANCH_NAME_TIMEOUT_MS
// before returning `{ projectId, branchName: null }`. Keep client timeout above
// 30s so Dispatch receives that response instead of aborting early and leaving
// an already-registered child project behind on retry.
const BUILDER_APP_CREATION_TIMEOUT_MS = 45_000;
const WORKSPACE_APP_RECONCILE_TIMEOUT_MS = 5_000;
const AUTONOMOUS_WORKSPACE_APP_CREATION_CONTRACT = [
  "Autonomous Builder handoff contract:",
  "- This is a background implementation run launched by the turn-into-app workflow. Treat the source brief and latest user request as authorization to build the app now; do not return a proposal or wait for another turn.",
  "- Do not ask the user questions during the initial build and do not invoke a clarification, guided-question, or choice flow for a non-blocking decision.",
  "- If the confirmed source brief describes a spreadsheet source-review or input/output confirmation surface, implement that review UI as part of the first-run app experience and seed it with the bounded candidates and mapping; keep the background build autonomous and do not send a question back from the Builder run.",
  "- Use the source recommendation as evidence. Compare two or three concrete UX options and record the choice and rejected options in DESIGN.md.",
  "- Resolve product, visual, copy, layout, route, data-model, dependency, and integration choices yourself. If an input is missing, use an empty state or clearly labeled representative sample so the workflow is demonstrable; never invent private facts or credentials.",
  "- Apply the authenticated caller's access scope to all domain reads and writes: scope private user records to their owner, scope organization records to the active organization, and enforce access checks for shared records. Do not make all data private; the workspace database is shared.",
  "- If using synthetic samples, visibly identify them as samples in the UI and mark their stored records as samples. Seed samples per user, scope sample reads and clearing to that user, and remember dismissal so cleared samples do not return. Never silently put samples in real accounts. If any of these safeguards cannot be ensured, use an empty state instead.",
  "- Treat the source brief's unknowns and follow-up items as assumptions to record in the app README or a visible Assumptions / Review section, not as questions to send back to the user.",
  "- If a nonessential integration or provider is unavailable, build the supported boundary and leave a precise setup note; do not stop to ask which equivalent to use.",
  "- Pause only for a true hard blocker: missing authorization required to create or access the branch, a destructive or irreversible external action, an ambiguous target workspace/project, or the absence of any identifiable repeatable workflow. Otherwise make the best grounded choice and proceed.",
  "- Complete the UI, actions, instructions, application state, representative happy path, and verification in this run. Do not stop after planning, scaffolding, or a question.",
].join("\n");
const pendingBuilderProjectProvisioning = new Map<
  string,
  Promise<{ projectId: string }>
>();

class AppCreationSettingsAuthorizationError extends Error {
  statusCode = 403;

  constructor() {
    super(APP_CREATION_SETTINGS_AUTHORIZATION_MESSAGE);
    this.name = "AppCreationSettingsAuthorizationError";
  }
}

class WorkspaceAppMetadataAuthorizationError extends Error {
  statusCode = 403;

  constructor() {
    super(WORKSPACE_APP_METADATA_AUTHORIZATION_MESSAGE);
    this.name = "WorkspaceAppMetadataAuthorizationError";
  }
}

class AppCreationOwnerRoleUnavailableError extends Error {
  statusCode = 503;

  constructor(cause: unknown) {
    super("Could not verify the organization role. Try again shortly.", {
      cause,
    });
    this.name = "AppCreationOwnerRoleUnavailableError";
  }
}

class WorkspaceAppOrgRequiredError extends Error {
  statusCode = 400;

  constructor() {
    super(
      "Select or join an organization before creating a workspace app. Apps are owned by the organization of the signed-in session.",
    );
    this.name = "WorkspaceAppOrgRequiredError";
  }
}

class WorkspaceGatewayConfigurationError extends Error {
  constructor(cause?: unknown) {
    super("WORKSPACE_GATEWAY_URL must be a valid absolute HTTP(S) URL.", {
      cause,
    });
    this.name = "WorkspaceGatewayConfigurationError";
  }
}

/**
 * The workspace config that places its apps could not load. Discovery cannot
 * guess another directory without listing the wrong apps, so it says why.
 */
export class WorkspaceAppLayoutUnreadableError extends Error {
  constructor(cause: unknown) {
    super(
      `The workspace config could not be loaded, so its apps directory is unknown: ${
        cause instanceof Error ? cause.message : String(cause)
      }`,
      { cause },
    );
    this.name = "WorkspaceAppLayoutUnreadableError";
  }
}

async function resolveDiscoveredWorkspaceAppPaths(workspaceRoot: string) {
  try {
    return await resolveWorkspaceAppPaths(workspaceRoot);
  } catch (error) {
    throw new WorkspaceAppLayoutUnreadableError(error);
  }
}

function requireWorkspaceAppOrgId(): string {
  const orgId = currentOrgId();
  if (!orgId) throw new WorkspaceAppOrgRequiredError();
  return orgId;
}

function workspaceAppAccessError(
  reason: WorkspaceAppAccessUnavailable["reason"],
): ActionContractError {
  const failure = workspaceAppAccessFailure(reason);
  return new ActionContractError(failure.message, failure);
}

function workspaceAccessRecordError(
  error: unknown,
  operation: string,
): ActionContractError {
  const unavailable =
    (isActionContractError(error) &&
      error.statusCode === 503 &&
      error.errorCode === "workspace_app_access_unavailable") ||
    isTransientDatabaseError(error, { source: "database" });
  console.error(
    unavailable ? operation : operation + " (operator action required)",
    workspaceAccessFailureDiagnostic(error),
  );
  return workspaceAppAccessError(
    unavailable ? "local-access-lookup-failed" : "access-record-failed",
  );
}

class WorkspaceAppsGatewayAuthorizationError extends ActionContractError {
  constructor(
    statusCode: 401 | 403 | 503,
    errorCode = "workspace_gateway_rejected",
    message = `Workspace apps gateway rejected the request with HTTP ${statusCode}.`,
  ) {
    super(message, { statusCode, errorCode });
    this.name = "WorkspaceAppsGatewayAuthorizationError";
  }
}

function warnWorkspaceAppsGatewayDenial(
  denial: WorkspaceAppsGatewayAuthorizationError | null,
  source: string,
): void {
  if (!denial) return;
  console.warn(
    `[dispatch] workspace apps gateway denied the registry read with HTTP ${denial.statusCode}; served the ${source} instead`,
  );
}

interface WorkspaceAppsGatewayAttempt {
  startedAt: number;
  gateway: string;
  upstream?: { status: number; requestId?: string };
}

function noteWorkspaceAppsGatewayResponse(
  attempt: WorkspaceAppsGatewayAttempt,
  response: Response,
): void {
  const requestId = response.headers.get("x-agent-native-request-id");
  attempt.upstream = {
    status: response.status,
    ...(requestId ? { requestId } : {}),
  };
}

// The action route returns a typed contract error without capturing it, so a
// refusal, a timeout and an outage would all read as one 503 with no trace.
// `upstreamRequestId` is the id the workspace stamped on its own answer: it
// opens that side's log for the same read.
function logWorkspaceAppsGatewayFailure(
  failure: ActionContractError,
  attempt: WorkspaceAppsGatewayAttempt,
  cause: unknown,
): void {
  const requestId = getRequestContext()?.requestId;
  console.warn("[dispatch] workspace apps gateway read failed:", {
    errorCode: failure.errorCode,
    status: failure.statusCode,
    ...(requestId ? { requestId } : {}),
    gateway: attempt.gateway,
    elapsedMs: Date.now() - attempt.startedAt,
    ...(attempt.upstream
      ? {
          upstreamStatus: attempt.upstream.status,
          ...(attempt.upstream.requestId
            ? { upstreamRequestId: attempt.upstream.requestId }
            : {}),
        }
      : {}),
    ...(cause === undefined ? {} : { cause: describeErrorWithCauses(cause) }),
  });
}

type WorkspaceAppAudience = "internal" | "public";
type WorkspaceAppVisibility = "private" | "org";

export interface WorkspaceAppSummary {
  id: string;
  icon?: string;
  name: string;
  description: string;
  whenToUse?: string[];
  communitySourceId?: string;
  path: string;
  homePath?: string;
  url: string | null;
  isDispatch: boolean;
  audience: WorkspaceAppAudience;
  publicPaths: string[];
  protectedPaths: string[];
  status?: "ready" | "pending";
  statusLabel?: string;
  builderUrl?: string | null;
  branchName?: string | null;
  createdAt?: string | null;
  createdBy?: string | null;
  visibility?: WorkspaceAppVisibility;
  owner?: string | null;
  teams?: string[];
  agentCardUrl?: string | null;
  agentCardReachable?: boolean;
  a2aEndpointUrl?: string | null;
  agentName?: string | null;
  agentSkillsCount?: number | null;
  archived?: boolean;
  workspaceSso?: boolean;
  orgEnabled?: boolean;
}

interface FinalizeWorkspaceAppsOptions {
  persist?: boolean;
}

type WorkspaceAppDiscovery =
  | { kind: "apps"; apps: WorkspaceAppSummary[] }
  | { kind: "domainless" };

export interface ListWorkspaceAppsOptions {
  includeAgentCards?: boolean;
  includeArchived?: boolean;
  audience?: WorkspaceAppAudience | "all";
  appId?: string | null;
}

export interface AvailableWorkspaceTemplate {
  name: string;
  label: string;
  hint: string;
  icon: string;
  color: string;
  colorRgb: string;
  core: boolean;
}

export interface AppCreationSettings {
  builderProjectId: string | null;
  builderProjectIdSource: "env" | "dispatch" | "default" | "unset";
  envBuilderProjectId: string | null;
  savedBuilderProjectId: string | null;
  builderBranchingEnabled: boolean;
}

export interface WorkspaceInfo {
  name: string | null;
  displayName: string | null;
  rootPath: string | null;
  appCount: number;
  /**
   * Set when this workspace is linked to Builder: apps are created there, so
   * Dispatch links to it instead of offering its own create-app flow.
   */
  builderWorkspaceUrl: string | null;
}

interface PendingWorkspaceApp {
  id: string;
  name: string;
  description: string;
  path: string;
  builderUrl: string | null;
  branchName: string | null;
  projectId: string | null;
  contextId: string | null;
  contextLabel: string | null;
  audience?: WorkspaceAppAudience;
  visibility?: WorkspaceAppVisibility;
  communitySourceId?: string;
  createdBy?: string | null;
  owner?: string | null;
  teams?: string[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
}

interface WorkspaceAppMetadataOverride {
  name?: string;
  description?: string;
  whenToUse?: string[];
  generated?: boolean;
  sourcePrompt?: string;
  updatedAt?: string;
  updatedBy?: string;
  createdBy?: string;
  visibility?: WorkspaceAppVisibility;
  communitySourceId?: string;
}

interface WorkspaceAppMetadataSettings {
  apps: Record<string, WorkspaceAppMetadataOverride>;
}

function readJson(file: string): any {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function findWorkspaceRoot(startDir = process.cwd()): string | null {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 20; i++) {
    let pkg: any;
    try {
      pkg = readJson(path.join(dir, "package.json"));
    } catch (error) {
      console.warn(
        `[dispatch] Could not read workspace package metadata in ${dir}; continuing parent search`,
        error,
      );
    }
    if (typeof pkg?.["agent-native"]?.workspaceCore === "string") {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function titleCase(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function ensureSentence(value: string): string {
  if (!value) return value;
  const capitalized = value.charAt(0).toUpperCase() + value.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function clipSentence(value: string, max = 180): string {
  if (value.length <= max) return value;
  const clipped = value
    .slice(0, max - 1)
    .replace(/\s+\S*$/, "")
    .trim();
  return `${clipped || value.slice(0, max - 1).trim()}…`;
}

export function generateWorkspaceAppDescription(
  prompt: string,
  appId: string,
): string {
  const cleaned = normalizeWhitespace(prompt)
    .replace(
      /^(please\s+)?(build|create|make|generate|scaffold)\s+(me\s+|us\s+)?/i,
      "",
    )
    .replace(
      /^(an?\s+)?(workspace\s+)?(agent-native\s+)?(app|tool)\s+(that|to|for)\s+/i,
      "",
    )
    .replace(/^(an?\s+)?(dashboard|workspace|agent)\s+(that|to|for)\s+/i, "");

  if (!cleaned) return `Workspace app for ${titleCase(appId)}.`;
  return clipSentence(ensureSentence(cleaned));
}

function scopedSettingsKey(): string {
  const orgId = currentOrgId();
  if (orgId) return `${SETTINGS_KEY}:org:${orgId}`;
  return `${SETTINGS_KEY}:user:${currentOwnerEmail()}`;
}

function workspaceAppMetadataSettingsKey(): string {
  const orgId = currentOrgId();
  if (orgId) return `${WORKSPACE_APP_METADATA_SETTINGS_KEY}:org:${orgId}`;
  return `${WORKSPACE_APP_METADATA_SETTINGS_KEY}:user:${currentOwnerEmail()}`;
}

function scopedSettingsWriteOptions(): { owner: string } | { orgId: string } {
  const orgId = currentOrgId();
  return orgId
    ? { orgId }
    : { owner: currentOwnerEmail().trim().toLowerCase() };
}

function cleanOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeContextPart(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function pendingWorkspaceAppContext(): { id: string; label: string } | null {
  const branch =
    cleanOptionalString(process.env.BRANCH) ??
    cleanOptionalString(process.env.HEAD) ??
    cleanOptionalString(process.env.VERCEL_GIT_COMMIT_REF) ??
    cleanOptionalString(process.env.CF_PAGES_BRANCH) ??
    cleanOptionalString(process.env.RENDER_GIT_BRANCH) ??
    cleanOptionalString(process.env.FLY_BRANCH);
  if (branch) {
    const normalized = normalizeContextPart(branch);
    return { id: `branch:${normalized}`, label: `Branch: ${normalized}` };
  }

  const origin =
    cleanOptionalString(process.env.DEPLOY_PRIME_URL) ??
    cleanOptionalString(process.env.DEPLOY_URL) ??
    cleanOptionalString(process.env.URL) ??
    cleanOptionalString(process.env.APP_URL) ??
    cleanOptionalString(process.env.BETTER_AUTH_URL) ??
    cleanOptionalString(process.env.WORKSPACE_GATEWAY_URL);
  if (!origin) return null;

  try {
    const parsed = new URL(origin);
    return {
      id: `origin:${parsed.origin}`,
      label: parsed.hostname,
    };
  } catch {
    const normalized = normalizeContextPart(origin);
    return { id: `origin:${normalized}`, label: normalized };
  }
}

async function readSettingsRecord(): Promise<Record<string, any>> {
  const raw = await getSetting(scopedSettingsKey());
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, any>)
    : {};
}

function cleanOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function normalizeCommunitySourceId(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    value.length > 100 ||
    !/^community-[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(value)
  ) {
    return undefined;
  }
  return value.toLowerCase();
}

function parseWorkspaceAppMetadataSettings(
  raw: unknown,
): WorkspaceAppMetadataSettings {
  const record =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const rawApps =
    record.apps &&
    typeof record.apps === "object" &&
    !Array.isArray(record.apps)
      ? (record.apps as Record<string, unknown>)
      : {};
  const apps: Record<string, WorkspaceAppMetadataOverride> = {};

  for (const [id, value] of Object.entries(rawApps)) {
    if (!id.trim() || !value || typeof value !== "object") continue;
    const item = value as Record<string, unknown>;
    const override: WorkspaceAppMetadataOverride = {};
    const name = cleanOptionalText(item.name);
    const description = cleanOptionalText(item.description);
    const profile = parseAgentProfileMetadata({
      whenToUse: item.whenToUse,
    });
    const sourcePrompt = cleanOptionalText(item.sourcePrompt);
    const updatedAt = cleanOptionalText(item.updatedAt);
    const updatedBy = cleanOptionalText(item.updatedBy);
    const createdBy = cleanOptionalText(item.createdBy);
    const communitySourceId = normalizeCommunitySourceId(
      item.communitySourceId,
    );

    if (name) override.name = name;
    if (description) override.description = description;
    if (profile?.whenToUse) override.whenToUse = profile.whenToUse;
    else if (Array.isArray(item.whenToUse) && item.whenToUse.length === 0) {
      override.whenToUse = [];
    }
    if (item.generated === true) override.generated = true;
    if (sourcePrompt) override.sourcePrompt = sourcePrompt;
    if (updatedAt) override.updatedAt = updatedAt;
    if (updatedBy) override.updatedBy = updatedBy;
    if (createdBy) override.createdBy = createdBy;
    if (communitySourceId) override.communitySourceId = communitySourceId;
    if (item.visibility === "private" || item.visibility === "org") {
      override.visibility = item.visibility;
    }

    if (Object.keys(override).length > 0) apps[id.trim()] = override;
  }

  return { apps };
}

async function readWorkspaceAppMetadataSettings(): Promise<WorkspaceAppMetadataSettings> {
  const raw = await getSetting(workspaceAppMetadataSettingsKey());
  return parseWorkspaceAppMetadataSettings(raw);
}

async function writeWorkspaceAppMetadataOverride(input: {
  appId: string;
  name?: string | null;
  description?: string | null;
  whenToUse?: string[] | null;
  generated?: boolean;
  sourcePrompt?: string | null;
  updatedBy?: string | null;
  createdBy?: string | null;
  visibility?: WorkspaceAppVisibility | null;
  communitySourceId?: string | null;
}): Promise<WorkspaceAppMetadataSettings> {
  const key = workspaceAppMetadataSettingsKey();
  const current = parseWorkspaceAppMetadataSettings(await getSetting(key));
  const appId = input.appId.trim();
  const existing = current.apps[appId] ?? {};
  const next: WorkspaceAppMetadataOverride = {
    ...existing,
    updatedAt: new Date().toISOString(),
  };
  const hasName = Object.hasOwn(input, "name") && input.name !== undefined;
  const hasDescription =
    Object.hasOwn(input, "description") && input.description !== undefined;
  const hasWhenToUse =
    Object.hasOwn(input, "whenToUse") && input.whenToUse !== undefined;
  const name = cleanOptionalText(input.name);
  const description = cleanOptionalText(input.description);
  const whenToUse = input.whenToUse;
  const sourcePrompt = cleanOptionalText(input.sourcePrompt);
  const updatedBy = cleanOptionalText(input.updatedBy);
  const createdBy = cleanOptionalText(input.createdBy);
  const communitySourceId = normalizeCommunitySourceId(input.communitySourceId);

  if (hasName) {
    if (name) next.name = name;
    else delete next.name;
  }
  if (hasDescription) {
    if (description) next.description = description;
    else delete next.description;
  }
  if (hasWhenToUse) {
    const examples = whenToUse ?? [];
    const profile = parseAgentProfileMetadata({
      description: description ?? next.description,
      whenToUse: examples,
    });
    if (!profile) {
      throw new Error(
        "Workspace app when-to-use entries must contain up to 6 non-empty examples of 140 characters or fewer.",
      );
    }
    next.whenToUse = profile.whenToUse ?? [];
  }
  if (description && description.length > 1000) {
    throw new Error(
      "Workspace app descriptions must be 1,000 characters or fewer.",
    );
  }
  if (input.generated === true) next.generated = true;
  else if (input.generated === false) delete next.generated;
  if (sourcePrompt) next.sourcePrompt = sourcePrompt;
  if (updatedBy) next.updatedBy = updatedBy;
  if (createdBy) next.createdBy = createdBy;
  if (input.communitySourceId !== undefined) {
    if (input.communitySourceId === null || !communitySourceId) {
      delete next.communitySourceId;
    } else {
      next.communitySourceId = communitySourceId;
    }
  }
  if (input.visibility) next.visibility = input.visibility;

  current.apps[appId] = next;
  await putSetting(key, { apps: current.apps }, scopedSettingsWriteOptions());
  return current;
}

function applyWorkspaceAppMetadataOverride(
  app: WorkspaceAppSummary,
  settings: WorkspaceAppMetadataSettings,
): WorkspaceAppSummary {
  const override = settings.apps[app.id];
  if (!override) return app;

  const name = cleanOptionalText(override.name);
  const description = cleanOptionalText(override.description);
  const whenToUse = override.whenToUse;
  const generated = override.generated === true;
  const shouldApplyName = !!name && !generated;
  const shouldApplyDescription =
    !!description && (!generated || !cleanOptionalText(app.description));
  const visibility = override.visibility;
  const communitySourceId = override.communitySourceId;
  if (
    !shouldApplyName &&
    !shouldApplyDescription &&
    whenToUse === undefined &&
    !visibility &&
    !communitySourceId
  ) {
    return app;
  }

  return {
    ...app,
    ...(shouldApplyName ? { name } : {}),
    ...(shouldApplyDescription ? { description } : {}),
    ...(whenToUse !== undefined ? { whenToUse } : {}),
    ...(visibility ? { visibility } : {}),
    ...(communitySourceId ? { communitySourceId } : {}),
    ...(app.status === "pending" &&
    !app.createdBy &&
    (override.createdBy || override.updatedBy)
      ? { createdBy: override.createdBy ?? override.updatedBy }
      : {}),
    ...(app.status === "pending" &&
    !app.owner &&
    (override.createdBy || override.updatedBy)
      ? { owner: override.createdBy ?? override.updatedBy }
      : {}),
  };
}

// Workspace apps are mounted beneath the Dispatch gateway origin. That makes
// them same-origin with Dispatch, so a mounted pane runs with the signed-in
// user's session cookie (`path: "/"`). Only trusted, workspace-owner-authored
// code belongs here; changes to authorship, content trust, or sharing require
// an explicit auth, origin, or sandbox boundary before this invariant changes.
function workspaceAppUrl(mountPath: string): string | null {
  return workspaceAppAddress(workspaceOrigin(), mountPath);
}

function workspaceAppAddress(
  origin: string | null,
  mountPath: string,
): string | null {
  if (!origin) return null;
  const mount = mountPath.replace(/\/+$/, "");
  return `${origin}${mount.startsWith("/") ? mount : `/${mount}`}`;
}

function workspaceOrigin(): string | null {
  const gateway = workspaceGatewayOriginUrl();
  if (gateway) return gateway.origin;

  const base = resolveAppRuntimeUrl();
  if (!base) return null;
  try {
    return new URL(projectEnvironmentUrl(base)).origin;
  } catch {
    // coercion-ok: an unparseable runtime URL leaves the address absent.
    return null;
  }
}

function workspaceGatewayBaseUrl(): URL | null {
  const url = workspaceGatewayOriginUrl();
  if (!url) return null;
  return new URL(addBasePath(url.toString(), getConfiguredAppBasePath()));
}

function workspaceGatewayOriginUrl(): URL | null {
  const configured = getAppConfig().workspace.gatewayUrl?.trim();
  if (!configured) return null;
  let configuredUrl: URL;
  try {
    configuredUrl = new URL(configured);
  } catch (error) {
    throw new WorkspaceGatewayConfigurationError(error);
  }
  if (
    configuredUrl.protocol !== "http:" &&
    configuredUrl.protocol !== "https:"
  ) {
    throw new WorkspaceGatewayConfigurationError();
  }
  let url: URL;
  try {
    url = new URL(projectEnvironmentUrl(configuredUrl.toString()));
  } catch (error) {
    throw new WorkspaceGatewayConfigurationError(error);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WorkspaceGatewayConfigurationError();
  }
  return url;
}

function addBasePath(urlValue: string, basePath: string): string {
  if (!basePath) return urlValue;
  const url = new URL(urlValue);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  if (pathname === basePath || pathname.startsWith(`${basePath}/`)) {
    return url.toString();
  }
  url.pathname = `${basePath}${pathname === "/" ? "" : pathname}` || "/";
  return url.toString();
}

function isLocalWorkspaceGateway(url: URL): boolean {
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "::1"
  );
}

function workspaceAppLink(
  mountPath: string,
  explicitUrl?: unknown,
): string | null {
  const origin = workspaceOrigin();
  const urlValue = typeof explicitUrl === "string" ? explicitUrl.trim() : "";
  if (!urlValue || urlValue.startsWith("/")) {
    return workspaceAppAddress(origin, urlValue || mountPath);
  }
  const resolved = new URL(projectEnvironmentUrl(new URL(urlValue).toString()));
  if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
    throw new Error(`Workspace app url must be http(s): ${urlValue}`);
  }
  resolved.search = "";
  resolved.hash = "";
  return resolved.toString().replace(/\/+$/, "");
}

function normalizeWorkspaceAppAudience(value: unknown): WorkspaceAppAudience {
  return value === "public" ? "public" : DEFAULT_WORKSPACE_APP_AUDIENCE;
}

function normalizeWorkspaceAppPathList(value: unknown): string[] {
  let rawPaths: unknown[] = [];
  if (Array.isArray(value)) {
    rawPaths = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      rawPaths = Array.isArray(parsed) ? parsed : [trimmed];
    } catch {
      rawPaths = trimmed.split(",");
    }
  }

  const paths = rawPaths
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.startsWith("/"))
    .map((entry) =>
      entry.length > 1 && entry.endsWith("/") ? entry.slice(0, -1) : entry,
    );
  return Array.from(new Set(paths));
}

function normalizeWorkspaceAppTeams(value: unknown): string[] {
  const rawTeams = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  return Array.from(
    new Set(
      rawTeams
        .map((team) => (typeof team === "string" ? team.trim() : ""))
        .filter(Boolean),
    ),
  );
}

function workspaceAppMetadataFromRecord(
  record: Record<string, any>,
): Pick<
  WorkspaceAppSummary,
  "createdAt" | "createdBy" | "owner" | "teams" | "whenToUse"
> {
  const config = record["agent-native"] ?? record.agentNative;
  const profile = parseAgentProfileMetadata({
    whenToUse:
      config && typeof config === "object" && !Array.isArray(config)
        ? config.whenToUse
        : undefined,
  });
  const workspaceConfig =
    config && typeof config === "object" && !Array.isArray(config)
      ? (config.workspaceApp ?? config.workspace ?? config)
      : {};
  const metadata =
    record.metadata &&
    typeof record.metadata === "object" &&
    !Array.isArray(record.metadata)
      ? record.metadata
      : {};
  const pick = (...values: unknown[]) =>
    values.map(cleanOptionalText).find((value) => value !== undefined);

  const teams = normalizeWorkspaceAppTeams(
    record.teams ??
      record.team ??
      metadata.teams ??
      metadata.team ??
      workspaceConfig.teams ??
      workspaceConfig.team,
  );
  return {
    createdAt: pick(
      record.createdAt,
      record.created_at,
      metadata.createdAt,
      workspaceConfig.createdAt,
    ),
    createdBy: pick(
      record.createdBy,
      record.createdByEmail,
      record.created_by,
      metadata.createdBy,
      metadata.createdByEmail,
      workspaceConfig.createdBy,
      workspaceConfig.createdByEmail,
    ),
    owner: pick(
      record.owner,
      record.ownerEmail,
      record.owner_email,
      metadata.owner,
      metadata.ownerEmail,
      workspaceConfig.owner,
      workspaceConfig.ownerEmail,
    ),
    teams,
    ...(profile?.whenToUse ? { whenToUse: profile.whenToUse } : {}),
  };
}

function workspaceAppAudienceFromPackageJson(
  pkg: unknown,
): WorkspaceAppAudience | undefined {
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) return undefined;
  const record = pkg as Record<string, any>;
  const config = record["agent-native"] ?? record.agentNative;
  const nested =
    config && typeof config === "object" && !Array.isArray(config)
      ? (config as Record<string, any>)
      : {};
  const raw =
    nested.workspaceApp?.audience ??
    nested.workspace?.audience ??
    nested.audience ??
    record.workspaceAppAudience;
  if (raw === undefined) return undefined;
  return normalizeWorkspaceAppAudience(raw);
}

function workspaceAppRouteAccessFromPackageJson(pkg: unknown): {
  publicPaths: string[];
  protectedPaths: string[];
} {
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) {
    return { publicPaths: [], protectedPaths: [] };
  }
  const record = pkg as Record<string, any>;
  const config = record["agent-native"] ?? record.agentNative;
  const nested =
    config && typeof config === "object" && !Array.isArray(config)
      ? (config as Record<string, any>)
      : {};
  return {
    publicPaths: normalizeWorkspaceAppPathList(
      nested.workspaceApp?.publicPaths ??
        nested.workspaceApp?.publicPagePaths ??
        nested.workspace?.publicPaths ??
        nested.publicPaths ??
        record.workspaceAppPublicPaths,
    ),
    protectedPaths: normalizeWorkspaceAppPathList(
      nested.workspaceApp?.protectedPaths ??
        nested.workspaceApp?.privatePaths ??
        nested.workspaceApp?.authRequiredPaths ??
        nested.workspace?.protectedPaths ??
        nested.protectedPaths ??
        record.workspaceAppProtectedPaths,
    ),
  };
}

function parseWorkspaceAppsManifest(
  parsed: any,
  onInvalidAppUrl?: () => void,
): WorkspaceAppSummary[] | null {
  const rawApps = Array.isArray(parsed?.apps)
    ? parsed.apps
    : Array.isArray(parsed)
      ? parsed
      : null;
  if (!rawApps) return null;

  const apps: WorkspaceAppSummary[] = rawApps
    .map((entry: any): WorkspaceAppSummary | null => {
      if (!entry || typeof entry !== "object") return null;
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      const pathValue = typeof entry.path === "string" ? entry.path.trim() : "";
      if (!id || !pathValue.startsWith("/")) return null;
      const profile = parseAgentProfileMetadata({
        whenToUse: entry.whenToUse,
      });
      if (!profile) return null;
      const metadata = workspaceAppMetadataFromRecord(entry);
      let url: string | null;
      try {
        url = workspaceAppLink(pathValue, entry.url);
      } catch (error) {
        if (error instanceof WorkspaceGatewayConfigurationError) throw error;
        onInvalidAppUrl?.();
        console.warn(
          `[dispatch] Could not resolve Workspace app ${id}; skipping app`,
          error,
        );
        return null;
      }
      return {
        id,
        ...(typeof entry.icon === "string" && entry.icon.trim()
          ? { icon: entry.icon.trim() }
          : {}),
        name:
          typeof entry.name === "string" && entry.name.trim()
            ? entry.name.trim()
            : titleCase(id),
        description:
          typeof entry.description === "string" ? entry.description : "",
        ...(profile.whenToUse ? { whenToUse: profile.whenToUse } : {}),
        path: pathValue,
        homePath: normalizeWorkspaceAppHomePath(entry.homePath),
        url,
        isDispatch:
          typeof entry.isDispatch === "boolean"
            ? entry.isDispatch
            : id === "dispatch",
        audience:
          entry.audience === undefined
            ? DEFAULT_WORKSPACE_APP_AUDIENCE
            : normalizeWorkspaceAppAudience(entry.audience),
        publicPaths: normalizeWorkspaceAppPathList(entry.publicPaths),
        protectedPaths: normalizeWorkspaceAppPathList(entry.protectedPaths),
        status: "ready",
        ...(typeof entry.orgEnabled === "boolean"
          ? { orgEnabled: entry.orgEnabled }
          : {}),
        ...metadata,
      } satisfies WorkspaceAppSummary;
    })
    .filter(
      (app: WorkspaceAppSummary | null): app is WorkspaceAppSummary =>
        app !== null,
    )
    .sort(sortWorkspaceApps);

  return apps.length ? apps : null;
}

function parseWorkspaceAppsGatewayResponse(
  parsed: unknown,
): WorkspaceAppSummary[] | null {
  const rawApps =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as { apps?: unknown }).apps
      : parsed;
  if (!Array.isArray(rawApps)) return null;
  if (rawApps.length === 0) return [];
  let invalidUrlCount = 0;
  const apps = parseWorkspaceAppsManifest(parsed, () => {
    invalidUrlCount += 1;
  });
  if (!apps || apps.length + invalidUrlCount !== rawApps.length) return null;
  const ids = new Set(apps.map((app) => app.id.toLowerCase()));
  return ids.size === apps.length ? apps : null;
}

function parseDateMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function pendingWorkspaceAppExpiresAt(createdAt: string): string {
  const createdMs = parseDateMs(createdAt) ?? Date.now();
  return new Date(createdMs + PENDING_WORKSPACE_APP_TTL_MS).toISOString();
}

function normalizePendingWorkspaceAppExpiresAt(
  createdAt: string,
  expiresAt: string | null,
): string {
  const minimumExpiresAt = pendingWorkspaceAppExpiresAt(createdAt);
  const expiresMs = parseDateMs(expiresAt);
  const minimumExpiresMs = parseDateMs(minimumExpiresAt);
  if (
    expiresAt &&
    expiresMs !== null &&
    minimumExpiresMs !== null &&
    expiresMs >= minimumExpiresMs
  ) {
    return expiresAt;
  }
  return minimumExpiresAt;
}

function isPendingWorkspaceAppExpired(
  app: Pick<PendingWorkspaceApp, "createdAt" | "expiresAt">,
): boolean {
  const expiresMs =
    parseDateMs(app.expiresAt) ??
    (parseDateMs(app.createdAt) ?? Date.now()) + PENDING_WORKSPACE_APP_TTL_MS;
  return expiresMs <= Date.now();
}

function pendingWorkspaceAppMatchesCurrentContext(
  app: Pick<PendingWorkspaceApp, "contextId" | "createdAt" | "expiresAt">,
): boolean {
  if (isPendingWorkspaceAppExpired(app)) return false;
  const currentContext = pendingWorkspaceAppContext();
  if (!app.contextId) return true;
  return app.contextId === currentContext?.id;
}

function pendingWorkspaceAppContextRank(
  app: Pick<PendingWorkspaceApp, "contextId">,
): number {
  const currentContext = pendingWorkspaceAppContext();
  if (app.contextId && app.contextId === currentContext?.id) return 2;
  if (!app.contextId) return 1;
  return 0;
}

function dedupePendingWorkspaceAppsForCurrentContext(
  apps: PendingWorkspaceApp[],
): PendingWorkspaceApp[] {
  const byId = new Map<string, PendingWorkspaceApp>();
  for (const app of apps) {
    const existing = byId.get(app.id);
    if (
      !existing ||
      pendingWorkspaceAppContextRank(app) >
        pendingWorkspaceAppContextRank(existing)
    ) {
      byId.set(app.id, app);
    }
  }
  return Array.from(byId.values());
}

function sortWorkspaceApps(a: WorkspaceAppSummary, b: WorkspaceAppSummary) {
  if (a.id === "dispatch") return -1;
  if (b.id === "dispatch") return 1;
  if (a.status === "pending" && b.status !== "pending") return 1;
  if (a.status !== "pending" && b.status === "pending") return -1;
  return a.name.localeCompare(b.name);
}

function parsePendingWorkspaceApps(value: unknown): PendingWorkspaceApp[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry): PendingWorkspaceApp | null => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const id = typeof record.id === "string" ? record.id.trim() : "";
      const pathValue =
        typeof record.path === "string" ? record.path.trim() : "";
      if (!id || !pathValue.startsWith("/")) return null;
      const now = new Date().toISOString();
      const createdAt = cleanOptionalString(record.createdAt) ?? now;
      const communitySourceId = normalizeCommunitySourceId(
        record.communitySourceId,
      );
      return {
        id,
        name:
          typeof record.name === "string" && record.name.trim()
            ? record.name.trim()
            : titleCase(id),
        description:
          typeof record.description === "string"
            ? record.description
            : "Builder is creating this app. The workspace path becomes live after the branch is merged and deployed.",
        path: pathValue,
        builderUrl:
          typeof record.builderUrl === "string" && record.builderUrl.trim()
            ? record.builderUrl.trim()
            : null,
        branchName:
          typeof record.branchName === "string" && record.branchName.trim()
            ? record.branchName.trim()
            : null,
        projectId:
          typeof record.projectId === "string" && record.projectId.trim()
            ? record.projectId.trim()
            : null,
        contextId: cleanOptionalString(record.contextId),
        contextLabel: cleanOptionalString(record.contextLabel),
        createdBy: cleanOptionalString(record.createdBy),
        owner: cleanOptionalString(record.owner ?? record.ownerEmail),
        teams: normalizeWorkspaceAppTeams(record.teams ?? record.team),
        ...(record.audience === undefined
          ? {}
          : { audience: normalizeWorkspaceAppAudience(record.audience) }),
        ...(record.visibility === "private" || record.visibility === "org"
          ? { visibility: record.visibility }
          : {}),
        ...(communitySourceId ? { communitySourceId } : {}),
        createdAt,
        updatedAt:
          typeof record.updatedAt === "string" && record.updatedAt.trim()
            ? record.updatedAt.trim()
            : now,
        expiresAt: normalizePendingWorkspaceAppExpiresAt(
          createdAt,
          cleanOptionalString(record.expiresAt),
        ),
      } satisfies PendingWorkspaceApp;
    })
    .filter((app): app is PendingWorkspaceApp => !!app)
    .slice(0, MAX_PENDING_APPS);
}

async function listPendingWorkspaceApps(): Promise<PendingWorkspaceApp[]> {
  const raw = await readSettingsRecord();
  return parsePendingWorkspaceApps(raw.pendingApps);
}

async function assertPendingWorkspaceAppCreationAvailable(
  appId: string,
): Promise<void> {
  const existing = (await listPendingWorkspaceApps())
    .filter((app) => !isPendingWorkspaceAppExpired(app))
    .find((app) => app.id === appId);
  if (!existing) return;

  const viewerEmail = currentOwnerEmail().trim().toLowerCase();
  const ownerEmail = (existing.createdBy ?? existing.owner)
    ?.trim()
    .toLowerCase();
  if (ownerEmail && ownerEmail !== viewerEmail) {
    throw new WorkspaceAppIdTakenError({
      appId,
      conflict: "pending",
      owner: existing.createdBy ?? existing.owner,
      message: `Workspace app "${appId}" is already being created by another member.`,
    });
  }
}

export class WorkspaceAppIdTakenError extends Error {
  readonly appId: string;
  readonly conflict: "registered" | "pending";
  readonly owner: string | null;

  constructor(input: {
    appId: string;
    conflict: "registered" | "pending";
    owner?: string | null;
    message: string;
  }) {
    super(input.message);
    this.name = "WorkspaceAppIdTakenError";
    this.appId = input.appId;
    this.conflict = input.conflict;
    this.owner = input.owner?.trim() || null;
  }
}

function appIdTakenResult(
  err: WorkspaceAppIdTakenError,
): AppCreationAppIdTakenResult {
  return {
    mode: "app-id-taken",
    appId: err.appId,
    conflict: err.conflict,
    owner: err.owner,
    message: `${err.message} Choose a different app name and try again.`,
  };
}

async function assertWorkspaceAppIdRegisteredFree(
  appId: string,
): Promise<void> {
  let existing: { id?: unknown }[];
  try {
    // guard:allow-unscoped — app IDs are a global public namespace; this probe returns only whether the requested ID is taken
    const result = await getDbExec().execute({
      sql: "SELECT id FROM workspace_apps WHERE id = ? LIMIT 1",
      args: [appId],
    });
    existing = result.rows as { id?: unknown }[];
  } catch {
    throw new Error(
      "Could not verify the workspace app registry; refusing to reuse an app id.",
    );
  }
  if (existing.length > 0) {
    throw new WorkspaceAppIdTakenError({
      appId,
      conflict: "registered",
      message: `Workspace app "${appId}" is already registered.`,
    });
  }
}

async function reservePendingWorkspaceApp(input: {
  appId: string;
  description: string;
  projectId: string | null;
  visibility: WorkspaceAppVisibility;
  communitySourceId?: string;
}): Promise<void> {
  await assertWorkspaceAppIdRegisteredFree(input.appId);
  const now = new Date().toISOString();
  const context = pendingWorkspaceAppContext();
  const creatorEmail = currentOwnerEmail();
  const communitySourceId = normalizeCommunitySourceId(input.communitySourceId);

  await mutateSetting(
    scopedSettingsKey(),
    async (current) => {
      const raw =
        current && typeof current === "object" && !Array.isArray(current)
          ? current
          : {};
      const pendingApps = parsePendingWorkspaceApps(raw.pendingApps);
      const existing = pendingApps
        .filter((app) => !isPendingWorkspaceAppExpired(app))
        .find((app) => app.id === input.appId);
      if (existing) {
        const owner = existing.createdBy ?? existing.owner ?? null;
        throw new WorkspaceAppIdTakenError({
          appId: input.appId,
          conflict: "pending",
          owner,
          message: `Workspace app "${input.appId}" is already being created${
            owner ? ` by ${owner}` : ""
          }.`,
        });
      }

      const reservation: PendingWorkspaceApp = {
        id: input.appId,
        name: titleCase(input.appId),
        description:
          input.description ||
          "Builder is creating this app. The workspace path becomes live after the branch is merged and deployed.",
        path: `/${input.appId}`,
        builderUrl: null,
        branchName: null,
        projectId: input.projectId,
        contextId: context?.id ?? null,
        contextLabel: context?.label ?? null,
        visibility: input.visibility,
        ...(communitySourceId ? { communitySourceId } : {}),
        createdBy: creatorEmail,
        owner: creatorEmail,
        createdAt: now,
        updatedAt: now,
        expiresAt: pendingWorkspaceAppExpiresAt(now),
      };

      return {
        ...raw,
        pendingApps: [reservation, ...pendingApps].slice(0, MAX_PENDING_APPS),
      };
    },
    scopedSettingsWriteOptions(),
  );
}

async function releasePendingWorkspaceAppReservation(appId: string) {
  const contextId = pendingWorkspaceAppContext()?.id ?? null;
  const creatorEmail = currentOwnerEmail().trim().toLowerCase();
  await mutateSetting(
    scopedSettingsKey(),
    async (current) => {
      const raw =
        current && typeof current === "object" && !Array.isArray(current)
          ? current
          : {};
      const pendingApps = parsePendingWorkspaceApps(raw.pendingApps);
      return {
        ...raw,
        pendingApps: pendingApps.filter((app) => {
          if (app.id !== appId || app.contextId !== contextId) return true;
          const owner = (app.createdBy ?? app.owner)?.trim().toLowerCase();
          return owner !== creatorEmail;
        }),
      };
    },
    scopedSettingsWriteOptions(),
  );
}

function parseArchivedAppIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
  return Array.from(new Set(ids));
}

async function listArchivedAppIds(): Promise<string[]> {
  const raw = await readSettingsRecord();
  return parseArchivedAppIds(raw.archivedAppIds);
}

export async function archiveWorkspaceApp(input: {
  appId: string;
}): Promise<{ archivedAppIds: string[] }> {
  const appId = input.appId.trim();
  if (!appId) throw new Error("appId is required");
  const raw = await readSettingsRecord();
  const current = parseArchivedAppIds(raw.archivedAppIds);
  if (!current.includes(appId)) current.push(appId);
  await putSetting(
    scopedSettingsKey(),
    { ...raw, archivedAppIds: current },
    scopedSettingsWriteOptions(),
  );
  invalidateOrgAppsDirectoryCache();
  await recordAudit({
    action: "workspace-app.archived",
    targetType: "workspace-app",
    targetId: appId,
    summary: "Hid workspace app from the Apps list",
  });
  return { archivedAppIds: current };
}

export async function unarchiveWorkspaceApp(input: {
  appId: string;
}): Promise<{ archivedAppIds: string[] }> {
  const appId = input.appId.trim();
  if (!appId) throw new Error("appId is required");
  const raw = await readSettingsRecord();
  const current = parseArchivedAppIds(raw.archivedAppIds).filter(
    (id) => id !== appId,
  );
  await putSetting(
    scopedSettingsKey(),
    { ...raw, archivedAppIds: current },
    scopedSettingsWriteOptions(),
  );
  invalidateOrgAppsDirectoryCache();
  await recordAudit({
    action: "workspace-app.unarchived",
    targetType: "workspace-app",
    targetId: appId,
    summary: "Restored workspace app to the Apps list",
  });
  return { archivedAppIds: current };
}

export async function removePendingWorkspaceApp(input: {
  appId: string;
}): Promise<{ removed: boolean }> {
  const appId = input.appId.trim();
  if (!appId) throw new Error("appId is required");
  const raw = await readSettingsRecord();
  const pending = parsePendingWorkspaceApps(raw.pendingApps);
  const next = pending.filter(
    (app) => app.id !== appId || !pendingWorkspaceAppMatchesCurrentContext(app),
  );
  const removed = next.length !== pending.length;
  if (!removed) return { removed: false };
  await putSetting(
    scopedSettingsKey(),
    { ...raw, pendingApps: next },
    scopedSettingsWriteOptions(),
  );
  await recordAudit({
    action: "workspace-app.pending-removed",
    targetType: "workspace-app",
    targetId: appId,
    summary: "Removed pending Builder app from the Apps list",
  });
  return { removed: true };
}

function pendingAppToSummary(app: PendingWorkspaceApp): WorkspaceAppSummary {
  return {
    id: app.id,
    name: app.name,
    description: app.description,
    path: app.path,
    homePath: "/home",
    url: null,
    isDispatch: false,
    audience: app.audience ?? DEFAULT_WORKSPACE_APP_AUDIENCE,
    publicPaths: [],
    protectedPaths: [],
    status: "pending",
    statusLabel: "Pending Builder branch",
    visibility: app.visibility,
    communitySourceId: app.communitySourceId,
    builderUrl: app.builderUrl,
    branchName: app.branchName,
    createdAt: app.createdAt,
    createdBy: app.createdBy,
    owner: app.owner,
    teams: app.teams,
  };
}

async function appendPendingWorkspaceApps(
  apps: WorkspaceAppSummary[],
): Promise<WorkspaceAppSummary[]> {
  const readyIds = new Set(apps.map((app) => app.id));
  const pendingApps = dedupePendingWorkspaceAppsForCurrentContext(
    (await listPendingWorkspaceApps())
      .filter(pendingWorkspaceAppMatchesCurrentContext)
      .filter((app) => !readyIds.has(app.id)),
  ).map(pendingAppToSummary);
  return [...apps, ...pendingApps].sort(sortWorkspaceApps);
}

function agentCardUrlForApp(appUrl: string | null): string | null {
  if (!appUrl) return null;
  const trimmed = appUrl.replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    return new URL(`${trimmed}${AGENT_CARD_PATH}`).toString();
  } catch {
    return `${trimmed}${AGENT_CARD_PATH}`;
  }
}

function stringField(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberOfSkills(card: Record<string, unknown>): number | null {
  return Array.isArray(card.skills) ? card.skills.length : null;
}

async function fetchAgentCardMetadata(
  app: WorkspaceAppSummary,
): Promise<
  Pick<
    WorkspaceAppSummary,
    | "agentCardUrl"
    | "agentCardReachable"
    | "a2aEndpointUrl"
    | "agentName"
    | "agentSkillsCount"
  >
> {
  const agentCardUrl = agentCardUrlForApp(app.url);
  if (!agentCardUrl) {
    return {
      agentCardUrl: null,
      agentCardReachable: false,
      a2aEndpointUrl: null,
      agentName: null,
      agentSkillsCount: null,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    AGENT_CARD_FETCH_TIMEOUT_MS,
  );

  try {
    const protectionHeaders =
      resolveVercelDeploymentProtectionHeaders(agentCardUrl);
    const response = await fetch(agentCardUrl, {
      headers: {
        accept: "application/json",
        ...protectionHeaders,
      },
      ...(protectionHeaders["x-vercel-protection-bypass"]
        ? { redirect: "manual" as const }
        : {}),
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        agentCardUrl,
        agentCardReachable: false,
        a2aEndpointUrl: null,
        agentName: null,
        agentSkillsCount: null,
      };
    }

    const parsed = await response.json().catch(() => null);
    const card =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    if (!card) {
      return {
        agentCardUrl,
        agentCardReachable: false,
        a2aEndpointUrl: null,
        agentName: null,
        agentSkillsCount: null,
      };
    }

    return {
      agentCardUrl,
      agentCardReachable: true,
      a2aEndpointUrl:
        stringField(card, "url") ?? stringField(card, "endpointUrl"),
      agentName: stringField(card, "name"),
      agentSkillsCount: numberOfSkills(card),
    };
  } catch {
    return {
      agentCardUrl,
      agentCardReachable: false,
      a2aEndpointUrl: null,
      agentName: null,
      agentSkillsCount: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function maybeIncludeAgentCards(
  apps: WorkspaceAppSummary[],
  options: ListWorkspaceAppsOptions,
): Promise<WorkspaceAppSummary[]> {
  if (!options.includeAgentCards) return apps;
  return Promise.all(
    apps.map(async (app) => {
      if (app.status === "pending") return app;
      const metadata = await fetchAgentCardMetadata(app);
      return { ...app, ...metadata };
    }),
  );
}

async function workspaceAppDefaultVisibility(): Promise<WorkspaceAppVisibility> {
  const orgId = currentOrgId();
  if (!orgId) return "org";
  const setting = await getOrgSetting(
    orgId,
    WORKSPACE_APP_DEFAULT_VISIBILITY_KEY,
  );
  if (setting === null) return "org";
  if (setting.visibility === "private" || setting.visibility === "org") {
    return setting.visibility;
  }
  throw new Error(
    "Workspace app default visibility is invalid; refusing to widen access.",
  );
}

function appRecordTimestamp(value: string | null | undefined): number {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
}

async function ensureWorkspaceAppRecords(
  apps: WorkspaceAppSummary[],
  options: {
    persist?: boolean;
    recordOrgIds?: Map<string, string | null>;
  } = {},
): Promise<WorkspaceAppSummary[]> {
  const readyApps = apps.filter(
    (app) => app.status !== "pending" && !app.isDispatch,
  );
  const shouldPersist = options.persist !== false;
  if (readyApps.length === 0) {
    return apps;
  }

  // Read-only calls (persist: false) are allowed without an org; any call that
  // may write must have one before it touches the database.
  const orgId = shouldPersist ? requireWorkspaceAppOrgId() : null;
  const records = new Map<
    string,
    {
      ownerEmail: string;
      orgId: string | null;
      visibility: WorkspaceAppVisibility;
      orgEnabled: boolean;
    }
  >();
  const unresolvedIds: string[] = [];

  try {
    const metadata = await readWorkspaceAppMetadataSettings();
    const db = getDbExec();
    const existingRecords = new Map<
      string,
      {
        owner_email?: unknown;
        org_id?: unknown;
        visibility?: unknown;
        name?: unknown;
        description?: unknown;
        path?: unknown;
        org_enabled?: unknown;
      }
    >();
    for (let start = 0; start < readyApps.length; start += 500) {
      const ids = readyApps.slice(start, start + 500).map((app) => app.id);
      const result = await db.execute({
        sql: `SELECT id, owner_email, org_id, visibility, org_enabled, name, description, path
              FROM workspace_apps
              WHERE id IN (${ids.map(() => "?").join(", ")})`,
        args: ids,
      });
      for (const row of result.rows) {
        const id = cleanOptionalText((row as Record<string, unknown>).id);
        if (id) {
          existingRecords.set(id, row as Record<string, unknown>);
        }
      }
    }

    const overrides: Partial<WorkspaceAppMetadataSettings["apps"]> =
      metadata.apps;
    for (const app of readyApps) {
      const override = overrides[app.id];
      let existing = existingRecords.get(app.id);
      if (!existing) {
        if (!shouldPersist) {
          unresolvedIds.push(app.id);
          continue;
        }
        // Never infer ownership from the person who happened to list apps.
        // Legacy manifests without trusted creation metadata remain
        // ownerless until an admin-controlled migration/claim flow exists.
        const ownerEmail = cleanOptionalText(override?.createdBy) ?? "";
        const visibility: WorkspaceAppVisibility =
          override?.visibility === "private"
            ? "private"
            : override?.visibility === "org"
              ? "org"
              : app.visibility === "private"
                ? "private"
                : "org";
        const createdAt = appRecordTimestamp(app.createdAt);
        const inserted = await db.execute({
          sql: `INSERT INTO workspace_apps
                (id, owner_email, org_id, visibility, name, description, path, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO NOTHING`,
          args: [
            app.id,
            ownerEmail,
            orgId,
            visibility,
            app.name,
            app.description || null,
            app.path,
            createdAt,
            Date.now(),
          ],
        });
        if (inserted.rowsAffected > 0) {
          records.set(app.id, {
            ownerEmail,
            orgId,
            visibility,
            orgEnabled: true,
          });
          continue;
        }
        // Another listing won registration. Authorize against that row only,
        // without updating its owner, visibility, or organization.
        const winner = await db.execute({
          sql: "SELECT id, owner_email, org_id, visibility, org_enabled FROM workspace_apps WHERE id = ?",
          args: [app.id],
        });
        const registered: Record<string, unknown> | undefined = winner.rows[0];
        if (winner.rows.length === 0)
          throw workspaceAppAccessError("local-access-lookup-failed");
        if (winner.rows.length !== 1 || !registered || registered.id !== app.id)
          throw new Error("Invalid workspace app registration result.");
        existing = registered;
      }
      const existingOwnerEmail = cleanOptionalText(existing.owner_email) ?? "";
      const existingOrgId = cleanOptionalText(existing.org_id) ?? null;
      if (
        !existingRecords.has(app.id) ||
        !shouldPersist ||
        (existingOrgId && existingOrgId !== orgId)
      ) {
        records.set(app.id, {
          ownerEmail: existingOwnerEmail,
          orgId: existingOrgId,
          visibility: existing.visibility === "private" ? "private" : "org",
          orgEnabled:
            existing.org_enabled !== false &&
            existing.org_enabled !== 0 &&
            existing.org_enabled !== "false" &&
            existing.org_enabled !== "0",
        });
        continue;
      }

      const ownerEmail =
        cleanOptionalText(override?.createdBy) ?? existingOwnerEmail;
      const nextOrgId = existingOrgId;
      const nextDescription = app.description || null;
      const existingName =
        typeof existing.name === "string" ? existing.name : "";
      const existingDescription =
        typeof existing.description === "string" ? existing.description : null;
      const existingPath =
        typeof existing.path === "string" ? existing.path : "";
      const presentationChanged =
        existingName !== app.name ||
        existingDescription !== nextDescription ||
        existingPath !== app.path;
      const ownershipChanged =
        ownerEmail !== existingOwnerEmail || nextOrgId !== existingOrgId;

      if (presentationChanged || ownershipChanged) {
        await db.execute({
          sql: existingOrgId
            ? "UPDATE workspace_apps SET owner_email = ?, org_id = ?, name = ?, description = ?, path = ?, updated_at = ? WHERE id = ? AND org_id = ?"
            : "UPDATE workspace_apps SET owner_email = ?, org_id = ?, name = ?, description = ?, path = ?, updated_at = ? WHERE id = ? AND org_id IS NULL",
          args: [
            ownerEmail,
            nextOrgId,
            app.name,
            nextDescription,
            app.path,
            Date.now(),
            app.id,
            ...(existingOrgId ? [existingOrgId] : []),
          ],
        });
      }

      records.set(app.id, {
        ownerEmail,
        orgId: nextOrgId,
        visibility: existing.visibility === "private" ? "private" : "org",
        orgEnabled:
          existing.org_enabled !== false &&
          existing.org_enabled !== 0 &&
          existing.org_enabled !== "false" &&
          existing.org_enabled !== "0",
      });
    }

    if (unresolvedIds.length > 0) {
      console.warn(
        `[dispatch] unverified workspace app read has no access record for ${unresolvedIds.length} app(s); hidden from this response: ${unresolvedIds.join(", ")}`,
      );
    }
  } catch (error) {
    throw workspaceAccessRecordError(
      error,
      "[dispatch] workspace app access record lookup failed",
    );
  }

  for (const [id, record] of records) {
    options.recordOrgIds?.set(id, record.orgId);
  }

  return apps.map((app) => {
    const record = records.get(app.id);
    const owner = record?.ownerEmail.trim() || null;
    return record
      ? {
          ...app,
          visibility: record.visibility,
          owner,
          orgEnabled: record.orgEnabled,
        }
      : app;
  });
}

async function filterWorkspaceAppsByAccess(
  apps: WorkspaceAppSummary[],
  recordOrgIds: ReadonlyMap<string, string | null>,
): Promise<WorkspaceAppSummary[]> {
  let userEmail: string;
  try {
    userEmail = currentOwnerEmail();
  } catch {
    // coercion-ok: anonymous requests fail closed by receiving no app metadata.
    // App metadata is access-controlled. An anonymous request must not receive
    // the full registry simply because there is no caller to resolve.
    return [];
  }
  const orgId = currentOrgId() ?? undefined;
  const hasOtherOrgRecord = (app: WorkspaceAppSummary) => {
    const recordOrgId = recordOrgIds.get(app.id);
    return !!recordOrgId && recordOrgId !== orgId;
  };
  const visibleIds = new Set<string>();
  const candidates: WorkspaceAppSummary[] = [];
  const otherOrgApps: WorkspaceAppSummary[] = [];
  for (const app of apps) {
    if (hasOtherOrgRecord(app)) {
      otherOrgApps.push(app);
      continue;
    }
    if (app.orgEnabled === false) {
      if (app.owner?.trim().toLowerCase() === userEmail.toLowerCase()) {
        visibleIds.add(app.id);
      }
      continue;
    }
    if (app.status === "pending") {
      const viewerEmail = userEmail.toLowerCase();
      const creatorEmail = app.createdBy?.trim().toLowerCase();
      const ownerEmail = app.owner?.trim().toLowerCase();
      if (
        app.visibility !== "private" ||
        creatorEmail === viewerEmail ||
        ownerEmail === viewerEmail
      ) {
        visibleIds.add(app.id);
      }
      continue;
    }
    if (app.isDispatch) {
      let dispatchAccess: WorkspaceAppAccessCheck;
      try {
        dispatchAccess = await checkWorkspaceAppAccess("dispatch", {
          email: userEmail,
          ...(orgId ? { orgId } : {}),
        });
      } catch (error) {
        throw workspaceAccessRecordError(
          error,
          "[dispatch] workspace app Dispatch access check failed",
        );
      }
      if (typeof dispatchAccess !== "boolean") {
        throw workspaceAppAccessError(dispatchAccess.reason);
      }
      if (dispatchAccess === true) {
        visibleIds.add(app.id);
      }
      continue;
    }
    candidates.push(app);
  }

  if (candidates.length > 0) {
    try {
      const access = await resolveAccessMany(
        "workspace-app",
        candidates.map((app) => app.id),
        { userEmail, ...(orgId ? { orgId } : {}) },
        { skipResourceBody: true },
      );
      for (const id of access.keys()) visibleIds.add(id);
    } catch (error) {
      throw workspaceAccessRecordError(
        error,
        "[dispatch] workspace app batch access lookup failed",
      );
    }
  }

  const admittedFromRows = await Promise.all(
    otherOrgApps.map(async (app) => {
      let allowed: WorkspaceAppAccessCheck;
      try {
        allowed = await checkWorkspaceAppAccessFromRowsOutcome(app.id, {
          email: userEmail,
          ...(orgId ? { orgId } : {}),
        });
      } catch (error) {
        throw workspaceAccessRecordError(
          error,
          "[dispatch] workspace app row access check failed",
        );
      }
      if (allowed === true) return app.id;
      if (allowed === false) return null;
      throw workspaceAppAccessError(allowed.reason);
    }),
  );
  for (const id of admittedFromRows) {
    if (id) visibleIds.add(id);
  }

  return apps
    .filter((app) => visibleIds.has(app.id))
    .map((app) =>
      hasOtherOrgRecord(app)
        ? { ...app, orgEnabled: true, owner: null, createdBy: null }
        : app,
    );
}

async function filterOrganizationVisibleWorkspaceApps(
  apps: WorkspaceAppSummary[],
  orgId: string,
): Promise<WorkspaceAppSummary[]> {
  const readyApps = apps.filter(
    (app) => app.status === "ready" && !app.archived,
  );
  const visibleIds = new Set<string>();
  const db = getDb();

  for (let start = 0; start < readyApps.length; start += 500) {
    const batch = readyApps.slice(start, start + 500);
    const rows = await db
      .select({ id: workspaceApps.id })
      .from(workspaceApps)
      .where(
        and(
          eq(workspaceApps.orgId, orgId),
          eq(workspaceApps.visibility, "org"),
          eq(workspaceApps.orgEnabled, true),
          inArray(
            workspaceApps.id,
            batch.map((app) => app.id),
          ),
        ),
      );
    for (const row of rows) visibleIds.add(row.id);
  }

  return readyApps.filter((app) => visibleIds.has(app.id));
}

async function recordPendingWorkspaceApp(input: {
  appId: string;
  projectId: string | null;
  description: string;
  sourcePrompt: string;
  visibility: WorkspaceAppVisibility;
  communitySourceId?: string;
  branchName?: string | null;
  builderUrl?: string | null;
}) {
  const now = new Date().toISOString();
  const context = pendingWorkspaceAppContext();
  const raw = await readSettingsRecord();
  const pendingApps = parsePendingWorkspaceApps(raw.pendingApps);
  const contextId = context?.id ?? null;
  const samePendingEntry = (app: PendingWorkspaceApp) =>
    app.id === input.appId &&
    (app.contextId === contextId || (!!contextId && !app.contextId));
  const existing = pendingApps
    .filter((app) => !isPendingWorkspaceAppExpired(app))
    .find(samePendingEntry);
  const creatorEmail = currentOwnerEmail();
  const existingOwnerEmail = existing?.createdBy ?? existing?.owner;
  const communitySourceId =
    normalizeCommunitySourceId(input.communitySourceId) ??
    normalizeCommunitySourceId(existing?.communitySourceId);
  if (
    existingOwnerEmail &&
    existingOwnerEmail.trim().toLowerCase() !== creatorEmail.toLowerCase()
  ) {
    throw new Error(
      `Workspace app "${input.appId}" is already being created by another member.`,
    );
  }
  const next: PendingWorkspaceApp = {
    id: input.appId,
    name: titleCase(input.appId),
    description:
      input.description ||
      "Builder is creating this app. The workspace path becomes live after the branch is merged and deployed.",
    path: `/${input.appId}`,
    builderUrl: input.builderUrl?.trim() || null,
    branchName: input.branchName?.trim() || null,
    projectId: input.projectId,
    contextId: context?.id ?? null,
    contextLabel: context?.label ?? null,
    visibility: input.visibility,
    ...(communitySourceId ? { communitySourceId } : {}),
    createdBy: existing?.createdBy ?? existing?.owner ?? creatorEmail,
    owner: existing?.owner ?? existing?.createdBy ?? creatorEmail,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    expiresAt: pendingWorkspaceAppExpiresAt(existing?.createdAt || now),
  };

  await putSetting(
    scopedSettingsKey(),
    {
      ...raw,
      pendingApps: [
        next,
        ...pendingApps.filter((app) => !samePendingEntry(app)),
      ].slice(0, MAX_PENDING_APPS),
    },
    scopedSettingsWriteOptions(),
  );

  await writeWorkspaceAppMetadataOverride({
    appId: input.appId,
    name: null,
    description: input.description,
    generated: true,
    sourcePrompt: input.sourcePrompt,
    updatedBy: creatorEmail,
    createdBy: next.createdBy,
    visibility: input.visibility,
    communitySourceId,
  });

  await recordAudit({
    action: "workspace-app.pending",
    targetType: "workspace-app",
    targetId: input.appId,
    summary: "Started Builder branch for workspace app creation",
    metadata: {
      builderBranchUrlConfigured: !!next.builderUrl,
      branchName: next.branchName,
      projectIdConfigured: !!next.projectId,
      contextLabel: next.contextLabel,
    },
  });
}

function readWorkspaceAppsFromEnv(): WorkspaceAppSummary[] | null {
  const raw = process.env[WORKSPACE_APPS_ENV_KEY];
  if (!raw) return null;
  try {
    const apps = parseWorkspaceAppsManifest(JSON.parse(raw));
    if (apps) return apps;
    console.warn(
      `[dispatch] Could not parse Workspace app manifest from ${WORKSPACE_APPS_ENV_KEY}; skipping source`,
    );
  } catch (error) {
    if (error instanceof WorkspaceGatewayConfigurationError) throw error;
    console.warn(
      `[dispatch] Could not read Workspace app manifest from ${WORKSPACE_APPS_ENV_KEY}; skipping source`,
    );
  }
  return null;
}

async function readWorkspaceAppsFromGateway(
  appId?: string | null,
): Promise<WorkspaceAppDiscovery | null> {
  try {
    return await readWorkspaceAppsFromGatewayOnce(appId);
  } catch (error) {
    if (
      !(error instanceof ActionContractError) ||
      error instanceof WorkspaceAppsGatewayAuthorizationError ||
      !TRANSIENT_WORKSPACE_GATEWAY_ERROR_CODES.has(error.errorCode)
    ) {
      throw error;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, WORKSPACE_APPS_GATEWAY_RETRY_DELAY_MS),
    );
    return readWorkspaceAppsFromGatewayOnce(appId);
  }
}

async function workspaceGatewayResponseError(
  response: Response,
): Promise<ActionContractError> {
  const gatewayError = new ActionContractError(
    `Workspace apps gateway returned HTTP ${response.status}.`,
    { statusCode: 503, errorCode: `workspace_gateway_http_${response.status}` },
  );
  if (response.status !== 500) return gatewayError;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return gatewayError;
  }
  return isWorkspaceAccessRecordFailure(response.status, body)
    ? workspaceAppAccessError("access-record-failed")
    : gatewayError;
}

async function readWorkspaceAppsFromGatewayOnce(
  appId?: string | null,
): Promise<WorkspaceAppDiscovery | null> {
  const configuredBase = getAppConfig().workspace.gatewayUrl?.trim();
  if (!configuredBase) return null;
  const baseUrl = workspaceGatewayBaseUrl();
  if (!baseUrl) return null;

  const requestContext = getRequestContext();
  const isLocalGateway = isLocalWorkspaceGateway(baseUrl);
  const requestOrigin = requestContext?.requestOrigin;
  const isSameOriginGateway = requestOrigin
    ? (() => {
        try {
          return new URL(requestOrigin).origin === baseUrl.origin;
        } catch {
          // coercion-ok: an invalid request origin cannot prove a self-fetch.
          return false;
        }
      })()
    : false;
  if (isSameOriginGateway && !isLocalGateway) return null;

  const authHeaders: Record<string, string> = {};
  if (requestContext?.userEmail) {
    let orgDomain: string | undefined;
    let orgSecret: string | undefined;
    if (requestContext.orgId) {
      try {
        orgDomain =
          (await getOrgDomain(requestContext.orgId))?.trim().toLowerCase() ||
          undefined;
      } catch {
        throw new WorkspaceAppsGatewayAuthorizationError(
          503,
          "workspace_gateway_org_domain_unavailable",
          "Workspace apps gateway organization domain could not be read.",
        );
      }
    }
    // The hosted registry is keyed by organization domain, so an org that has
    // none (a new Builder-connected account) has no hosted workspace to read.
    // A failed domain lookup still throws above.
    if (requestContext.orgId && !orgDomain) return { kind: "domainless" };
    if (requestContext.orgId) {
      try {
        orgSecret =
          (await getOrgA2ASecret(requestContext.orgId))?.trim() || undefined;
      } catch {
        throw new WorkspaceAppsGatewayAuthorizationError(
          503,
          "workspace_gateway_org_a2a_secret_unavailable",
          "Workspace apps gateway organization A2A secret could not be read.",
        );
      }
    }
    // The receiver drops the user from any user token that verifies only with an
    // organization secret, so a member's own request is signed with the
    // deployment secret to stay named.
    const delegatedMember =
      requestContext.a2aIdentityAssurance === "org-member";
    const signingSecret = delegatedMember ? orgSecret : getGlobalA2ASecret();
    const allowLocalUnauthenticatedRequest = isLocalGateway && !signingSecret;
    if (!signingSecret && !allowLocalUnauthenticatedRequest) {
      throw new WorkspaceAppsGatewayAuthorizationError(
        503,
        "workspace_gateway_a2a_secret_missing",
        "Workspace apps gateway cannot authenticate because no A2A secret is configured.",
      );
    }
    if (!allowLocalUnauthenticatedRequest) {
      try {
        const token = await signA2AToken(
          requestContext.userEmail,
          orgDomain,
          delegatedMember ? orgSecret : undefined,
          {
            expiresIn: "1m",
            preferGlobalSecret: !delegatedMember,
            audience: canonicalA2AAudience(
              baseUrl.toString(),
              getConfiguredAppBasePath() || undefined,
            ),
          },
        );
        authHeaders.Authorization = `Bearer ${token}`;
      } catch {
        throw new WorkspaceAppsGatewayAuthorizationError(
          503,
          "workspace_gateway_token_signing_failed",
          "Workspace apps gateway could not sign the authenticated request.",
        );
      }
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    WORKSPACE_APPS_GATEWAY_TIMEOUT_MS,
  );
  const attempt: WorkspaceAppsGatewayAttempt = {
    startedAt: Date.now(),
    gateway: `${baseUrl.origin}${baseUrl.pathname.replace(/\/+$/, "")}`,
  };

  const gatewayUrl = (pathname: string): URL => {
    const url = new URL(baseUrl.toString());
    const basePath = url.pathname.replace(/\/+$/, "");
    url.pathname = `${basePath}${pathname}` || "/";
    url.search = "";
    url.hash = "";
    return url;
  };

  const protectionHeaders = resolveVercelDeploymentProtectionHeaders(
    baseUrl.toString(),
  );
  const headers = {
    accept: "application/json",
    ...authHeaders,
    ...protectionHeaders,
  };
  const protectedRedirect = protectionHeaders["x-vercel-protection-bypass"]
    ? { redirect: "manual" as const }
    : {};
  const readAppsResponse = async (response: Response) => {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ActionContractError(
        "Workspace apps gateway returned an unreadable response.",
        {
          statusCode: 503,
          errorCode: "workspace_gateway_invalid_response",
        },
      );
    }
    const apps = parseWorkspaceAppsGatewayResponse(payload);
    if (!apps) {
      throw new ActionContractError(
        "Workspace apps gateway returned an invalid response.",
        {
          statusCode: 503,
          errorCode: "workspace_gateway_invalid_response",
        },
      );
    }
    return { kind: "apps" as const, apps };
  };

  try {
    if (isLocalGateway) {
      const localResponse = await fetch(
        gatewayUrl(WORKSPACE_APPS_GATEWAY_PATH),
        {
          headers,
          ...protectedRedirect,
          signal: controller.signal,
        },
      );
      noteWorkspaceAppsGatewayResponse(attempt, localResponse);
      if (localResponse.status === 401 || localResponse.status === 403) {
        throw new WorkspaceAppsGatewayAuthorizationError(
          localResponse.status,
          "workspace_gateway_rejected",
        );
      }
      if (localResponse.status !== 404 && localResponse.status !== 200) {
        throw await workspaceGatewayResponseError(localResponse);
      }
      if (localResponse.status === 200) {
        return await readAppsResponse(localResponse);
      }
    }

    if (isSameOriginGateway || !authHeaders.Authorization) return null;
    const actionUrl = gatewayUrl(WORKSPACE_APPS_ACTION_PATH);
    actionUrl.searchParams.set("includeAgentCards", "false");
    actionUrl.searchParams.set("audience", "all");
    if (appId) actionUrl.searchParams.set("appId", appId);
    const actionResponse = await fetch(actionUrl, {
      headers,
      ...protectedRedirect,
      signal: controller.signal,
    });
    noteWorkspaceAppsGatewayResponse(attempt, actionResponse);
    if (actionResponse.status === 401 || actionResponse.status === 403) {
      throw new WorkspaceAppsGatewayAuthorizationError(
        actionResponse.status,
        "workspace_gateway_rejected",
      );
    }
    if (actionResponse.status === 404) return null;
    if (actionResponse.status !== 200) {
      throw await workspaceGatewayResponseError(actionResponse);
    }
    return await readAppsResponse(actionResponse);
  } catch (error) {
    if (error instanceof ActionContractError) {
      logWorkspaceAppsGatewayFailure(error, attempt, undefined);
      throw error;
    }
    const timedOut = controller.signal.aborted;
    const failure = new ActionContractError(
      timedOut
        ? "Workspace apps gateway did not answer in time."
        : "Workspace apps gateway could not be reached.",
      {
        statusCode: 503,
        errorCode: timedOut
          ? "workspace_gateway_timeout"
          : "workspace_gateway_unavailable",
      },
    );
    logWorkspaceAppsGatewayFailure(failure, attempt, error);
    throw failure;
  } finally {
    clearTimeout(timeout);
  }
}

function workspaceAppsManifestCandidates(): string[] {
  const candidates: string[] = [];
  try {
    candidates.push(
      path.join(process.cwd(), ".agent-native", WORKSPACE_APPS_MANIFEST_FILE),
      path.join(process.cwd(), WORKSPACE_APPS_MANIFEST_FILE),
    );
  } catch {
    // Some edge runtimes do not expose process.cwd().
  }
  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(
      path.join(moduleDir, ".agent-native", WORKSPACE_APPS_MANIFEST_FILE),
      path.join(moduleDir, WORKSPACE_APPS_MANIFEST_FILE),
    );
  } catch {
    // Some edge runtimes expose non-file module URLs. The env manifest still
    // works there, so skip file-relative candidates.
  }
  return candidates;
}

function readWorkspaceAppsFromManifestFile(): WorkspaceAppSummary[] | null {
  for (const file of workspaceAppsManifestCandidates()) {
    if (!fs.existsSync(file)) continue;
    try {
      const apps = parseWorkspaceAppsManifest(readJson(file));
      if (apps) return apps;
    } catch (error) {
      if (error instanceof WorkspaceGatewayConfigurationError) throw error;
      console.warn(
        `[dispatch] Could not read Workspace app manifest ${file}; skipping source`,
      );
    }
  }
  return null;
}

// The checked-in `.agent-native/workspace-apps.json` overrides are what a
// workspace deploy copies into the served manifest; local discovery reads the
// same `icon` so a local app shows the icon it will have once deployed. A file
// that exists but cannot be read fails here as it fails the deploy.
function readWorkspaceAppIconOverrides(
  workspaceRoot: string,
): Map<string, string> {
  const file = path.join(
    workspaceRoot,
    ".agent-native",
    WORKSPACE_APPS_MANIFEST_FILE,
  );
  const icons = new Map<string, string>();
  const parsed: unknown = readJson(file);
  if (parsed === null) return icons;
  const entries: unknown =
    typeof parsed === "object" && "apps" in parsed ? parsed.apps : parsed;
  if (!Array.isArray(entries)) {
    throw new Error(`${file} must contain an apps array.`);
  }
  for (const entry of entries) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof entry.id === "string" &&
      typeof entry.icon === "string" &&
      entry.icon.trim()
    )
      icons.set(entry.id.trim(), entry.icon.trim());
  }
  return icons;
}

async function readWorkspaceAppsFromFilesystem(
  workspaceRoot: string,
): Promise<WorkspaceAppSummary[] | null> {
  const { appsDir, includes } =
    await resolveDiscoveredWorkspaceAppPaths(workspaceRoot);
  if (!fs.existsSync(appsDir)) return null;
  const icons = readWorkspaceAppIconOverrides(workspaceRoot);

  const apps: WorkspaceAppSummary[] = [];
  for (const entry of fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith(".") &&
        includes(entry.name),
    )) {
    const appDir = path.join(appsDir, entry.name);
    let pkg: any;
    try {
      pkg = readJson(path.join(appDir, "package.json"));
    } catch (error) {
      console.warn(
        `[dispatch] Could not read workspace app ${entry.name}; skipping app`,
        error,
      );
      continue;
    }
    if (!pkg) continue;
    const routeAccess = workspaceAppRouteAccessFromPackageJson(pkg);
    const metadata = workspaceAppMetadataFromRecord(pkg);
    let configuredHomePath: string | undefined;
    let inferredHomePath: "/" | undefined;
    try {
      configuredHomePath = await readConfiguredWorkspaceAppHomePath(appDir);
      if (configuredHomePath === undefined) {
        inferredHomePath = inferWorkspaceAppRootHomePath(appDir);
      }
    } catch (error) {
      console.warn(
        `[dispatch] Could not discover workspace app ${entry.name}; skipping app`,
        error,
      );
      continue;
    }
    const icon = icons.get(entry.name);
    apps.push({
      id: entry.name,
      ...(icon ? { icon } : {}),
      name: pkg.displayName || titleCase(entry.name),
      description: pkg.description || "",
      path: `/${entry.name}`,
      homePath: normalizeWorkspaceAppHomePath(
        configuredHomePath ?? inferredHomePath,
      ),
      url: workspaceAppUrl(`/${entry.name}`),
      isDispatch: entry.name === "dispatch",
      audience:
        workspaceAppAudienceFromPackageJson(pkg) ??
        DEFAULT_WORKSPACE_APP_AUDIENCE,
      publicPaths: routeAccess.publicPaths,
      protectedPaths: routeAccess.protectedPaths,
      status: "ready",
      ...metadata,
    });
  }
  apps.sort(sortWorkspaceApps);

  return apps.length ? apps : null;
}

export function getEnvBuilderProjectId(): string | null {
  return (
    process.env.DISPATCH_BUILDER_PROJECT_ID ||
    process.env.BUILDER_BRANCH_PROJECT_ID ||
    process.env.BUILDER_PROJECT_ID ||
    null
  );
}

export async function getWorkspaceInfo(): Promise<WorkspaceInfo> {
  const rootPath = findWorkspaceRoot();
  if (!rootPath) {
    return {
      name: null,
      displayName: null,
      rootPath: null,
      appCount: 0,
      builderWorkspaceUrl: resolvedBuilderWorkspaceUrl(),
    };
  }
  const pkg = readJson(path.join(rootPath, "package.json"));
  const rawName = typeof pkg?.name === "string" ? pkg.name.trim() : "";
  const name = rawName.replace(/^@[^/]+\//, "") || null;
  const rawDisplay =
    typeof pkg?.displayName === "string" ? pkg.displayName.trim() : "";
  const displayName = rawDisplay || (name ? titleCase(name) : null);
  let appCount = 0;
  const { appsDir, includes } =
    await resolveDiscoveredWorkspaceAppPaths(rootPath);
  if (fs.existsSync(appsDir)) {
    try {
      appCount = fs
        .readdirSync(appsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && includes(entry.name)).length;
    } catch {
      appCount = 0;
    }
  }
  return {
    name,
    displayName,
    rootPath,
    appCount,
    builderWorkspaceUrl: resolvedBuilderWorkspaceUrl(),
  };
}

type AppMetadataDefaults = Map<
  string,
  Pick<WorkspaceAppSummary, "name" | "description">
>;

async function applyArchivedAndPending(
  apps: WorkspaceAppSummary[],
  defaults?: AppMetadataDefaults,
): Promise<WorkspaceAppSummary[]> {
  const [withPending, archivedIds, metadataSettings] = await Promise.all([
    appendPendingWorkspaceApps(apps),
    listArchivedAppIds(),
    readWorkspaceAppMetadataSettings().catch((error: unknown) => {
      throw workspaceAccessRecordError(
        error,
        "[dispatch] workspace app metadata lookup failed",
      );
    }),
  ]);
  const archivedSet = new Set(archivedIds);
  const annotated = withPending.map((app) => {
    defaults?.set(app.id, { name: app.name, description: app.description });
    const withMetadata = applyWorkspaceAppMetadataOverride(
      app,
      metadataSettings,
    );
    return {
      ...withMetadata,
      workspaceSso: isWorkspaceSsoAppUrl(withMetadata, {
        nodeEnv: process.env.NODE_ENV,
        registryRaw: process.env.IDENTITY_SSO_APP_REGISTRY_JSON,
        environmentLane: requestEnvironmentLane(),
      }),
      ...(archivedSet.has(app.id) ? { archived: true } : {}),
    };
  });
  return annotated;
}

function filterAppsByAudience(
  apps: WorkspaceAppSummary[],
  audience: ListWorkspaceAppsOptions["audience"],
): WorkspaceAppSummary[] {
  if (!audience || audience === "all") return apps;
  return apps.filter(
    (app) =>
      (app.audience ?? DEFAULT_WORKSPACE_APP_AUDIENCE) ===
      normalizeWorkspaceAppAudience(audience),
  );
}

export async function updateWorkspaceAppMetadata(input: {
  appId: string;
  name?: string | null;
  description?: string | null;
  whenToUse?: string[] | null;
}): Promise<WorkspaceAppSummary> {
  const appId = input.appId.trim();
  assertValidWorkspaceAppId(appId);
  requireWorkspaceAppOrgId();
  const role = await requestOwnerRole();
  if (role !== "owner" && role !== "admin") {
    throw new WorkspaceAppMetadataAuthorizationError();
  }

  const defaults: AppMetadataDefaults = new Map();
  const apps = await listWorkspaceAppsWithPrincipal(
    {
      includeAgentCards: false,
      includeArchived: true,
    },
    "user",
    defaults,
  );
  const app = apps.find((candidate) => candidate.id === appId);
  if (!app) throw new Error(`Workspace app "${appId}" was not found.`);

  const nameProvided = Object.hasOwn(input, "name") && input.name !== undefined;
  const descriptionProvided =
    Object.hasOwn(input, "description") && input.description !== undefined;
  const whenToUseProvided =
    Object.hasOwn(input, "whenToUse") && input.whenToUse !== undefined;
  const metadataOverride: Parameters<
    typeof writeWorkspaceAppMetadataOverride
  >[0] = {
    appId,
    updatedBy: currentOwnerEmail(),
  };
  if (nameProvided) metadataOverride.name = input.name?.trim() ?? null;
  if (descriptionProvided) {
    metadataOverride.description = input.description?.trim() ?? null;
  }
  if (whenToUseProvided) metadataOverride.whenToUse = input.whenToUse ?? [];
  if (nameProvided || descriptionProvided) metadataOverride.generated = false;
  const settings = await writeWorkspaceAppMetadataOverride(metadataOverride);
  const updated = applyWorkspaceAppMetadataOverride(
    { ...app, ...defaults.get(appId) },
    settings,
  );
  invalidateOrgAppsDirectoryCache();

  await recordAudit({
    action: "workspace-app.metadata-updated",
    targetType: "workspace-app",
    targetId: appId,
    summary: `Updated workspace app details for ${updated.name}`,
    metadata: {
      name: updated.name,
      descriptionConfigured: !!updated.description,
      whenToUseCount: updated.whenToUse?.length ?? 0,
    },
  });

  return {
    ...app,
    name: updated.name,
    description: updated.description,
    ...(updated.whenToUse !== undefined
      ? { whenToUse: updated.whenToUse }
      : {}),
  };
}

async function listWorkspaceAppsWithPrincipal(
  options: ListWorkspaceAppsOptions = {},
  principal: "user" | "organization" = "user",
  defaults?: AppMetadataDefaults,
): Promise<WorkspaceAppSummary[]> {
  const finalize = async (
    apps: WorkspaceAppSummary[],
    { persist = true }: FinalizeWorkspaceAppsOptions = {},
  ) => {
    const targetedApps = options.appId
      ? apps.filter((app) => app.id === options.appId)
      : apps;
    const annotated = await applyArchivedAndPending(targetedApps, defaults);
    const requestedApps = options.appId
      ? annotated.filter((app) => app.id === options.appId)
      : annotated;
    const recordOrgIds = new Map<string, string | null>();
    const recorded = await ensureWorkspaceAppRecords(requestedApps, {
      persist: persist && currentOrgId() !== null,
      recordOrgIds,
    });
    const listed = options.includeArchived
      ? recorded
      : recorded.filter((app) => !app.archived);
    const candidates = filterAppsByAudience(listed, options.audience);
    const visible =
      principal === "organization"
        ? await filterOrganizationVisibleWorkspaceApps(
            candidates,
            requireWorkspaceAppOrgId(),
          )
        : await filterWorkspaceAppsByAccess(candidates, recordOrgIds);
    return maybeIncludeAgentCards(visible, options);
  };
  let gatewayDenial: WorkspaceAppsGatewayAuthorizationError | null = null;
  let gatewayApps: WorkspaceAppDiscovery | null = null;
  try {
    gatewayApps = await readWorkspaceAppsFromGateway(options.appId);
  } catch (error) {
    if (!(error instanceof WorkspaceAppsGatewayAuthorizationError)) throw error;
    gatewayDenial = error;
  }
  if (gatewayApps?.kind === "apps") {
    return finalize(gatewayApps.apps);
  }
  if (gatewayDenial && gatewayDenial.statusCode >= 500) {
    throw gatewayDenial;
  }
  const unverified =
    gatewayDenial !== null || gatewayApps?.kind === "domainless";

  const workspaceRoot = findWorkspaceRoot();
  const localFilesystemApps =
    workspaceRoot && isLocalAppCreationRuntime()
      ? await readWorkspaceAppsFromFilesystem(workspaceRoot)
      : null;
  if (localFilesystemApps) {
    warnWorkspaceAppsGatewayDenial(gatewayDenial, "local filesystem");
    return finalize(localFilesystemApps, { persist: !unverified });
  }

  const manifestApps =
    readWorkspaceAppsFromEnv() ?? readWorkspaceAppsFromManifestFile();
  if (manifestApps) {
    warnWorkspaceAppsGatewayDenial(gatewayDenial, "deployment manifest");
    return finalize(manifestApps, { persist: !unverified });
  }

  // With no local filesystem or manifest to answer, a 401 means this
  // deployment's own credentials are wrong, which someone has to see. A 403
  // means the registry will not show this reader its apps, so they get the
  // deployment's own list instead, and none of it is recorded. (A manifest
  // answers earlier for both, with the warning above.)
  if (gatewayDenial && gatewayDenial.statusCode !== 403) {
    throw gatewayDenial;
  }
  warnWorkspaceAppsGatewayDenial(gatewayDenial, "deployment's own app list");

  if (!workspaceRoot) {
    return finalize(
      [
        {
          id: "dispatch",
          name: "Dispatch",
          description: "Workspace control plane",
          path: "/dispatch",
          homePath: "/home",
          url: workspaceAppUrl("/dispatch"),
          isDispatch: true,
          audience: DEFAULT_WORKSPACE_APP_AUDIENCE,
          publicPaths: [],
          protectedPaths: [],
          status: "ready",
        },
      ],
      { persist: !unverified },
    );
  }

  const apps = await readWorkspaceAppsFromFilesystem(workspaceRoot);
  if (apps) return finalize(apps, { persist: !unverified });
  return finalize([], { persist: !unverified });
}

export function listWorkspaceApps(
  options: ListWorkspaceAppsOptions = {},
): Promise<WorkspaceAppSummary[]> {
  return listWorkspaceAppsWithPrincipal(options, "user");
}

export async function listOrganizationVisibleWorkspaceApps(): Promise<
  WorkspaceAppSummary[]
> {
  requireWorkspaceAppOrgId();
  return listWorkspaceAppsWithPrincipal(
    { includeAgentCards: false, includeArchived: false, audience: "all" },
    "organization",
  );
}

const ADDABLE_TEMPLATES: AvailableWorkspaceTemplate[] = [
  {
    name: "mail",
    label: "Mail",
    hint: "Email client with keyboard shortcuts and AI triage",
    icon: "Mail",
    color: "#3B82F6",
    colorRgb: "59 130 246",
    core: true,
  },
  {
    name: "calendar",
    label: "Calendar",
    hint: "Manage events, sync, and public booking",
    icon: "CalendarMonth",
    color: "#8B5CF6",
    colorRgb: "139 92 246",
    core: true,
  },
  {
    name: "content",
    label: "Content",
    hint: "Write and organize with agent assistance",
    icon: "FileText",
    color: "#10B981",
    colorRgb: "16 185 129",
    core: true,
  },
  {
    name: "slides",
    label: "Slides",
    hint: "Generate and edit React presentations",
    icon: "Presentation",
    color: "#EC4899",
    colorRgb: "236 72 153",
    core: true,
  },
  {
    name: "clips",
    label: "Clips",
    hint: "Screen recording, meeting notes, and voice dictation",
    icon: "ScreenShare",
    color: "#625DF5",
    colorRgb: "98 93 245",
    core: true,
  },
  {
    name: "brain",
    label: "Brain",
    hint: "Cited company knowledge from Slack, meetings, transcripts, and decisions",
    icon: "Brain",
    color: "#8B5CF6",
    colorRgb: "139 92 246",
    core: true,
  },
  {
    name: "assets",
    label: "Assets",
    hint: "Upload, organize, search, and generate on-brand images and videos",
    icon: "Photo",
    color: "#0F766E",
    colorRgb: "15 118 110",
    core: true,
  },
  {
    name: "analytics",
    label: "Analytics",
    hint: "Connect data sources, prompt for charts",
    icon: "ChartBar",
    color: "#F59E0B",
    colorRgb: "245 158 11",
    core: true,
  },
  {
    name: "forms",
    label: "Forms",
    hint: "Create, edit, and manage forms",
    icon: "ClipboardList",
    color: "#06B6D4",
    colorRgb: "6 182 212",
    core: true,
  },
  {
    name: "contracts",
    label: "Contracts",
    hint: "Review assumptions, feedback, and proof for coding-agent work",
    icon: "Contract",
    color: "#4F46E5",
    colorRgb: "79 70 229",
    core: false,
  },
  {
    name: "design",
    label: "Design",
    hint: "Create and edit visual designs with agent assistance",
    icon: "Brush",
    color: "#F472B6",
    colorRgb: "244 114 182",
    core: true,
  },
];

export async function listAvailableWorkspaceTemplates(): Promise<
  AvailableWorkspaceTemplate[]
> {
  if (!isLocalAppCreationRuntime()) return [];

  const installed = new Set(
    (await listWorkspaceApps({ includeArchived: true })).map((app) => app.id),
  );
  return ADDABLE_TEMPLATES.filter((tpl) => !installed.has(tpl.name));
}

const SCAFFOLD_TIMEOUT_MS = 90_000;

export async function scaffoldWorkspaceAppFromTemplate(input: {
  template: string;
  appId?: string | null;
}): Promise<{
  appId: string;
  template: string;
  output: string;
  accessRegistration?: "operator-action-required";
  auditStatus?: "reconciliation-required";
}> {
  const builderWorkspaceUrl = resolvedBuilderWorkspaceUrl();
  if (builderWorkspaceUrl) {
    throw new Error(builderManagedCreationResult(builderWorkspaceUrl).message);
  }
  if (!isLocalAppCreationRuntime()) {
    throw new Error(
      "Scaffolding from Dispatch is only available in local development. " +
        "Use the Builder branch flow on a deployed workspace.",
    );
  }
  requireWorkspaceAppOrgId();
  const template = input.template.trim();
  if (!template) throw new Error("template is required");
  if (!ADDABLE_TEMPLATES.some((tpl) => tpl.name === template)) {
    throw new Error(`Unknown template "${template}".`);
  }

  const appId = (input.appId?.trim() || template).toLowerCase();
  assertValidWorkspaceAppId(appId);

  await assertPendingWorkspaceAppCreationAvailable(appId);
  await assertWorkspaceAppIdRegisteredFree(appId);

  const workspaceRoot = findWorkspaceRoot();
  if (!workspaceRoot) {
    throw new Error("No agent-native workspace detected for scaffolding.");
  }
  // `add-app` writes where agent-native.json points; discovery reads the full
  // config, so the two must agree or the new app is never found.
  const [{ appsDir, includes }, discovered] = await Promise.all([
    resolveScaffoldWorkspaceAppPaths(workspaceRoot),
    resolveDiscoveredWorkspaceAppPaths(workspaceRoot),
  ]);
  if (discovered.appsDir !== appsDir) {
    throw new Error(
      `The workspace's apps directory is set only in agent-native.config.ts, which add-app cannot read. Set deployment.workspace.appsDirectory in agent-native.json too.`,
    );
  }
  if (!includes(appId) || !discovered.includes(appId)) {
    throw new Error(
      `App id ${appId} does not match the workspace appInclude patterns.`,
    );
  }
  const appDir = path.join(appsDir, appId);
  if (fs.existsSync(appDir)) {
    throw new Error(
      `${path.relative(workspaceRoot, appDir) || appDir} already exists.`,
    );
  }

  const visibility = await workspaceAppDefaultVisibility();
  const creatorEmail = currentOwnerEmail();
  let output: string;
  try {
    output = await runScaffoldCli({
      cwd: workspaceRoot,
      args: ["add-app", appId, "--template", template],
    });
  } catch (error) {
    if (fs.existsSync(appDir)) {
      noteExternalWrite("local-disk");
      fs.rmSync(appDir, { recursive: true, force: true });
    }
    throw error;
  }

  try {
    await writeWorkspaceAppMetadataOverride({
      appId,
      name: null,
      description: null,
      updatedBy: creatorEmail,
      createdBy: creatorEmail,
      visibility,
    });
  } catch (error) {
    if (fs.existsSync(appDir)) {
      noteExternalWrite("local-disk");
      fs.rmSync(appDir, { recursive: true, force: true });
    }
    throw error;
  }

  // The CLI and ownership metadata have committed. Never ask the caller
  // to repeat them, even if audit or access registration now needs repair.
  let auditFailed = false;
  try {
    await recordAudit({
      action: "workspace-app.scaffolded",
      targetType: "workspace-app",
      targetId: appId,
      summary: `Scaffolded apps/${appId} from ${template}`,
      metadata: { template },
    });
  } catch (error) {
    auditFailed = true;
    console.error(
      "[dispatch] workspace app scaffold committed, audit reconciliation required",
      {
        appId,
        ...workspaceAccessFailureDiagnostic(error),
      },
    );
  }
  const completed = {
    appId,
    template,
    output,
    ...(auditFailed ? { auditStatus: "reconciliation-required" as const } : {}),
  };
  try {
    await ensureWorkspaceAppRecords([
      {
        id: appId,
        name: titleCase(appId),
        description: "",
        path: `/${appId}`,
        homePath: "/home",
        url: workspaceAppUrl(`/${appId}`),
        isDispatch: false,
        audience: DEFAULT_WORKSPACE_APP_AUDIENCE,
        publicPaths: [],
        protectedPaths: [],
        status: "ready",
        createdBy: currentOwnerEmail(),
        visibility,
      },
    ]);
  } catch (error) {
    if (!isActionContractError(error)) throw error;
    if (
      error.statusCode === 500 &&
      error.errorCode === "workspace_app_access_record_failed"
    ) {
      return { ...completed, accessRegistration: "operator-action-required" };
    }
    if (
      error.statusCode !== 503 ||
      error.errorCode !== "workspace_app_access_unavailable"
    )
      throw error;
  } finally {
    invalidateOrgAppsDirectoryCache();
  }

  return completed;
}

function runScaffoldCli(input: {
  cwd: string;
  args: string[];
}): Promise<string> {
  return new Promise((resolve, reject) => {
    noteExternalWrite("child-process");
    // pnpm is a pnpm.cmd shim on Windows, which Node starts only through a
    // shell. The app id is validated and the template comes from an allowlist,
    // so one joined command line is safe there.
    const args = ["exec", "agent-native", ...input.args];
    const windows = process.platform === "win32";
    const child = spawn(
      windows ? ["pnpm", ...args].join(" ") : "pnpm",
      windows ? [] : args,
      {
        cwd: input.cwd,
        shell: windows,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, CI: "1", FORCE_COLOR: "0" },
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });
    const timer = setTimeout(() => {
      if (windows && child.pid) {
        // The child is cmd.exe, so stop its whole tree before the caller
        // removes the app folder. taskkill returns once the tree is gone.
        spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      } else {
        child.kill("SIGTERM");
      }
      reject(
        new Error(
          `Scaffold timed out after ${Math.round(SCAFFOLD_TIMEOUT_MS / 1000)}s`,
        ),
      );
    }, SCAFFOLD_TIMEOUT_MS);
    timer.unref();
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve([stdout, stderr].filter(Boolean).join("\n").trim());
        return;
      }
      const detail = (stderr || stdout || "").trim() || `exit code ${code}`;
      reject(new Error(`Scaffold failed: ${detail}`));
    });
  });
}

export async function getAppCreationSettings(): Promise<AppCreationSettings> {
  const envBuilderProjectId = getEnvBuilderProjectId();
  const raw = await readSettingsRecord();
  const hasSavedBuilderProjectId = Object.prototype.hasOwnProperty.call(
    raw,
    "builderProjectId",
  );
  const savedBuilderProjectId =
    typeof raw?.builderProjectId === "string" && raw.builderProjectId.trim()
      ? raw.builderProjectId.trim()
      : null;
  const enableBuilder =
    process.env.ENABLE_BUILDER === "true" || process.env.ENABLE_BUILDER === "1";
  const effectiveBuilderProjectId = hasSavedBuilderProjectId
    ? savedBuilderProjectId
    : envBuilderProjectId ||
      (enableBuilder ? getBuilderBranchProjectId() : null);

  return {
    builderProjectId: effectiveBuilderProjectId,
    builderProjectIdSource: hasSavedBuilderProjectId
      ? "dispatch"
      : envBuilderProjectId
        ? "env"
        : effectiveBuilderProjectId
          ? "default"
          : "unset",
    envBuilderProjectId,
    savedBuilderProjectId,
    builderBranchingEnabled: !!effectiveBuilderProjectId,
  };
}

async function persistProvisionedBuilderProjectId(
  builderProjectId: string,
): Promise<void> {
  const raw = await readSettingsRecord();

  await putSetting(
    scopedSettingsKey(),
    { ...raw, builderProjectId },
    scopedSettingsWriteOptions(),
  );
  await recordAudit({
    action: "settings.updated",
    targetType: "dispatch-app-creation-settings",
    targetId: SETTINGS_KEY,
    summary: "Provisioned the Builder project for workspace app creation",
    metadata: {
      builderProjectIdConfigured: true,
      source: "builder-project-create-api",
    },
  });
}

async function ensureBuilderProjectForWorkspace(): Promise<{
  projectId: string;
}> {
  const key = scopedSettingsKey();
  const existing = pendingBuilderProjectProvisioning.get(key);
  if (existing) return existing;

  const pending = (async () => {
    const current = await getAppCreationSettings();
    if (current.builderProjectId) {
      return { projectId: current.builderProjectId };
    }

    await assertCanManageAppCreationSettings();
    const project = await createBuilderProject({
      name: DEFAULT_BUILDER_WORKSPACE_PROJECT_NAME,
    });
    await persistProvisionedBuilderProjectId(project.projectId);
    return { projectId: project.projectId };
  })();
  pendingBuilderProjectProvisioning.set(key, pending);
  try {
    return await pending;
  } finally {
    if (pendingBuilderProjectProvisioning.get(key) === pending) {
      pendingBuilderProjectProvisioning.delete(key);
    }
  }
}

export async function setAppCreationSettings(input: {
  builderProjectId?: string | null;
}): Promise<AppCreationSettings> {
  await assertCanManageAppCreationSettings();
  const builderProjectId = input.builderProjectId?.trim() || null;
  const raw = await readSettingsRecord();

  await putSetting(
    scopedSettingsKey(),
    { ...raw, builderProjectId },
    scopedSettingsWriteOptions(),
  );
  await recordAudit({
    action: "settings.updated",
    targetType: "dispatch-app-creation-settings",
    targetId: SETTINGS_KEY,
    summary: builderProjectId
      ? "Updated default Builder project for app creation"
      : "Cleared default Builder project for app creation",
    metadata: { builderProjectIdConfigured: !!builderProjectId },
  });
  return getAppCreationSettings();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^[^a-z]+/, "")
    .slice(0, 64);
}

export function isLocalAppCreationRuntime(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  if (
    process.env.NETLIFY ||
    process.env.VERCEL ||
    process.env.CF_PAGES ||
    process.env.DEPLOY_URL ||
    process.env.URL ||
    process.env.RENDER ||
    process.env.FLY_APP_NAME
  ) {
    return false;
  }
  return true;
}

function isSyntheticIntegrationOwner(ownerEmail: string): boolean {
  return (
    ownerEmail.startsWith("integration@") ||
    ownerEmail.endsWith("@integration.local")
  );
}

async function requestOwnerRole(): Promise<string | null> {
  const orgId = currentOrgId();
  if (!orgId) return null;
  try {
    return await readOrgMemberRole(orgId, currentOwnerEmail());
  } catch (error) {
    throw new AppCreationOwnerRoleUnavailableError(error);
  }
}

async function assertCanManageAppCreationSettings(): Promise<void> {
  const orgId = currentOrgId();
  if (!orgId) return;
  const role = await requestOwnerRole();
  if (role !== "owner" && role !== "admin") {
    throw new AppCreationSettingsAuthorizationError();
  }
}

async function isCurrentIntegrationExplicitlyLinked(): Promise<boolean> {
  const incoming = getRequestContext()?.integration?.incoming;
  if (!incoming) return true;
  const externalUserId = identityKeyForIncoming(incoming);
  const linkedOwner = await resolveLinkedOwner(
    incoming.platform,
    externalUserId,
    {
      allowAnyOrgFallback: true,
    },
  ).catch(() => null);
  return linkedOwner === currentOwnerEmail();
}

async function defaultOwnerAppCreationAllowed(): Promise<boolean> {
  const defaultOwner = getDispatchDefaultOwnerEmail();
  if (!defaultOwner || defaultOwner !== currentOwnerEmail()) return false;
  if (await isCurrentIntegrationExplicitlyLinked()) return true;
  return (
    process.env.DISPATCH_ALLOW_DEFAULT_OWNER_APP_CREATION === "true" ||
    process.env.DISPATCH_ALLOW_DEFAULT_OWNER_APP_CREATION === "1" ||
    process.env.ENABLE_BUILDER === "true" ||
    process.env.ENABLE_BUILDER === "1"
  );
}

class BuilderAppCreationTimeoutError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "BuilderAppCreationTimeoutError";
  }
}

function isBuilderHostname(hostname: string): boolean {
  return hostname === "builder.io" || hostname.endsWith(".builder.io");
}

function parseBuilderOrigin(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!isBuilderHostname(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    // coercion-ok: invalid optional host env var falls through to other origin signals.
    return null;
  }
}

function deriveBuilderAppOriginFromServiceUrl(
  value: string | null | undefined,
): string | null {
  const origin = parseBuilderOrigin(value);
  if (!origin) return null;
  const parsed = new URL(origin);
  const host = parsed.hostname.toLowerCase();
  if (host === "api.builder.io" || host === "mcp.builder.io") {
    return DEFAULT_BUILDER_APP_ORIGIN;
  }
  if (host.startsWith("api.") || host.startsWith("mcp.")) {
    const stripped = host.slice(4);
    if (isBuilderHostname(stripped)) {
      return `${parsed.protocol}//${stripped}${parsed.port ? `:${parsed.port}` : ""}`;
    }
  }
  if (host === "beta-api.builder.io" || host.endsWith(".beta.builder.io")) {
    return `${parsed.protocol}//beta.builder.io`;
  }
  return origin;
}

function builderIssuerFromOAuthToken(token: string | undefined): string | null {
  if (!token) return null;
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    return typeof decoded.iss === "string" && decoded.iss.trim()
      ? decoded.iss.trim()
      : null;
  } catch {
    // coercion-ok: an opaque or non-JWT token carries no issuer claim.
    return null;
  }
}

function resolveBuilderApiHost(): string {
  const raw =
    process.env.AIR_HOST?.trim() ||
    process.env.BUILDER_HOST?.trim() ||
    process.env.BUILDER_API_HOST?.trim() ||
    DEFAULT_BUILDER_API_HOST;
  return raw.replace(/\/+$/, "");
}

function resolveExplicitBuilderAppOrigin(): string | null {
  return (
    parseBuilderOrigin(process.env.BUILDER_APP_HOST) ??
    parseBuilderOrigin(process.env.BUILDER_PUBLIC_APP_HOST)
  );
}

export function resolveBuilderAppOrigin(options?: {
  oauthToken?: string | undefined;
  apiReturnedUrl?: string | null | undefined;
}): string {
  const explicit = resolveExplicitBuilderAppOrigin();
  if (explicit) return explicit;

  const apiHostOrigin = deriveBuilderAppOriginFromServiceUrl(
    process.env.AIR_HOST ||
      process.env.BUILDER_HOST ||
      process.env.BUILDER_API_HOST,
  );
  if (apiHostOrigin && apiHostOrigin !== DEFAULT_BUILDER_APP_ORIGIN) {
    return apiHostOrigin;
  }

  const issuerOrigin = deriveBuilderAppOriginFromServiceUrl(
    builderIssuerFromOAuthToken(options?.oauthToken),
  );
  if (issuerOrigin && issuerOrigin !== DEFAULT_BUILDER_APP_ORIGIN) {
    return issuerOrigin;
  }

  const realtimeOrigin = deriveBuilderAppOriginFromServiceUrl(
    process.env.AGENT_NATIVE_REALTIME_GATEWAY_URL,
  );
  if (realtimeOrigin && realtimeOrigin !== DEFAULT_BUILDER_APP_ORIGIN) {
    return realtimeOrigin;
  }

  const returnedOrigin = parseBuilderOrigin(options?.apiReturnedUrl);
  if (returnedOrigin && returnedOrigin !== DEFAULT_BUILDER_APP_ORIGIN) {
    return returnedOrigin;
  }

  if (requestEnvironmentLane() === "beta") {
    return "https://beta.builder.io";
  }

  return DEFAULT_BUILDER_APP_ORIGIN;
}

function buildBuilderProjectBranchUrl(
  origin: string,
  projectId: string,
  branchName: string | null,
): string {
  const base = origin.replace(/\/+$/, "");
  const encodedProject = encodeURIComponent(projectId);
  return branchName
    ? `${base}/app/projects/${encodedProject}/${encodeURIComponent(branchName)}`
    : `${base}/app/projects/${encodedProject}`;
}

function applyBuilderAppOrigin(
  urlString: string,
  options?: { oauthToken?: string | undefined },
): string {
  const normalized = normalizeBuilderRunUrl(urlString);
  const resolvedOrigin = resolveBuilderAppOrigin({
    oauthToken: options?.oauthToken,
    apiReturnedUrl: normalized,
  });
  const parsed = new URL(normalized);
  if (parsed.origin === resolvedOrigin) return normalized;
  return `${resolvedOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function resolvedBuilderWorkspaceUrl(): string | null {
  const url = getBuilderWorkspaceUrl();
  if (!url) return null;
  // Preserve explicit non-builder.io hosts (e.g. http://localhost:1234 during
  // local Builder dev) instead of rejecting them in applyBuilderAppOrigin.
  if (!parseBuilderOrigin(url)) return url;
  return applyBuilderAppOrigin(url);
}

function builderApiFailure(
  status: number,
  message: string,
  errorCode?:
    | "builder_not_connected"
    | "builder_oauth_reauthorization_required",
): Error & { builderStatus: number } {
  const resolvedErrorCode =
    errorCode ?? (status === 401 ? "builder_not_connected" : undefined);
  const error = resolvedErrorCode
    ? new ActionContractError(message, {
        errorCode: resolvedErrorCode,
        statusCode: 400,
      })
    : new Error(message);
  return Object.assign(error, { builderStatus: status });
}

function builderApiErrorMessage(
  parsed: Record<string, unknown>,
  fallback: string,
): string {
  if (typeof parsed.error === "string" && parsed.error.trim()) {
    return parsed.error.trim();
  }
  if (typeof parsed.message === "string" && parsed.message.trim()) {
    return parsed.message.trim();
  }
  return fallback;
}

async function readBuilderJsonBody(
  response: Response,
  operation: string,
): Promise<Record<string, unknown>> {
  const rawBody = await response.text();
  if (!rawBody.trim()) {
    if (response.ok) {
      throw new Error(
        `Builder ${operation} returned an empty response (${response.status})`,
      );
    }
    return {};
  }
  try {
    const json = JSON.parse(rawBody);
    if (json && typeof json === "object" && !Array.isArray(json)) {
      return json as Record<string, unknown>;
    }
  } catch (error) {
    if (response.ok) {
      throw new Error(
        `Builder ${operation} returned an invalid JSON response (${response.status})`,
        { cause: error },
      );
    }
    return {};
  }
  if (response.ok) {
    throw new Error(
      `Builder ${operation} returned an invalid JSON response (${response.status})`,
    );
  }
  return {};
}

async function fetchDispatchBuilderApi(
  url: URL,
  init: RequestInit,
  operation: string,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(BUILDER_APP_CREATION_TIMEOUT_MS),
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "";
    if (errorName === "AbortError" || errorName === "TimeoutError") {
      throw new BuilderAppCreationTimeoutError(
        `Builder ${operation} timed out after ${BUILDER_APP_CREATION_TIMEOUT_MS}ms`,
        { cause: error },
      );
    }
    throw error;
  }
}

async function resolveDispatchBuilderAuthorization(
  requiredScope: "builder:projects:write" | "builder:agents:run",
) {
  const authorization = await resolveBuilderRequestAuthorization({
    requiredScope,
  });
  if (!authorization) {
    throw new ActionContractError(
      "Builder.io is not connected. Sign in to Builder.io in Settings to continue.",
      { errorCode: "builder_not_connected", statusCode: 400 },
    );
  }
  if (authorization.source === "legacy" && !authorization.legacyPublicKey) {
    throw new ActionContractError(
      "Builder legacy credentials require BUILDER_PUBLIC_KEY for this request.",
      { errorCode: "builder_legacy_public_key_required", statusCode: 400 },
    );
  }
  return authorization;
}

type CreateRegisteredWorkspaceAppOutcome =
  | {
      kind: "created";
      projectId: string;
      branchName: string;
      url: string;
      status: string;
    }
  | { kind: "not-a-workspace" }
  | { kind: "app-id-taken"; message: string };

function isAmbiguousBuilderCreateFailure(err: unknown): boolean {
  if (
    err instanceof BuilderAppCreationTimeoutError ||
    isBuilderApiTimeoutError(err)
  ) {
    return true;
  }
  const status = builderResponseStatus(err);
  if (status === 502 || status === 503 || status === 504) return true;
  return status === null && !isActionContractError(err);
}

async function reconcilePendingWorkspaceAppInBuilder(input: {
  workspaceProjectId: string;
  appId: string;
  authorization: Awaited<
    ReturnType<typeof resolveDispatchBuilderAuthorization>
  >;
}): Promise<Extract<
  CreateRegisteredWorkspaceAppOutcome,
  { kind: "created" }
> | null> {
  const url = new URL("/projects/workspace", resolveBuilderApiHost());
  url.searchParams.set("projectId", input.workspaceProjectId);
  if (input.authorization.legacyPublicKey) {
    url.searchParams.set("apiKey", input.authorization.legacyPublicKey);
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Authorization: input.authorization.authorization },
      signal: AbortSignal.timeout(WORKSPACE_APP_RECONCILE_TIMEOUT_MS),
    });
  } catch {
    // coercion-ok: reconciliation is best-effort; caller surfaces the original create error.
    return null;
  }
  if (!response.ok) return null;
  let parsed: Record<string, unknown>;
  try {
    parsed = await readBuilderJsonBody(response, "workspace lookup");
  } catch {
    // coercion-ok: unreadable reconciliation response falls back to original create error.
    return null;
  }
  const apps = Array.isArray(parsed.apps) ? parsed.apps : [];
  const match = apps.find(
    (entry): entry is Record<string, unknown> =>
      Boolean(entry) &&
      typeof entry === "object" &&
      !Array.isArray(entry) &&
      (entry as Record<string, unknown>).appId === input.appId &&
      (entry as Record<string, unknown>).status === "pending" &&
      typeof (entry as Record<string, unknown>).projectId === "string" &&
      Boolean(((entry as Record<string, unknown>).projectId as string).trim()),
  );
  if (!match) return null;

  const projectId = normalizeBuilderRunString(match.projectId, "projectId");
  const oauthToken =
    input.authorization.source === "oauth"
      ? input.authorization.token
      : undefined;
  const builderOrigin = resolveBuilderAppOrigin({ oauthToken });
  return {
    kind: "created",
    projectId,
    branchName: "",
    url: buildBuilderProjectBranchUrl(builderOrigin, projectId, null),
    status: "processing",
  };
}

async function createRegisteredWorkspaceAppInBuilder(input: {
  workspaceProjectId: string;
  appId: string;
  name: string;
  description: string;
  prompt: string;
  attachments?: BuilderAgentAttachment[];
}): Promise<CreateRegisteredWorkspaceAppOutcome> {
  const authorization = await resolveDispatchBuilderAuthorization(
    "builder:projects:write",
  );
  const attachments = normalizeBuilderAgentAttachments(input.attachments);
  const url = new URL("/projects/workspace/apps", resolveBuilderApiHost());
  if (authorization.legacyPublicKey) {
    url.searchParams.set("apiKey", authorization.legacyPublicKey);
  }

  try {
    const response = await fetchDispatchBuilderApi(
      url,
      {
        method: "POST",
        headers: {
          Authorization: authorization.authorization,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workspaceProjectId: input.workspaceProjectId,
          prompt: input.prompt,
          appId: input.appId,
          name: input.name,
          description: input.description,
          ...(attachments ? { attachments } : {}),
        }),
      },
      "workspace app creation",
    );
    const parsed = await readBuilderJsonBody(
      response,
      "workspace app creation",
    );

    if (!response.ok) {
      const message = builderApiErrorMessage(
        parsed,
        `Builder workspace app creation failed (${response.status})`,
      );
      if (
        response.status === 400 &&
        message.toLowerCase() === "project is not a workspace"
      ) {
        return { kind: "not-a-workspace" };
      }
      if (response.status === 409) {
        return { kind: "app-id-taken", message };
      }
      if (response.status === 403 && parsed.error === "insufficient_scope") {
        throw builderApiFailure(
          403,
          "Builder.io access needs re-authorizing to grant builder:projects:write. Open Settings and authorize Builder.io again.",
          "builder_oauth_reauthorization_required",
        );
      }
      throw builderApiFailure(response.status, message);
    }

    const projectId = normalizeBuilderRunString(parsed.projectId, "projectId");
    const branchName =
      parsed.branchName === null || parsed.branchName === undefined
        ? null
        : normalizeBuilderRunString(parsed.branchName, "branchName");
    const oauthToken =
      authorization.source === "oauth" ? authorization.token : undefined;
    const builderOrigin = resolveBuilderAppOrigin({
      oauthToken,
      apiReturnedUrl: typeof parsed.url === "string" ? parsed.url : null,
    });
    const builderUrl =
      typeof parsed.url === "string" && parsed.url.trim()
        ? applyBuilderAppOrigin(parsed.url, { oauthToken })
        : buildBuilderProjectBranchUrl(builderOrigin, projectId, branchName);

    return {
      kind: "created",
      projectId,
      branchName: branchName ?? "",
      url: builderUrl,
      status:
        typeof parsed.status === "string" && parsed.status.trim()
          ? parsed.status.trim()
          : "processing",
    };
  } catch (err) {
    if (isAmbiguousBuilderCreateFailure(err)) {
      const reconciled = await reconcilePendingWorkspaceAppInBuilder({
        workspaceProjectId: input.workspaceProjectId,
        appId: input.appId,
        authorization,
      });
      if (reconciled) return reconciled;
    }
    throw err;
  }
}

async function runStandaloneBuilderAppBranch(input: {
  projectId: string;
  userPrompt: string;
  displayPrompt: string;
  attachments?: BuilderAgentAttachment[];
}): Promise<{
  projectId: string;
  branchName: string;
  url: string;
  status: string;
}> {
  const authorization =
    await resolveDispatchBuilderAuthorization("builder:agents:run");
  const attachments = normalizeBuilderAgentAttachments(input.attachments);
  const url = new URL("/agents/run", resolveBuilderApiHost());
  if (authorization.legacyPublicKey) {
    url.searchParams.set("apiKey", authorization.legacyPublicKey);
  }

  // Send the clean user request as `displayPrompt` so the Builder chat bubble
  // never renders internal handoff instructions, while `userPrompt` carries
  // the full workspace contract for the agent. Omit userId/userEmail so shared
  // org OAuth grants run as their authorized account.
  const body: Record<string, unknown> = {
    userMessage: {
      userPrompt: input.userPrompt,
      displayPrompt: input.displayPrompt,
      ...(attachments ? { attachments } : {}),
    },
    projectId: input.projectId,
  };
  const requestedBy = getRequestUserEmail();
  if (requestedBy) {
    const orgId = getRequestOrgId();
    body.context = { requestedBy, ...(orgId ? { orgId } : {}) };
  }

  const response = await fetchDispatchBuilderApi(
    url,
    {
      method: "POST",
      headers: {
        Authorization: authorization.authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    "agent run",
  );
  const parsed = await readBuilderJsonBody(response, "agent run");

  if (!response.ok) {
    if (response.status === 403 && parsed.error === "insufficient_scope") {
      throw builderApiFailure(
        403,
        "Builder.io access needs re-authorizing to grant builder:agents:run. Open Settings and authorize Builder.io again.",
        "builder_oauth_reauthorization_required",
      );
    }
    throw builderApiFailure(
      response.status,
      builderApiErrorMessage(
        parsed,
        `Builder agent run failed (${response.status})`,
      ),
    );
  }

  const normalized = normalizeBuilderRunResult(parsed);
  const projectId =
    typeof parsed.projectId === "string" && parsed.projectId.trim()
      ? normalizeBuilderRunString(parsed.projectId, "projectId")
      : input.projectId;
  return {
    projectId,
    branchName: normalized.branchName,
    url: applyBuilderAppOrigin(normalized.url, {
      oauthToken:
        authorization.source === "oauth" ? authorization.token : undefined,
    }),
    status: normalized.status,
  };
}

function normalizeBuilderRunString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Builder app creation returned a blank ${fieldName}`);
  }
  const trimmed = value.trim();
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error(`Builder app creation returned a malformed ${fieldName}`);
  }
  return trimmed;
}

function normalizeBuilderRunUrl(value: unknown): string {
  const urlString = normalizeBuilderRunString(value, "url");
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error("Builder app creation returned a malformed url");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Builder app creation returned a malformed url");
  }
  if (!isBuilderHostname(parsed.hostname)) {
    throw new Error("Builder app creation returned a non-Builder url");
  }
  return parsed.toString();
}

function normalizeBuilderRunResult(result: unknown): {
  branchName: string;
  url: string;
  status: string;
} {
  const record =
    result && typeof result === "object" && !Array.isArray(result)
      ? (result as Record<string, unknown>)
      : {};
  return {
    branchName: normalizeBuilderRunString(record.branchName, "branchName"),
    url: normalizeBuilderRunUrl(record.url),
    status:
      typeof record.status === "string" && record.status.trim()
        ? record.status.trim()
        : "processing",
  };
}

async function remoteAppCreationAuthorization(): Promise<
  { ok: true } | { ok: false; reason: "identity-not-linked"; message: string }
> {
  const ownerEmail = currentOwnerEmail();
  const isIntegrationCaller = isIntegrationCallerRequest();
  const defaultOwner = getDispatchDefaultOwnerEmail();
  if (isIntegrationCaller && defaultOwner && defaultOwner === ownerEmail) {
    if (await defaultOwnerAppCreationAllowed()) return { ok: true };
    return {
      ok: false,
      reason: "identity-not-linked",
      message:
        "Messaging-triggered app creation is using the deployment default Dispatch owner. " +
        "Link the messaging identity to a Dispatch user with /link, start the app from Dispatch while signed in, or explicitly set ENABLE_BUILDER=true for this deployment.",
    };
  }
  if (!isSyntheticIntegrationOwner(ownerEmail)) return { ok: true };

  const source = isIntegrationCaller
    ? "Messaging-triggered"
    : "Synthetic integration";
  return {
    ok: false,
    reason: "identity-not-linked",
    message:
      `${source} app creation needs a trusted Dispatch owner before Builder can start a branch. ` +
      "Link the messaging identity to a Dispatch user with /link, start the app from Dispatch while signed in, or explicitly set ENABLE_BUILDER=true for this deployment.",
  };
}

function buildWorkspaceAppUserPrompt(input: {
  prompt: string;
  template?: string | null | undefined;
  selectedKeys?: string[] | undefined;
  selectedResources?: WorkspaceResourceOption[] | undefined;
}): string {
  const base = input.prompt.trim();
  const details: string[] = [];
  const template = input.template?.trim();
  if (template && template !== "chat") {
    details.push(`Start from template: ${template}`);
  }
  const selectedKeys = input.selectedKeys ?? [];
  if (selectedKeys.length > 0) {
    details.push(`Selected vault keys: ${selectedKeys.join(", ")}`);
  }
  const selectedResources = input.selectedResources ?? [];
  if (selectedResources.length > 0) {
    details.push(
      `Selected workspace resources: ${selectedResources
        .map(
          (resource) => `${resource.name} (${resource.kind}, ${resource.path})`,
        )
        .join(", ")}`,
    );
  }
  if (details.length === 0) return base;
  return `${base}\n\n${details.join("\n")}`;
}

function buildWorkspaceAppPrompt(input: {
  prompt: string;
  appId?: string | null;
  description?: string | null;
  template?: string | null;
  selectedKeys?: string[];
  selectedResources?: WorkspaceResourceOption[];
}): { appId: string; prompt: string } {
  const appId =
    slugify(input.appId || "") || titleFromChatFirstAppPrompt(input.prompt);
  const appDescription =
    input.description?.trim() ||
    generateWorkspaceAppDescription(input.prompt, appId);
  const selectedKeys = input.selectedKeys || [];
  const selectedResources = input.selectedResources || [];
  const resourceList = selectedResources.length
    ? selectedResources
        .map(
          (resource) =>
            `- ${resource.name} (${resource.kind}, ${resource.path})`,
        )
        .join("\n")
    : "none";
  return {
    appId,
    prompt: [
      "Create a new agent-native app in this workspace.",
      "",
      AUTONOMOUS_WORKSPACE_APP_CREATION_CONTRACT,
      "",
      `App name: ${appId}`,
      `App description: ${appDescription}`,
      `Template to start from: ${input.template || "chat"}`,
      `User prompt: ${input.prompt.trim()}`,
      "Treat named products as workflow inspiration unless the user explicitly asks to connect to them. For requested integrations, inspect the workspace connection catalog and reuse the existing scoped connection and supported actions. If access is missing, show the supported connect or request-access path. Never invent a connector, ask users to paste a secret, or grant access from the build branch.",
      selectedKeys.length
        ? `Dispatch vault keys selected for this app: ${selectedKeys.join(", ")}`
        : "Dispatch vault keys selected for this app: none",
      `Dispatch workspace resources selected for this app:\n${resourceList}`,
      `Dispatch workspace resources with scope=all are global. Use the workspace resource sync for registered appId "${appId}" so global skills and reference resources reach the app even when no per-app resources were selected.`,
      "",
      `Use the workspace app layout: create it under apps/${appId}; The default workspace mount is /${appId}. Keep it on the shared workspace database/hosting model, and avoid table-name collisions by namespacing any new domain tables to the app.`,
      `Important routing rule: resolve the actual mount and home from the workspace registry or preview gateway. Use that resolved URL outside the app. Inside apps/${appId}, React Router routes are app-local. Use <Link to="/review"> and navigate("/review"), not "/${appId}/review"; APP_BASE_PATH supplies the mounted prefix, and hardcoding it causes doubled URLs.`,
      `Home route contract: Dispatch opens the registered app.homePath. If the main screen is app/routes/_index.tsx and there is no app/routes/home.tsx or app/routes/_app.home.tsx, set app.homePath to "/" in server/plugins/config.ts. If the app uses a /home route, keep the default "/home". Never leave the registry pointing at /home when that route does not exist.`,
      "Existing first-party apps are neighbors, not implementation details for this app. If the user prompt mentions Mail, Calendar, Analytics, Dispatch, or other templates, treat them as existing hosted/connected apps that this app can link to or call through A2A/default connected agents. For example, Mail, Calendar, and Analytics already exist at https://mail.agent-native.com, https://calendar.agent-native.com, and https://analytics.agent-native.com.",
      `Do not create wrapper apps or scaffold child apps/routes for Mail, Calendar, Analytics, etc. inside apps/${appId} just so this app can access them. If the request is a cross-app dashboard or overview, build only the new dashboard/overview app and delegate to the existing apps for domain work.`,
      "Only create another first-party app when the user explicitly asks for a customized app from that template; otherwise keep using the hosted/shared app so improvements to the base app keep flowing to users.",
      selectedKeys.length
        ? `Dispatch will create pending vault requests for the selected keys for appId "${appId}" after this app creation request is accepted. Do not grant or sync vault keys directly from the app-creation branch.`
        : "Do not grant or request any Dispatch vault keys unless the user asks later.",
      selectedResources.length
        ? `Dispatch will create workspace resource grants for the selected resources for appId "${appId}". After the app exists, sync workspace resources so the app receives both global and selected shared resources.`
        : "Do not grant any selected-only Dispatch workspace resources unless the user asks later.",
      "",
      "Agent-Native rules (these are the framework's contract — not optional):",
      `- Persist ALL data in SQL via Drizzle. Add tables to apps/${appId}/server/db/schema.ts and migrations to apps/${appId}/server/plugins/db.ts. NEVER use localStorage, sessionStorage, IndexedDB, or in-memory state for anything the user expects to persist — agent and UI must read the same source of truth.`,
      `- Define every create/read/update/delete as an action in apps/${appId}/actions/ using defineAction. The agent calls these as tools and the frontend calls them via useActionQuery / useActionMutation. Use the shared action client so the framework resolves the mounted endpoint. Don't add /api/* routes for CRUD.`,
      "- Build the UI from shadcn/ui components in app/components/ui/ (Button, Input, Dialog, Popover, Card, etc.) and Tailwind utilities. Don't author bespoke CSS classes in global.css unless you genuinely need a primitive that shadcn doesn't ship.",
      "- Use Tabler Icons (@tabler/icons-react) for every icon. Never use emojis as icons.",
      `- Expose what the user is looking at via application_state (navigation.view, selection, etc.) so the agent has live context. Mirror the patterns in templates/mail or templates/slides.`,
      "- Optimistic UI for every mutation: update the React Query cache immediately, navigate immediately, run the mutation in the background, roll back on error. Don't await a server round-trip before re-rendering.",
      `- Commit an agent-native.json at apps/${appId}/agent-native.json with { "version": 1, "onboarding": { "firstRun": { "development": "off", "production": "connect-and-integrations" } } }, as the first-party templates do, so local runs open straight into the app. Keep the shared Use Builder.io / Add your own keys onboarding for production; never build a second, custom credential form or hardcode a provider key.`,
      "- Every AI-labeled button must call sendToAgentChat with openSidebar: true — plus submit: true for one-click work, or submit: false when the user should review/edit the proposed prompt first. Keep follow-ups in that same sidebar thread; don't add a second freeform input beside the result. Never use sparkle, wand, magic, robot, or other decorative AI icons on those buttons — a message or neutral action icon, or no icon, instead.",
      '- Left navigation must name real domain destinations, not "Chat" as the only or default entry.',
      "- Anything irreversible — approving, publishing, sending, deleting — must show an explicit confirmation step before it executes. Never default to auto-approve or auto-send just because the workflow could run unattended.",
      "",
      "Run the five stages in .agents/skills/app-quality-bar/SKILL.md:",
      "1. Choose 1–2 patterns from app-quality-bar/patterns/ that fit the user's primary task.",
      `2. Write apps/${appId}/DESIGN.md before styling. It is the required design contract. Record direction, tokens, density, type scale, keyboard map, routes, state behavior, and the chosen and rejected UX options.`,
      `3. Register apps/${appId}/app.manifest.ts with actual screens, entities, viewPolicy, and suggestableCapabilities. Implement view-screen, truthful navigate, and realtime useDbSync when other actors can change visible work.`,
      "4. Apply the 12-row rubric and automatic fails linked from .agents/skills/app-quality-bar/visual-review.md to signed-in screenshots. Give a blind reviewer only the screenshots, rubric, and brief. Keep the lower score in each row, fix findings, and recapture. Require mean 4.0 or higher, each row at least 3, and zero automatic fails.",
      "5. Run the 60-second automated Playwright walkthrough in app-quality-bar: empty, populated, narrow split pane at 520 px or less, and error with retry. Click every nav item, create and edit a fixture, reload and read it back, and exercise three manifest-driven chat prompts. Fail on visible Loading..., native alert/confirm/prompt, or unexpected full-page reloads. Keep readiness pending if verification or blind review is unavailable.",
      "",
      "Branch readiness requirements before handing off:",
      "- The CLI auto-fills package.json name and displayName from the app id; only edit the description / scripts / dependencies if the app actually needs more than the template provides.",
      `- Save a concise, human-readable app description in apps/${appId}/package.json "description" so Dispatch, A2A discovery, and connected agents can describe what this app does. Use the description above or improve it based on the prompt.`,
      "- Do not add or update workspace-apps.json or .agent-native/workspace-apps.json unless the app needs an explicit external URL override; the root deploy generates the workspace app registry from apps/* and deploy metadata.",
      "- Update pnpm-lock.yaml when adding or changing dependencies so Netlify can install the branch reliably.",
      "- Update the app manifest/package/deploy metadata needed by the existing workspace deployment model; do not leave the branch relying only on uncommitted local state.",
      "- Verify the app's agent card/A2A metadata is ready so Dispatch can discover and delegate to the app after deployment. Every sibling workspace app should be usable over A2A by default through call-agent.",
      "- Give the app agent context that sibling workspace apps are available over A2A with names and descriptions from the workspace app registry; do not hardcode a stale app list.",
      "- Complete app-quality-bar/preview-acceptance.md. Record the actual registry entry, resolved mount and home, action bindings, and a saved edit read back in a fresh thread from a signed-in workspace member.",
      `Open the verified registered app when it is ready. Until the workspace gateway serves the app, report the branch or preview status separately from readiness.`,
    ].join("\n"),
  };
}

async function requestSelectedVaultKeys(input: {
  appId: string;
  selectedKeys: string[];
}) {
  if (input.selectedKeys.length === 0) return;
  await Promise.allSettled(
    input.selectedKeys.map((credentialKey) =>
      Promise.resolve().then(() =>
        createRequest({
          appId: input.appId,
          credentialKey,
          reason: `Requested during workspace app creation for ${input.appId}.`,
        }),
      ),
    ),
  );
}

async function selectedWorkspaceResourcesForIds(
  resourceIds: string[] | undefined,
): Promise<WorkspaceResourceOption[]> {
  if (!resourceIds?.length) return [];
  const requested = new Set(resourceIds);
  const resources = await listWorkspaceResourceOptions();
  return resources.filter((resource) => requested.has(resource.id));
}

async function grantSelectedWorkspaceResources(input: {
  appId: string;
  resourceIds: string[];
}) {
  if (input.resourceIds.length === 0) return;
  await grantWorkspaceResourcesToApp(input);
}

const BUILDER_NOT_CONNECTED_ERROR_CODES = new Set([
  "builder_not_connected",
  "builder_oauth_reauthorization_required",
]);

function builderResponseStatus(err: unknown): number | null {
  return err instanceof Error &&
    "builderStatus" in err &&
    typeof err.builderStatus === "number"
    ? err.builderStatus
    : null;
}

// Builder answers 408/429 for load it may shed on a retry; every other 4xx
// (wrong identity, not a space member, bad project) fails the same way again.
function isBuilderRejection(status: number | null): boolean {
  return (
    status !== null &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429
  );
}

function isTransientBuilderFailure(status: number | null): boolean {
  return status !== null && (status >= 500 || status === 408 || status === 429);
}

function builderFailureReason(
  err: unknown,
): Exclude<
  AppCreationUnavailableReason,
  "identity-not-linked" | "settings-management-required"
> {
  if (err instanceof CredentialStoreUnavailableError) {
    return "credential-store-unavailable";
  }
  if (err instanceof FeatureNotConfiguredError) return "builder-not-connected";
  if (
    isActionContractError(err) &&
    BUILDER_NOT_CONNECTED_ERROR_CODES.has(err.errorCode)
  ) {
    return "builder-not-connected";
  }
  if (isBuilderRejection(builderResponseStatus(err))) return "builder-rejected";
  return "builder-error";
}

function builderUnavailable(input: {
  appId: string;
  projectId: string;
  err: unknown;
  fallbackDetail: string;
  /** What Builder failed to do, completing "Builder could not …". */
  failedStep: string;
}): AppCreationBuilderUnavailableResult {
  const reason = builderFailureReason(input.err);
  const detail =
    input.err instanceof Error && input.err.message
      ? input.err.message
      : input.fallbackDetail;
  console.warn("[dispatch] workspace app creation unavailable", {
    appId: input.appId,
    projectId: input.projectId,
    reason,
    error: describeErrorWithCauses(input.err),
  });
  const base = {
    mode: "builder-unavailable" as const,
    appId: input.appId,
    projectId: input.projectId,
    detail,
  };
  if (reason === "builder-not-connected") {
    const connect = connectRequiredResult({
      provider: BUILDER_CONNECT_PROVIDER,
      providerLabel: BUILDER_CONNECT_PROVIDER_LABEL,
      reason: `${BUILDER_CONNECT_PROVIDER_LABEL} is not connected for this workspace, so the app could not be created.`,
    });
    return {
      ...base,
      reason,
      message: connect.connectRequired.message,
      connectRequired: connect.connectRequired,
    };
  }
  if (reason === "credential-store-unavailable") {
    return {
      ...base,
      reason,
      message:
        "Could not read this workspace's saved connections, so the app was not created. This is temporary - try again.",
    };
  }
  const status = builderResponseStatus(input.err);
  if (reason === "builder-rejected") {
    // Only Builder's own error body reaches the user, without the project id
    // its 404 names ("Project \"<id>\" not found").
    const builderReason = (
      input.projectId
        ? detail.split(input.projectId).join("the project")
        : detail
    )
      .trim()
      .replace(/\.+$/, "");
    return {
      ...base,
      reason,
      message:
        status === 400 || status === 413 || status === 422
          ? `Builder could not accept this request: ${builderReason}. Check the prompt and attachments, then try again.`
          : `Builder refused to ${input.failedStep}: ${builderReason}. Ask a workspace admin to check the workspace's Builder connection and space membership.`,
    };
  }
  return {
    ...base,
    reason,
    message:
      isTransientBuilderFailure(status) ||
      isBuilderApiTimeoutError(input.err) ||
      input.err instanceof BuilderAppCreationTimeoutError
        ? `Builder could not ${input.failedStep}. This is usually temporary — try again.`
        : `Builder could not ${input.failedStep}. Try again, and if it keeps failing, ask a workspace admin to check the workspace's Builder connection.`,
  };
}

export type AppCreationUnavailableReason =
  | "identity-not-linked"
  | "settings-management-required"
  | "builder-not-connected"
  | "credential-store-unavailable"
  | "builder-rejected"
  | "builder-error";

export interface AppCreationIdentityUnavailableResult {
  mode: "builder-unavailable";
  appId: string;
  reason: "identity-not-linked";
  message: string;
}

export interface AppCreationBuilderUnavailableResult {
  mode: "builder-unavailable";
  appId: string;
  reason: Exclude<AppCreationUnavailableReason, "identity-not-linked">;
  message: string;
  detail?: string;
  projectId: string;
  connectRequired?: ConnectRequiredCard;
}

export interface AppCreationLocalAgentResult {
  mode: "local-agent";
  appId: string;
  prompt: string;
  message: string;
  attachments?: Array<{
    type: "file";
    name: string;
    contentType: string;
    text: string;
  }>;
}

export interface AppCreationComingSoonResult {
  mode: "coming-soon";
  appId: string;
  message: string;
}

export interface AppCreationAppIdTakenResult {
  mode: "app-id-taken";
  appId: string;
  conflict: "registered" | "pending";
  owner: string | null;
  message: string;
}

export interface AppCreationBuilderResult {
  mode: "builder";
  appId: string;
  path: string;
  projectId: string;
  branchName: string;
  url: string;
  workspaceUrl: string | null;
  status: string;
  message: string;
}

/** A Builder-linked workspace: apps are built in Builder, so nothing was created. */
export interface AppCreationBuilderManagedResult {
  mode: "builder-managed";
  url: string;
  message: string;
}

export function builderManagedCreationResult(
  url: string,
): AppCreationBuilderManagedResult {
  return {
    mode: "builder-managed",
    url,
    message: `Apps in this workspace are built in Builder. Open ${url} and choose New app.`,
  };
}

export type StartWorkspaceAppCreationResult =
  | AppCreationBuilderManagedResult
  | AppCreationIdentityUnavailableResult
  | AppCreationBuilderUnavailableResult
  | AppCreationAppIdTakenResult
  | AppCreationLocalAgentResult
  | AppCreationComingSoonResult
  | AppCreationBuilderResult;

export async function startWorkspaceAppCreation(input: {
  prompt: string;
  appId?: string | null;
  description?: string | null;
  template?: string | null;
  secretIds?: string[];
  resourceIds?: string[];
  attachments?: BuilderAgentAttachment[];
  communitySourceId?: string;
}): Promise<StartWorkspaceAppCreationResult> {
  const builderWorkspaceUrl = resolvedBuilderWorkspaceUrl();
  if (builderWorkspaceUrl)
    return builderManagedCreationResult(builderWorkspaceUrl);
  const initial = buildWorkspaceAppPrompt({
    prompt: input.prompt,
    appId: input.appId,
    description: input.description,
    template: input.template,
  });
  if (
    input.communitySourceId !== undefined &&
    !normalizeCommunitySourceId(input.communitySourceId)
  ) {
    throw new Error("Community source ids must be valid bounded identifiers.");
  }
  assertValidWorkspaceAppId(initial.appId);
  requireWorkspaceAppOrgId();
  normalizeBuilderAgentAttachments(input.attachments);
  const isLocal = isLocalAppCreationRuntime();

  if (!isLocal) {
    const authorization = await remoteAppCreationAuthorization();
    if (authorization.ok === false) {
      console.warn("[dispatch] workspace app creation not authorized", {
        appId: initial.appId,
        reason: authorization.reason,
      });
      return {
        mode: "builder-unavailable",
        appId: initial.appId,
        reason: authorization.reason,
        message: authorization.message,
      };
    }
  }

  const creationVisibility = await workspaceAppDefaultVisibility();
  try {
    await assertPendingWorkspaceAppCreationAvailable(initial.appId);
  } catch (err) {
    if (err instanceof WorkspaceAppIdTakenError) return appIdTakenResult(err);
    throw err;
  }

  const selectedKeys = input.secretIds?.length
    ? (await listSecretOptions())
        .filter((secret) => input.secretIds?.includes(secret.id))
        .map((secret) => secret.credentialKey)
    : [];
  const selectedResources = await selectedWorkspaceResourcesForIds(
    input.resourceIds,
  );
  const built = buildWorkspaceAppPrompt({
    prompt: input.prompt,
    appId: input.appId,
    description: input.description,
    template: input.template,
    selectedKeys,
    selectedResources,
  });
  const prompt = built.prompt;
  const appDescription =
    input.description?.trim() ||
    generateWorkspaceAppDescription(input.prompt, built.appId);

  if (isLocal) {
    if (input.communitySourceId) {
      try {
        await reservePendingWorkspaceApp({
          appId: built.appId,
          description: appDescription,
          projectId: null,
          visibility: creationVisibility,
          communitySourceId: input.communitySourceId,
        });
      } catch (err) {
        if (err instanceof WorkspaceAppIdTakenError)
          return appIdTakenResult(err);
        throw err;
      }
    }
    try {
      await writeWorkspaceAppMetadataOverride({
        appId: built.appId,
        name: null,
        description: appDescription,
        generated: true,
        sourcePrompt: input.prompt,
        updatedBy: currentOwnerEmail(),
        createdBy: currentOwnerEmail(),
        visibility: creationVisibility,
        communitySourceId: input.communitySourceId,
      });
    } catch (error) {
      if (input.communitySourceId) {
        await releasePendingWorkspaceAppReservation(built.appId);
      }
      throw error;
    }
    await requestSelectedVaultKeys({
      appId: built.appId,
      selectedKeys,
    });
    await grantSelectedWorkspaceResources({
      appId: built.appId,
      resourceIds: selectedResources.map((resource) => resource.id),
    });
    return {
      mode: "local-agent",
      appId: built.appId,
      prompt,
      ...(input.communitySourceId && input.attachments?.length
        ? {
            attachments: input.attachments.flatMap((attachment) =>
              attachment.type === "upload" && attachment.text !== undefined
                ? [
                    {
                      type: "file" as const,
                      name: attachment.name,
                      contentType: attachment.contentType,
                      text: attachment.text,
                    },
                  ]
                : [],
            ),
          }
        : {}),
      message:
        "Use the local code agent to create this app in the workspace, then open it from /dispatch/apps.",
    };
  }

  const settings = await getAppCreationSettings();
  let builderProjectId = settings.builderProjectId;

  if (!builderProjectId) {
    try {
      builderProjectId = (await ensureBuilderProjectForWorkspace()).projectId;
    } catch (err) {
      if (err instanceof AppCreationSettingsAuthorizationError) {
        console.warn(
          "[dispatch] workspace app creation needs an owner or admin to configure the Builder project",
          { appId: built.appId },
        );
        return {
          mode: "builder-unavailable",
          appId: built.appId,
          reason: "settings-management-required",
          projectId: "",
          message: APP_CREATION_SETTINGS_REQUIRED_MESSAGE,
        };
      }
      return builderUnavailable({
        appId: built.appId,
        projectId: "",
        err,
        fallbackDetail: "Builder could not provision the workspace project",
        failedStep: "prepare the connected Agent-Native workspace",
      });
    }
  }

  try {
    await reservePendingWorkspaceApp({
      appId: built.appId,
      description: appDescription,
      projectId: builderProjectId,
      visibility: creationVisibility,
      ...(normalizeCommunitySourceId(input.communitySourceId)
        ? { communitySourceId: input.communitySourceId }
        : {}),
    });
  } catch (err) {
    if (err instanceof WorkspaceAppIdTakenError) return appIdTakenResult(err);
    throw err;
  }

  if (input.communitySourceId) {
    try {
      await writeWorkspaceAppMetadataOverride({
        appId: built.appId,
        communitySourceId: input.communitySourceId,
      });
    } catch (error) {
      try {
        await releasePendingWorkspaceAppReservation(built.appId);
      } catch (cleanupError) {
        console.warn(
          "[dispatch] failed to release pending workspace app reservation",
          cleanupError,
        );
      }
      throw error;
    }
  }

  const cleanUserPrompt = input.prompt.trim();
  const workspaceAppPrompt = buildWorkspaceAppUserPrompt({
    prompt: cleanUserPrompt,
    template: input.template,
    selectedKeys,
    selectedResources,
  });
  let result: {
    projectId: string;
    branchName: string;
    url: string;
    status: string;
  };
  try {
    const workspaceOutcome = await createRegisteredWorkspaceAppInBuilder({
      workspaceProjectId: builderProjectId,
      appId: built.appId,
      name: titleCase(built.appId),
      description: appDescription,
      prompt: workspaceAppPrompt,
      ...(input.attachments ? { attachments: input.attachments } : {}),
    });
    if (workspaceOutcome.kind === "app-id-taken") {
      try {
        await releasePendingWorkspaceAppReservation(built.appId);
      } catch (cleanupError) {
        console.warn(
          "[dispatch] failed to release pending workspace app reservation",
          cleanupError,
        );
      }
      return {
        mode: "app-id-taken",
        appId: built.appId,
        conflict: "registered",
        owner: null,
        message: `${workspaceOutcome.message} Choose a different app name and try again.`,
      };
    }
    if (workspaceOutcome.kind === "not-a-workspace") {
      result = await runStandaloneBuilderAppBranch({
        projectId: builderProjectId,
        userPrompt: prompt,
        displayPrompt: cleanUserPrompt,
        ...(input.attachments ? { attachments: input.attachments } : {}),
      });
    } else {
      result = {
        projectId: workspaceOutcome.projectId,
        branchName: workspaceOutcome.branchName,
        url: workspaceOutcome.url,
        status: workspaceOutcome.status,
      };
    }
  } catch (err) {
    try {
      await releasePendingWorkspaceAppReservation(built.appId);
    } catch (cleanupError) {
      console.warn(
        "[dispatch] failed to release pending workspace app reservation",
        cleanupError,
      );
    }
    return builderUnavailable({
      appId: built.appId,
      projectId: builderProjectId,
      err,
      fallbackDetail: "Builder could not start the app branch",
      failedStep: "start the app branch",
    });
  }

  await recordPendingWorkspaceApp({
    appId: built.appId,
    projectId: result.projectId,
    description: appDescription,
    sourcePrompt: input.prompt,
    visibility: creationVisibility,
    communitySourceId: input.communitySourceId,
    branchName: result.branchName || null,
    builderUrl: result.url,
  });

  await requestSelectedVaultKeys({
    appId: built.appId,
    selectedKeys,
  });
  await grantSelectedWorkspaceResources({
    appId: built.appId,
    resourceIds: selectedResources.map((resource) => resource.id),
  });

  return {
    mode: "builder",
    appId: built.appId,
    path: `/${built.appId}`,
    projectId: result.projectId,
    branchName: result.branchName,
    url: result.url,
    workspaceUrl: workspaceAppUrl(`/${built.appId}`),
    status: result.status,
    message:
      `Builder started a branch for /${built.appId}. Use the Builder branch URL to track creation now. ` +
      `The workspace path will be live after that branch is merged and the workspace deploy finishes, so it may 404 until then.`,
  };
}

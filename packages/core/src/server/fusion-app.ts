/**
 * fusion-app — server helpers for driving the Builder Fusion app-building
 * backend (ai-services) from agent-native apps.
 *
 * Fusion projects/branches are full running apps: a cloud container runs the
 * dev server (preview URL) and an in-container coding agent applies edits.
 * These helpers cover the lifecycle an app template needs:
 *
 * - `ensureFusionContainer`     — boot/attach the branch container, resolve the
 *                                 iframe-able dev-server preview URL.
 * - `sendFusionBranchMessage`   — send a prompt to the branch's coding agent
 *                                 (fire-and-forget by default so callers stay
 *                                 within hosted action budgets).
 * - `pushFusionBranch`          — push the branch's code to its git remote.
 * - `reserveFusionHostingSlug`  — reserve a `<slug>.builder.cloud` hosting slug.
 * - `deployFusionProject`       — trigger a hosted deploy of the project.
 * - `getFusionDeploys`          — list deploys (poll deploy status).
 *
 * All calls use the shared Builder authorization resolver. OAuth tokens use
 * bearer authentication alone; legacy private keys also require the
 * space/public key as the `apiKey` query param.
 *
 * Endpoints match ai-services `packages/service/main.ts`; streaming endpoints
 * respond with newline-delimited JSON over chunked HTTP.
 */

import { z } from "zod";

import { fail } from "../action.js";
import { withBuilderUtmTrackingParams } from "../shared/builder-link-tracking.js";
import {
  builderReferralInfoSchema,
  type BuilderReferralInfo,
} from "../shared/builder-referrals.js";
import {
  anStudioRequestHeaders,
  fetchWithAnStudioKey,
} from "./an-studio-account.js";
import {
  resolveBuilderRequestAuthorization,
  type BuilderRequestAuthorization,
} from "./builder-api-auth.js";
import { getBuilderApiHost, getBuilderAppHost } from "./builder-browser.js";
import type { BuilderOAuthPermissionScope } from "./builder-oauth.js";
import { getRequestContext } from "./request-context.js";

export interface FusionBranchRef {
  projectId: string;
  branchName: string;
}

export interface EnsureFusionContainerResult {
  status: "ready" | "provisioning" | "error";
  url?: string;
  /**
   * Set when the project requires a preview session: the caller sends it as
   * `X-Builder-App-Session` on the preview's status-v2 poll so the browser
   * gets the cookie, and asks again before `expiresAt` (epoch ms).
   */
  appSession?: string | undefined;
  expiresAt?: number | undefined;
  message?: string | undefined;
  /**
   * For an error: whether the container reported it failed (`container`), or
   * the request to Builder failed (`request`, e.g. this caller's credentials
   * were rejected), which says nothing about the container.
   */
  errorSource?: "container" | "request";
}

export type BuilderRefusalCode =
  | "builder_busy"
  | "builder_out_of_credits"
  | "builder_unreachable";

const BUILDER_REFUSAL_CODES: Partial<Record<number, BuilderRefusalCode>> = {
  402: "builder_out_of_credits",
  409: "builder_busy",
  502: "builder_unreachable",
  503: "builder_unreachable",
  504: "builder_unreachable",
};

export interface SendFusionMessageResult {
  sent: boolean;
  /**
   * True only when the app agent's run finished without an error. A message
   * can be sent (dispatched) and still not complete: it timed out, failed
   * afterwards, or was fire-and-forget.
   */
  completed?: boolean;
  /**
   * True when the message was dispatched but this call stopped hearing from
   * the run before it ended (timed out or the stream was cut off): Builder
   * may still be applying it, so it must not be treated as failed-and-safe
   * to resend, nor as done.
   */
  unconfirmed?: boolean;
  response?: string;
  error?: string;
  /** Set when Builder refused the message or could not be reached, so callers can show the reason. */
  errorCode?: BuilderRefusalCode;
  /**
   * The message was not dispatched before this call gave up. Unlike a refusal,
   * it says nothing about the branch: a cold container can take longer than
   * the call's budget to accept it.
   */
  timedOut?: true;
}

function fusionAuthHeaders(
  authorization: BuilderRequestAuthorization,
): Record<string, string> {
  return {
    Authorization: authorization.authorization,
    ...anStudioRequestHeaders(),
  };
}

async function resolveFusionAuth(
  requiredScope: BuilderOAuthPermissionScope,
): Promise<BuilderRequestAuthorization> {
  const authorization = await resolveBuilderRequestAuthorization({
    requiredScope,
  });
  if (!authorization) {
    throw new Error(
      "Builder.io is not connected. Sign in to Builder.io in Settings to continue.",
    );
  }
  if (authorization.source === "legacy" && !authorization.legacyPublicKey) {
    throw new Error(
      "Builder legacy credentials require BUILDER_PUBLIC_KEY for this request.",
    );
  }
  return authorization;
}

function fusionUrl(
  path: string,
  authorization: BuilderRequestAuthorization,
  params?: Record<string, string>,
): URL {
  const url = new URL(path, getBuilderApiHost());
  if (authorization.legacyPublicKey) {
    url.searchParams.set("apiKey", authorization.legacyPublicKey);
    if (authorization.userId) {
      url.searchParams.set("userId", authorization.userId);
    }
  }
  for (const [key, value] of Object.entries(params ?? {})) {
    url.searchParams.set(key, value);
  }
  return url;
}

const builderCreditUsageSchema = z
  .object({
    plan: z.enum(["free", "paid"]),
    balance: z.number().finite().nonnegative(),
    quota: z.object({
      period: z.enum(["daily", "monthly"]),
      limit: z.number().finite().positive(),
      used: z.number().finite().nonnegative(),
      remaining: z.number().finite().nonnegative(),
    }),
  })
  .superRefine(({ quota }, ctx) => {
    const total = quota.used + quota.remaining;
    const tolerance = Math.max(quota.limit, total) * Number.EPSILON * 4;
    if (!Number.isFinite(total) || Math.abs(total - quota.limit) > tolerance) {
      ctx.addIssue({
        code: "custom",
        path: ["quota"],
        message: "Builder credit usage and remaining must match its limit.",
      });
    }
  });

export type BuilderCreditUsage = z.infer<typeof builderCreditUsageSchema>;

function builderCreditUsageUnavailable(upstreamStatus?: number): never {
  return fail("Builder credit usage is unavailable right now.", {
    errorCode: "builder_credit_usage_unavailable",
    statusCode:
      upstreamStatus === undefined ||
      upstreamStatus === 429 ||
      upstreamStatus >= 500
        ? 503
        : upstreamStatus >= 400
          ? 409
          : 502,
    ...(upstreamStatus === undefined ? {} : { details: { upstreamStatus } }),
  });
}

export async function getBuilderCreditUsage(): Promise<BuilderCreditUsage | null> {
  const authorization = await resolveBuilderRequestAuthorization({
    requiredScope: "builder:ai:invoke",
  });
  if (!authorization) return null;

  // Built outside the try: a bad Builder URL is a configuration bug, not an
  // outage of the credit service, and must not be typed as one.
  const usageUrl = fusionUrl("/agent-native/credits/v1/usage", authorization);
  let response: Response;
  try {
    response = await fetchWithAnStudioKey(usageUrl, {
      headers: fusionAuthHeaders(authorization),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return builderCreditUsageUnavailable();
  }
  if (!response.ok) return builderCreditUsageUnavailable(response.status);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return builderCreditUsageUnavailable(response.status);
  }
  const parsed = builderCreditUsageSchema.safeParse(payload);
  if (!parsed.success) return builderCreditUsageUnavailable(response.status);
  return parsed.data;
}

export async function getBuilderReferralInfo(): Promise<BuilderReferralInfo | null> {
  const authorization = await resolveBuilderRequestAuthorization({
    requiredScope: "builder:ai:invoke",
  });
  if (!authorization) return null;

  const response = await fetchWithAnStudioKey(
    fusionUrl("/agent-native/credits/v1/referrals", authorization),
    {
      headers: fusionAuthHeaders(authorization),
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!response.ok) {
    throw new Error(`Builder referral info failed (${response.status}).`);
  }
  return builderReferralInfoSchema.parse(await response.json());
}

export function getFusionBranchEditorUrl(ref: FusionBranchRef): string {
  const host = getBuilderAppHost().replace(/\/+$/, "");
  return withBuilderUtmTrackingParams(
    `${host}/app/projects/${encodeURIComponent(ref.projectId)}/${encodeURIComponent(ref.branchName)}`,
    { campaign: "product", content: "fusion_editor" },
  );
}

export function getFusionHostingUrl(slug: string): string {
  return `https://${slug}.builder.cloud`;
}

async function readNdjsonStream(
  response: Response,
  onLine: (chunk: Record<string, unknown>) => boolean | undefined,
): Promise<void> {
  const body = response.body;
  if (!body) return;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) buffered += decoder.decode(value, { stream: true });
      const lines = buffered.split("\n");
      buffered = done ? "" : (lines.pop() ?? "");
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        let parsed: unknown;
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          continue;
        }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          if (onLine(parsed as Record<string, unknown>)) return;
        }
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

const DEFAULT_ENSURE_CONTAINER_TIMEOUT_MS = 25_000;

export async function ensureFusionContainer(
  args: FusionBranchRef & { timeoutMs?: number },
): Promise<EnsureFusionContainerResult> {
  const auth = await resolveFusionAuth("builder:projects:write");
  const controller = new AbortController();
  const timeoutMs = args.timeoutMs ?? DEFAULT_ENSURE_CONTAINER_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let readyUrl: string | undefined;
  let appSession: string | undefined;
  let expiresAt: number | undefined;
  let lastMessage: string | undefined;
  let errorMessage: string | undefined;

  try {
    const response = await fetchWithAnStudioKey(
      fusionUrl("/projects/ensure-container", auth),
      {
        method: "POST",
        headers: {
          ...fusionAuthHeaders(auth),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId: args.projectId,
          branchName: args.branchName,
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        status: "error",
        errorSource: "request",
        message:
          text.slice(0, 500) || `ensure-container failed (${response.status})`,
      };
    }
    await readNdjsonStream(response, (chunk) => {
      const message = asString(chunk.message) ?? asString(chunk.error);
      if (message) lastMessage = message;
      const url = asString(chunk.url);
      if (url) readyUrl = url;
      appSession = asString(chunk.appSession) ?? appSession;
      if (typeof chunk.expiresAt === "number") expiresAt = chunk.expiresAt;
      const state = asString(chunk.state) ?? asString(chunk.type);
      if (state === "error" || state === "init-error") {
        errorMessage = message ?? "Container provisioning failed";
        return true;
      }
      if (state === "ready" && readyUrl) return true;
      return undefined;
    });
  } catch (error) {
    if (controller.signal.aborted) {
      return {
        status: readyUrl ? "ready" : "provisioning",
        url: readyUrl,
        message: lastMessage ?? "Container is still starting",
      };
    }
    return {
      status: "error",
      errorSource: "request",
      message: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timer);
  }

  if (errorMessage) {
    return { status: "error", errorSource: "container", message: errorMessage };
  }
  if (readyUrl) {
    return {
      status: "ready",
      url: readyUrl,
      message: lastMessage,
      appSession,
      expiresAt,
    };
  }
  return { status: "provisioning", message: lastMessage };
}

/**
 * Whether the branch's dev server is serving pages. ensureFusionContainer
 * reports `ready` once the container is up, which is earlier: a page loaded
 * before the dev server serves never gets the editor bridge.
 */
export async function isFusionDevServerServing(
  previewUrl: string,
  timeoutMs = 5_000,
): Promise<boolean> {
  try {
    const response = await fetch(
      new URL("/_builder.io/api/status-v2", previewUrl),
      { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) },
    );
    if (!response.ok) return false;
    const status = (await response.json()) as { httpServerState?: unknown };
    return status.httpServerState === "ok-2xx";
  } catch {
    // coercion-ok: an unreachable or unparsable status is "not serving yet".
    return false;
  }
}

const DEFAULT_SEND_MESSAGE_TIMEOUT_MS = 30_000;

export async function sendFusionBranchMessage(
  args: FusionBranchRef & {
    prompt: string;
    fireAndForget?: boolean;
    timeoutMs?: number;
    userEmail?: string;
    /**
     * Every coding-agent step as it streams (`GenerateCompletionStep`:
     * text, thinking, tool, tool_result, file, diff, done, error, ...), so a
     * delegating agent can show the Builder agent's work live instead of only
     * its final message. Pair with `fireAndForget: false`.
     */
    onEvent?: (step: Record<string, unknown>) => void;
  },
): Promise<SendFusionMessageResult> {
  const prompt = args.prompt?.trim();
  if (!prompt) throw new Error("prompt is required");
  const auth = await resolveFusionAuth("builder:projects:write");
  const fireAndForget = args.fireAndForget ?? true;
  const controller = new AbortController();
  const timeoutMs = args.timeoutMs ?? DEFAULT_SEND_MESSAGE_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let dispatched = false;
  let finished = false;
  let finalText: string | undefined;
  let errorMessage: string | undefined;

  try {
    const response = await fetchWithAnStudioKey(
      fusionUrl("/projects/branch/message", auth),
      {
        method: "POST",
        headers: {
          ...fusionAuthHeaders(auth),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId: args.projectId,
          branchName: args.branchName,
          fireAndForget,
          userMessage: {
            userPrompt: prompt,
            ...(!getRequestContext()?.anStudio &&
            (auth.userId || args.userEmail)
              ? {
                  user: {
                    source: "agent-native",
                    role: "user",
                    ...(auth.userId ? { userId: auth.userId } : {}),
                    ...(args.userEmail ? { userEmail: args.userEmail } : {}),
                  },
                }
              : {}),
          },
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        sent: false,
        error:
          text.slice(0, 500) || `branch message failed (${response.status})`,
        ...(BUILDER_REFUSAL_CODES[response.status]
          ? { errorCode: BUILDER_REFUSAL_CODES[response.status] }
          : {}),
      };
    }
    await readNdjsonStream(response, (chunk) => {
      const type = asString(chunk.type);
      if (type === "sending-message") dispatched = true;
      if (type === "error") {
        errorMessage =
          asString(chunk.error) ?? asString(chunk.message) ?? "Message failed";
        return true;
      }
      if (type === "ai") {
        dispatched = true;
        const event = chunk.event;
        if (event && typeof event === "object") {
          const ev = event as Record<string, unknown>;
          args.onEvent?.(ev);
          // A `done` ends one model turn, not the run: `autoContinue` says
          // the agent runs another (after tool calls, a pause, compaction,
          // or a max_tokens cut-off).
          if (asString(ev.type) === "done") {
            finished = ev.autoContinue !== true;
          }
          if (asString(ev.type) === "done" && Array.isArray(ev.actions)) {
            for (const action of ev.actions) {
              if (
                action &&
                typeof action === "object" &&
                (action as Record<string, unknown>).type === "text"
              ) {
                const content = asString(
                  (action as Record<string, unknown>).content,
                );
                if (content) finalText = content;
              }
            }
          }
        }
      }
      return undefined;
    });
  } catch (error) {
    if (controller.signal.aborted) {
      if (dispatched) {
        // Fire-and-forget never waits for the run, so dispatch is the outcome.
        if (fireAndForget) return { sent: true };
        return {
          sent: true,
          unconfirmed: true,
          error:
            "Timed out waiting for the app agent to finish; it may still be working",
        };
      }
      return {
        sent: false,
        error: "Timed out sending message to the app agent",
        timedOut: true,
      };
    }
    // Once dispatched, a dropped stream is an unconfirmed run, not an unreachable Builder.
    return {
      sent: false,
      error: error instanceof Error ? error.message : String(error),
      // dispatched is set inside the stream callback, which TypeScript does not follow here.
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- see the comment above
      ...(dispatched ? {} : { errorCode: "builder_unreachable" as const }),
    };
  } finally {
    clearTimeout(timer);
  }

  if (errorMessage) return { sent: dispatched, error: errorMessage };
  // Only the agent's own `done` event means the run finished. A stream that
  // ends without it (cut off, or no body) was at most dispatched.
  if (!finished) {
    // Fire-and-forget never waits for the run, so dispatch is the outcome.
    if (fireAndForget) return { sent: dispatched };
    return {
      sent: dispatched,
      ...(dispatched ? { unconfirmed: true } : {}),
      error: "The app agent's run ended before it finished",
    };
  }
  return { sent: true, completed: true, response: finalText };
}

async function fusionJsonRequest(
  path: string,
  requiredScope: BuilderOAuthPermissionScope,
  init: {
    method: "GET" | "POST" | "PUT" | "DELETE";
    body?: Record<string, unknown>;
    oauthOnly?: boolean;
  },
  params?: Record<string, string>,
): Promise<Record<string, unknown>> {
  const auth = await resolveFusionAuth(requiredScope);
  if (init.oauthOnly && auth.source !== "oauth") {
    throw new Error(
      "Sign in to Builder.io in Settings so the agent can edit this app's code.",
    );
  }
  const response = await fetchWithAnStudioKey(fusionUrl(path, auth, params), {
    method: init.method,
    headers: {
      ...fusionAuthHeaders(auth),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await response.text().catch(() => "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  if (!response.ok) {
    const errorDetail =
      parsed && typeof parsed === "object"
        ? asString((parsed as Record<string, unknown>).error)
        : undefined;
    throw new Error(
      errorDetail ??
        `${path} failed (${response.status}): ${text.slice(0, 300)}`,
    );
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as Record<string, unknown>;
  }
  return {};
}

export async function pushFusionBranch(
  ref: FusionBranchRef,
): Promise<Record<string, unknown>> {
  return fusionJsonRequest(
    "/projects/branch/push-to-remote",
    "builder:projects:write",
    {
      method: "POST",
      body: { projectId: ref.projectId, branchName: ref.branchName },
    },
  );
}

const fusionToolSessionSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    socketUrl: z.string(),
    token: z.string(),
    expiresAt: z.string(),
  }),
  z.object({ status: z.literal("waking"), retryAfterMs: z.number() }),
  z.object({ status: z.literal("unavailable"), reason: z.string() }),
]);

export type FusionToolSession = z.infer<typeof fusionToolSessionSchema>;

/** Mints a 15-minute tools token for the branch's container. OAuth only: the route refuses private keys. */
export async function mintFusionToolSession(
  ref: FusionBranchRef,
): Promise<FusionToolSession> {
  return fusionToolSessionSchema.parse(
    await fusionJsonRequest(
      "/projects/branch/tool-session",
      "builder:projects:write",
      {
        method: "POST",
        body: { projectId: ref.projectId, branchName: ref.branchName },
        oauthOnly: true,
      },
    ),
  );
}

export async function reserveFusionHostingSlug(args: {
  projectId: string;
  slug: string;
}): Promise<{ slug: string }> {
  const result = await fusionJsonRequest(
    "/projects/hosting/reserve-slug",
    "builder:projects:write",
    {
      method: "POST",
      body: { projectId: args.projectId, slug: args.slug },
    },
  );
  const slug = asString(result.slug);
  if (!slug) throw new Error("Slug reservation returned no slug");
  return { slug };
}

export async function deployFusionProject(args: {
  projectId: string;
  checkoutBranch?: string;
}): Promise<{ deployId: string; status: string }> {
  const result = await fusionJsonRequest(
    "/projects/deploy",
    "builder:projects:write",
    {
      method: "POST",
      body: {
        projectId: args.projectId,
        ...(args.checkoutBranch ? { checkoutBranch: args.checkoutBranch } : {}),
      },
    },
  );
  const deployId = asString(result.deployId);
  if (!deployId) throw new Error("Deploy did not return a deployId");
  return { deployId, status: asString(result.status) ?? "queued" };
}

export async function getFusionDeploys(args: {
  projectId: string;
  deployId?: string;
}): Promise<Array<Record<string, unknown>>> {
  const result = await fusionJsonRequest(
    "/projects/deploys",
    "builder:projects:read",
    { method: "GET" },
    {
      projectId: args.projectId,
      ...(args.deployId ? { deployId: args.deployId } : {}),
    },
  );
  const deploys = (result.deploys ?? result.data ?? result) as unknown;
  if (Array.isArray(deploys)) {
    return deploys.filter(
      (entry): entry is Record<string, unknown> =>
        !!entry && typeof entry === "object",
    );
  }
  return [];
}

const AGENT_NATIVE_STARTER_TEMPLATE_ID = "agent-native-starter";
const FUSION_MAIN_BRANCH = "main";

function requireString(value: unknown, what: string): string {
  const text = asString(value);
  if (!text) throw new Error(`Fusion did not return ${what}`);
  return text;
}

async function getFusionBranch(
  ref: FusionBranchRef,
): Promise<{ id: string; gitBranch: string; commit?: string | undefined }> {
  const result = await fusionJsonRequest(
    `/projects/${encodeURIComponent(ref.projectId)}/branches/${encodeURIComponent(ref.branchName)}`,
    "builder:projects:read",
    { method: "GET" },
  );
  const branch = (result.branch ?? result) as Record<string, unknown>;
  return {
    id: requireString(branch.id, "the branch id"),
    gitBranch: asString(branch.gitAiBranch) ?? ref.branchName,
    commit: asString(branch.lastCommitHash),
  };
}

/**
 * A new project from the agent-native starter, without an initial message so
 * the caller picks the first prompt. The returned branch is the first draft.
 */
export async function createFusionProject(args: {
  name: string;
}): Promise<FusionBranchRef & { branchId: string }> {
  const result = await fusionJsonRequest(
    "/projects/create",
    "builder:projects:write",
    {
      method: "POST",
      body: {
        source: {
          kind: "template",
          templateId: AGENT_NATIVE_STARTER_TEMPLATE_ID,
        },
        name: args.name,
      },
    },
  );
  const project = (result.project ?? {}) as Record<string, unknown>;
  const branch = (result.branch ?? {}) as Record<string, unknown>;
  return {
    projectId: requireString(project.id, "the project id"),
    branchName: requireString(branch.name, "the first draft branch"),
    branchId: requireString(branch.id, "the first draft branch id"),
  };
}

/**
 * A new draft branched from the project's `main`, or, with `checkoutCommit`,
 * a copy pinned to that commit of `checkoutBranch`.
 */
export async function createFusionBranch(args: {
  projectId: string;
  checkoutBranch?: string;
  checkoutCommit?: string;
  hidden?: boolean;
  metadata?: Record<string, unknown>;
}): Promise<FusionBranchRef & { branchId: string }> {
  const auth = await resolveFusionAuth("builder:projects:write");
  const response = await fetchWithAnStudioKey(
    fusionUrl("/projects/branch", auth, { skipContainerWait: "true" }),
    {
      method: "POST",
      headers: {
        ...fusionAuthHeaders(auth),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        projectId: args.projectId,
        checkoutBranch: args.checkoutBranch ?? FUSION_MAIN_BRANCH,
        checkoutCommit: args.checkoutCommit,
        hidden: args.hidden,
        metadata: args.metadata,
        actor: "agent-native",
      }),
    },
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      text.slice(0, 500) || `branch create failed (${response.status})`,
    );
  }
  let branchName: string | undefined;
  let failure: string | undefined;
  await readNdjsonStream(response, (chunk) => {
    if (chunk.type === "error") {
      failure = asString(chunk.error) ?? asString(chunk.message) ?? "failed";
      return true;
    }
    if (chunk.type !== "branch-created") return false;
    branchName = asString(chunk.branchName);
    return true;
  });
  if (failure) throw new Error(failure);
  const ref = {
    projectId: args.projectId,
    branchName: requireString(branchName, "the draft branch name"),
  };
  return { ...ref, branchId: (await getFusionBranch(ref)).id };
}

export async function abortFusionBranchRun(
  ref: FusionBranchRef,
): Promise<{ aborted: boolean; reason?: string }> {
  const result = await fusionJsonRequest(
    "/projects/branch/abort",
    "builder:projects:write",
    {
      method: "POST",
      body: { projectId: ref.projectId, branchName: ref.branchName },
    },
  );
  const reason = asString(result.reason);
  return { aborted: result.aborted === true, ...(reason ? { reason } : {}) };
}

/**
 * A hidden copy of a draft frozen at its current commit. The draft is pushed
 * first, because the copy's pod clones the remote and a commit that was never
 * pushed would not be there to check out.
 */
export async function createFusionPreviewBranch(
  draft: FusionBranchRef,
  metadata: Record<string, unknown>,
): Promise<
  FusionBranchRef & {
    branchId: string;
    commit: string;
    commitConfirmed: boolean;
  }
> {
  const pushed = await pushFusionBranch(draft);
  if (pushed.success !== true) {
    throw new Error(
      asString(pushed.reason) ?? "Fusion could not save the draft to share it",
    );
  }
  const { gitBranch, commit } = await getFusionBranch(draft);
  if (!commit || !/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error("Fusion did not return one commit for the draft");
  }
  const preview = await createFusionBranch({
    projectId: draft.projectId,
    checkoutBranch: gitBranch,
    checkoutCommit: commit,
    hidden: true,
    metadata,
  });
  const pinned = (await getFusionBranch(preview)).commit;
  if (pinned !== undefined && pinned !== commit) {
    throw new Error("The preview copy is not at the commit being shared");
  }
  return { ...preview, commit, commitConfirmed: pinned === commit };
}

export async function archiveFusionBranch(branchId: string): Promise<void> {
  await fusionJsonRequest(
    `/projects/branches/${encodeURIComponent(branchId)}/archive`,
    "builder:projects:write",
    { method: "PUT", body: {} },
  );
}

/** A merge commit, so the draft's history is never rewritten. */
export async function mergeFusionBranch(
  args: FusionBranchRef & { title: string },
): Promise<{ prNumber: number }> {
  const { gitBranch } = await getFusionBranch(args);
  const pr = await fusionJsonRequest(
    "/projects/branches/create-pr",
    "builder:projects:write",
    {
      method: "POST",
      body: {
        projectId: args.projectId,
        branchName: args.branchName,
        title: args.title,
        head: gitBranch,
        base: FUSION_MAIN_BRANCH,
      },
    },
  );
  const prNumber = pr.prNumber;
  if (typeof prNumber !== "number") {
    throw new Error("Fusion did not return the pull request number");
  }
  const merge = await fusionJsonRequest(
    "/projects/git/merge-pull-request",
    "builder:projects:write",
    {
      method: "POST",
      body: { projectId: args.projectId, prNumber, mergeMethod: "merge" },
    },
  );
  if (merge.merged !== true) {
    throw new Error(
      asString(merge.message) ?? "Fusion did not merge the draft",
    );
  }
  return { prNumber };
}

export async function deleteFusionProject(projectId: string): Promise<void> {
  await fusionJsonRequest("/projects", "builder:projects:write", {
    method: "DELETE",
    body: { projectId },
  });
}

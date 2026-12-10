import { isTransientDatabaseError } from "../../db/client.js";
import {
  AnStudioAccountError,
  fetchWithAnStudioKey,
  getAnStudioKey,
} from "../../server/an-studio-account.js";
import {
  AN_USER_ID_HEADER,
  type AnStudioChatIdentity,
} from "../../server/an-studio-service-account.js";
import {
  BUILDER_OAUTH_SCOPE,
  markBuilderOAuthReconnectRequired,
  resolveBuilderOAuthRequestAccessState,
} from "../../server/builder-oauth.js";
import { captureError } from "../../server/capture-error.js";
import {
  clearBuilderGatewayAuthFailure,
  CredentialStoreUnavailableError,
  isBuilderGatewayDeployConfigured,
  isPersonalRunBuilderLookup,
  resolveBuilderGatewayCredentialsDetailed,
  resolvePersonalRunBuilderOrgId,
  recordBuilderGatewayAuthFailure,
  type BuilderGatewayLane,
} from "../../server/credential-provider.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestRunContext,
  getRequestUserEmail,
  runWithRequestContext,
  type AnStudioRequestContext,
} from "../../server/request-context.js";
import { builderSubscriptionUpgradeUrl } from "../../shared/builder-link-tracking.js";
import {
  allowsSamplingParams,
  normalizeReasoningEffortForModel,
  type ReasoningEffort,
} from "../../shared/reasoning-effort.js";
import {
  clearBuilderCreditLimitNotice,
  sendBuilderCreditLimitNotice,
} from "../../usage/builder-credit-notice.js";
import {
  getBuilderGatewayBaseUrl,
  getCachedBuilderSupportedModels,
} from "../builder-gateway-models.js";
import { isInBackgroundFunctionRuntime } from "../durable-background.js";
import { BUILDER_MODEL_CONFIG } from "../model-config.js";
import { getBuilderGatewayRequestHeaders } from "./builder-gateway-headers.js";
import {
  gatewayVisitorFacingError,
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
  LLM_NO_OWNER_CONTEXT_MESSAGE,
} from "./credential-errors.js";
import {
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  classifyTerminalErrorCode,
  canonicalizeBuilderGatewayErrorCode,
  describeErrorWithCauses,
  extractRetryAfterMs,
  isBareProviderRejectionMessage,
  isBuilderGatewayInternalErrorMessage,
  isContextOverflowCode,
  isContextOverflowMessage,
  isCreditsLimitErrorCode,
  isExplicitCreditsLimitErrorCode,
  isGenericInternalServerErrorMessage,
  isInvalidAttachmentProviderMessage,
  isProviderConnectionErrorMessage,
  isRejectedRequestErrorCode,
  PROVIDER_TRANSIENT_REJECTION_ERROR_CODE,
} from "./error-detail.js";
import { FIRST_STREAM_EVENT_TIMEOUT_MS } from "./first-event-timeout.js";
import { inlineOwnedToolResultImages } from "./inline-tool-result-images.js";
import { limitProviderTools } from "./limit-provider-tools.js";
import { resolveMaxOutputTokensForEngine } from "./output-tokens.js";
import {
  PrivateCompletionError,
  toPrivateCompletionError,
} from "./private-completion-error.js";
import {
  splitSystemPromptForCache,
  stablePrefixCacheControl,
} from "./prompt-cache.js";
import { ProviderAuthenticationError } from "./provider-auth-error.js";
import {
  createProviderToolNameMap,
  toEngineToolName,
  type ProviderToolNameMap,
} from "./tool-name.js";
import {
  createStreamedToolInputState,
  engineMessagesToBuilderGatewayAnthropic,
  engineToolsToAnthropic,
  finalizeStreamedToolInputs,
  observeStreamedToolInput,
} from "./translate-anthropic.js";
import { startModelDispatch } from "./types.js";
import type {
  AgentEngine,
  EngineCapabilities,
  EngineContentPart,
  EngineEvent,
  EngineRequestShape,
  EngineStreamOptions,
} from "./types.js";

export const BUILDER_CAPABILITIES: EngineCapabilities = {
  thinking: true,
  promptCaching: true,
  vision: true,
  computerUse: false,
  parallelToolCalls: true,
};

const BUILDER_RECONNECT_MESSAGE =
  "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).";
const BUILDER_CREDENTIAL_UNREADABLE_ERROR_CODE =
  "builder_credential_unreadable";
const BUILDER_CREDENTIAL_UNREADABLE_MESSAGE =
  "The saved Builder.io sign-in cannot be read with this deployment's encryption key, so it is not known to be expired. Run with the key that saved it, or sign in to Builder.io again in Settings.";
const DEFAULT_BUILDER_GATEWAY_TIMEOUT_MS = 45_000;
const MAX_HOSTED_FOREGROUND_BUILDER_GATEWAY_TIMEOUT_MS = 45_000;
const MAX_BACKGROUND_BUILDER_GATEWAY_TIMEOUT_MS = 14 * 60_000;
const MAX_LOCAL_BUILDER_GATEWAY_TIMEOUT_MS =
  MAX_BACKGROUND_BUILDER_GATEWAY_TIMEOUT_MS;
const BUILDER_GATEWAY_NETWORK_ERROR_CODE = "builder_gateway_network_error";
export const BUILDER_MODEL_UNAUTHORIZED_ERROR_CODE =
  "builder_model_unauthorized";
/**
 * A truncated stream, not a rejected request: the client continues the partial
 * turn, so this is absent from `isRetryableError` on purpose.
 *
 * Every predicate that recognises `builder_gateway_network_error` must list this
 * too, or a truncated stream silently stops recovering: `isResumableEngineError`,
 * `isRecoverableContinuationError`, `shouldCaptureRunError`,
 * `isInternalContinuationError` and the client's `sse-event-processor`.
 */
export const BUILDER_GATEWAY_STREAM_ENDED_ERROR_CODE =
  "builder_gateway_stream_ended";

export const BUILDER_DEFAULT_MODEL = BUILDER_MODEL_CONFIG.defaultModel;

function mapReasoningEffort(budgetTokens: number): ReasoningEffort {
  if (budgetTokens < 2000) return "low";
  if (budgetTokens < 8000) return "medium";
  return "high";
}

async function buildUpgradeUrl(): Promise<string> {
  return builderSubscriptionUpgradeUrl("gateway_quota_upgrade");
}

async function notifyBuilderCreditLimit(): Promise<void> {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return;
  const promise = sendBuilderCreditLimitNotice({
    ownerEmail,
    orgId: getRequestOrgId(),
  });
  const waitUntil = getRequestRunContext()?.waitUntil;
  if (waitUntil) {
    try {
      waitUntil(promise);
      return;
    } catch (error) {
      console.warn("[builder-engine] could not register credit email", error);
    }
  }
  await promise;
}

async function clearBuilderCreditLimitAfterSuccess(
  privateContent = false,
): Promise<void> {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return;
  try {
    await clearBuilderCreditLimitNotice(ownerEmail, getRequestOrgId());
  } catch (error) {
    if (privateContent) return;
    console.warn(
      "[builder-engine] could not clear credit limit notice after success",
      error,
    );
  }
}

interface GatewayErrorDetail {
  code?: unknown;
  message?: unknown;
}

interface GatewayErrorBody extends GatewayErrorDetail {
  error?: GatewayErrorDetail;
}

export interface BuilderEngineCredentials {
  privateKey: string | null;
  publicKey: string | null;
  userId?: string | null;
  orgName?: string | null;
  lane?: BuilderGatewayLane | null;
}

function isBuilderCreditsLane(creds: BuilderEngineCredentials): boolean {
  if (!isBuilderGatewayDeployConfigured()) return false;
  return creds.lane ? creds.lane === "gateway-deploy" : true;
}

class BuilderEngine implements AgentEngine {
  readonly name = "builder";
  readonly label = "Builder.io Gateway";
  readonly defaultModel = BUILDER_DEFAULT_MODEL;
  get supportedModels(): readonly string[] {
    return getCachedBuilderSupportedModels();
  }
  readonly keepsUnlistedModels = BUILDER_MODEL_CONFIG.keepsUnlistedModels;
  readonly capabilities = BUILDER_CAPABILITIES;
  readonly supportsPrivateContent = true;

  constructor(
    private readonly configuredCredentials?: BuilderEngineCredentials,
    private readonly anStudio?: AnStudioChatIdentity,
  ) {}

  async *stream(opts: EngineStreamOptions): AsyncIterable<EngineEvent> {
    if (opts.privateContent === true) {
      try {
        for await (const event of this.streamInternal(opts)) {
          if (event.type === "tool-call-error") {
            const failure = builderPrivateError();
            yield failure.stopEvent();
            throw failure;
          }
          yield event;
        }
      } catch (error) {
        throw toPrivateCompletionError(error, "builder");
      }
      return;
    }
    yield* this.streamInternal(opts);
  }

  private async *streamInternal(
    opts: EngineStreamOptions,
  ): AsyncIterable<EngineEvent> {
    const privateContent = opts.privateContent === true;
    const creds =
      this.configuredCredentials ??
      (await resolveBuilderGatewayCredentialsDetailed());
    let studio: AnStudioRequestContext | null = null;
    if (this.anStudio) {
      const owner = { email: this.anStudio.email, orgId: this.anStudio.orgId };
      try {
        studio = { owner, ...(await getAnStudioKey(owner)) };
      } catch (error) {
        if (
          !(error instanceof AnStudioAccountError) ||
          error.code !== "account_exists"
        ) {
          if (privateContent) {
            yield builderPrivateStop(500);
            return;
          }
          if (!(error instanceof AnStudioAccountError)) throw error;
          yield gatewayErrorStop(
            {
              error: error.message,
              errorCode: LLM_MISSING_CREDENTIALS_ERROR_CODE,
            },
            false,
          );
          return;
        }
      }
    }
    const ownerEmail = this.anStudio?.email ?? getRequestUserEmail();
    // A personal automation run with no connection of its own uses its org's.
    const orgId =
      (this.anStudio ? this.anStudio.orgId : getRequestOrgId()) ??
      (isPersonalRunBuilderLookup()
        ? await resolvePersonalRunBuilderOrgId()
        : undefined) ??
      null;
    let oauthAccess:
      | Extract<
          Awaited<ReturnType<typeof resolveBuilderOAuthRequestAccessState>>,
          { kind: "available" }
        >["access"]
      | null = null;
    let hasStoredOAuth = false;
    if (ownerEmail && !studio) {
      let accessState: Awaited<
        ReturnType<typeof resolveBuilderOAuthRequestAccessState>
      >;
      try {
        accessState = await resolveBuilderOAuthRequestAccessState({
          ownerEmail,
          requiredScope: BUILDER_OAUTH_SCOPE,
          orgId,
        });
      } catch (error) {
        if (privateContent) {
          yield builderPrivateStop(500);
          return;
        }
        if (isTransientDatabaseError(error)) {
          const unavailable = new CredentialStoreUnavailableError(error);
          yield gatewayErrorStop(
            { error: unavailable.message, errorCode: unavailable.errorCode },
            false,
          );
          return;
        }
        captureError(error, {
          route: "/_agent-native/agent-chat",
          errorMessagePolicy: "omit",
          tags: {
            source: "builder-engine",
            phase: "oauth-access-lookup",
            model: opts.model,
            errorCode: "builder_oauth_lookup_failed",
          },
          contexts: {
            builderOAuth: {
              phase: "access-lookup",
              requiredScope: BUILDER_OAUTH_SCOPE,
            },
          },
        });
        yield gatewayErrorStop(
          {
            error: BUILDER_RECONNECT_MESSAGE,
            errorCode: "builder_oauth_lookup_failed",
          },
          false,
        );
        return;
      }
      hasStoredOAuth = accessState.kind !== "not_connected";
      if (accessState.kind === "unreadable") {
        yield gatewayErrorStop(
          {
            error: BUILDER_CREDENTIAL_UNREADABLE_MESSAGE,
            errorCode: BUILDER_CREDENTIAL_UNREADABLE_ERROR_CODE,
          },
          false,
        );
        return;
      }
      if (accessState.kind === "available") {
        oauthAccess = accessState.access;
      } else if (hasStoredOAuth) {
        // Custody exists but cannot run (expired, revoked, or short of the AI
        // scope). Reporting it as "no provider connected" sends the reader to
        // a Connect button that changes nothing.
        if (privateContent) {
          yield builderPrivateAuthStop();
          return;
        }
        yield gatewayErrorStop(
          {
            error: BUILDER_RECONNECT_MESSAGE,
            errorCode: "builder_auth_error",
          },
          false,
        );
        return;
      }
    }
    const authHeader = studio
      ? `Bearer ${studio.key.privateKey}`
      : oauthAccess
        ? `Bearer ${oauthAccess.accessToken}`
        : !hasStoredOAuth && creds.privateKey
          ? `Bearer ${creds.privateKey}`
          : null;
    const spaceId = studio ? studio.key.spaceId : creds.publicKey;
    const builderUserId = studio || oauthAccess ? undefined : creds.userId;
    const creditsLane =
      oauthAccess || studio ? false : isBuilderCreditsLane(creds);
    if (!authHeader || (!oauthAccess && !spaceId)) {
      if (privateContent) {
        yield builderPrivateStop();
        return;
      }
      // A scheduled or background run has no signed-in member, so no stored
      // connection can be resolved for it. That is the run's own reason, not
      // "nothing is connected" (a scheduled run failed with the
      // generic message while the workspace had Builder connected). The error
      // code stays missing_credentials because handlers and the visitor copy key
      // on it; what changes is the reason the reader sees.
      if (!ownerEmail) {
        yield gatewayErrorStop(
          {
            error: LLM_NO_OWNER_CONTEXT_MESSAGE,
            errorCode: LLM_MISSING_CREDENTIALS_ERROR_CODE,
          },
          creditsLane,
        );
        return;
      }
      yield gatewayErrorStop(
        {
          error: LLM_MISSING_CREDENTIALS_MESSAGE,
          errorCode: LLM_MISSING_CREDENTIALS_ERROR_CODE,
        },
        creditsLane,
      );
      return;
    }

    const requestedModel = opts.model.trim();
    const model =
      requestedModel.length === 0 || requestedModel === "auto"
        ? BUILDER_DEFAULT_MODEL
        : requestedModel;
    const toolNameMap = createProviderToolNameMap(opts.tools, opts.messages);
    const providerTools = limitProviderTools(opts.tools);
    const messages = engineMessagesToBuilderGatewayAnthropic(
      await inlineOwnedToolResultImages(opts.messages),
      toolNameMap,
    );
    const anthropicTools = engineToolsToAnthropic(providerTools, toolNameMap);
    // The gateway sends GPT tools in OpenAI strict mode unless told otherwise,
    // and strict mode makes the model fill every optional action argument.
    const tools = /^gpt-/i.test(model)
      ? anthropicTools.map((tool) => ({ ...tool, strict: false }))
      : anthropicTools;
    const thinkingBudget =
      opts.providerOptions?.anthropic?.thinking?.budgetTokens;
    const reasoningEffort = normalizeReasoningEffortForModel(
      model,
      opts.reasoningEffort ??
        (typeof thinkingBudget === "number"
          ? mapReasoningEffort(thinkingBudget)
          : undefined),
    );
    const requestReasoningEffort =
      tools.length > 0 && /^gpt-6-luna$/i.test(model)
        ? undefined
        : reasoningEffort;
    const maxOutputTokens = resolveMaxOutputTokensForEngine(
      this.name,
      opts.maxOutputTokens,
      model,
    );

    const cacheEnabled =
      opts.providerOptions?.anthropic?.cacheControl !== false;

    const { stable, volatile } = splitSystemPromptForCache(
      opts.systemPrompt ?? "",
    );
    const systemValue: unknown = opts.systemPrompt
      ? cacheEnabled
        ? [
            {
              type: "text",
              text: stable,
              cache_control: stablePrefixCacheControl(),
            },
            ...(volatile ? [{ type: "text", text: volatile }] : []),
          ]
        : stable + volatile
      : undefined;

    let cachedTools = tools;
    if (cacheEnabled && tools.length > 0) {
      cachedTools = [...tools];
      const last = { ...cachedTools[cachedTools.length - 1] } as any;
      last.cache_control = stablePrefixCacheControl();
      cachedTools[cachedTools.length - 1] = last;
    }

    let cachedMessages = messages;
    if (cacheEnabled && messages.length > 0) {
      let lastUserIdx = -1;
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if ((messages[i] as any).role === "user") {
          lastUserIdx = i;
          break;
        }
      }
      if (lastUserIdx >= 0) {
        cachedMessages = [...messages];
        const lastMsg = { ...cachedMessages[lastUserIdx] } as any;
        if (Array.isArray(lastMsg.content) && lastMsg.content.length > 0) {
          const content = [...lastMsg.content];
          const lastBlock = { ...content[content.length - 1] } as any;
          lastBlock.cache_control = { type: "ephemeral" };
          content[content.length - 1] = lastBlock;
          lastMsg.content = content;
          cachedMessages[lastUserIdx] = lastMsg;
        }
      }
    }

    const samplingAllowed = allowsSamplingParams({
      model,
      thinkingEnabled: Boolean(reasoningEffort) && /claude/i.test(model),
    });

    const body: Record<string, unknown> = {
      model,
      messages: cachedMessages,
      ...(systemValue !== undefined ? { system: systemValue } : {}),
      ...(cachedTools.length > 0 ? { tools: cachedTools } : {}),
      max_tokens: maxOutputTokens,
      ...(samplingAllowed && typeof opts.temperature === "number"
        ? { temperature: opts.temperature }
        : {}),
      ...(requestReasoningEffort
        ? { reasoning_effort: requestReasoningEffort }
        : {}),
    };

    const payload = JSON.stringify(body);
    const encoder = new TextEncoder();
    const requestShape: EngineRequestShape = {
      model,
      payloadBytes: encoder.encode(payload).length,
      toolCount: cachedTools.length,
      messageCount: cachedMessages.length,
      toolBytes:
        cachedTools.length > 0
          ? encoder.encode(JSON.stringify(cachedTools)).length
          : 0,
      systemBytes:
        systemValue !== undefined
          ? encoder.encode(JSON.stringify(systemValue)).length
          : 0,
      maxOutputTokens,
      reasoningEffort: reasoningEffort ?? null,
    };

    const gatewayBaseUrl = getBuilderGatewayBaseUrl();
    const gatewayUrl = new URL(
      "messages",
      gatewayBaseUrl.endsWith("/") ? gatewayBaseUrl : `${gatewayBaseUrl}/`,
    );
    if (spaceId && !oauthAccess) gatewayUrl.searchParams.set("apiKey", spaceId);
    const orgLabel = creds.orgName || "unknown-org";
    const tStart = Date.now();
    if (!privateContent) {
      console.log(
        `[builder-engine] → POST ${gatewayUrl.origin}${gatewayUrl.pathname} model=${model} tools=${tools.length} maxOutputTokens=${maxOutputTokens} effort=${reasoningEffort ?? "unset"} org=${orgLabel}`,
      );
    }

    const gatewayTimeoutMs = getBuilderGatewayTimeoutMs();
    const gatewayAbort = createGatewayAbortSignal(
      opts.abortSignal,
      gatewayTimeoutMs,
    );
    const requestGateway = (authorization: string) => {
      const init: RequestInit = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authorization,
          ...(spaceId && !oauthAccess ? { "x-builder-api-key": spaceId } : {}),
          ...getBuilderGatewayRequestHeaders(),
          ...(studio ? { [AN_USER_ID_HEADER]: studio.anUserId } : {}),
          ...(builderUserId ? { "x-builder-user-id": builderUserId } : {}),
        },
        body: payload,
        signal: gatewayAbort.signal,
      };
      return studio
        ? (runWithRequestContext(
            { ...getRequestContext(), anStudio: studio },
            () => fetchWithAnStudioKey(gatewayUrl.toString(), init),
          ) as Promise<Response>)
        : fetch(gatewayUrl.toString(), init);
    };
    const startGatewayRequest = (authorization: string) =>
      startModelDispatch(opts, () => {
        try {
          return requestGateway(authorization).then(
            (response) => ({ status: "fulfilled" as const, response }),
            (error: unknown) => ({ status: "rejected" as const, error }),
          );
        } catch (error) {
          return Promise.resolve({ status: "rejected" as const, error });
        }
      });
    const gatewayTransportStop = (error: unknown) => {
      const timedOut = gatewayAbort.didTimeout();
      if (timedOut) {
        console.warn(
          `[builder-engine] gateway timed out after ${Date.now() - tStart}ms`,
        );
      }
      if (timedOut || isBuilderGatewayNetworkError(error)) {
        captureBuilderGatewayTransportError(error, {
          phase: "request",
          model,
          gatewayUrl,
          timeoutMs: gatewayAbort.effectiveTimeoutMs(),
          timedOut,
          elapsedMs: Date.now() - tStart,
        });
      }
      return createBuilderGatewayTimeoutStop(
        error,
        timedOut,
        gatewayAbort.effectiveTimeoutMs(),
        creditsLane,
        requestShape,
      );
    };
    try {
      let dispatch: Awaited<ReturnType<typeof startGatewayRequest>>;
      try {
        dispatch = await startGatewayRequest(authHeader);
      } catch (error) {
        if (!privateContent) throw error;
        const privateError = builderPrivateError(500);
        yield privateError.stopEvent();
        throw privateError;
      }
      if (!dispatch.started) return;

      const result = await dispatch.value;
      if (result.status === "rejected") {
        if (privateContent) {
          const privateError = builderPrivateError(
            gatewayAbort.didTimeout() ? 504 : 502,
          );
          yield privateError.stopEvent();
          throw privateError;
        }
        yield gatewayTransportStop(result.error);
        return;
      }
      let response = result.response;
      if (response.status === 401 && oauthAccess && ownerEmail) {
        let refreshedState: Awaited<
          ReturnType<typeof resolveBuilderOAuthRequestAccessState>
        >;
        try {
          refreshedState = await resolveBuilderOAuthRequestAccessState({
            ownerEmail,
            requiredScope: BUILDER_OAUTH_SCOPE,
            orgId,
            forceRefresh: true,
            connectionId: oauthAccess.connectionId,
          });
        } catch (error) {
          if (privateContent) {
            await response.body?.cancel().catch(() => {});
            yield builderPrivateAuthStop();
            return;
          }
          if (isTransientDatabaseError(error)) {
            const unavailable = new CredentialStoreUnavailableError(error);
            yield gatewayErrorStop(
              {
                error: unavailable.message,
                errorCode: unavailable.errorCode,
              },
              creditsLane,
              requestShape,
            );
            return;
          }
          captureError(error, {
            route: "/_agent-native/agent-chat",
            errorMessagePolicy: "omit",
            tags: {
              source: "builder-engine",
              phase: "oauth-refresh",
              model,
              errorCode: "builder_oauth_refresh_failed",
            },
            contexts: {
              builderOAuth: {
                phase: "force-refresh",
                scope: oauthAccess.scope,
              },
            },
          });
          yield gatewayErrorStop(
            {
              error: BUILDER_RECONNECT_MESSAGE,
              errorCode: "builder_oauth_refresh_failed",
            },
            false,
            requestShape,
          );
          return;
        }
        if (
          refreshedState.kind === "available" &&
          refreshedState.access.accessToken !== oauthAccess.accessToken
        ) {
          oauthAccess = refreshedState.access;
          await response.body?.cancel();
          const retryDispatch = await startGatewayRequest(
            `Bearer ${oauthAccess.accessToken}`,
          );
          if (!retryDispatch.started) return;
          const retryResult = await retryDispatch.value;
          if (retryResult.status === "rejected") {
            if (privateContent) {
              const privateError = builderPrivateError(
                gatewayAbort.didTimeout() ? 504 : 502,
              );
              yield privateError.stopEvent();
              throw privateError;
            }
            yield gatewayTransportStop(retryResult.error);
            return;
          }
          response = retryResult.response;
        } else {
          await response.body?.cancel().catch(() => {});
          if (privateContent) {
            yield builderPrivateAuthStop();
            return;
          }
          yield gatewayErrorStop(
            {
              error: BUILDER_RECONNECT_MESSAGE,
              errorCode: "builder_oauth_refresh_failed",
              statusCode: 401,
            },
            false,
            requestShape,
          );
          return;
        }
      }

      if (!privateContent) {
        console.log(
          `[builder-engine] ← ${response.status} ${response.statusText} in ${Date.now() - tStart}ms`,
        );
      }

      if (!response.ok) {
        yield* emitHttpError(response, {
          creditsLane,
          requestShape,
          privateContent,
          recordLegacyCredentialFailure: !oauthAccess && !studio,
          oauthScope: oauthAccess?.scope,
        });
        return;
      }

      if (!oauthAccess) {
        try {
          const legacyCreds =
            this.configuredCredentials ??
            (await resolveBuilderGatewayCredentialsDetailed());
          await clearBuilderGatewayAuthFailure({
            privateKey: legacyCreds.privateKey,
            publicKey: legacyCreds.publicKey,
          });
        } catch {
          // coercion-ok: clearing the legacy auth-failure marker is best-effort;
          // a stale marker only keeps the reconnect CTA until the next success.
        }
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("text/html")) {
        if (privateContent) {
          await response.body?.cancel().catch(() => {});
          yield builderPrivateStop(502);
          return;
        }
        const rawText = await response.text().catch(() => "");
        const status = response.status || 502;
        const error = normalizeGatewayErrorText(rawText, status);
        yield gatewayErrorStop(
          {
            error,
            errorCode: `http_${status}`,
            statusCode: status,
            ...(isTransientGatewayFailure(error, status)
              ? { providerRetryable: true }
              : {}),
          },
          creditsLane,
          requestShape,
        );
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        if (privateContent) {
          yield builderPrivateStop(502);
          return;
        }
        yield gatewayErrorStop(
          {
            error: "Builder gateway response has no body",
            errorCode: "builder_gateway_error",
            statusCode: response.status,
          },
          creditsLane,
          requestShape,
        );
        return;
      }

      yield* parseJsonlStream(reader, model, {
        toolNameMap,
        creditsLane,
        abortSignal: gatewayAbort.signal,
        didGatewayTimeout: gatewayAbort.didTimeout,
        getGatewayTimeoutMs: gatewayAbort.effectiveTimeoutMs,
        onFirstEvent: gatewayAbort.markFirstEvent,
        gatewayUrl,
        requestStartedAt: tStart,
        requestShape,
        privateContent,
        recordLegacyCredentialFailure: !oauthAccess && !studio,
        oauthScope: oauthAccess?.scope,
      });
    } finally {
      gatewayAbort.cleanup();
    }
  }
}

interface GatewayErrorStopDetails {
  error: string;
  provider?: string;
  errorCode?: string;
  upgradeUrl?: string;
  statusCode?: number;
  providerRetryable?: boolean;
  retryAfterMs?: number;
  requestId?: string;
}

const RETRYABLE_GATEWAY_STATUSES = new Set([408, 429, 500, 502, 503, 504, 529]);

const TRANSIENT_UPSTREAM_PATTERN =
  /overloaded|rate_limit|rate limit reached|too many requests|\b429\b|\b529\b|\b502\b|\b503\b|\b504\b|resource_exhausted|quota exceeded|socket hang up|connection reset|temporarily unavailable|timeout/i;

function isTransientGatewayFailure(
  rawMessage: string,
  status?: number,
  structuredCode?: string,
): boolean {
  if (status !== undefined && RETRYABLE_GATEWAY_STATUSES.has(status)) {
    return true;
  }
  if (
    structuredCode &&
    /^[a-z\d_.-]{1,64}$/i.test(structuredCode) &&
    TRANSIENT_UPSTREAM_PATTERN.test(structuredCode)
  ) {
    return true;
  }
  if (isBuilderGatewayInternalErrorMessage(rawMessage)) return true;
  if (isGenericInternalServerErrorMessage(rawMessage)) return true;
  return TRANSIENT_UPSTREAM_PATTERN.test(rawMessage);
}

function isGatewayAuthenticationFailure(
  status: unknown,
  code: unknown,
): boolean {
  return (
    status === 401 ||
    [
      "http_401",
      "unauthorized",
      "authentication_error",
      "invalid_api_key",
      "builder_auth_error",
    ].includes(typeof code === "string" ? code : "")
  );
}

function gatewayErrorStop(
  details: GatewayErrorStopDetails,
  creditsLane: boolean | undefined,
  requestShape?: EngineRequestShape,
): EngineEvent {
  if (isGatewayAuthenticationFailure(details.statusCode, details.errorCode)) {
    const failure = new ProviderAuthenticationError(
      "builder",
      details.statusCode ??
        (details.errorCode === "http_401" ? 401 : undefined),
    );
    details = {
      error: failure.message,
      errorCode:
        details.errorCode === "builder_oauth_refresh_failed"
          ? details.errorCode
          : failure.code,
      provider: failure.provider,
      providerRetryable: false,
      ...(failure.statusCode !== undefined
        ? { statusCode: failure.statusCode }
        : {}),
    };
  }
  const { error, errorCode, upgradeUrl, ...retry } = details;
  return {
    type: "stop",
    reason: "error",
    ...(creditsLane
      ? {
          ...gatewayVisitorFacingError(errorCode),
          ...(isCreditsLimitErrorCode(errorCode) && upgradeUrl
            ? { upgradeUrl }
            : {}),
        }
      : {
          error,
          ...(errorCode ? { errorCode } : {}),
          ...(upgradeUrl ? { upgradeUrl } : {}),
        }),
    ...(!isCreditsLimitErrorCode(errorCode) &&
    (isContextOverflowMessage(error) || isContextOverflowCode(errorCode))
      ? { contextOverflow: true }
      : {}),
    ...(isInvalidAttachmentProviderMessage(error)
      ? { attachmentRejection: true }
      : {}),
    ...(requestShape ? { requestShape } : {}),
    ...retry,
    ...(isCreditsLimitErrorCode(errorCode) ? { providerRetryable: false } : {}),
  };
}

/**
 * Fixed, provider-free stop event for a private completion failure. Only a
 * canonical status (when one is known) is retained; no raw code, message,
 * request id, upgrade url, or request shape ever crosses this boundary.
 */
function builderPrivateStop(status?: number, terminal = false): EngineEvent {
  const stop = (
    status !== undefined
      ? new PrivateCompletionError("builder", { status })
      : new PrivateCompletionError("builder")
  ).stopEvent();
  return stop.type === "stop" && (terminal || status === 402)
    ? { ...stop, providerRetryable: false }
    : stop;
}

/** Canonical auth failure stop for a private completion (preserves 401). */
function builderPrivateAuthStop(): EngineEvent {
  return toPrivateCompletionError(
    new ProviderAuthenticationError("builder", 401),
    "builder",
  ).stopEvent();
}

function builderPrivateError(status?: number): PrivateCompletionError {
  return status !== undefined
    ? new PrivateCompletionError("builder", { status })
    : new PrivateCompletionError("builder");
}

/** Maps a non-success streamed stop reason to a canonical HTTP status. */
function privateStatusForStopReason(
  reason: unknown,
  statusCode: unknown,
): number {
  if (
    typeof statusCode === "number" &&
    Number.isInteger(statusCode) &&
    statusCode >= 400 &&
    statusCode <= 599
  ) {
    return statusCode;
  }
  if (reason === "invalid_request") return 400;
  if (reason === "rate_limited") return 429;
  return 500;
}

async function recordAuthFailureForCurrentLane(opts: {
  recordLegacyCredentialFailure?: boolean | undefined;
  oauthScope?: "user" | "org" | undefined;
  status?: number;
  code?: string;
  message?: string;
}): Promise<void> {
  if (opts.recordLegacyCredentialFailure !== false) {
    await recordBuilderGatewayAuthFailure(
      new ProviderAuthenticationError("builder", opts.status).details(),
    );
    return;
  }
  const ownerEmail = getRequestUserEmail();
  if (ownerEmail) {
    if (opts.oauthScope === "org") {
      await markBuilderOAuthReconnectRequired(
        ownerEmail,
        "org",
        getRequestOrgId(),
      );
    } else if (opts.oauthScope === "user") {
      await markBuilderOAuthReconnectRequired(ownerEmail, "user");
    } else {
      await markBuilderOAuthReconnectRequired(ownerEmail);
    }
  }
}

async function* emitHttpError(
  response: Response,
  opts: {
    creditsLane: boolean;
    requestShape?: EngineRequestShape;
    privateContent?: boolean;
    recordLegacyCredentialFailure?: boolean;
    oauthScope?: "user" | "org";
  },
): AsyncIterable<EngineEvent> {
  const status = response.status;
  if (opts.privateContent === true) {
    // Fixed status error before any body read or credit side effect.
    await response.body?.cancel().catch(() => {});
    if (status === 401) {
      await recordAuthFailureForCurrentLane({
        recordLegacyCredentialFailure: opts.recordLegacyCredentialFailure,
        oauthScope: opts.oauthScope,
        status,
      });
      yield builderPrivateAuthStop();
      return;
    }
    yield builderPrivateStop(status);
    return;
  }
  if (status === 401) {
    // A rejected credential is the whole answer; the body can echo the request
    // (prompt text included), so it is never read or recorded.
    await response.body?.cancel().catch(() => {});
    await recordAuthFailureForCurrentLane({
      recordLegacyCredentialFailure: opts.recordLegacyCredentialFailure,
      oauthScope: opts.oauthScope,
      status,
    });
    yield gatewayErrorStop(
      {
        error: BUILDER_RECONNECT_MESSAGE,
        errorCode: "builder_auth_error",
        statusCode: status,
      },
      opts.creditsLane,
      opts.requestShape,
    );
    return;
  }
  let errBody: GatewayErrorBody | null = null;
  const rawText = await response.text().catch(() => "");
  if (rawText) {
    try {
      errBody = JSON.parse(rawText) as GatewayErrorBody | null;
    } catch {
      errBody = { message: normalizeGatewayErrorText(rawText, status) };
    }
  }
  const message =
    [errBody?.message, errBody?.error?.message].find(
      (value): value is string => typeof value === "string",
    ) ?? `Builder gateway returned ${status}`;
  const providerCodes = [errBody?.code, errBody?.error?.code];
  const providerCode =
    providerCodes.find(
      (value): value is string =>
        typeof value === "string" && isExplicitCreditsLimitErrorCode(value),
    ) ??
    providerCodes.find(
      (value): value is string =>
        typeof value === "string" && isCreditsLimitErrorCode(value),
    ) ??
    providerCodes.find((value): value is string => typeof value === "string");
  const code =
    canonicalizeBuilderGatewayErrorCode(providerCode, message) ??
    `http_${status}`;
  const retryAfterMs = extractRetryAfterMs({
    responseHeaders: Object.fromEntries(response.headers.entries()),
  });
  const stop = (details: GatewayErrorStopDetails): EngineEvent =>
    gatewayErrorStop(
      retryAfterMs !== undefined && details.retryAfterMs === undefined
        ? { ...details, retryAfterMs }
        : details,
      opts.creditsLane,
      opts.requestShape,
    );

  const quotaErrorCode =
    status === 402 && !isCreditsLimitErrorCode(code) ? "http_402" : code;
  if (isCreditsLimitErrorCode(code) || status === 402) {
    if (isExplicitCreditsLimitErrorCode(quotaErrorCode)) {
      await notifyBuilderCreditLimit();
    }
    yield stop({
      error: message,
      errorCode: quotaErrorCode,
      upgradeUrl: await buildUpgradeUrl(),
    });
    return;
  }
  if (code === "gateway_not_enabled") {
    yield stop({ error: message, errorCode: code });
    return;
  }
  if (status === 401 || code === "unauthorized") {
    await recordAuthFailureForCurrentLane({
      recordLegacyCredentialFailure: opts.recordLegacyCredentialFailure,
      oauthScope: opts.oauthScope,
      status,
      code,
      message,
    });
    yield stop({
      error: BUILDER_RECONNECT_MESSAGE,
      errorCode: "builder_auth_error",
      statusCode: status,
    });
    return;
  }
  if (
    status === 403 &&
    ((opts.recordLegacyCredentialFailure === false &&
      code === "http_403" &&
      /^(?:forbidden|builder gateway returned 403)$/i.test(message.trim())) ||
      isBuilderCredentialAuthError(message))
  ) {
    await recordAuthFailureForCurrentLane({
      recordLegacyCredentialFailure: opts.recordLegacyCredentialFailure,
      oauthScope: opts.oauthScope,
      status,
      code,
      message,
    });
    yield stop({
      error: BUILDER_RECONNECT_MESSAGE,
      errorCode: "builder_auth_error",
      statusCode: status,
    });
    return;
  }
  if (status === 403) {
    if (code === "http_403" && isBareProviderRejectionMessage(message)) {
      yield stop({
        error:
          "The AI provider temporarily refused this request (HTTP 403 with no reason). Retrying.",
        errorCode: PROVIDER_TRANSIENT_REJECTION_ERROR_CODE,
        statusCode: 403,
        providerRetryable: true,
      });
      return;
    }
    yield stop({ error: message, errorCode: code });
    return;
  }
  if (code === "rate_limit_exceeded") {
    yield stop({ error: message, errorCode: code });
    return;
  }
  if (status === 429 || code === "too_many_concurrent_requests") {
    yield stop({
      error: message,
      errorCode: code,
      statusCode: status,
      providerRetryable: true,
    });
    return;
  }
  yield stop({
    error: message,
    errorCode: code,
    statusCode: status,
    ...(isTransientGatewayFailure(message, status)
      ? { providerRetryable: true }
      : {}),
  });
}

async function* readJsonlLines(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  abortSignal?: AbortSignal,
): AsyncIterable<string> {
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await readStreamChunk(reader, abortSignal);
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newlineIdx = buffer.indexOf("\n");
    while (newlineIdx !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);
      newlineIdx = buffer.indexOf("\n");
      if (line) yield line;
    }
  }
  buffer += decoder.decode();
  const tail = buffer.trim();
  if (tail) yield tail;
}

async function* parseJsonlStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  model: string,
  captureContext: {
    toolNameMap?: ProviderToolNameMap;
    abortSignal?: AbortSignal;
    didGatewayTimeout?: () => boolean;
    getGatewayTimeoutMs?: () => number;
    onFirstEvent?: () => void;
    gatewayUrl?: URL;
    requestStartedAt?: number;
    creditsLane?: boolean;
    requestShape?: EngineRequestShape;
    privateContent?: boolean;
    recordLegacyCredentialFailure?: boolean;
    oauthScope?: "user" | "org";
  } = {},
): AsyncIterable<EngineEvent> {
  const parts: EngineContentPart[] = [];
  let pendingText = "";
  let pendingThinking: { text: string; signature?: string } | null = null;
  let reportedOutputTokens: number | undefined;

  const flushPendingText = () => {
    if (pendingText) {
      parts.push({ type: "text", text: pendingText });
      pendingText = "";
    }
  };

  const flushPendingThinking = () => {
    if (pendingThinking) {
      parts.push({
        type: "thinking",
        text: pendingThinking.text,
        ...(pendingThinking.signature !== undefined
          ? { signature: pendingThinking.signature }
          : {}),
      });
      pendingThinking = null;
    }
  };

  const flushPending = () => {
    flushPendingText();
    flushPendingThinking();
  };

  const toolInputs = createStreamedToolInputState();

  const recoverUndeliveredToolCalls = (): EngineEvent[] => {
    const events = finalizeStreamedToolInputs(toolInputs);
    for (const event of events) {
      if (event.type === "tool-call") {
        parts.push({
          type: "tool-call",
          id: event.id,
          name: event.name,
          input: event.input,
        });
      }
    }
    return events;
  };

  try {
    for await (const line of readJsonlLines(
      reader,
      captureContext.abortSignal,
    )) {
      let event: any;
      try {
        event = JSON.parse(line);
      } catch {
        if (captureContext.privateContent === true) {
          yield builderPrivateStop(502);
          return;
        }
        const normalized = normalizeGatewayErrorText(line, 502);
        yield gatewayErrorStop(
          {
            error: `Builder gateway returned invalid JSONL: ${normalized.slice(
              0,
              240,
            )}`,
            errorCode: "http_502",
            statusCode: 502,
            providerRetryable: true,
          },
          captureContext.creditsLane,
          captureContext.requestShape,
        );
        return;
      }

      if (event?.type !== "heartbeat") {
        captureContext.onFirstEvent?.();
      }

      switch (event.type) {
        case "text-delta": {
          const text = event.text ?? "";
          flushPendingThinking();
          pendingText += text;
          yield { type: "text-delta", text };
          break;
        }

        case "thinking-delta":
        case "reasoning-delta": {
          const text = event.text ?? "";
          flushPendingText();
          if (!pendingThinking) pendingThinking = { text: "" };
          pendingThinking.text += text;
          if (event.signature) pendingThinking.signature = event.signature;
          yield {
            type: "thinking-delta",
            text,
            ...(event.signature ? { signature: event.signature } : {}),
          };
          break;
        }

        case "tool-call-delta": {
          const delta: EngineEvent = {
            type: "tool-input-delta",
            id: event.id,
            name:
              typeof event.name === "string"
                ? toEngineToolName(event.name, captureContext.toolNameMap)
                : event.name,
            text:
              typeof event.argsTextDelta === "string"
                ? event.argsTextDelta
                : typeof event.delta === "string"
                  ? event.delta
                  : "",
          };
          observeStreamedToolInput(toolInputs, delta);
          yield delta;
          break;
        }

        case "heartbeat":
          yield { type: "gateway-heartbeat" };
          break;

        case "tool-call": {
          flushPending();
          const call = {
            type: "tool-call" as const,
            id: event.id,
            name:
              typeof event.name === "string"
                ? toEngineToolName(event.name, captureContext.toolNameMap)
                : event.name,
            input: event.input,
          };
          parts.push(call);
          observeStreamedToolInput(toolInputs, call);
          yield { ...call };
          break;
        }

        case "usage": {
          if (
            typeof event.outputTokens === "number" &&
            Number.isFinite(event.outputTokens) &&
            event.outputTokens >= 0
          ) {
            reportedOutputTokens = event.outputTokens;
          }
          const cacheWrite =
            (event.cacheCreatedTokens ?? 0) + (event.cacheCreated1hTokens ?? 0);
          if (
            event.creditsUsed !== undefined &&
            (!Number.isFinite(event.creditsUsed) || event.creditsUsed < 0)
          ) {
            if (captureContext.privateContent === true) {
              yield builderPrivateStop(502);
              return;
            }
            yield gatewayErrorStop(
              {
                error: "Builder gateway returned invalid credit usage",
                errorCode: "builder_gateway_error",
              },
              captureContext.creditsLane,
              captureContext.requestShape,
            );
            return;
          }
          yield {
            type: "usage",
            inputTokens: event.inputTokens ?? 0,
            outputTokens: event.outputTokens ?? 0,
            ...(event.cacheInputTokens !== undefined
              ? { cacheReadTokens: event.cacheInputTokens }
              : {}),
            ...(cacheWrite > 0 ? { cacheWriteTokens: cacheWrite } : {}),
            ...(event.creditsUsed !== undefined
              ? { builderCreditsUsed: event.creditsUsed }
              : {}),
          };
          break;
        }

        case "stop": {
          const reportedAuthCode =
            typeof event.errorCode === "string" ? event.errorCode : event.code;
          if (
            isGatewayAuthenticationFailure(event.statusCode, reportedAuthCode)
          ) {
            const failure = new ProviderAuthenticationError(
              "builder",
              event.statusCode === 401 || reportedAuthCode === "http_401"
                ? 401
                : undefined,
            );
            if (captureContext.privateContent !== true) {
              console.error(
                `[builder-engine] authentication failure provider=${failure.provider} code=${failure.code} status=${failure.statusCode ?? "unknown"}`,
              );
            }
            if (
              isBuilderCredentialAuthErrorInStream(
                String(event.error || event.message || event.detail || ""),
              )
            ) {
              await recordAuthFailureForCurrentLane({
                ...(captureContext.recordLegacyCredentialFailure !== undefined
                  ? {
                      recordLegacyCredentialFailure:
                        captureContext.recordLegacyCredentialFailure,
                    }
                  : {}),
                ...(captureContext.oauthScope !== undefined
                  ? { oauthScope: captureContext.oauthScope }
                  : {}),
                ...failure.details(),
              });
            }
            if (captureContext.privateContent === true) {
              yield builderPrivateAuthStop();
              return;
            }
            yield gatewayErrorStop(
              {
                error: failure.message,
                errorCode: failure.code,
                ...(failure.statusCode !== undefined
                  ? { statusCode: failure.statusCode }
                  : {}),
              },
              captureContext.creditsLane,
              captureContext.requestShape,
            );
            return;
          }
          const reason = event.reason ?? "end_turn";
          const explicitCreditsCode = [event.errorCode, event.code].find(
            (code): code is string =>
              typeof code === "string" && isExplicitCreditsLimitErrorCode(code),
          );
          const creditsErrorCode =
            explicitCreditsCode ??
            (event.statusCode === 402 ||
            [event.errorCode, event.code].some(
              (code) =>
                typeof code === "string" &&
                code.trim().toLowerCase() === "http_402",
            )
              ? "http_402"
              : undefined);
          if (
            reason === "refusal" ||
            reason === "content-filter" ||
            ((reason === "error" || reason === "invalid_request") &&
              reportedAuthCode === "content_filter")
          ) {
            yield { type: "stop", reason: "refusal" };
            return;
          }
          if (
            captureContext.privateContent === true &&
            reason !== "end_turn" &&
            reason !== "tool_use" &&
            reason !== "max_tokens" &&
            reason !== "stop_sequence"
          ) {
            yield creditsErrorCode && event.statusCode !== 402
              ? builderPrivateStop(undefined, true)
              : builderPrivateStop(
                  privateStatusForStopReason(reason, event.statusCode),
                );
            return;
          }
          flushPending();
          yield* recoverUndeliveredToolCalls();
          yield { type: "assistant-content", parts };

          const stop = (details: GatewayErrorStopDetails): EngineEvent =>
            gatewayErrorStop(
              details,
              captureContext.creditsLane,
              captureContext.requestShape,
            );
          if (
            (reason === "error" ||
              reason === "invalid_request" ||
              reason === "rate_limited") &&
            creditsErrorCode !== undefined
          ) {
            const explicitErrMsg = event.error || event.message || event.detail;
            const gatewayRequestId =
              event.statusCode !== 401 && typeof event.requestId === "string"
                ? event.requestId
                : undefined;
            if (reason === "error") {
              console.error(
                `[builder-engine] stop reason=error model=${model} code=${creditsErrorCode} requestId=${gatewayRequestId ?? "(none)"} providerMessagePresent=${Boolean(explicitErrMsg)}`,
              );
              if (!explicitErrMsg) {
                captureBuilderGatewayNoDetailError({
                  ...(gatewayRequestId !== undefined && {
                    requestId: gatewayRequestId,
                  }),
                  model,
                  ...(captureContext.gatewayUrl !== undefined && {
                    gatewayUrl: captureContext.gatewayUrl,
                  }),
                  errorCode: creditsErrorCode,
                });
              }
            } else if (reason === "invalid_request") {
              console.warn(
                `[builder-engine] stop reason=invalid_request model=${model} code=${creditsErrorCode} requestId=${gatewayRequestId ?? "(none)"} requestShape=${JSON.stringify(captureContext.requestShape)} providerMessagePresent=${Boolean(explicitErrMsg)}`,
              );
            }
            if (explicitCreditsCode) await notifyBuilderCreditLimit();
            yield stop({
              error: String(explicitErrMsg || "Gateway error (no detail)"),
              errorCode: creditsErrorCode,
              upgradeUrl: await buildUpgradeUrl(),
              ...(typeof event.requestId === "string"
                ? { requestId: event.requestId }
                : {}),
            });
          } else if (reason === "rate_limited") {
            yield stop({
              error: `rate_limit exceeded: ${event.error ?? "upstream provider rate limited"}`,
              errorCode: "rate_limited",
              providerRetryable: true,
            });
          } else if (reason === "invalid_request") {
            const messageFields: unknown[] = [
              event.error,
              event.message,
              event.detail,
            ];
            const errMsg =
              messageFields.find(
                (value): value is string =>
                  typeof value === "string" && value.length > 0,
              ) ??
              (messageFields.some(
                (value) => value != null && typeof value !== "string",
              )
                ? "Builder gateway returned an invalid error detail."
                : "Builder gateway rejected the request as malformed.");
            const gatewayErrCode =
              typeof event.errorCode === "string"
                ? event.errorCode
                : typeof event.code === "string"
                  ? event.code
                  : undefined;
            const errCode =
              canonicalizeBuilderGatewayErrorCode(
                gatewayErrCode,
                String(errMsg),
              ) ??
              gatewayErrCode ??
              "invalid_request";
            const gatewayRequestId = isGatewayAuthenticationFailure(
              event.statusCode,
              errCode,
            )
              ? undefined
              : typeof event.requestId === "string"
                ? event.requestId
                : undefined;
            console.warn(
              `[builder-engine] stop reason=invalid_request model=${model} code=${errCode} requestId=${gatewayRequestId ?? "(none)"} requestShape=${JSON.stringify(captureContext.requestShape)} providerMessagePresent=${Boolean(event.error || event.message || event.detail)}`,
            );
            yield stop({
              error: errMsg,
              errorCode: errCode,
              // Without a gateway code the masked envelope does not say the fault
              // was transient, and the rejected request would be sent unchanged.
              providerRetryable:
                gatewayErrCode !== undefined &&
                errCode === BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
              ...(gatewayRequestId ? { requestId: gatewayRequestId } : {}),
              ...(isCreditsLimitErrorCode(errCode)
                ? { upgradeUrl: await buildUpgradeUrl() }
                : {}),
              ...(gatewayRequestId ? { requestId: gatewayRequestId } : {}),
            });
          } else if (reason === "error") {
            const explicitErrMsg = event.error || event.message || event.detail;
            const rawGatewayRequestId =
              typeof event.requestId === "string" ? event.requestId : undefined;
            const errMsg = explicitErrMsg ?? "Gateway error (no detail)";
            const gatewayErrCode = canonicalizeBuilderGatewayErrorCode(
              event.errorCode ?? event.code,
              String(errMsg),
            );
            // The gateway already authenticated this request before streaming,
            // so a bare "Unauthorized" here means the account cannot use this
            // model — not that the connection is broken. Only a message that
            // names the credential may tear down the Builder connection.
            const isCredentialAuthError =
              Boolean(explicitErrMsg) &&
              isBuilderCredentialAuthErrorInStream(String(errMsg));
            const isModelAuthError =
              Boolean(explicitErrMsg) &&
              !isCredentialAuthError &&
              isBuilderCredentialAuthError(String(errMsg));
            const isProviderConnectionError =
              typeof explicitErrMsg === "string" &&
              isProviderConnectionErrorMessage(String(explicitErrMsg));
            const isBareRejection =
              (gatewayErrCode === undefined || gatewayErrCode === "http_403") &&
              Boolean(explicitErrMsg) &&
              isBareProviderRejectionMessage(String(errMsg));
            const errCode = isCredentialAuthError
              ? "builder_auth_error"
              : isModelAuthError
                ? BUILDER_MODEL_UNAUTHORIZED_ERROR_CODE
                : isProviderConnectionError
                  ? BUILDER_GATEWAY_NETWORK_ERROR_CODE
                  : isBareRejection
                    ? PROVIDER_TRANSIENT_REJECTION_ERROR_CODE
                    : (gatewayErrCode ??
                      (!explicitErrMsg
                        ? "builder_gateway_error"
                        : classifyTerminalErrorCode(String(errMsg))));
            const safeErrCode = event.statusCode === 401 ? "http_401" : errCode;
            const isAuthenticationFailure = isGatewayAuthenticationFailure(
              event.statusCode,
              safeErrCode,
            );
            const gatewayRequestId = isAuthenticationFailure
              ? undefined
              : rawGatewayRequestId;
            const isInvalidRequest = isRejectedRequestErrorCode(gatewayErrCode);
            console.error(
              `[builder-engine] stop reason=error model=${model} code=${safeErrCode ?? "(none)"} requestId=${gatewayRequestId ?? "(none)"} providerMessagePresent=${Boolean(explicitErrMsg)}`,
            );
            if (isCredentialAuthError) {
              await recordAuthFailureForCurrentLane({
                recordLegacyCredentialFailure:
                  captureContext.recordLegacyCredentialFailure,
                oauthScope: captureContext.oauthScope,
                code:
                  typeof gatewayErrCode === "string" ? gatewayErrCode : errCode,
                message: String(errMsg),
              });
            }
            if (!explicitErrMsg) {
              captureBuilderGatewayNoDetailError({
                requestId: gatewayRequestId,
                model,
                gatewayUrl: captureContext.gatewayUrl,
                errorCode: gatewayErrCode,
              });
            }
            yield stop({
              error: isBareRejection
                ? "The AI provider temporarily refused this request (HTTP 403 with no reason). Retrying."
                : String(errMsg),
              ...(safeErrCode ? { errorCode: safeErrCode } : {}),
              ...(event.statusCode === 401 ? { statusCode: 401 } : {}),
              ...(isCreditsLimitErrorCode(errCode)
                ? { upgradeUrl: await buildUpgradeUrl() }
                : {}),
              ...(isBareRejection ? { statusCode: 403 } : {}),
              ...(isInvalidRequest
                ? { providerRetryable: false }
                : isBareRejection ||
                    isTransientGatewayFailure(
                      String(errMsg),
                      undefined,
                      gatewayErrCode,
                    )
                  ? { providerRetryable: true }
                  : {}),
              ...(gatewayRequestId ? { requestId: gatewayRequestId } : {}),
            });
          } else if (
            reason === "end_turn" ||
            reason === "tool_use" ||
            reason === "max_tokens" ||
            reason === "stop_sequence"
          ) {
            if (
              !captureContext.privateContent &&
              (reason === "end_turn" || reason === "max_tokens") &&
              !parts.some(
                (part) =>
                  part.type === "tool-call" ||
                  (part.type === "text" && part.text.trim()),
              )
            ) {
              console.warn(
                `[builder-engine] empty stop reason=${reason} requestShape=${JSON.stringify(captureContext.requestShape)} outputTokens=${reportedOutputTokens ?? "(unreported)"}`,
              );
            }
            await clearBuilderCreditLimitAfterSuccess(
              captureContext.privateContent === true,
            );
            yield { type: "stop", reason };
          } else {
            yield stop({ error: `Unknown stop reason: ${reason}` });
          }
          return;
        }

        default:
          break;
      }
    }

    if (captureContext.privateContent === true) {
      yield builderPrivateStop(502);
      return;
    }
    flushPending();
    yield* recoverUndeliveredToolCalls();
    yield { type: "assistant-content", parts };
    yield gatewayErrorStop(
      {
        error: "Builder gateway stream ended without a stop event",
        errorCode: BUILDER_GATEWAY_STREAM_ENDED_ERROR_CODE,
      },
      captureContext.creditsLane,
      captureContext.requestShape,
    );
  } catch (err) {
    const timedOut = captureContext.didGatewayTimeout?.() ?? false;
    if (captureContext.privateContent === true) {
      const privateError = builderPrivateError(timedOut ? 504 : 502);
      yield privateError.stopEvent();
      throw privateError;
    }
    const gatewayTimeoutMs =
      captureContext.getGatewayTimeoutMs?.() ??
      DEFAULT_BUILDER_GATEWAY_TIMEOUT_MS;
    if (timedOut || isBuilderGatewayNetworkError(err)) {
      captureBuilderGatewayTransportError(err, {
        phase: "stream",
        model,
        gatewayUrl: captureContext.gatewayUrl,
        timeoutMs: gatewayTimeoutMs,
        timedOut,
        elapsedMs:
          typeof captureContext.requestStartedAt === "number"
            ? Date.now() - captureContext.requestStartedAt
            : undefined,
      });
    }
    yield createBuilderGatewayTimeoutStop(
      err,
      timedOut,
      gatewayTimeoutMs,
      captureContext.creditsLane,
      captureContext.requestShape,
    );
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Already cancelled or closed
    }
  }
}

function readStreamChunk(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  abortSignal?: AbortSignal,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  if (!abortSignal) return reader.read();
  if (abortSignal.aborted) {
    return Promise.reject(abortSignal.reason ?? new Error("Stream aborted"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(abortSignal.reason ?? new Error("Stream aborted"));
    };
    abortSignal.addEventListener("abort", onAbort, { once: true });
    reader.read().then(
      (value) => {
        abortSignal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        abortSignal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

function normalizeGatewayErrorText(raw: string, status: number): string {
  const text = raw.trim();
  const looksHtml = /<html[\s>]|<body[\s>]|<head[\s>]/i.test(text);
  const readable = looksHtml ? htmlToText(text) : text;
  if (/inactivity timeout/i.test(readable)) {
    return `Builder gateway returned ${status}: Inactivity Timeout. The upstream connection was idle too long before sending data.`;
  }
  if (looksHtml) {
    return `Builder gateway returned ${status}: ${readable.slice(0, 240)}`;
  }
  return readable;
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function createBuilderEngine(
  config: Record<string, unknown> = {},
): AgentEngine {
  const configuredCredentials =
    config.credentials && typeof config.credentials === "object"
      ? (config.credentials as BuilderEngineCredentials)
      : undefined;
  return new BuilderEngine(
    configuredCredentials,
    config.anStudio as AnStudioChatIdentity | undefined,
  );
}

function resolveMaxBuilderGatewayTimeoutMs(): number {
  if (isInBackgroundFunctionRuntime()) {
    return MAX_BACKGROUND_BUILDER_GATEWAY_TIMEOUT_MS;
  }

  if (!isHostedBuilderRuntime()) {
    return MAX_LOCAL_BUILDER_GATEWAY_TIMEOUT_MS;
  }

  try {
    const base = getBuilderGatewayBaseUrl();
    if (/^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/i.test(base)) {
      return MAX_LOCAL_BUILDER_GATEWAY_TIMEOUT_MS;
    }
  } catch {
    // ignore malformed override
  }
  return MAX_HOSTED_FOREGROUND_BUILDER_GATEWAY_TIMEOUT_MS;
}

function isHostedBuilderRuntime(): boolean {
  if (
    process.env.NETLIFY &&
    process.env.NETLIFY !== "false" &&
    process.env.NETLIFY_LOCAL !== "true"
  ) {
    return true;
  }
  if (
    process.env.AWS_LAMBDA_FUNCTION_NAME &&
    process.env.NETLIFY_LOCAL !== "true"
  ) {
    return true;
  }
  return Boolean(
    process.env.CF_PAGES ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.RENDER ||
    process.env.FLY_APP_NAME ||
    process.env.K_SERVICE,
  );
}

function getBuilderGatewayTimeoutMs(): number {
  const raw = process.env.AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS;
  const maxMs = resolveMaxBuilderGatewayTimeoutMs();
  if (!raw) return maxMs;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return maxMs;
  }
  return Math.min(parsed, maxMs);
}

function createGatewayAbortSignal(
  parentSignal: AbortSignal,
  totalTimeoutMs: number,
): {
  signal: AbortSignal;
  didTimeout: () => boolean;
  effectiveTimeoutMs: () => number;
  markFirstEvent: () => void;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;
  let firstEventSeen = false;
  const startedAt = Date.now();

  const abortFromParent = () => {
    if (!controller.signal.aborted) {
      controller.abort(parentSignal.reason);
    }
  };

  const fireTimeout = () => {
    timedOut = true;
    if (!controller.signal.aborted) {
      controller.abort(new Error("Builder gateway request timed out"));
    }
  };

  const firstEventDeadlineMs = Math.min(
    totalTimeoutMs,
    FIRST_STREAM_EVENT_TIMEOUT_MS,
  );
  let timeout = setTimeout(fireTimeout, firstEventDeadlineMs);

  if (parentSignal.aborted) abortFromParent();
  parentSignal.addEventListener("abort", abortFromParent, { once: true });

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    effectiveTimeoutMs: () =>
      firstEventSeen ? totalTimeoutMs : firstEventDeadlineMs,
    markFirstEvent: () => {
      if (firstEventSeen || timedOut) return;
      firstEventSeen = true;
      if (firstEventDeadlineMs >= totalTimeoutMs) return;
      clearTimeout(timeout);
      const remainingMs = Math.max(
        0,
        totalTimeoutMs - (Date.now() - startedAt),
      );
      timeout = setTimeout(fireTimeout, remainingMs);
    },
    cleanup: () => {
      clearTimeout(timeout);
      parentSignal.removeEventListener("abort", abortFromParent);
    },
  };
}

function isBuilderCredentialAuthError(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  const referencesAccessToken =
    lowerMessage.includes("personal access token") ||
    lowerMessage.includes("access token");
  const rejectedToken =
    lowerMessage.includes("invalid") ||
    lowerMessage.includes("inactive") ||
    lowerMessage.includes("expired") ||
    lowerMessage.includes("revoked");
  return (
    lowerMessage.includes("unauthorized") ||
    lowerMessage.includes("private key") ||
    lowerMessage.includes("invalid token") ||
    lowerMessage.includes("invalid_token") ||
    lowerMessage.includes("token invalid") ||
    (referencesAccessToken && rejectedToken)
  );
}

function isBuilderCredentialAuthErrorInStream(message: string): boolean {
  if (!isBuilderCredentialAuthError(message)) return false;
  const lowerMessage = message.toLowerCase();
  return (
    lowerMessage.includes("private key") ||
    lowerMessage.includes("access token") ||
    lowerMessage.includes("invalid token") ||
    lowerMessage.includes("invalid_token") ||
    lowerMessage.includes("token invalid")
  );
}

function normalizeBuilderGatewayFetchError(
  err: unknown,
  timedOut: boolean,
  timeoutMs: number,
): string {
  if (timedOut) {
    return `Builder gateway timed out after ${formatTimeoutMs(
      timeoutMs,
    )} before the hosting function limit. Please retry; if this keeps happening, reduce the prompt size or try again when the gateway is less busy.`;
  }
  const message = errorMessage(err);
  if (isBuilderGatewayNetworkError(err)) {
    return `Builder gateway network error: ${message}`;
  }
  return message;
}

function createBuilderGatewayTimeoutStop(
  err: unknown,
  timedOut: boolean,
  timeoutMs: number,
  creditsLane: boolean | undefined,
  requestShape?: EngineRequestShape,
): EngineEvent {
  const error = normalizeBuilderGatewayFetchError(err, timedOut, timeoutMs);
  if (timedOut) {
    return gatewayErrorStop(
      { error, errorCode: "builder_gateway_timeout" },
      creditsLane,
      requestShape,
    );
  }
  if (isBuilderGatewayNetworkError(err)) {
    return gatewayErrorStop(
      {
        error,
        errorCode: BUILDER_GATEWAY_NETWORK_ERROR_CODE,
        providerRetryable: true,
      },
      creditsLane,
      requestShape,
    );
  }
  const errorCode = classifyTerminalErrorCode(error);
  return gatewayErrorStop(
    {
      error,
      ...(errorCode ? { errorCode } : {}),
      ...(isTransientGatewayFailure(error) ? { providerRetryable: true } : {}),
    },
    creditsLane,
    requestShape,
  );
}

function formatTimeoutMs(timeoutMs: number): string {
  if (timeoutMs < 1000) return `${timeoutMs}ms`;
  return `${Math.round(timeoutMs / 1000)}s`;
}

function errorMessage(err: unknown): string {
  return describeErrorWithCauses(err);
}

function errorSearchText(err: unknown): string {
  const parts: string[] = [];
  if (err instanceof Error) {
    parts.push(err.name, err.message);
    const maybe = err as Error & {
      code?: unknown;
      cause?: unknown;
    };
    if (typeof maybe.code === "string") parts.push(maybe.code);
    if (maybe.cause) parts.push(errorSearchText(maybe.cause));
  } else {
    parts.push(String(err));
  }
  return parts.join(" ").toLowerCase();
}

function isBuilderGatewayNetworkError(err: unknown): boolean {
  const text = errorSearchText(err);
  return (
    text.includes("socket hang up") ||
    text.includes("econnreset") ||
    text.includes("enetreset") ||
    text.includes("econnaborted") ||
    text.includes("fetch failed") ||
    text.includes("network error") ||
    text.includes("connection error") ||
    text.includes("connection reset") ||
    text.includes("connection closed") ||
    text.includes("stream closed") ||
    text.includes("terminated")
  );
}

function captureBuilderGatewayTransportError(
  err: unknown,
  context: {
    phase: "request" | "stream";
    model: string;
    gatewayUrl?: URL;
    timeoutMs: number;
    timedOut: boolean;
    elapsedMs?: number;
  },
): void {
  captureError(err, {
    route: "/_agent-native/agent-chat",
    errorMessagePolicy: "omit",
    tags: {
      source: "builder-engine",
      phase: context.phase,
      model: context.model,
      timedOut: context.timedOut ? "true" : "false",
      errorCode: context.timedOut
        ? "builder_gateway_timeout"
        : BUILDER_GATEWAY_NETWORK_ERROR_CODE,
    },
    extra: {
      gatewayOrigin: context.gatewayUrl?.origin,
      gatewayPath: context.gatewayUrl?.pathname,
      timeoutMs: context.timeoutMs,
      elapsedMs: context.elapsedMs,
    },
    contexts: {
      builderGateway: {
        phase: context.phase,
        model: context.model,
        gatewayOrigin: context.gatewayUrl?.origin,
        gatewayPath: context.gatewayUrl?.pathname,
        timeoutMs: context.timeoutMs,
        timedOut: context.timedOut,
        elapsedMs: context.elapsedMs,
      },
    },
  });
}

const NO_DETAIL_PROVIDER_ERROR_CODES = new Set([
  "overloaded_error",
  "rate_limited",
  "rate_limit_exceeded",
  "too_many_concurrent_requests",
  "invalid_request",
  "invalid_request_error",
  "provider_internal_error",
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  "context_length_exceeded",
  "input_too_long",
]);

function captureBuilderGatewayNoDetailError(context: {
  requestId?: string;
  model: string;
  gatewayUrl?: URL;
  errorCode?: string;
}): void {
  const normalizedErrorCode = context.errorCode?.trim().toLowerCase();
  const providerErrorCode =
    normalizedErrorCode &&
    NO_DETAIL_PROVIDER_ERROR_CODES.has(normalizedErrorCode)
      ? normalizedErrorCode
      : undefined;
  const err = new Error(
    context.requestId
      ? `Builder gateway stop reason=error with no detail (requestId=${context.requestId})`
      : "Builder gateway stop reason=error with no detail",
  );
  err.name = "BuilderGatewayNoDetailError";
  captureError(err, {
    route: "/_agent-native/agent-chat",
    errorMessagePolicy: "omit",
    tags: {
      source: "builder-engine",
      phase: "stream",
      model: context.model,
      errorCode: "builder_gateway_error",
      ...(providerErrorCode ? { providerErrorCode } : {}),
      ...(context.requestId ? { gatewayRequestId: context.requestId } : {}),
    },
    extra: {
      gatewayOrigin: context.gatewayUrl?.origin,
      gatewayPath: context.gatewayUrl?.pathname,
    },
    contexts: {
      builderGateway: {
        phase: "stream",
        model: context.model,
        gatewayOrigin: context.gatewayUrl?.origin,
        gatewayPath: context.gatewayUrl?.pathname,
        requestId: context.requestId,
        errorCode: "builder_gateway_error",
        ...(providerErrorCode ? { providerErrorCode } : {}),
      },
    },
  });
}

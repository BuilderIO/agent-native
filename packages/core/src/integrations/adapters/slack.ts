import { createHash } from "node:crypto";

import type { H3Event } from "h3";
import { createError, getHeader, readRawBody } from "h3";

import { approvalKeyWithArguments } from "../../agent/approval-key.js";
import type { EnvKeyConfig } from "../../server/create-server.js";
import {
  assertCredentialStoreReadable,
  isTrustedSelfHostedRuntime,
  resolveSecret,
  resolveSecretDetailed,
} from "../../server/credential-provider.js";
import { getRequestContext } from "../../server/request-context.js";
import { getIntegrationRequestContext } from "../../server/request-context.js";
import { createIntegrationControl } from "../controls-store.js";
import {
  getActiveIntegrationInstallationByKey,
  listActiveIntegrationInstallationsForTenant,
  listIntegrationInstallations,
  resolveIntegrationTokenBundle,
} from "../installations-store.js";
import {
  slackInstallationKey,
  testSlackAuth,
  type SlackAuthHealth,
} from "../slack-oauth.js";
import type {
  PlatformAdapter,
  IncomingMessage,
  OutgoingMessage,
  IntegrationStatus,
  OutboundTarget,
  PlatformRunProgress,
  PlatformRunProgressRef,
  PlatformDeliveryReceipt,
  PlatformDeliveryOptions,
  IntegrationContextMessage,
  IntegrationFileReference,
} from "../types.js";

const SLACK_MAX_LENGTH = 4000;
const SLACK_SECTION_TEXT_MAX_LENGTH = 3000;
const SLACK_API_TIMEOUT_MS = 10_000;
const SLACK_PERMALINK_TIMEOUT_MS = 1_000;
const SLACK_CONTEXT_MESSAGE_LIMIT = 15;
const SLACK_CONTEXT_TEXT_LIMIT = 2_000;
const SLACK_CALM_PROGRESS_THRESHOLD_SECONDS = 30;
const SLACK_IDENTITY_TIMEOUT_MS = 1_000;
const SLACK_IDENTITY_CACHE_TTL_MS = 10 * 60 * 1_000;
const SLACK_IDENTITY_NEGATIVE_CACHE_TTL_MS = 30 * 1_000;
const SLACK_IDENTITY_CACHE_MAX_ENTRIES = 1_000;
const SLACK_TOKEN_IDENTITY_CACHE_TTL_MS = 10 * 60 * 1_000;
const SLACK_TOKEN_IDENTITY_NEGATIVE_CACHE_TTL_MS = 30 * 1_000;
const SLACK_BOT_TOKEN_HEALTH_TIMEOUT_MS = 3_000;
const SLACK_BOT_TOKEN_HEALTH_CACHE_TTL_MS = 5 * 60 * 1_000;
const SLACK_BOT_TOKEN_HEALTH_RETRY_TTL_MS = 30 * 1_000;
const SLACK_BOT_TOKEN_HEALTH_CACHE_MAX_ENTRIES = 100;
const SLACK_REJECTED_BOT_TOKEN_ERRORS = new Set([
  "invalid_auth",
  "token_revoked",
  "token_expired",
  "account_inactive",
]);
const SLACK_DELIVERY_RECONCILIATION_PAGE_LIMIT = 200;
const SLACK_DELIVERY_RECONCILIATION_MAX_PAGES = 3;
const SLACK_DELIVERY_MARKER_PREFIX = "agent_native_terminal_";

type SlackTokenIdentity = {
  teamId: string | null;
  botId: string | null;
  appId: string | null;
  valid: boolean;
  expiresAt: number;
};

const slackTokenIdentityCache = new Map<string, SlackTokenIdentity>();

type SlackBotTokenHealth = Pick<
  SlackAuthHealth,
  "health" | "error" | "checkedAt"
> & { expiresAt: number };

const slackBotTokenHealthCache = new Map<string, SlackBotTokenHealth>();
const slackBotTokenHealthChecks = new Map<
  string,
  Promise<SlackBotTokenHealth>
>();

interface SlackUserIdentity {
  email: string | null;
  name: string | null;
  memberType: "owner" | "admin" | "member" | "guest" | "external" | "unknown";
}

const slackIdentityCache = new Map<
  string,
  { identity: SlackUserIdentity | null; expiresAt: number }
>();

const SLACK_SYSTEM_NOTICE_DEDUPE_TTL_MS = 24 * 60 * 60 * 1_000;
const SLACK_SYSTEM_NOTICE_CACHE_MAX_ENTRIES = 1_000;
const slackSystemNoticeCache = new Map<string, number>();

function claimSlackSystemNoticeSlot(
  key: string,
  ttlMs = SLACK_SYSTEM_NOTICE_DEDUPE_TTL_MS,
): boolean {
  const now = Date.now();
  const expiresAt = slackSystemNoticeCache.get(key);
  if (expiresAt && expiresAt > now) return false;
  if (expiresAt) slackSystemNoticeCache.delete(key);
  if (slackSystemNoticeCache.size >= SLACK_SYSTEM_NOTICE_CACHE_MAX_ENTRIES) {
    const oldestKey = slackSystemNoticeCache.keys().next().value;
    if (oldestKey) slackSystemNoticeCache.delete(oldestKey);
  }
  slackSystemNoticeCache.set(key, now + ttlMs);
  return true;
}

export interface SlackAdapterOptions {
  resolveBotToken?: (incoming: IncomingMessage) => Promise<string | undefined>;
}

function slackEventInstallationScope(payload: any): {
  enterpriseId?: string;
  isEnterpriseInstall: boolean;
} {
  const teamId =
    typeof payload?.team_id === "string" ? payload.team_id : undefined;
  const authorizations: Record<string, unknown>[] = Array.isArray(
    payload?.authorizations,
  )
    ? payload.authorizations.filter(
        (value: unknown): value is Record<string, unknown> =>
          !!value && typeof value === "object" && !Array.isArray(value),
      )
    : [];
  const enterpriseAuthorization = authorizations.find(
    (authorization) =>
      authorization.is_enterprise_install === true &&
      typeof authorization.enterprise_id === "string",
  );
  const teamAuthorization = authorizations.find(
    (authorization) => authorization.team_id === teamId,
  );
  const authorization = teamAuthorization ?? enterpriseAuthorization;

  return {
    enterpriseId:
      typeof authorization?.enterprise_id === "string"
        ? authorization.enterprise_id
        : typeof payload?.enterprise_id === "string"
          ? payload.enterprise_id
          : undefined,
    isEnterpriseInstall:
      authorization?.is_enterprise_install === true ||
      payload?.is_enterprise_install === true,
  };
}

export function slackAdapter(
  options: SlackAdapterOptions = {},
): PlatformAdapter {
  const resolveBotToken = async (incoming: IncomingMessage) =>
    (await options.resolveBotToken?.(incoming)) ??
    (await resolveSlackBotTokenForIncoming(incoming)) ??
    undefined;

  return {
    platform: "slack",
    label: "Slack",
    capabilities: {
      replyText: true,
      proactiveMessages: true,
      nativeThreads: true,
      contextualReplies: true,
      deferredWebhookResponse: false,
      interactionOnly: false,
      nativeContextHydration: true,
      liveRunProgress: true,
    },

    getRequiredEnvKeys(): EnvKeyConfig[] {
      return [
        {
          key: "SLACK_BOT_TOKEN",
          label: "Slack Bot Token",
          required: false,
          helpText:
            "In your Slack app's left nav: OAuth & Permissions → Bot User OAuth Token (starts with `xoxb-`).",
        },
        {
          key: "SLACK_CLIENT_ID",
          label: "Slack OAuth Client ID",
          required: false,
          helpText:
            "Slack app Basic Information → App Credentials → Client ID.",
        },
        {
          key: "SLACK_CLIENT_SECRET",
          label: "Slack OAuth Client Secret",
          required: false,
          helpText:
            "Slack app Basic Information → App Credentials → Client Secret.",
        },
        {
          key: "SLACK_SIGNING_SECRET",
          label: "Slack Signing Secret",
          required: true,
          helpText:
            "In your Slack app's left nav: Basic Information → App Credentials → Signing Secret.",
        },
      ];
    },

    async handleVerification(
      event: H3Event,
    ): Promise<{ handled: boolean; response?: unknown }> {
      const body = await readRawBodyCached(event);
      try {
        const parsed = JSON.parse(body);
        if (parsed.type === "url_verification") {
          return { handled: true, response: parsed.challenge };
        }
      } catch {}
      return { handled: false };
    },

    async verifyWebhook(event: H3Event): Promise<boolean> {
      const signingSecret = await resolveSecret("SLACK_SIGNING_SECRET");
      if (!signingSecret) return false;

      const signature = getHeader(event, "x-slack-signature");
      const timestamp = getHeader(event, "x-slack-request-timestamp");
      if (!signature || !timestamp) return false;

      const ts = parseInt(timestamp, 10);
      if (Math.abs(Date.now() / 1000 - ts) > 300) return false;

      const body = await readRawBodyCached(event);
      const crypto = await import("node:crypto");
      const basestring = `v0:${timestamp}:${body}`;
      const expectedSignature =
        "v0=" +
        crypto
          .createHmac("sha256", signingSecret)
          .update(basestring)
          .digest("hex");

      try {
        return crypto.timingSafeEqual(
          Buffer.from(signature),
          Buffer.from(expectedSignature),
        );
      } catch {
        return false;
      }
    },

    async parseIncomingMessage(
      event: H3Event,
    ): Promise<IncomingMessage | null> {
      const raw = await readRawBodyCached(event);
      let payload: any;
      try {
        payload = JSON.parse(raw);
      } catch {
        return null;
      }

      await enforceWorkspaceAllowlist(payload);

      if (payload.type === "event_callback") {
        const e = payload.event;
        if (!e) return null;

        if (e.bot_id || e.subtype === "bot_message") return null;
        if (e.subtype === "message_changed" || e.subtype === "message_deleted")
          return null;

        const text = e.text?.trim();
        if (!text) return null;

        const teamId =
          typeof payload.team_id === "string" ? payload.team_id : "unknown";
        const apiAppId =
          typeof payload.api_app_id === "string"
            ? payload.api_app_id
            : "unknown";
        const installationScope = slackEventInstallationScope(payload);
        const agentContext = normalizeSlackAgentContext(e.app_context, teamId);
        const isDm =
          typeof e.channel_type === "string"
            ? e.channel_type === "im"
            : typeof e.channel === "string" && e.channel.startsWith("D");
        const isMention = e.type === "app_mention";
        if (!isDm && !isMention) return null;

        const cleanText = text.replace(/<@[A-Z0-9]+>/g, "").trim();
        if (!cleanText) return null;

        const threadTs = e.thread_ts || e.ts;
        const externalThreadId = `${apiAppId}:${teamId}:${e.channel}:${threadTs}`;
        const partialIncoming: IncomingMessage = {
          platform: "slack",
          externalThreadId,
          text: cleanText,
          senderName: e.user,
          senderId: e.user,
          triggerKind: isDm ? "dm" : "mention",
          conversationType: isDm ? "dm" : "unknown",
          tenantId: teamId,
          actorTrust: { memberType: "unknown", verified: false },
          platformContext: {
            channelId: e.channel,
            channelType: e.channel_type,
            threadTs,
            messageTs: e.ts,
            teamId,
            apiAppId,
            enterpriseId: installationScope.enterpriseId,
            isEnterpriseInstall: installationScope.isEnterpriseInstall,
            eventId: payload.event_id,
            ...(agentContext
              ? {
                  agentContext: agentContext.entities,
                  activeContextChannelId: agentContext.channelId,
                }
              : {}),
          },
          threadRef: threadTs,
          replyRef: e.ts,
          timestamp: Math.floor(parseFloat(e.ts) * 1000),
        };

        const token = await resolveBotToken(partialIncoming);
        const threadPermalink = await resolveSlackThreadPermalink(
          e.channel,
          threadTs,
          token,
        );

        return {
          ...partialIncoming,
          platformContext: {
            ...partialIncoming.platformContext,
            ...(threadPermalink ? { threadPermalink } : {}),
          },
          ...(threadPermalink ? { sourceUrl: threadPermalink } : {}),
        };
      }

      return null;
    },

    getLegacyExternalThreadIds(incoming: IncomingMessage): string[] {
      const channelId = incoming.platformContext.channelId;
      const threadTs = incoming.platformContext.threadTs;
      return typeof channelId === "string" && typeof threadTs === "string"
        ? [`${channelId}:${threadTs}`]
        : [];
    },

    async postProcessingPlaceholder(
      incoming: IncomingMessage,
    ): Promise<{ placeholderRef: string } | null> {
      const token = await resolveBotToken(incoming);
      if (!token) return null;

      const channelId = incoming.platformContext.channelId as string;
      const threadTs = incoming.platformContext.threadTs as string;
      if (!channelId || !threadTs) return null;

      setSlackAssistantStatus(
        token,
        channelId,
        threadTs,
        "I’m looking into this now…",
      );
      return null;
    },

    async hydrateIncomingMessage(
      incoming: IncomingMessage,
    ): Promise<IncomingMessage> {
      const token = await resolveBotToken(incoming);
      if (!token) return incoming;
      return hydrateSlackContext(token, incoming);
    },

    async hydrateIncomingIdentity(
      incoming: IncomingMessage,
    ): Promise<IncomingMessage> {
      const token = await resolveBotToken(incoming);
      if (!token) {
        const requestContext = getRequestContext();
        console.error(
          `[slack] No verified bot token available for identity hydration (requestUser=${requestContext?.userEmail ? "present" : "absent"}, synthetic=${requestContext?.isSyntheticTraffic === true})`,
        );
        return incoming;
      }
      return hydrateSlackIdentity(token, incoming);
    },

    async startRunProgress(
      incoming: IncomingMessage,
      opts?: { title?: string },
    ): Promise<PlatformRunProgress | null> {
      const token = await resolveBotToken(incoming);
      if (!token) return null;
      return startSlackRunProgress(token, incoming, opts?.title);
    },

    async resumeRunProgress(
      incoming: IncomingMessage,
      ref: PlatformRunProgressRef,
    ): Promise<PlatformRunProgress | null> {
      if (!isSlackStreamProgressRef(ref)) return null;
      const token = await resolveBotToken(incoming);
      if (!token) return null;
      return resumeSlackRunProgress(token, incoming, ref.streamTs);
    },

    async sendResponse(
      message: OutgoingMessage,
      context: IncomingMessage,
      opts?: PlatformDeliveryOptions,
    ): Promise<void | PlatformDeliveryReceipt> {
      const token = await resolveBotToken(context);
      if (!token) {
        throw new Error(
          "[slack] Cannot deliver response: no Slack bot token is configured",
        );
      }

      const channelId = context.platformContext.channelId as string;
      const threadTs = context.platformContext.threadTs as string;
      const blocks = (message.platformContext as any)?.blocks as
        | unknown[]
        | undefined;
      const responseImages = getSlackResponseImages(
        (message.platformContext as any)?.imageUrls,
      );
      const { images, linkedImages } = await resolveOwnedSlackResponseImages(
        responseImages.images,
      );
      const deliveryText = [
        message.text,
        ...responseImages.linkedImages.map((image) => `Image: ${image.url}`),
        ...linkedImages.map((image) => `Image: ${image.url}`),
      ]
        .filter(Boolean)
        .join("\n");
      const placeholderRef = opts?.placeholderRef;

      const hasProvidedBlocks = Array.isArray(blocks) && blocks.length > 0;
      const hasImages = images.length > 0;
      const chunks = splitNonEmptyMessage(deliveryText, SLACK_MAX_LENGTH);
      const firstChunk =
        chunks[0] ??
        (hasProvidedBlocks
          ? "Response"
          : hasImages
            ? images[0].alt || "Image"
            : "");
      if (!firstChunk) {
        if (threadTs) {
          setSlackAssistantStatus(token, channelId, threadTs, "");
        }
        return;
      }
      const restChunks = chunks.slice(1);
      const messageRefs: string[] = [];
      const freshChunkIndexes = [
        ...(!placeholderRef || opts?.idempotencyKey ? [0] : []),
        ...restChunks.map((_, index) => index + 1),
      ];
      const reconciledRefs =
        opts?.idempotencyKey && freshChunkIndexes.length > 0
          ? await reconcileSlackDeliveryChunks(
              token,
              channelId,
              threadTs,
              opts.idempotencyKey,
              freshChunkIndexes,
              opts.reconcileAfter,
              opts.signal,
            )
          : new Map<number, string>();

      const imageBlocks = images.map(({ url, alt }) => ({
        type: "image",
        image_url: url,
        alt_text: alt || "Image",
      }));
      const finalBlocks =
        hasProvidedBlocks && restChunks.length === 0
          ? [...blocks, ...imageBlocks].slice(0, 50)
          : hasProvidedBlocks
            ? [
                ...buildResponseBlocks(
                  firstChunk,
                  {
                    threadDeepLinkUrl: (message.platformContext as any)
                      ?.threadDeepLinkUrl,
                  },
                  imageBlocks,
                ).filter((block: any) => block?.type === "section"),
                ...blocks.filter((block: any) => block?.type !== "section"),
                ...imageBlocks,
              ].slice(0, 50)
            : buildResponseBlocks(
                restChunks.length > 0 ? firstChunk : deliveryText,
                {
                  threadDeepLinkUrl: (message.platformContext as any)
                    ?.threadDeepLinkUrl,
                },
                imageBlocks,
              );

      const baseBody: Record<string, unknown> = {
        channel: channelId,
        text: firstChunk,
        blocks: finalBlocks,
        unfurl_links: false,
        unfurl_media: false,
        mrkdwn: true,
      };

      try {
        if (placeholderRef) {
          const reconciledRef = reconciledRefs.get(0);
          if (reconciledRef) {
            messageRefs.push(reconciledRef);
          } else {
            const data = (await slackApiJson(
              "https://slack.com/api/chat.update",
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ ...baseBody, ts: placeholderRef }),
                signal: opts?.signal,
              },
            )) as {
              ok: boolean;
              error?: string;
              ts?: string;
            };
            if (!data.ok) {
              console.error("[slack] chat.update error:", data.error);
              if (opts?.strictTargetRef) {
                throw new Error(data.error || "chat.update failed");
              }
              const postedTs = await postFresh(
                token,
                channelId,
                threadTs,
                opts?.idempotencyKey
                  ? withSlackDeliveryMarker(baseBody, opts.idempotencyKey, 0)
                  : baseBody,
                opts?.signal,
              );
              if (postedTs) messageRefs.push(postedTs);
            } else {
              messageRefs.push(data.ts || placeholderRef);
            }
          }
        } else {
          const reconciledRef = reconciledRefs.get(0);
          if (reconciledRef) {
            messageRefs.push(reconciledRef);
          } else {
            const postedTs = await postFresh(
              token,
              channelId,
              threadTs,
              opts?.idempotencyKey
                ? withSlackDeliveryMarker(baseBody, opts.idempotencyKey, 0)
                : baseBody,
              opts?.signal,
            );
            if (postedTs) messageRefs.push(postedTs);
          }
        }

        if (threadTs) {
          setSlackAssistantStatus(token, channelId, threadTs, "");
        }

        for (const [index, chunk] of restChunks.entries()) {
          const chunkIndex = index + 1;
          const reconciledRef = reconciledRefs.get(chunkIndex);
          if (reconciledRef) {
            messageRefs.push(reconciledRef);
            continue;
          }
          const overflowBody: Record<string, unknown> = {
            channel: channelId,
            text: chunk,
            unfurl_links: false,
            unfurl_media: false,
            mrkdwn: true,
          };
          const postedTs = await postFresh(
            token,
            channelId,
            threadTs,
            opts?.idempotencyKey
              ? withSlackDeliveryMarker(
                  overflowBody,
                  opts.idempotencyKey,
                  chunkIndex,
                )
              : overflowBody,
            opts?.signal,
          );
          if (postedTs) messageRefs.push(postedTs);
        }
        return {
          status: "delivered",
          ...(messageRefs.length > 0 ? { messageRefs } : {}),
        };
      } catch (err) {
        console.error("[slack] Failed to send message:", err);
        throw err;
      }
    },

    async sendSystemNotice(
      incoming: IncomingMessage,
      text: string,
      opts?: { dedupeKey?: string; dedupeTtlMs?: number },
    ): Promise<void> {
      if (!text.trim()) return;
      const dedupeKey = opts?.dedupeKey;
      if (
        dedupeKey &&
        !claimSlackSystemNoticeSlot(dedupeKey, opts?.dedupeTtlMs)
      ) {
        return;
      }
      try {
        const token = await resolveBotToken(incoming);
        if (!token) {
          if (dedupeKey) slackSystemNoticeCache.delete(dedupeKey);
          throw new Error("Slack bot token not configured for system notice");
        }
        const channelId = incoming.platformContext.channelId;
        if (typeof channelId !== "string" || !channelId) {
          if (dedupeKey) slackSystemNoticeCache.delete(dedupeKey);
          throw new Error("Slack channel id missing for system notice");
        }
        const threadTs =
          typeof incoming.platformContext.threadTs === "string"
            ? incoming.platformContext.threadTs
            : undefined;
        await postFresh(token, channelId, threadTs, {
          text,
          unfurl_links: false,
          unfurl_media: false,
          mrkdwn: true,
        });
      } catch (error) {
        if (dedupeKey) slackSystemNoticeCache.delete(dedupeKey);
        throw error;
      }
    },

    async sendMessageToTarget(
      message: OutgoingMessage,
      target: OutboundTarget,
    ): Promise<void> {
      const namedInstallation = target.installationKey
        ? await getActiveIntegrationInstallationByKey(
            "slack",
            target.installationKey,
          )
        : null;
      const targetContext: IncomingMessage = {
        platform: "slack",
        externalThreadId: `${target.tenantId ?? "unknown"}:${target.destination}:${target.threadRef ?? "root"}`,
        text: "",
        platformContext: {
          channelId: target.destination,
          threadTs: target.threadRef,
          teamId: target.tenantId,
          installationKey: target.installationKey,
          apiAppId: namedInstallation?.apiAppId ?? undefined,
        },
        tenantId: target.tenantId,
        timestamp: Date.now(),
      };
      const token = await resolveBotToken(targetContext);
      if (!token) {
        const errorMessage =
          "[slack] no bot token for outbound target" +
          (target.tenantId ? ` (tenant ${target.tenantId})` : "") +
          "; set SLACK_BOT_TOKEN or pass installationKey to name the app";
        console.error(errorMessage);
        throw new Error(errorMessage);
      }

      const chunks = splitNonEmptyMessage(message.text, SLACK_MAX_LENGTH);
      if (chunks.length === 0) return;
      for (const chunk of chunks) {
        const body: Record<string, unknown> = {
          channel: target.destination,
          text: chunk,
        };
        if (target.threadRef) body.thread_ts = target.threadRef;

        try {
          const data = (await slackApiJson(
            "https://slack.com/api/chat.postMessage",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(body),
            },
          )) as { ok: boolean; error?: string; ts?: string };
          if (!data.ok) {
            throw new Error(data.error || "chat.postMessage failed");
          }
          if (!data.ts) {
            throw new Error(
              "chat.postMessage returned no message timestamp; delivery was not confirmed",
            );
          }
        } catch (err) {
          console.error("[slack] Failed to send proactive message:", err);
          throw err;
        }
      }
    },

    formatAgentResponse(
      text: string,
      opts?: { threadDeepLinkUrl?: string },
    ): OutgoingMessage {
      const imageUrls: Array<{ url: string; alt: string }> = [];
      const textWithImageLinks = text.replace(
        /!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g,
        (_markdownImage, alt, url) => {
          const image = parseSlackResponseImage(url, alt);
          if (image) {
            imageUrls.push(image);
            return "";
          }
          return slackImageLinkText(url, alt);
        },
      );
      return {
        text: markdownToSlackMrkdwn(textWithImageLinks),
        platformContext: {
          ...(opts?.threadDeepLinkUrl
            ? { threadDeepLinkUrl: opts.threadDeepLinkUrl }
            : {}),
          ...(imageUrls.length > 0 ? { imageUrls } : {}),
        },
      };
    },

    async getStatus(_baseUrl?: string): Promise<IntegrationStatus> {
      const botTokenSecret = await resolveSecretDetailed("SLACK_BOT_TOKEN");
      if (!botTokenSecret.value) assertCredentialStoreReadable(botTokenSecret);
      const botToken = botTokenSecret.value;
      const hasToken = !!botToken;
      const botTokenHealth = botToken
        ? await checkSlackBotToken(botToken)
        : null;
      const botTokenShared =
        botTokenSecret.source === "env" && !isTrustedSelfHostedRuntime();
      const sharedBotTokenRejected =
        botTokenShared && botTokenHealth?.health === "revoked";
      const hasSecret = !!(await resolveSecret("SLACK_SIGNING_SECRET"));
      const ctx = getRequestContext();
      const managedInstallations = ctx?.userEmail
        ? await listIntegrationInstallations(
            {
              userEmail: ctx.userEmail,
              orgId: ctx.orgId ?? null,
            },
            "slack",
          ).catch(() => [])
        : [];
      const connectedInstallations = managedInstallations.filter(
        (installation) => installation.status === "connected",
      );
      const configured =
        hasSecret &&
        ((hasToken && !sharedBotTokenRejected) ||
          connectedInstallations.length > 0);

      return {
        platform: "slack",
        label: "Slack",
        enabled: false, // overridden by plugin
        configured,
        details: {
          hasToken,
          hasSecret,
          ...(botTokenHealth
            ? {
                ...(botTokenShared ? { botTokenShared: true } : {}),
                botTokenHealth: botTokenHealth.health,
                botTokenError: botTokenHealth.error,
                botTokenCheckedAt: botTokenHealth.checkedAt,
              }
            : {}),
          managedInstallationCount: connectedInstallations.length,
          managedInstallations: connectedInstallations.map((installation) => ({
            id: installation.id,
            teamId: installation.teamId,
            teamName: installation.teamName,
            enterpriseId: installation.enterpriseId,
            health: installation.health,
            scopes: installation.scopes,
          })),
        },
        error: !configured
          ? sharedBotTokenRejected
            ? `Slack rejected the bot token this server provides (${botTokenHealth.error}), so it can't be used here. Connect a Slack workspace with OAuth instead.`
            : "Connect a Slack workspace with OAuth or save a bot token and signing secret"
          : botTokenHealth?.health === "revoked" &&
              connectedInstallations.length === 0
            ? `Slack rejected the saved bot token (${botTokenHealth.error}). Reinstall the Slack app and save its new bot token as SLACK_BOT_TOKEN, or connect the workspace with Add to Slack.`
            : undefined,
      };
    },
  };
}

function checkSlackBotToken(token: string): Promise<SlackBotTokenHealth> {
  const cached = slackBotTokenHealthCache.get(token);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached);

  let check = slackBotTokenHealthChecks.get(token);
  if (!check) {
    check = askSlackAboutBotToken(token).finally(() =>
      slackBotTokenHealthChecks.delete(token),
    );
    slackBotTokenHealthChecks.set(token, check);
  }
  return check;
}

async function askSlackAboutBotToken(
  token: string,
): Promise<SlackBotTokenHealth> {
  const result = await testSlackAuth(token, (input, init) =>
    fetch(input, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(SLACK_BOT_TOKEN_HEALTH_TIMEOUT_MS),
    }),
  );
  const rejected =
    result.error !== null && SLACK_REJECTED_BOT_TOKEN_ERRORS.has(result.error);
  const health: SlackBotTokenHealth = {
    health: result.ok ? "healthy" : rejected ? "revoked" : "degraded",
    error: rejected ? result.error : null,
    checkedAt: result.checkedAt,
    expiresAt:
      Date.now() +
      (result.ok || rejected
        ? SLACK_BOT_TOKEN_HEALTH_CACHE_TTL_MS
        : SLACK_BOT_TOKEN_HEALTH_RETRY_TTL_MS),
  };
  slackBotTokenHealthCache.delete(token);
  if (
    slackBotTokenHealthCache.size >= SLACK_BOT_TOKEN_HEALTH_CACHE_MAX_ENTRIES
  ) {
    const oldestKey = slackBotTokenHealthCache.keys().next().value;
    if (oldestKey) slackBotTokenHealthCache.delete(oldestKey);
  }
  slackBotTokenHealthCache.set(token, health);
  return health;
}

function parseAllowlistEnv(name: string): Set<string> | null {
  const raw = process.env[name];
  if (!raw) return null;
  const values = raw
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
  if (values.length === 0) return null;
  return new Set(values);
}

export async function resolveSlackBotTokenForIncoming(
  incoming: IncomingMessage,
): Promise<string | undefined> {
  const installationKeyHint =
    typeof incoming.platformContext.installationKey === "string"
      ? incoming.platformContext.installationKey
      : undefined;
  if (installationKeyHint) {
    const selectedToken = await resolveManagedSlackBotToken(incoming);
    if (!selectedToken) return undefined;
    return (await isSlackTokenForIncoming(selectedToken, incoming))
      ? selectedToken
      : undefined;
  }

  const legacyToken = await resolveSecret("SLACK_BOT_TOKEN");
  if (legacyToken && (await isSlackTokenForIncoming(legacyToken, incoming))) {
    return legacyToken;
  }

  const managedToken = await resolveManagedSlackBotToken(incoming);
  if (!managedToken || managedToken === legacyToken) return undefined;
  return (await isSlackTokenForIncoming(managedToken, incoming))
    ? managedToken
    : undefined;
}

async function resolveManagedSlackBotToken(
  incoming: IncomingMessage,
): Promise<string | undefined> {
  const teamId =
    typeof incoming.platformContext.teamId === "string"
      ? incoming.platformContext.teamId
      : incoming.tenantId;
  const apiAppId =
    typeof incoming.platformContext.apiAppId === "string"
      ? incoming.platformContext.apiAppId
      : undefined;
  const enterpriseId =
    typeof incoming.platformContext.enterpriseId === "string"
      ? incoming.platformContext.enterpriseId
      : undefined;
  const isEnterpriseInstall =
    incoming.platformContext.isEnterpriseInstall === true;
  const installationKeyHint =
    typeof incoming.platformContext.installationKey === "string"
      ? incoming.platformContext.installationKey
      : undefined;
  if (!teamId && !enterpriseId) return undefined;
  try {
    let installation = installationKeyHint
      ? await getActiveIntegrationInstallationByKey(
          "slack",
          installationKeyHint,
        )
      : null;
    if (installationKeyHint && !installation) return undefined;
    if (installationKeyHint && !installation?.apiAppId) return undefined;
    if (!installation && apiAppId) {
      installation = await getActiveIntegrationInstallationByKey(
        "slack",
        slackInstallationKey({
          teamId,
          enterpriseId,
          apiAppId,
          isEnterpriseInstall,
        }),
      );
    }
    if (!installation && !apiAppId) {
      const tenant = teamId ?? enterpriseId!;
      const candidates = await listActiveIntegrationInstallationsForTenant(
        "slack",
        tenant,
      );
      if (candidates.length > 1) {
        console.error(
          `[slack] ${candidates.length} connected Slack apps for tenant ${tenant}; ` +
            `cannot choose one without an app id. Pass installationKey on the outbound target. ` +
            `Candidates: ${candidates.map((c) => c.installationKey).join(", ")}`,
        );
        return undefined;
      }
      installation = candidates[0] ?? null;
    }
    const key =
      installation?.installationKey ??
      slackInstallationKey({
        teamId,
        enterpriseId,
        apiAppId,
        isEnterpriseInstall,
      });
    return (await resolveIntegrationTokenBundle("slack", key))?.accessToken;
  } catch {
    return undefined;
  }
}

async function isSlackTokenForIncoming(
  token: string,
  incoming: IncomingMessage,
): Promise<boolean> {
  const teamId = slackIdentityValue(incoming.platformContext.teamId);
  const apiAppId = slackIdentityValue(incoming.platformContext.apiAppId);
  if (!teamId && !apiAppId) return true;

  const cached = slackTokenIdentityCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    if (cached.valid && apiAppId && !cached.appId && cached.botId) {
      try {
        const bot = await slackJson(token, "bots.info", { bot: cached.botId });
        const appId = slackIdentityValue(bot?.bot?.app_id);
        if (!appId) {
          slackTokenIdentityCache.delete(token);
          return false;
        }
        cached.appId = appId;
        slackTokenIdentityCache.set(token, cached);
      } catch {
        slackTokenIdentityCache.delete(token);
        return false;
      }
    }
    return (
      cached.valid &&
      (!teamId || cached.teamId === teamId) &&
      (!apiAppId || cached.appId === apiAppId)
    );
  }

  const auth = await slackJson(token, "auth.test", {});
  const authTeamId = slackIdentityValue(auth?.team_id);
  const botId = slackIdentityValue(auth?.bot_id);
  let appId: string | null = null;
  let valid = !!auth;

  if (valid && apiAppId) {
    const bot = botId
      ? await slackJson(token, "bots.info", { bot: botId })
      : null;
    appId = slackIdentityValue(bot?.bot?.app_id);
    valid = !!appId;
  }

  const identity: SlackTokenIdentity = {
    teamId: authTeamId,
    botId,
    appId,
    valid,
    expiresAt:
      Date.now() +
      (valid
        ? SLACK_TOKEN_IDENTITY_CACHE_TTL_MS
        : SLACK_TOKEN_IDENTITY_NEGATIVE_CACHE_TTL_MS),
  };
  slackTokenIdentityCache.set(token, identity);

  if (!valid) {
    console.error(
      `[slack] Could not verify bot token identity (auth=${auth ? "ok" : "unavailable"}, bot=${botId ? (appId ? "ok" : "unavailable") : "missing"})`,
    );
  } else if (
    (teamId && identity.teamId !== teamId) ||
    (apiAppId && identity.appId !== apiAppId)
  ) {
    console.error(
      `[slack] Bot token identity does not match the incoming Slack app (teamMatch=${!teamId || identity.teamId === teamId}, appMatch=${!apiAppId || identity.appId === apiAppId})`,
    );
  }

  return (
    valid &&
    (!teamId || identity.teamId === teamId) &&
    (!apiAppId || identity.appId === apiAppId)
  );
}

function slackIdentityValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized && normalized !== "unknown" ? normalized : null;
}

let _missingAllowlistWarned = false;

/**
 * Enforce that an incoming Slack event comes from an allowlisted workspace.
 *
 * H1 in the webhook audit: the framework uses a SINGLE global
 * SLACK_SIGNING_SECRET for every workspace the Slack app is installed to,
 * so a valid signature alone doesn't prove the request belongs to the
 * tenant the deployment intends to serve. This helper layers a per-tenant
 * allowlist on top of signature verification.
 *
 * Behavior:
 * - If `SLACK_ALLOWED_TEAM_IDS` is set: reject any payload whose
 *   `team_id` isn't in the list.
 * - If `SLACK_ALLOWED_API_APP_IDS` is set: also reject payloads whose
 *   `api_app_id` isn't in the list (bot apps can be installed under the
 *   same Slack app id across multiple workspaces — pinning both keeps
 *   the surface tight when team_id allows multiple workspaces).
 * - If `SLACK_ALLOWED_TEAM_IDS` is unset/empty in production: reject the
 *   event. Production must fail closed so any workspace with the shared
 *   signing secret cannot drive the agent.
 * - If `SLACK_ALLOWED_TEAM_IDS` is unset/empty in dev / single-tenant: log a
 *   one-time warning and accept (current local setup behavior).
 *
 * Throws an h3 401 error when an allowlisted-but-mismatched payload is
 * received, which the integrations plugin surfaces to the caller as
 * "Unrecognized Slack workspace" without enqueuing the event.
 */
async function enforceWorkspaceAllowlist(payload: any): Promise<void> {
  const teamId =
    typeof payload?.team_id === "string" ? payload.team_id : undefined;
  const apiAppId =
    typeof payload?.api_app_id === "string" ? payload.api_app_id : undefined;
  const installationScope = slackEventInstallationScope(payload);

  const allowedTeamIds = parseAllowlistEnv("SLACK_ALLOWED_TEAM_IDS");
  const allowedAppIds = parseAllowlistEnv("SLACK_ALLOWED_API_APP_IDS");

  if (!allowedTeamIds) {
    if (process.env.NODE_ENV === "production") {
      let managed = false;
      try {
        const key = slackInstallationKey({
          teamId,
          apiAppId,
          enterpriseId: installationScope.enterpriseId,
          isEnterpriseInstall: installationScope.isEnterpriseInstall,
        });
        managed = !!(await getActiveIntegrationInstallationByKey("slack", key));
      } catch {}
      if (!managed) {
        throw createError({
          statusCode: 401,
          statusMessage: "Slack workspace is not connected",
        });
      }
    }
    if (!_missingAllowlistWarned) {
      _missingAllowlistWarned = true;
      console.warn(
        "[slack] SLACK_ALLOWED_TEAM_IDS not set — accepting events from any workspace whose signature matches SLACK_SIGNING_SECRET. " +
          "Set SLACK_ALLOWED_TEAM_IDS to a comma-separated list of allowed team_id values before deploying to production.",
      );
    }
  }

  if (allowedTeamIds) {
    let allowedEnterpriseInstall = false;
    if (installationScope.isEnterpriseInstall) {
      try {
        const key = slackInstallationKey({
          teamId,
          apiAppId,
          enterpriseId: installationScope.enterpriseId,
          isEnterpriseInstall: true,
        });
        allowedEnterpriseInstall =
          !!(await getActiveIntegrationInstallationByKey("slack", key));
        // coercion-ok: lookup failure leaves the enterprise event denied below
      } catch {}
    }
    if ((!teamId || !allowedTeamIds.has(teamId)) && !allowedEnterpriseInstall) {
      throw createError({
        statusCode: 401,
        statusMessage: "Unrecognized Slack workspace",
      });
    }
  }

  if (allowedAppIds) {
    if (!apiAppId || !allowedAppIds.has(apiAppId)) {
      throw createError({
        statusCode: 401,
        statusMessage: "Unrecognized Slack workspace",
      });
    }
  }
}

/**
 * Read the raw request body as a string and cache on the event context.
 *
 * This MUST read raw bytes from the request stream — never `JSON.stringify`
 * a parsed body, because Slack's HMAC is computed over the exact bytes Slack
 * sent. Re-stringifying a parsed object loses key ordering, whitespace, and
 * Unicode-escape choices, so the signature check would silently fail for
 * legitimate requests (M2 in the webhook security audit).
 *
 * h3 v2's body stream is consume-once, so we cache the raw string on the
 * event context after the first read. All call sites (handleVerification,
 * verifyWebhook, parseIncomingMessage) MUST go through this helper.
 */
async function readRawBodyCached(event: H3Event): Promise<string> {
  const cached = event.context.__rawBody;
  if (typeof cached === "string") return cached;
  const raw = (await readRawBody(event)) ?? "";
  event.context.__rawBody = raw;
  return raw;
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function prefixWithinUtf8ByteLimit(text: string, maxLength: number): string {
  let bytes = 0;
  let end = 0;
  for (const char of text) {
    const nextBytes = utf8ByteLength(char);
    if (bytes + nextBytes > maxLength) break;
    bytes += nextBytes;
    end += char.length;
  }
  return text.slice(0, end || 1);
}

function splitMessage(text: string, maxLength: number): string[] {
  if (utf8ByteLength(text) <= maxLength) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    if (utf8ByteLength(remaining) <= maxLength) {
      chunks.push(remaining);
      break;
    }

    const prefix = prefixWithinUtf8ByteLimit(remaining, maxLength);

    let splitIdx = prefix.lastIndexOf("\n");
    if (splitIdx <= 0) {
      splitIdx = prefix.lastIndexOf(" ");
    }
    if (splitIdx <= 0) {
      splitIdx = prefix.length;
    }
    chunks.push(remaining.slice(0, splitIdx));
    remaining = remaining.slice(splitIdx).trimStart();
  }
  return chunks;
}

function splitNonEmptyMessage(text: string, maxLength: number): string[] {
  return splitMessage(text, maxLength).filter(
    (chunk) => chunk.trim().length > 0,
  );
}

const MRKDWN_MAX_LENGTH = 40_000;

function markdownToSlackMrkdwn(text: string): string {
  const bounded =
    text.length > MRKDWN_MAX_LENGTH ? text.slice(0, MRKDWN_MAX_LENGTH) : text;
  return (
    bounded
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "<$2|$1>")
      // Do not wrap bare URLs in Slack bold markers. Slack's autolinker can
      // treat the trailing `*` as part of the URL, producing a broken link.
      .replace(/\*\*<?(https?:\/\/[^\s>*]+)>?\*\*/g, "<$1>")
      // Bounded character class instead of `.+?` with the `s` flag — caps
      // each bold span at 5000 chars so an attacker can't construct a
      // pathological "**" sequence that exhibits super-linear backtracking.
      // Newlines are allowed because `[^*]` excludes only the asterisk
      // itself, so multi-line bold spans still match.
      .replace(/\*\*([^*]{1,5000})\*\*/g, "*$1*")
      // Agent output sometimes uses Markdown-style bare Slack user IDs.
      // Leave native `<@...>` mentions untouched while converting the bare
      // user/member forms Slack expects in mrkdwn.
      .replace(/(?<![<\w])@([UW][A-Z0-9]+)(?![A-Z0-9])/g, "<@$1>")
  );
}

function setSlackAssistantStatus(
  token: string,
  channelId: string,
  threadTs: string,
  status: string,
): void {
  slackApiJson("https://slack.com/api/assistant.threads.setStatus", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      channel_id: channelId,
      thread_ts: threadTs,
      status,
    }),
  }).catch(() => {});
}

function buildResponseBlocks(
  text: string,
  opts: { threadDeepLinkUrl?: string },
  imageBlocks: unknown[] = [],
): unknown[] {
  const sectionChunks = text.trim()
    ? splitMessage(text, SLACK_SECTION_TEXT_MAX_LENGTH)
    : [];
  const blocks: any[] = sectionChunks.map((chunk) => ({
    type: "section",
    text: { type: "mrkdwn", text: chunk },
  }));
  blocks.push(...imageBlocks);
  if (opts.threadDeepLinkUrl) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "Open thread", emoji: true },
          url: opts.threadDeepLinkUrl,
          action_id: "open_dispatch_thread",
        },
      ],
    });
  }
  return blocks.slice(0, 50);
}

function getSlackResponseImages(value: unknown): {
  images: Array<{ url: string; alt: string }>;
  linkedImages: Array<{ url: string; alt: string }>;
} {
  if (!Array.isArray(value)) return { images: [], linkedImages: [] };
  const images: Array<{ url: string; alt: string }> = [];
  const linkedImages: Array<{ url: string; alt: string }> = [];
  for (const image of value) {
    if (!image || typeof image !== "object") continue;
    const { url, alt } = image as Record<string, unknown>;
    if (typeof url !== "string") continue;
    const normalizedUrl = normalizeSlackImageLinkUrl(url);
    if (!normalizedUrl) continue;
    const item = {
      url: normalizedUrl,
      alt: typeof alt === "string" ? alt.trim().slice(0, 2_000) : "",
    };
    if (parseSlackResponseImage(normalizedUrl, item.alt)) {
      images.push(item);
    } else {
      linkedImages.push(item);
    }
  }
  return { images, linkedImages };
}

function parseSlackResponseImage(
  value: string,
  alt: string,
): { url: string; alt: string } | null {
  if (value.length > 3_000 || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) return null;
  return { url: url.toString(), alt: alt.trim().slice(0, 2_000) };
}

function normalizeSlackImageLinkUrl(value: string): string | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  url.username = "";
  url.password = "";
  return url.toString();
}

function slackImageLinkText(value: string, alt: string): string {
  const url = normalizeSlackImageLinkUrl(value);
  return url ? `[${alt.trim().slice(0, 2_000) || "Image"}](${url})` : alt;
}

async function resolveOwnedSlackResponseImages(
  images: Array<{ url: string; alt: string }>,
): Promise<{
  images: Array<{ url: string; alt: string }>;
  linkedImages: Array<{ url: string; alt: string }>;
}> {
  if (images.length === 0) return { images: [], linkedImages: [] };

  try {
    const { findFileUploadProviderOwningUrl } =
      await import("../../file-upload/registry.js");
    const checks = await Promise.all(
      images.map(async (image) => {
        try {
          return {
            image,
            owned: Boolean(await findFileUploadProviderOwningUrl(image.url)),
          };
        } catch (error) {
          return {
            image,
            owned: false,
            unverifiable: error instanceof Error ? error.name : "unknown",
          };
        }
      }),
    );
    const unverifiableTypes = checks.flatMap((check) =>
      "unverifiable" in check ? [check.unverifiable] : [],
    );
    if (unverifiableTypes.length > 0) {
      console.warn(
        "[slack] Could not verify ownership of response image URLs; keeping links instead.",
        { count: unverifiableTypes.length, errorTypes: unverifiableTypes },
      );
    }
    return {
      images: checks.filter((check) => check.owned).map((check) => check.image),
      linkedImages: checks
        .filter((check) => !check.owned)
        .map((check) => check.image),
    };
  } catch (error) {
    console.warn(
      "[slack] File upload ownership checks are unavailable; keeping response image links.",
      { errorType: error instanceof Error ? error.name : "unknown" },
    );
    return { images: [], linkedImages: images };
  }
}

async function postFresh(
  token: string,
  channelId: string,
  threadTs: string | undefined,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<string | undefined> {
  const hasBlocks =
    Array.isArray(body.blocks) && (body.blocks as unknown[]).length > 0;
  if (
    typeof body.text === "string" &&
    body.text.trim().length === 0 &&
    !hasBlocks
  ) {
    return undefined;
  }

  const payload: Record<string, unknown> = {
    ...body,
    channel: channelId,
  };
  if (threadTs && !payload.thread_ts) payload.thread_ts = threadTs;
  const data = (await slackApiJson("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  })) as {
    ok: boolean;
    error?: string;
    ts?: string;
  };
  if (!data.ok) {
    console.error("[slack] chat.postMessage error:", data.error);
    throw new Error(data.error || "chat.postMessage failed");
  }
  return data.ts;
}

function slackDeliveryMarker(key: string, chunkIndex: number): string {
  const digest = createHash("sha256")
    .update(`${key}:${chunkIndex}`)
    .digest("hex")
    .slice(0, 32);
  return `${SLACK_DELIVERY_MARKER_PREFIX}${digest}`;
}

function withSlackDeliveryMarker(
  body: Record<string, unknown>,
  key: string,
  chunkIndex: number,
): Record<string, unknown> {
  const marker = slackDeliveryMarker(key, chunkIndex);
  const blocks = Array.isArray(body.blocks) ? body.blocks : [];
  if (blocks.length > 0) {
    const [first, ...rest] = blocks;
    if (first && typeof first === "object" && !Array.isArray(first)) {
      return {
        ...body,
        blocks: [
          { ...(first as Record<string, unknown>), block_id: marker },
          ...rest,
        ],
      };
    }
  }
  return {
    ...body,
    blocks: [
      {
        type: "section",
        block_id: marker,
        text: { type: "mrkdwn", text: String(body.text ?? "") },
      },
    ],
  };
}

async function reconcileSlackDeliveryChunks(
  token: string,
  channelId: string,
  threadTs: string | undefined,
  key: string,
  chunkIndexes: number[],
  reconcileAfter?: number,
  signal?: AbortSignal,
): Promise<Map<number, string>> {
  if (!threadTs) {
    throw new Error(
      "Cannot reconcile an idempotent Slack delivery without a thread timestamp",
    );
  }
  const refs = new Map<number, string>();
  const expectedMarkers = new Map(
    chunkIndexes.map((chunkIndex) => [
      slackDeliveryMarker(key, chunkIndex),
      chunkIndex,
    ]),
  );
  let cursor = "";
  for (
    let page = 0;
    page < SLACK_DELIVERY_RECONCILIATION_MAX_PAGES;
    page += 1
  ) {
    const url = new URL("https://slack.com/api/conversations.replies");
    url.searchParams.set("channel", channelId);
    url.searchParams.set("ts", threadTs);
    url.searchParams.set(
      "limit",
      String(SLACK_DELIVERY_RECONCILIATION_PAGE_LIMIT),
    );
    if (cursor) url.searchParams.set("cursor", cursor);
    if (typeof reconcileAfter === "number" && reconcileAfter > 0) {
      url.searchParams.set("oldest", String(Math.floor(reconcileAfter / 1000)));
      url.searchParams.set("inclusive", "true");
    }
    const body = (await slackApiJson(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })) as {
      ok: boolean;
      error?: string;
      messages?: Array<{
        ts?: string;
        blocks?: Array<{ block_id?: string }>;
      }>;
      response_metadata?: { next_cursor?: string };
    };
    if (!body.ok) {
      throw new Error(body.error || "conversations.replies failed");
    }
    for (const message of body.messages ?? []) {
      if (typeof message.ts !== "string") continue;
      for (const block of message.blocks ?? []) {
        if (typeof block.block_id !== "string") continue;
        const chunkIndex = expectedMarkers.get(block.block_id);
        if (chunkIndex !== undefined) refs.set(chunkIndex, message.ts);
      }
    }
    if (refs.size === expectedMarkers.size) return refs;
    cursor = body.response_metadata?.next_cursor?.trim() ?? "";
    if (!cursor) return refs;
  }
  throw new Error(
    "Slack delivery reconciliation exceeded the bounded thread scan",
  );
}

async function slackApiJson(
  url: string,
  init: RequestInit,
  timeoutMs = SLACK_API_TIMEOUT_MS,
): Promise<Record<string, any>> {
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : undefined;
  const externalSignal = init.signal;
  const abortFromExternal = () => controller?.abort(externalSignal?.reason);
  if (controller && externalSignal) {
    if (externalSignal.aborted) abortFromExternal();
    else {
      externalSignal.addEventListener("abort", abortFromExternal, {
        once: true,
      });
    }
  }
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : undefined;
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller?.signal ?? init.signal,
    });
    return (await response.json()) as Record<string, any>;
  } finally {
    if (timer) clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abortFromExternal);
  }
}

async function resolveSlackThreadPermalink(
  channelId: unknown,
  threadTs: unknown,
  resolvedToken?: string,
): Promise<string | undefined> {
  if (typeof channelId !== "string" || typeof threadTs !== "string") {
    return undefined;
  }
  const token = resolvedToken;
  if (!token) return undefined;

  try {
    const url = new URL("https://slack.com/api/chat.getPermalink");
    url.searchParams.set("channel", channelId);
    url.searchParams.set("message_ts", threadTs);
    const data = (await slackApiJson(
      url.toString(),
      { headers: { Authorization: `Bearer ${token}` } },
      SLACK_PERMALINK_TIMEOUT_MS,
    )) as {
      ok?: boolean;
      permalink?: unknown;
    };
    if (!data.ok || typeof data.permalink !== "string") return undefined;

    const permalink = new URL(data.permalink);
    const isSlackHost =
      permalink.hostname === "slack.com" ||
      permalink.hostname.endsWith(".slack.com");
    if (permalink.protocol !== "https:" || !isSlackHost) return undefined;
    return permalink.toString();
  } catch {
    return undefined;
  }
}

function boundedSlackText(value: unknown): string {
  return typeof value === "string"
    ? value.slice(0, SLACK_CONTEXT_TEXT_LIMIT)
    : "";
}

function normalizeSlackAgentContext(
  value: unknown,
  eventTeamId: string,
): {
  entities: Array<{ type: string; value: string; teamId?: string }>;
  channelId?: string;
} | null {
  if (!value || typeof value !== "object") return null;
  const rawEntities = (value as { entities?: unknown }).entities;
  if (!Array.isArray(rawEntities)) return null;
  const entities = rawEntities.slice(0, 10).flatMap((entity) => {
    if (!entity || typeof entity !== "object") return [];
    const record = entity as Record<string, unknown>;
    if (typeof record.type !== "string" || typeof record.value !== "string") {
      return [];
    }
    const teamId =
      typeof record.team_id === "string" ? record.team_id : undefined;
    if (teamId && eventTeamId !== "unknown" && teamId !== eventTeamId) {
      return [];
    }
    return [
      {
        type: record.type.slice(0, 100),
        value: record.value.slice(0, 200),
        ...(teamId ? { teamId } : {}),
      },
    ];
  });
  if (!entities.length) return null;
  const channelId = entities.find(
    (entity) =>
      entity.type === "slack#/types/channel_id" &&
      /^[CDG][A-Z0-9]+$/.test(entity.value),
  )?.value;
  return { entities, ...(channelId ? { channelId } : {}) };
}

function slackFileReference(value: unknown): IntegrationFileReference | null {
  if (!value || typeof value !== "object") return null;
  const file = value as Record<string, unknown>;
  if (typeof file.id !== "string") return null;
  return {
    id: file.id,
    ...(typeof file.name === "string" ? { name: file.name } : {}),
    ...(typeof file.mimetype === "string" ? { mimetype: file.mimetype } : {}),
    ...(typeof file.size === "number" ? { size: file.size } : {}),
    ...(typeof file.permalink === "string"
      ? { permalink: file.permalink }
      : {}),
    ...(typeof file.url_private_download === "string"
      ? { downloadUrl: file.url_private_download }
      : {}),
  };
}

async function slackJson(
  token: string,
  method: string,
  params: Record<string, string>,
  timeoutMs = 2_000,
): Promise<Record<string, any> | null> {
  try {
    const url = new URL(`https://slack.com/api/${method}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    const body = await slackApiJson(
      url.toString(),
      { headers: { Authorization: `Bearer ${token}` } },
      timeoutMs,
    );
    return body.ok ? body : null;
  } catch {
    return null;
  }
}

function slackIdentityCacheKey(incoming: IncomingMessage): string | null {
  const teamId = incoming.platformContext.teamId;
  const senderId = incoming.senderId;
  if (typeof senderId !== "string" || !senderId.trim()) return null;
  return `${typeof teamId === "string" && teamId ? teamId : "unknown"}:${senderId}`;
}

async function resolveSlackUserIdentity(
  token: string,
  incoming: IncomingMessage,
): Promise<SlackUserIdentity | null> {
  const cacheKey = slackIdentityCacheKey(incoming);
  if (!cacheKey) return null;
  const cached = slackIdentityCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.identity;
  if (cached) slackIdentityCache.delete(cacheKey);

  const userUrl = new URL("https://slack.com/api/users.info");
  userUrl.searchParams.set("user", incoming.senderId!);
  let user: Record<string, any> | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const body = await slackApiJson(
        userUrl.toString(),
        { headers: { Authorization: `Bearer ${token}` } },
        SLACK_IDENTITY_TIMEOUT_MS,
      );
      if (!body.ok) {
        console.error(
          `[slack] users.info rejected identity lookup: ${typeof body.error === "string" ? body.error : "unknown_error"}`,
        );
        break;
      }
      user = body;
      break;
    } catch (error) {
      console.error(
        `[slack] users.info identity lookup attempt ${attempt + 1} failed:`,
        error,
      );
      // A cold DNS/TLS connection can consume the first one-second identity
      // budget. Retry once while the connection is warm instead of turning a
      // transport blip into a user-facing authentication rejection.
    }
  }
  const profile = user?.user?.profile;
  const identity: SlackUserIdentity | null = user?.user
    ? {
        email:
          typeof profile?.email === "string" && profile.email.trim()
            ? profile.email.trim().toLowerCase()
            : null,
        name:
          typeof profile?.real_name === "string" && profile.real_name.trim()
            ? profile.real_name.trim()
            : typeof profile?.display_name === "string" &&
                profile.display_name.trim()
              ? profile.display_name.trim()
              : typeof user.user.real_name === "string" &&
                  user.user.real_name.trim()
                ? user.user.real_name.trim()
                : typeof user.user.name === "string" && user.user.name.trim()
                  ? user.user.name.trim()
                  : null,
        memberType:
          user.user.is_stranger || user.user.is_ultra_restricted
            ? "external"
            : user.user.is_restricted
              ? "guest"
              : user.user.is_owner
                ? "owner"
                : user.user.is_admin
                  ? "admin"
                  : "member",
      }
    : null;
  if (slackIdentityCache.size >= SLACK_IDENTITY_CACHE_MAX_ENTRIES) {
    const oldestKey = slackIdentityCache.keys().next().value;
    if (oldestKey) slackIdentityCache.delete(oldestKey);
  }
  slackIdentityCache.set(cacheKey, {
    identity,
    expiresAt:
      Date.now() +
      (identity
        ? SLACK_IDENTITY_CACHE_TTL_MS
        : SLACK_IDENTITY_NEGATIVE_CACHE_TTL_MS),
  });
  return identity;
}

async function hydrateSlackIdentity(
  token: string,
  incoming: IncomingMessage,
): Promise<IncomingMessage> {
  const identity = await resolveSlackUserIdentity(token, incoming);
  if (!identity) {
    if (
      incoming.senderVerified === true &&
      incoming.senderEmail?.trim() &&
      incoming.actorTrust?.verified === true
    ) {
      return incoming;
    }
    return {
      ...incoming,
      senderVerified: false,
      actorTrust: { memberType: "unknown", verified: false },
    };
  }
  return {
    ...incoming,
    ...(identity.name ? { senderName: identity.name } : {}),
    ...(identity.email
      ? { senderEmail: identity.email, senderVerified: true }
      : { senderVerified: false }),
    actorTrust: {
      memberType: identity.memberType,
      verified: true,
    },
  };
}

async function hydrateSlackContext(
  token: string,
  incoming: IncomingMessage,
): Promise<IncomingMessage> {
  const channelId = incoming.platformContext.channelId;
  const threadTs = incoming.platformContext.threadTs;
  const senderId = incoming.senderId;
  if (typeof channelId !== "string" || typeof threadTs !== "string") {
    return incoming;
  }

  const [thread, history, pins, conversation, identity] = await Promise.all([
    slackJson(token, "conversations.replies", {
      channel: channelId,
      ts: threadTs,
      limit: String(SLACK_CONTEXT_MESSAGE_LIMIT),
    }),
    slackJson(token, "conversations.history", {
      channel: channelId,
      latest: String(incoming.platformContext.messageTs ?? threadTs),
      inclusive: "true",
      limit: String(SLACK_CONTEXT_MESSAGE_LIMIT),
    }),
    slackJson(token, "pins.list", { channel: channelId }),
    slackJson(token, "conversations.info", { channel: channelId }),
    senderId ? resolveSlackUserIdentity(token, incoming) : null,
  ]);

  const activeContextChannelId =
    typeof incoming.platformContext.activeContextChannelId === "string"
      ? incoming.platformContext.activeContextChannelId
      : null;
  const activeContextConversation =
    activeContextChannelId && activeContextChannelId !== channelId
      ? await slackJson(token, "conversations.info", {
          channel: activeContextChannelId,
        })
      : null;
  const activeContextHistory = activeContextConversation
    ? await slackJson(token, "conversations.history", {
        channel: activeContextChannelId!,
        limit: "5",
      })
    : null;
  const activeContextName =
    typeof activeContextConversation?.channel?.name === "string"
      ? activeContextConversation.channel.name
      : null;
  const activeContextMessages = Array.isArray(activeContextHistory?.messages)
    ? activeContextHistory.messages.map((message: Record<string, any>) => ({
        ...message,
        text: `[Active Slack context${activeContextName ? ` #${activeContextName}` : ""}] ${boundedSlackText(message.text)}`,
      }))
    : [];

  const rawMessages = [
    ...(Array.isArray(history?.messages) ? history.messages : []),
    ...(Array.isArray(pins?.items)
      ? pins.items
          .map((item: Record<string, any>) => item.message)
          .filter(Boolean)
      : []),
    ...(Array.isArray(thread?.messages) ? thread.messages : []),
    ...activeContextMessages,
  ];
  const uniqueMessages = [
    ...new Map(
      rawMessages.map((message: Record<string, any>, index) => [
        typeof message.ts === "string" ? message.ts : `unknown:${index}`,
        message,
      ]),
    ).values(),
  ].slice(-SLACK_CONTEXT_MESSAGE_LIMIT);

  const messages: IntegrationContextMessage[] = uniqueMessages.length
    ? uniqueMessages.map((message: Record<string, any>) => {
        const files = Array.isArray(message.files)
          ? message.files
              .map(slackFileReference)
              .filter(
                (
                  file: IntegrationFileReference | null,
                ): file is IntegrationFileReference => file !== null,
              )
          : undefined;
        const reactions = Array.isArray(message.reactions)
          ? message.reactions
              .filter(
                (reaction: any) =>
                  typeof reaction?.name === "string" &&
                  typeof reaction?.count === "number",
              )
              .map((reaction: any) => ({
                name: reaction.name,
                count: reaction.count,
              }))
          : undefined;
        return {
          ...(typeof message.user === "string"
            ? { senderId: message.user }
            : {}),
          text: boundedSlackText(message.text),
          timestamp:
            typeof message.ts === "string"
              ? Math.floor(parseFloat(message.ts) * 1000)
              : incoming.timestamp,
          ...(reactions?.length ? { reactions } : {}),
          ...(files?.length ? { files } : {}),
        };
      })
    : [];

  const profile = identity;
  const isPrivate = conversation?.channel?.is_private === true;
  const isExternalShared = conversation?.channel?.is_ext_shared === true;
  const isMpim = conversation?.channel?.is_mpim === true;
  const isIm = conversation?.channel?.is_im === true;
  const conversationType = isIm
    ? "dm"
    : isMpim
      ? "group_dm"
      : isPrivate
        ? "private_channel"
        : "channel";

  const attachedFiles = messages.flatMap((message) => message.files ?? []);
  const detailedFiles = await Promise.all(
    [...new Set(attachedFiles.map((file) => file.id))]
      .slice(0, 5)
      .map(async (fileId) => {
        const result = await slackJson(token, "files.info", { file: fileId });
        return slackFileReference(result?.file);
      }),
  );
  const fileById = new Map(
    detailedFiles
      .filter((file): file is IntegrationFileReference => file !== null)
      .map((file) => [file.id, file]),
  );
  const hydratedMessages = messages.map((message) => ({
    ...message,
    ...(message.files?.length
      ? {
          files: message.files.map((file) => ({
            ...file,
            ...(fileById.get(file.id) ?? {}),
          })),
        }
      : {}),
  }));
  const hydratedFiles = hydratedMessages.flatMap(
    (message) => message.files ?? [],
  );
  return {
    ...incoming,
    ...(profile?.name ? { senderName: profile.name } : {}),
    ...(profile?.email
      ? { senderEmail: profile.email, senderVerified: true }
      : { senderVerified: false }),
    conversationType,
    actorTrust: identity
      ? { memberType: identity.memberType, verified: true }
      : (incoming.actorTrust ?? {
          memberType: "unknown",
          verified: false,
        }),
    contextMessages: hydratedMessages,
    ...(hydratedFiles.length ? { files: hydratedFiles.slice(0, 20) } : {}),
    platformContext: {
      ...incoming.platformContext,
      channelName:
        typeof conversation?.channel?.name === "string"
          ? conversation.channel.name
          : undefined,
      isExternalShared,
      ...(activeContextChannelId
        ? {
            activeContextChannelId,
            ...(activeContextName
              ? { activeContextChannelName: activeContextName }
              : {}),
          }
        : {}),
    },
  };
}

function shortTaskTitle(value: unknown): string {
  const text = typeof value === "string" ? value : "Working";
  return text.replace(/[-_]/g, " ").slice(0, 200);
}

function delegatedTaskTitle(agent: unknown): string {
  return `Contact ${shortTaskTitle(agent)}`;
}

function formatElapsedSeconds(elapsedSeconds: number): string {
  const totalSeconds = Math.max(0, Math.round(elapsedSeconds));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

function formatProgressState(state: string): string {
  if (state === "submitted") return "Queued";
  if (state === "working") return "Working";
  return shortTaskTitle(state);
}

function delegatedProgressDetails(
  agent: unknown,
  state: string,
  elapsedSeconds: number,
  detail?: string,
): string {
  const elapsed = formatElapsedSeconds(elapsedSeconds);
  const progress = `${formatProgressState(state)} · ${elapsed}`;
  const update = detail ? shortTaskTitle(detail) : "";

  if (elapsedSeconds >= SLACK_CALM_PROGRESS_THRESHOLD_SECONDS) {
    const agentName = shortTaskTitle(agent);
    const context = update ? ` — ${update}.` : ".";
    return `${progress}${context} This is taking longer than usual, but ${agentName} is still working. I’ll post the result here.`;
  }

  return update ? `${progress} — ${update}` : progress;
}

async function postSlackJson(
  token: string,
  method: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Record<string, any>> {
  const data = await slackApiJson(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!data.ok) throw new Error(data.error || `${method} failed`);
  return data;
}

function streamFailureCode(error: unknown): string {
  const message = error instanceof Error ? error.message.trim() : "";
  return /^[a-z0-9_:-]{1,80}$/i.test(message) ? message : "unknown";
}

function streamChunkType(chunk: Record<string, unknown>): string {
  const type = chunk.type;
  return type === "task_update" ||
    type === "plan_update" ||
    type === "markdown_text" ||
    type === "blocks"
    ? type
    : "unknown";
}

async function startSlackRunProgress(
  token: string,
  incoming: IncomingMessage,
  title = "I’m looking into this for you",
): Promise<PlatformRunProgress | null> {
  const channel = incoming.platformContext.channelId;
  const threadTs = incoming.platformContext.threadTs;
  if (typeof channel !== "string" || typeof threadTs !== "string") return null;

  let started: Record<string, any>;
  try {
    started = await postSlackJson(token, "chat.startStream", {
      channel,
      thread_ts: threadTs,
      ...(incoming.tenantId ? { recipient_team_id: incoming.tenantId } : {}),
      ...(incoming.senderId ? { recipient_user_id: incoming.senderId } : {}),
      task_display_mode: "plan",
      chunks: [
        {
          type: "plan_update",
          title,
        },
        {
          type: "task_update",
          id: "agent-native:context",
          title: "Review the request",
          status: "in_progress",
          details: "Finding the information needed for an answer",
        },
      ],
    });
  } catch (error) {
    console.warn("[slack] chat.startStream failed; using standard reply", {
      errorCode: streamFailureCode(error),
      isDirectMessage: incoming.conversationType === "dm",
      hasRecipientTeam: Boolean(incoming.tenantId),
      hasRecipientUser: Boolean(incoming.senderId),
    });
    return null;
  }

  const streamTs = started.ts;
  if (typeof streamTs !== "string") return null;
  return createSlackRunProgress(
    token,
    incoming,
    channel,
    threadTs,
    streamTs,
    false,
  );
}

function isSlackStreamProgressRef(ref: PlatformRunProgressRef): boolean {
  return (
    ref.kind === "slack-stream" && /^\d{1,20}\.\d{1,9}$/.test(ref.streamTs)
  );
}

async function resumeSlackRunProgress(
  token: string,
  incoming: IncomingMessage,
  streamTs: string,
): Promise<PlatformRunProgress | null> {
  const channel = incoming.platformContext.channelId;
  const threadTs = incoming.platformContext.threadTs;
  if (typeof channel !== "string" || typeof threadTs !== "string") return null;
  return createSlackRunProgress(
    token,
    incoming,
    channel,
    threadTs,
    streamTs,
    true,
  );
}

function slackCancelBlockId(streamTs: string): string {
  return `agent-native-running-${streamTs}`;
}

function streamAnswerBlocks(
  message: OutgoingMessage,
  controlBlocks: unknown[],
): unknown[] {
  const provided = Array.isArray(message.platformContext.blocks)
    ? message.platformContext.blocks
    : [];
  const answer =
    provided.length > 0
      ? provided
      : buildResponseBlocks(message.text.trim() ? message.text : "Done.", {});
  return [...answer.slice(0, 50 - controlBlocks.length), ...controlBlocks];
}

function createSlackRunProgress(
  token: string,
  incoming: IncomingMessage,
  channel: string,
  threadTs: string,
  streamTs: string,
  resumed: boolean,
): PlatformRunProgress {
  const tasks = new Map<string, { title: string; status: string }>();
  const toolTaskIds = new Map<string, string>();
  const agentTaskIds = new Map<string, string>();
  tasks.set("agent-native:context", {
    title: "Review the request",
    status: "in_progress",
  });
  let sequence = 0;
  let lastWriteAt = 0;
  let pending: Record<string, unknown> | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  let approvalControls: { approve: string; deny: string } | null = null;
  let cancelControl: string | null = null;
  const cancelBlockId = slackCancelBlockId(streamTs);
  let cancelButtonMayShow = resumed;

  const append = async (chunk: Record<string, unknown>) => {
    const now = Date.now();
    const write = async (value: Record<string, unknown>) => {
      lastWriteAt = Date.now();
      try {
        await postSlackJson(token, "chat.appendStream", {
          channel,
          ts: streamTs,
          chunks: [value],
        });
      } catch (error) {
        console.warn(
          "[slack] chat.appendStream failed; progress may be stale",
          {
            chunkType: streamChunkType(value),
            errorCode: streamFailureCode(error),
          },
        );
      }
    };
    if (now - lastWriteAt >= 900) {
      await write(chunk);
      return;
    }
    pending = chunk;
    if (!pendingTimer) {
      pendingTimer = setTimeout(
        () => {
          const value = pending;
          pending = null;
          pendingTimer = null;
          if (value) void write(value);
        },
        900 - (now - lastWriteAt),
      );
    }
  };

  const taskId = (prefix: string, explicit?: string) =>
    `${prefix}:${explicit || ++sequence}`.slice(0, 240);

  const clearCancelButton = async (signal?: AbortSignal) => {
    if (!cancelButtonMayShow) return;
    cancelButtonMayShow = false;
    try {
      await postSlackJson(
        token,
        "chat.appendStream",
        {
          channel,
          ts: streamTs,
          chunks: [
            {
              type: "blocks",
              blocks: [{ type: "divider", block_id: cancelBlockId }],
            },
          ],
        },
        signal,
      );
    } catch (error) {
      console.warn(
        "[slack] chat.appendStream failed; the Cancel button may stay",
        { errorCode: streamFailureCode(error) },
      );
    }
  };

  return {
    ref: { kind: "slack-stream", streamTs },
    responseTargetRef: streamTs,
    async onEvent(event) {
      if (!cancelControl) {
        const context = getIntegrationRequestContext();
        const ownerEmail = getRequestContext()?.userEmail;
        if (
          context?.lineage?.runId &&
          ownerEmail &&
          incoming.senderId &&
          incoming.tenantId
        ) {
          cancelControl = await createIntegrationControl({
            action: "cancel",
            ownerEmail,
            orgId: getRequestContext()?.orgId ?? null,
            requesterId: incoming.senderId,
            teamId: incoming.tenantId,
            apiAppId:
              typeof incoming.platformContext.apiAppId === "string"
                ? incoming.platformContext.apiAppId
                : null,
            channelId: channel,
            messageTs: streamTs,
            runId: context.lineage.runId,
            incoming,
          });
          cancelButtonMayShow = true;
          await append({
            type: "blocks",
            blocks: [
              {
                type: "actions",
                block_id: cancelBlockId,
                elements: [
                  {
                    type: "button",
                    text: { type: "plain_text", text: "Cancel" },
                    style: "danger",
                    action_id: "agent_native_cancel",
                    value: cancelControl,
                  },
                ],
              },
            ],
          });
        }
      }
      if (event.type === "approval_required") {
        const context = getIntegrationRequestContext();
        const ownerEmail = getRequestContext()?.userEmail;
        if (context && ownerEmail && incoming.senderId && incoming.tenantId) {
          const common = {
            ownerEmail,
            orgId: getRequestContext()?.orgId ?? null,
            requesterId: incoming.senderId,
            teamId: incoming.tenantId,
            apiAppId:
              typeof incoming.platformContext.apiAppId === "string"
                ? incoming.platformContext.apiAppId
                : null,
            channelId: channel,
            messageTs: streamTs,
            runId: context.lineage?.runId ?? null,
            // Approving echoes this key back with no approval record to
            // check, so it carries the arguments it binds.
            approvalKey: event.argumentsHash
              ? approvalKeyWithArguments(event.approvalKey, event.argumentsHash)
              : event.approvalKey,
            incoming,
          };
          const [approve, deny] = await Promise.all([
            createIntegrationControl({ ...common, action: "approve" }),
            createIntegrationControl({ ...common, action: "deny" }),
          ]);
          approvalControls = { approve, deny };
        }
        await append({
          type: "task_update",
          id: "agent-native:approval",
          title: `Approve ${shortTaskTitle(event.tool)}`,
          status: "pending",
          details: "Waiting for the requester",
        });
      } else if (event.type === "tool_start") {
        const key = event.id || event.tool;
        const id = taskId("tool", event.id);
        toolTaskIds.set(key, id);
        const title = shortTaskTitle(event.tool);
        tasks.set(id, { title, status: "in_progress" });
        await append({
          type: "task_update",
          id,
          title,
          status: "in_progress",
        });
      } else if (event.type === "tool_done") {
        const key = event.id || event.tool;
        const id = toolTaskIds.get(key) ?? taskId("tool", event.id);
        const title = tasks.get(id)?.title ?? shortTaskTitle(event.tool);
        tasks.set(id, {
          title,
          status: event.isError ? "error" : "complete",
        });
        await append({
          type: "task_update",
          id,
          title,
          status: event.isError ? "error" : "complete",
        });
      } else if (event.type === "agent_call") {
        const id =
          agentTaskIds.get(event.agent) ?? taskId("agent", event.agent);
        agentTaskIds.set(event.agent, id);
        const status =
          event.status === "start"
            ? "in_progress"
            : event.status === "done"
              ? "complete"
              : event.status === "pending"
                ? "in_progress"
                : "error";
        const title = delegatedTaskTitle(event.agent);
        tasks.set(id, { title, status });
        await append({
          type: "task_update",
          id,
          title,
          status,
          ...(event.status === "start" || event.status === "pending"
            ? {
                details:
                  event.status === "pending"
                    ? `${shortTaskTitle(event.agent)} is still working and will need another status check.`
                    : `I’m contacting ${shortTaskTitle(event.agent)} for an answer.`,
              }
            : {}),
        });
      } else if (event.type === "agent_call_progress") {
        const id =
          agentTaskIds.get(event.agent) ?? taskId("agent", event.agent);
        agentTaskIds.set(event.agent, id);
        const title = delegatedTaskTitle(event.agent);
        const details = delegatedProgressDetails(
          event.agent,
          event.state,
          event.elapsedSeconds,
          event.detail,
        );
        tasks.set(id, { title, status: "in_progress" });
        await append({
          type: "task_update",
          id,
          title,
          status: "in_progress",
          details,
        });
      } else if (event.type === "activity") {
        await append({
          type: "task_update",
          id: "agent-native:context",
          title: "Review the request",
          status: "in_progress",
          details: `Working · ${shortTaskTitle(event.label)}`,
        });
      }
    },
    async complete(message, opts) {
      if (pendingTimer) clearTimeout(pendingTimer);
      await clearCancelButton(opts?.signal);
      const finalChunks = [...tasks.entries()].map(([id, task]) => ({
        type: "task_update",
        id,
        title: task.title,
        status: task.status === "in_progress" ? "complete" : task.status,
      }));
      const controlBlocks = approvalControls
        ? [
            {
              type: "actions",
              block_id: `agent-native-approval-${Date.now()}`,
              elements: [
                {
                  type: "button",
                  text: { type: "plain_text", text: "Approve" },
                  style: "primary",
                  action_id: "agent_native_approve",
                  value: approvalControls.approve,
                },
                {
                  type: "button",
                  text: { type: "plain_text", text: "Deny" },
                  style: "danger",
                  action_id: "agent_native_deny",
                  value: approvalControls.deny,
                },
              ],
            },
          ]
        : [];
      const terminalBlocks = streamAnswerBlocks(message, controlBlocks);
      const markedTerminalBlocks = opts?.idempotencyKey
        ? (withSlackDeliveryMarker(
            { text: message.text || "Done.", blocks: terminalBlocks },
            opts.idempotencyKey,
            0,
          ).blocks as unknown[])
        : terminalBlocks;
      await postSlackJson(
        token,
        "chat.stopStream",
        {
          channel,
          ts: streamTs,
          session_status: "closed",
          chunks: finalChunks,
          blocks: markedTerminalBlocks,
        },
        opts?.signal,
      );
      setSlackAssistantStatus(token, channel, threadTs, "");
      return { status: "delivered", messageRefs: [streamTs] };
    },
    async fail(message, opts) {
      if (pendingTimer) clearTimeout(pendingTimer);
      await clearCancelButton(opts?.signal);
      await postSlackJson(
        token,
        "chat.stopStream",
        {
          channel,
          ts: streamTs,
          session_status: "closed",
          chunks: [
            {
              type: "markdown_text",
              text: message.slice(0, SLACK_MAX_LENGTH),
            },
          ],
        },
        opts?.signal,
      ).catch(() => {});
      setSlackAssistantStatus(token, channel, threadTs, "");
    },
  };
}

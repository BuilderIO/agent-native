import type { H3Event } from "h3";
import { getHeader } from "h3";

import { fail } from "../../action.js";
import { getAppConfig } from "../../app-config/index.js";
import type { EnvKeyConfig } from "../../server/create-server.js";
import { resolveSecret } from "../../server/credential-provider.js";
import { readBody } from "../../server/h3-helpers.js";
import type {
  PlatformAdapter,
  IncomingMessage,
  OutgoingMessage,
  IntegrationStatus,
  IntegrationFileReference,
  OutboundTarget,
  PlatformDeliveryReceipt,
} from "../types.js";

const TELEGRAM_MAX_LENGTH = 4096;

let _telegramUnverifiedWarned = false;

/**
 * Returns true when the deployment is running in production mode and the
 * operator has NOT explicitly opted into accepting unverified webhooks for
 * local testing. In production we MUST refuse webhooks whose secret is
 * unset — otherwise an attacker can drive the agent loop with arbitrary
 * messages (C2 in the webhook security audit).
 */
function shouldRefuseWhenSecretMissing(): boolean {
  if (getAppConfig().integrations.allowUnverifiedWebhooks) return false;
  return process.env.NODE_ENV === "production";
}

export function telegramAdapter(): PlatformAdapter {
  return {
    platform: "telegram",
    label: "Telegram",
    capabilities: {
      replyText: true,
      proactiveMessages: true,
      nativeThreads: true,
      contextualReplies: true,
      deferredWebhookResponse: false,
      interactionOnly: false,
    },

    getRequiredEnvKeys(): EnvKeyConfig[] {
      return [
        {
          key: "TELEGRAM_BOT_TOKEN",
          label: "Telegram Bot Token",
          required: true,
          helpText:
            "From @BotFather after `/newbot` — the long token Telegram gives you (looks like `123456:ABC-DEF...`).",
        },
        {
          key: "TELEGRAM_WEBHOOK_SECRET",
          label: "Telegram Webhook Secret",
          required: true,
          helpText:
            "A random secret token (letters, digits, '_' and '-' only, 1–256 chars). Generate one with `openssl rand -hex 32`. Telegram echoes it on every webhook so the adapter can verify the request came from Telegram.",
        },
      ];
    },

    validateCredential(key: string, value: string): string | void {
      if (key === "TELEGRAM_WEBHOOK_SECRET") {
        if (!/^[A-Za-z0-9_-]{1,256}$/.test(value)) {
          return "Telegram webhook secret must be 1–256 characters and contain only letters, digits, '_' and '-'. Generate one with 'openssl rand -hex 32'.";
        }
      }
    },

    async handleVerification(
      event: H3Event,
    ): Promise<{ handled: boolean; response?: unknown }> {
      try {
        if (!event.context.__rawBody) {
          const body = await readBody(event);
          event.context.__rawBody = body;
        }
      } catch {
        // If we can't pre-read, parseIncomingMessage will surface the error
      }
      return { handled: false };
    },

    async verifyWebhook(event: H3Event): Promise<boolean> {
      const secret = await resolveSecret("TELEGRAM_WEBHOOK_SECRET");
      if (!secret) {
        if (shouldRefuseWhenSecretMissing()) {
          if (!_telegramUnverifiedWarned) {
            _telegramUnverifiedWarned = true;
            console.error(
              "[telegram] TELEGRAM_WEBHOOK_SECRET not set — refusing webhook in production. " +
                "Set TELEGRAM_WEBHOOK_SECRET, or set AGENT_NATIVE_ALLOW_UNVERIFIED_WEBHOOKS=1 for local testing only.",
            );
          }
          return false;
        }
        if (!_telegramUnverifiedWarned) {
          _telegramUnverifiedWarned = true;
          console.warn(
            "[telegram] TELEGRAM_WEBHOOK_SECRET not set — accepting webhook without verification (dev mode)",
          );
        }
        // Dev mode: still require the bot token to be configured at all.
        return !!(await resolveSecret("TELEGRAM_BOT_TOKEN"));
      }

      const headerSecret = getHeader(event, "x-telegram-bot-api-secret-token");
      if (!headerSecret) return false;

      try {
        const crypto = await import("node:crypto");
        return crypto.timingSafeEqual(
          Buffer.from(secret),
          Buffer.from(headerSecret),
        );
      } catch {
        return false;
      }
    },

    async parseIncomingMessage(
      event: H3Event,
    ): Promise<IncomingMessage | null> {
      const body = (event.context.__rawBody as any) ?? (await readBody(event));
      if (!body) return null;

      const message = body.message || body.edited_message;
      if (!message) return null;

      const files: IntegrationFileReference[] = [];
      const photo = message.photo?.at(-1);
      const media =
        photo ??
        message.document ??
        message.video ??
        message.audio ??
        message.voice;
      if (media?.file_id) {
        files.push({
          id: media.file_id,
          name: media.file_name,
          mimetype: photo ? "image/jpeg" : media.mime_type,
          size: media.file_size,
        });
      }
      const text = message.text?.trim() ?? message.caption?.trim() ?? "";
      if (!text && files.length === 0) return null;

      const cleanText =
        text === "/start"
          ? "Hello! I'm ready to chat."
          : text.replace(/^\/\w+\s*/, "").trim() || text;

      const chat = message.chat;
      const from = message.from;
      const messageThreadId = message.message_thread_id;
      const externalThreadId =
        messageThreadId === undefined
          ? `chat:${String(chat.id)}`
          : `chat:${String(chat.id)}:thread:${String(messageThreadId)}`;

      return {
        platform: "telegram",
        externalThreadId,
        text: cleanText,
        files,
        ...(message.media_group_id
          ? { messageGroupId: String(message.media_group_id) }
          : {}),
        senderName:
          from?.first_name + (from?.last_name ? ` ${from.last_name}` : ""),
        senderId: String(from?.id),
        threadRef:
          messageThreadId === undefined ? undefined : String(messageThreadId),
        replyRef: String(message.message_id),
        platformContext: {
          chatId: chat.id,
          chatType: chat.type,
          messageId: message.message_id,
          messageThreadId,
          rawText: text,
          ...(message.media_group_id
            ? { mediaGroupId: String(message.media_group_id) }
            : {}),
          fromId: from?.id,
          fromUsername: from?.username,
        },
        timestamp: message.date * 1000,
      };
    },

    mergeMessageGroup(messages: IncomingMessage[]): IncomingMessage {
      const ordered = [...messages].sort(
        (a, b) =>
          Number(a.platformContext.messageId) -
          Number(b.platformContext.messageId),
      );
      const first = ordered.at(0);
      if (!first) throw new Error("A Telegram album needs at least one update");
      const captioned = ordered.filter((message) => message.text.trim());
      return {
        ...first,
        text: captioned.map((message) => message.text).join("\n\n"),
        files: ordered.flatMap((message) => message.files ?? []),
        platformContext: {
          ...first.platformContext,
          rawText: captioned
            .map((message) => String(message.platformContext.rawText ?? ""))
            .join("\n\n"),
          mediaGroupMessageIds: ordered.map(
            (message) => message.platformContext.messageId,
          ),
        },
      };
    },

    getLegacyExternalThreadIds(incoming: IncomingMessage): string[] {
      const chatId = incoming.platformContext.chatId;
      return typeof chatId === "string" || typeof chatId === "number"
        ? [String(chatId)]
        : [];
    },

    async sendResponse(
      message: OutgoingMessage,
      context: IncomingMessage,
    ): Promise<void | PlatformDeliveryReceipt> {
      const token = await resolveSecret("TELEGRAM_BOT_TOKEN");
      if (!token) {
        console.error("[telegram] TELEGRAM_BOT_TOKEN not configured");
        return;
      }

      const chatId = context.platformContext.chatId;
      const chunks = splitMessage(message.text, TELEGRAM_MAX_LENGTH);

      for (const [index, chunk] of chunks.entries()) {
        try {
          const body: Record<string, unknown> = {
            chat_id: chatId,
            text: chunk,
            parse_mode: "Markdown",
          };
          if (context.threadRef) {
            body.message_thread_id = Number(context.threadRef);
          }
          if (index === 0 && context.replyRef) {
            body.reply_parameters = {
              message_id: Number(context.replyRef),
              allow_sending_without_reply: true,
            };
          }
          const res = await fetch(
            `https://api.telegram.org/bot${token}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            },
          );
          const data = (await res.json()) as {
            ok: boolean;
            description?: string;
          };
          if (!data.ok) {
            if (data.description?.includes("parse")) {
              const retry = await fetch(
                `https://api.telegram.org/bot${token}/sendMessage`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...body,
                    parse_mode: undefined,
                  }),
                },
              );
              if (!retry.ok) {
                throw new Error(
                  `Telegram sendMessage retry failed (HTTP ${retry.status})`,
                );
              }
              const retryData = (await retry.json()) as {
                ok: boolean;
                description?: string;
              };
              if (!retryData.ok) {
                throw new Error(
                  `Telegram sendMessage retry failed: ${retryData.description ?? "unknown error"}`,
                );
              }
            } else {
              throw new Error(
                `Telegram sendMessage failed: ${data.description ?? "unknown error"}`,
              );
            }
          }
        } catch (err) {
          console.error("[telegram] Failed to send message:", err);
          throw err;
        }
      }
      return { status: "delivered" };
    },

    async sendMessageToTarget(
      message: OutgoingMessage,
      target: OutboundTarget,
    ): Promise<void> {
      const token = await resolveSecret("TELEGRAM_BOT_TOKEN");
      if (!token) {
        fail("[telegram] TELEGRAM_BOT_TOKEN not configured", {
          errorCode: "config_invalid",
        });
      }

      const chunks = splitMessage(message.text, TELEGRAM_MAX_LENGTH);
      for (const chunk of chunks) {
        const body: Record<string, unknown> = {
          chat_id: target.destination,
          text: chunk,
        };
        if (target.threadRef) {
          body.message_thread_id = target.threadRef;
        }

        try {
          const res = await fetch(
            `https://api.telegram.org/bot${token}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            },
          );
          const data = (await res.json()) as {
            ok: boolean;
            description?: string;
          };
          if (!data.ok) {
            throw new Error(data.description || "sendMessage failed");
          }
        } catch (err) {
          console.error("[telegram] Failed to send proactive message:", err);
          throw err;
        }
      }
    },

    formatAgentResponse(text: string): OutgoingMessage {
      const normalized = text.replace(/\*\*(.+?)\*\*/gs, "*$1*");
      return { text: normalized, platformContext: { parse_mode: "Markdown" } };
    },

    async getStatus(_baseUrl?: string): Promise<IntegrationStatus> {
      const token = await resolveSecret("TELEGRAM_BOT_TOKEN");
      const hasToken = !!token;
      const hasWebhookSecret = !!(await resolveSecret(
        "TELEGRAM_WEBHOOK_SECRET",
      ));
      const configured = hasToken && hasWebhookSecret;

      let botName: string | undefined;
      if (hasToken) {
        try {
          const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
          const data = (await res.json()) as {
            ok: boolean;
            result?: { username?: string };
          };
          if (data.ok) {
            botName = data.result?.username;
          }
        } catch {}
      }

      return {
        platform: "telegram",
        label: "Telegram",
        enabled: false, // overridden by plugin
        configured,
        details: {
          hasToken,
          hasWebhookSecret,
          botUsername: botName,
        },
        error: !configured
          ? "Save TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in settings"
          : undefined,
      };
    },
  };
}

function splitMessage(text: string, maxLength: number): string[] {
  if (text.length <= maxLength) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }
    let splitIdx = remaining.lastIndexOf("\n", maxLength);
    if (splitIdx <= 0) splitIdx = remaining.lastIndexOf(" ", maxLength);
    if (splitIdx <= 0) splitIdx = maxLength;
    chunks.push(remaining.slice(0, splitIdx));
    remaining = remaining.slice(splitIdx).trimStart();
  }
  return chunks;
}

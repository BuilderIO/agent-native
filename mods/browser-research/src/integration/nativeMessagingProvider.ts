import { NATIVE_HOST_NAME } from "../shared/identity.ts";
import {
  buildOrganizeTabsNativePayload,
  parseAndValidateTabOrganizationReply,
  validateNativeTextPayload,
} from "../shared/privacy.ts";
import type { NativeHostRequest, NativeHostResponse } from "../shared/types.ts";
import {
  createGuardedReplyProvider,
  type OrganizeReplyPayload,
  type ProviderResult,
  type ProviderStatus,
  type ReplyPayload,
  type ResearchReplyProvider,
} from "./provider.ts";

export interface NativeMessagingTransport {
  hasNativeMessagingPermission(): Promise<boolean>;
  requestNativeMessagingPermission(): Promise<boolean>;
  removeNativeMessagingPermission(): Promise<boolean>;
  sendNativeMessage(
    hostName: string,
    payload: NativeHostRequest,
  ): Promise<unknown>;
}

export interface NativeMessagingProviderOptions {
  readonly transport: NativeMessagingTransport;
  readonly readOptIn: () => Promise<boolean>;
  readonly writeOptIn: (enabled: boolean) => Promise<void>;
}

export function parseNativeHostResponse(raw: unknown): NativeHostResponse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid native host response shape." };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.ok === true && typeof obj.text === "string") {
    return { ok: true, text: obj.text };
  }
  if (obj.ok === false && typeof obj.error === "string" && obj.error.trim()) {
    return { ok: false, error: obj.error.trim() };
  }
  return { ok: false, error: "Native host returned an unexpected payload." };
}

function formatTransportError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Native host unavailable.";
  if (
    /specified native messaging host not found|native host has exited|not found/i.test(
      raw,
    )
  ) {
    return "Local Claude Code host (com.agent_native.research) is not installed. Use Copy for Desktop instead.";
  }
  if (/permission|denied|not allowed/i.test(raw)) {
    return "Optional nativeMessaging permission is not granted. Click Connect local Claude Code or use Copy for Desktop.";
  }
  return raw;
}

/**
 * Opt-in nativeMessaging provider for `com.agent_native.research`.
 * Never probes the native host unless the user explicitly invokes `connect()`.
 */
export function createNativeMessagingProvider(
  options: NativeMessagingProviderOptions,
): ResearchReplyProvider {
  let verifiedStatusText: string | null = null;
  let lastError: string | null = null;

  async function buildLocalStatus(): Promise<ProviderStatus> {
    const [hasPerm, optedIn] = await Promise.all([
      options.transport.hasNativeMessagingPermission(),
      options.readOptIn(),
    ]);

    if (!hasPerm || !optedIn) {
      return {
        available: true,
        connected: false,
        label: "Offline (Clipboard)",
        detail:
          lastError ??
          "Optional nativeMessaging is off. Connect local Claude Code or copy prompts for Desktop.",
        capabilities: {
          selection: false,
          summary: false,
          organize: false,
        },
      };
    }

    return {
      available: true,
      connected: true,
      label: "Local Claude Code",
      detail:
        verifiedStatusText !== null
          ? verifiedStatusText || "Connected to com.agent_native.research."
          : "Enabled (not probed automatically). Explicit reviewed sends will contact com.agent_native.research.",
      capabilities: {
        selection: true,
        summary: true,
        organize: true,
      },
    };
  }

  async function sendReviewed(
    kind: "selection" | "summary" | "organize",
    text: string,
  ): Promise<ProviderResult<string>> {
    const check = validateNativeTextPayload(text, kind);
    if (!check.ok) {
      return { status: "error", message: check.error };
    }
    const [hasPerm, optedIn] = await Promise.all([
      options.transport.hasNativeMessagingPermission(),
      options.readOptIn(),
    ]);
    if (!hasPerm || !optedIn) {
      return {
        status: "unavailable",
        reason:
          "Local Claude Code is not connected. Click Connect local Claude Code or use Copy for Desktop.",
      };
    }
    try {
      const raw = await options.transport.sendNativeMessage(NATIVE_HOST_NAME, {
        version: 1,
        kind,
        text,
      });
      const parsed = parseNativeHostResponse(raw);
      if (!parsed.ok) {
        lastError = parsed.error;
        return { status: "error", message: parsed.error };
      }
      lastError = null;
      return { status: "ok", value: parsed.text };
    } catch (error) {
      const message = formatTransportError(error);
      lastError = message;
      return { status: "unavailable", reason: message };
    }
  }

  const rawProvider: ResearchReplyProvider = {
    id: "native-messaging",
    label: "Local Claude Code",

    // Strictly local check: NEVER calls sendNativeMessage during getStatus().
    async getStatus(): Promise<ProviderStatus> {
      return buildLocalStatus();
    },

    // Explicit user click flow: requests optional nativeMessaging permission, then sends ONE status probe with text: "".
    async connect(): Promise<ProviderResult<ProviderStatus>> {
      const granted =
        await options.transport.requestNativeMessagingPermission();
      if (!granted) {
        await options.writeOptIn(false);
        verifiedStatusText = null;
        lastError = "Browser permission for nativeMessaging was declined.";
        return {
          status: "declined",
          reason:
            "Browser permission for nativeMessaging was declined. Copy for Desktop remains available.",
        };
      }

      try {
        const raw = await options.transport.sendNativeMessage(
          NATIVE_HOST_NAME,
          {
            version: 1,
            kind: "status",
            text: "",
          },
        );
        const parsed = parseNativeHostResponse(raw);
        if (!parsed.ok) {
          await options.writeOptIn(false);
          verifiedStatusText = null;
          lastError = parsed.error;
          return {
            status: "unavailable",
            reason: `${parsed.error} Copy for Desktop remains available.`,
          };
        }
        await options.writeOptIn(true);
        verifiedStatusText =
          parsed.text.trim() || "Connected to local Claude Code.";
        lastError = null;
        return { status: "ok", value: await buildLocalStatus() };
      } catch (error) {
        await options.writeOptIn(false);
        verifiedStatusText = null;
        const message = formatTransportError(error);
        lastError = message;
        return { status: "unavailable", reason: message };
      }
    },

    async disconnect(): Promise<ProviderStatus> {
      await options.writeOptIn(false);
      verifiedStatusText = null;
      lastError = null;
      try {
        await options.transport.removeNativeMessagingPermission();
        // coercion-ok: The local opt-in has already been revoked.
      } catch {
        // Some browser profiles keep optional permission until user toggles it; local opt-in is cleared.
      }
      return buildLocalStatus();
    },

    async requestSelectionReply(
      request,
    ): Promise<ProviderResult<ReplyPayload>> {
      const result = await sendReviewed("selection", request.text);
      if (result.status !== "ok") {
        return result;
      }
      return {
        status: "ok",
        value: { text: result.value, sourceLabel: "Local Claude Code" },
      };
    },

    async requestWorkspaceSummary(
      request,
    ): Promise<ProviderResult<ReplyPayload>> {
      const result = await sendReviewed("summary", request.text);
      if (result.status !== "ok") {
        return result;
      }
      return {
        status: "ok",
        value: { text: result.value, sourceLabel: "Local Claude Code" },
      };
    },

    async requestTabOrganization(
      request,
    ): Promise<ProviderResult<OrganizeReplyPayload>> {
      const built = buildOrganizeTabsNativePayload(request.tabs);
      if (!built.ok) {
        return { status: "error", message: built.error };
      }
      const result = await sendReviewed("organize", built.text);
      if (result.status !== "ok") {
        return result;
      }
      const allowedKeys = request.tabs.map((tab) => tab.key);
      const validated = parseAndValidateTabOrganizationReply(
        result.value,
        allowedKeys,
      );
      if (!validated.ok) {
        return { status: "error", message: validated.error };
      }
      return {
        status: "ok",
        value: {
          rawText: result.value,
          plan: validated.plan,
          sourceLabel: "Local Claude Code",
        },
      };
    },
  };

  return createGuardedReplyProvider(rawProvider);
}

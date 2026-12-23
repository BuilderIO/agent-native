import {
  buildOrganizeTabsNativePayload,
  parseAndValidateTabOrganizationReply,
  validateNativeTextPayload,
} from "../shared/privacy.ts";
import type {
  OrganizeTabInput,
  ValidatedTabOrganizationPlan,
} from "../shared/types.ts";

export interface ProviderCapabilities {
  readonly selection: boolean;
  readonly summary: boolean;
  readonly organize: boolean;
}

export interface ProviderStatus {
  readonly available: boolean;
  readonly connected: boolean;
  readonly label: string;
  readonly detail: string;
  readonly capabilities: ProviderCapabilities;
}

export type ProviderResult<T> =
  | { readonly status: "ok"; readonly value: T }
  | { readonly status: "unavailable"; readonly reason: string }
  | { readonly status: "declined"; readonly reason: string }
  | { readonly status: "error"; readonly message: string };

export interface ReviewedTextRequest {
  readonly kind: "selection" | "summary";
  readonly text: string;
  readonly userConfirmedAt: string;
}

export interface ReviewedOrganizeRequest {
  readonly kind: "organize";
  readonly tabs: readonly OrganizeTabInput[];
  readonly userConfirmedAt: string;
}

export interface ReplyPayload {
  readonly text: string;
  readonly sourceLabel: string;
}

export interface OrganizeReplyPayload {
  readonly rawText: string;
  readonly plan: ValidatedTabOrganizationPlan;
  readonly sourceLabel: string;
}

export interface ProviderRequestOptions {
  readonly signal?: AbortSignal;
}

/**
 * Injectable reply provider contract for Desktop or optional local Claude Code integration.
 * Default offline mode uses OFFLINE_REPLY_PROVIDER, which never fakes AI and never auto-sends.
 */
export interface ResearchReplyProvider {
  readonly id: string;
  readonly label: string;
  getStatus(): Promise<ProviderStatus>;
  connect?(): Promise<ProviderResult<ProviderStatus>>;
  disconnect?(): Promise<ProviderStatus>;
  requestSelectionReply(
    request: ReviewedTextRequest,
    options?: ProviderRequestOptions,
  ): Promise<ProviderResult<ReplyPayload>>;
  requestWorkspaceSummary(
    request: ReviewedTextRequest,
    options?: ProviderRequestOptions,
  ): Promise<ProviderResult<ReplyPayload>>;
  requestTabOrganization(
    request: ReviewedOrganizeRequest,
    options?: ProviderRequestOptions,
  ): Promise<ProviderResult<OrganizeReplyPayload>>;
}

export const OFFLINE_REPLY_PROVIDER: ResearchReplyProvider = {
  id: "offline",
  label: "Offline (Clipboard)",
  async getStatus(): Promise<ProviderStatus> {
    return {
      available: false,
      connected: false,
      label: "Offline (Clipboard)",
      detail:
        "Copy reviewed prompts to paste into Agent-Native Desktop, or connect local Claude Code.",
      capabilities: {
        selection: false,
        summary: false,
        organize: false,
      },
    };
  },
  async requestSelectionReply(): Promise<ProviderResult<ReplyPayload>> {
    return {
      status: "unavailable",
      reason:
        "Offline mode: use Copy for Desktop or connect local Claude Code.",
    };
  },
  async requestWorkspaceSummary(): Promise<ProviderResult<ReplyPayload>> {
    return {
      status: "unavailable",
      reason:
        "Offline mode: use Copy summary request or connect local Claude Code.",
    };
  },
  async requestTabOrganization(): Promise<
    ProviderResult<OrganizeReplyPayload>
  > {
    return {
      status: "unavailable",
      reason:
        "Offline mode: copy the tab titles prompt for Desktop and paste the JSON plan back.",
    };
  },
};

export const GLOBAL_PROVIDER_KEY =
  "__AGENT_NATIVE_BROWSER_RESEARCH_PROVIDER__" as const;

let registeredProvider: ResearchReplyProvider | null = null;

export function registerResearchReplyProvider(
  provider: ResearchReplyProvider | null,
): void {
  registeredProvider = provider;
}

export function resolveResearchReplyProvider(
  fallback: ResearchReplyProvider = OFFLINE_REPLY_PROVIDER,
): ResearchReplyProvider {
  if (registeredProvider) {
    return registeredProvider;
  }
  const globalRecord = globalThis as Record<string, unknown>;
  const candidate = globalRecord[GLOBAL_PROVIDER_KEY];
  if (isResearchReplyProvider(candidate)) {
    return candidate;
  }
  return fallback;
}

export function isResearchReplyProvider(
  value: unknown,
): value is ResearchReplyProvider {
  if (!value || typeof value !== "object") {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.label === "string" &&
    typeof obj.getStatus === "function" &&
    typeof obj.requestSelectionReply === "function" &&
    typeof obj.requestWorkspaceSummary === "function" &&
    typeof obj.requestTabOrganization === "function"
  );
}

/**
 * Wraps any ResearchReplyProvider to enforce explicit user confirmation,
 * the 8,000-character ceiling, strict `{ key, title }` tab payloads,
 * and subset-allowlist validation on tab organization responses.
 */
export function createGuardedReplyProvider(
  inner: ResearchReplyProvider,
): ResearchReplyProvider {
  return {
    id: inner.id,
    label: inner.label,
    getStatus: () => inner.getStatus(),
    ...(inner.connect ? { connect: inner.connect.bind(inner) } : {}),
    ...(inner.disconnect ? { disconnect: inner.disconnect.bind(inner) } : {}),

    async requestSelectionReply(request, options) {
      if (
        typeof request.userConfirmedAt !== "string" ||
        !request.userConfirmedAt.trim()
      ) {
        return {
          status: "declined",
          reason:
            "Explicit user review confirmation is required before sending.",
        };
      }
      const check = validateNativeTextPayload(request.text, "selection");
      if (!check.ok) {
        return { status: "error", message: check.error };
      }
      return inner.requestSelectionReply(
        {
          kind: "selection",
          text: request.text,
          userConfirmedAt: request.userConfirmedAt,
        },
        options,
      );
    },

    async requestWorkspaceSummary(request, options) {
      if (
        typeof request.userConfirmedAt !== "string" ||
        !request.userConfirmedAt.trim()
      ) {
        return {
          status: "declined",
          reason:
            "Explicit user opt-in confirmation is required before requesting a summary.",
        };
      }
      const check = validateNativeTextPayload(request.text, "summary");
      if (!check.ok) {
        return { status: "error", message: check.error };
      }
      return inner.requestWorkspaceSummary(
        {
          kind: "summary",
          text: request.text,
          userConfirmedAt: request.userConfirmedAt,
        },
        options,
      );
    },

    async requestTabOrganization(request, options) {
      if (
        typeof request.userConfirmedAt !== "string" ||
        !request.userConfirmedAt.trim()
      ) {
        return {
          status: "declined",
          reason:
            "Explicit user confirmation is required before sending chosen tab titles.",
        };
      }
      const minimal = request.tabs.map((tab) => ({
        key: tab.key,
        title: tab.title,
      }));
      const built = buildOrganizeTabsNativePayload(minimal);
      if (!built.ok) {
        return { status: "error", message: built.error };
      }
      const result = await inner.requestTabOrganization(
        {
          kind: "organize",
          tabs: minimal,
          userConfirmedAt: request.userConfirmedAt,
        },
        options,
      );
      if (result.status !== "ok") {
        return result;
      }
      // Re-verify subset allowlist defensively even if an injected provider built its own plan.
      const allowedKeys = minimal.map((tab) => tab.key);
      const validated = parseAndValidateTabOrganizationReply(
        result.value.rawText,
        allowedKeys,
      );
      if (!validated.ok) {
        return { status: "error", message: validated.error };
      }
      return {
        status: "ok",
        value: {
          rawText: result.value.rawText,
          plan: validated.plan,
          sourceLabel: result.value.sourceLabel || inner.label,
        },
      };
    },
  };
}

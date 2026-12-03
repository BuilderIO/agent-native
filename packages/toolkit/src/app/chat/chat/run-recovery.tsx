import { isCreditsLimitErrorCode } from "@agent-native/core/agent/engine/error-detail";
import {
  isProviderAuthenticationError,
  localizeKnownChatErrorText,
  NEW_CHAT_ACTION_HREF,
} from "@agent-native/core/client/agent-chat";
import { agentNativePath } from "@agent-native/core/client/api-path";
import {
  commercialSurfacesHidden,
  injectedAgentNativeAppId,
} from "@agent-native/core/client/app-config";
import { resendVerificationEmail as requestVerificationEmail } from "@agent-native/core/client/auth/resend-verification-email";
import { formatClientFailureReport } from "@agent-native/core/client/failure-report";
import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { trackOnboardingEvent } from "@agent-native/core/client/onboarding/use-onboarding";
import { SETTINGS_REDESIGN_FLAG } from "@agent-native/core/feature-flags/registry";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { withBuilderUtmTrackingParams } from "@agent-native/core/shared/builder-link-tracking";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { Button } from "@agent-native/toolkit/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/popover";
import { Spinner } from "@agent-native/toolkit/ui/spinner";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconLoader2,
  IconCheck,
  IconCopy,
  IconX,
  IconChevronDown,
  IconGitFork,
  IconGauge,
  IconSettings,
  IconArrowRight,
  IconAlertTriangle,
  IconPlayerPlay,
  IconRefresh,
  IconPlus,
  IconClipboardList,
  IconArrowUpRight,
} from "@tabler/icons-react";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { Link } from "react-router";

import { DeferredBuilderConnectPopover } from "../../settings/deferred-builder-connect-popover.js";
import { currentTemplateId } from "../../settings/shell/app-identity.js";
import { useBuilderConnectFlow } from "../../settings/useBuilderStatus.js";
import { BuilderReferralInviteRow } from "../BuilderReferralInviteRow.js";
import { SESSION_REPLAY_MASK_PROPS } from "../session-replay-privacy.js";

const builderSubscriptionUrl = withBuilderUtmTrackingParams(
  "https://builder.io/account/subscription?signupSource=agent-native",
  { content: "chat_credit_limit" },
);

function setupTelemetryAppName(): string {
  const appId = injectedAgentNativeAppId() ?? currentTemplateId();
  return appId && /^[a-z0-9][a-z0-9-]{0,63}$/.test(appId)
    ? appId.replace(/^agent-native-/, "") || "framework"
    : "framework";
}

type SetupTelemetryEventName =
  | "integration_setup_exposed"
  | "integration_method_clicked"
  | "integration_method_outcome";
type SetupTelemetryMethodId =
  | "setup_card"
  | "builder"
  | "custom_keys"
  | "environment_variable";
type SetupTelemetryAction = "view" | "click" | "connect";
type SetupTelemetryOutcome =
  | "exposed"
  | "started"
  | "connected"
  | "status_read_failed"
  | "connection_failed";

function trackSetupFunnelEvent(
  eventName: SetupTelemetryEventName,
  methodId: SetupTelemetryMethodId,
  action: SetupTelemetryAction,
  outcome: SetupTelemetryOutcome,
): void {
  // Runs in the card's mount effect and ahead of the setup links' navigation,
  // so a throw here would unmount the card or swallow the click.
  try {
    trackOnboardingEvent(eventName, {
      flow: "chat_setup",
      app_name: setupTelemetryAppName(),
      step_id: "connect_ai",
      method_id: methodId,
      action,
      outcome,
    });
  } catch (err) {
    console.warn(`[connect-ai-setup] ${eventName} tracking failed:`, err);
  }
}

type BuilderConnectTelemetryAttempt = {
  statusAvailableAfterStart: boolean;
  terminalErrorCleared: boolean;
};

export type LoopLimitInfo = { maxIterations?: number };

export type RunErrorInfo = {
  message: string;
  details?: string;
  errorCode?: string;
  runId?: string;
  turnId?: string;
  recoverable?: boolean;
};

interface AgentLoopSettingsResponse {
  maxIterations: number;
  defaultMaxIterations: number;
  minMaxIterations: number;
  maxMaxIterations: number;
  scope: "org" | "user" | "default";
  source: "org" | "user" | "env" | "default";
  canUpdate: boolean;
  orgName?: string | null;
  role?: string | null;
}

export function getLoopLimitMetadata(message: unknown): LoopLimitInfo | null {
  const meta = (message as { metadata?: unknown })?.metadata as
    | {
        custom?: { loopLimit?: LoopLimitInfo };
        loopLimit?: LoopLimitInfo;
      }
    | undefined;
  const loopLimit = meta?.custom?.loopLimit ?? meta?.loopLimit;
  if (!loopLimit || typeof loopLimit !== "object") return null;
  return {
    ...(typeof loopLimit.maxIterations === "number"
      ? { maxIterations: loopLimit.maxIterations }
      : {}),
  };
}

export function getRunErrorMetadata(message: unknown): RunErrorInfo | null {
  const meta = (message as { metadata?: unknown })?.metadata as
    | {
        custom?: { runError?: RunErrorInfo; runId?: unknown; turnId?: unknown };
        runError?: RunErrorInfo;
        runId?: unknown;
        turnId?: unknown;
      }
    | undefined;
  const runError = meta?.custom?.runError ?? meta?.runError;
  if (!runError || typeof runError !== "object") return null;
  const messageText =
    typeof runError.message === "string" ? runError.message : "";
  if (!messageText) return null;
  const runId =
    typeof runError.runId === "string"
      ? runError.runId
      : typeof meta?.custom?.runId === "string"
        ? meta.custom.runId
        : typeof meta?.runId === "string"
          ? meta.runId
          : undefined;
  const turnId =
    typeof runError.turnId === "string"
      ? runError.turnId
      : typeof meta?.custom?.turnId === "string"
        ? meta.custom.turnId
        : typeof meta?.turnId === "string"
          ? meta.turnId
          : undefined;
  return {
    message: messageText,
    ...(typeof runError.details === "string"
      ? { details: runError.details }
      : {}),
    ...(typeof runError.errorCode === "string"
      ? { errorCode: runError.errorCode }
      : {}),
    ...(runId ? { runId } : {}),
    ...(turnId ? { turnId } : {}),
    ...(runError.recoverable ? { recoverable: true } : {}),
  };
}

export function runErrorKey(info: RunErrorInfo): string {
  return `${info.runId ?? ""}:${info.errorCode ?? ""}:${info.message}`;
}

export function runErrorHeadline(
  info: RunErrorInfo,
  labels: {
    recoverable: string;
    terminal: string;
  } = {
    recoverable: "The agent stopped before finishing",
    terminal: "The agent run failed before it finished.",
  },
): string {
  return info.recoverable === true ? labels.recoverable : labels.terminal;
}

function isManuallyRetryableProviderError(errorCode?: string): boolean {
  const code = errorCode?.trim().toLowerCase();
  // Keep daily/account caps terminal; these codes represent transient rejections.
  return (
    code === "http_429" ||
    code === "http_529" ||
    code === "provider_rate_limited" ||
    code === "provider_transient_rejection"
  );
}

export function getRequestModeMetadata(
  message: unknown,
): "act" | "plan" | null {
  const meta = (message as { metadata?: unknown })?.metadata as
    | {
        custom?: { requestMode?: unknown };
        requestMode?: unknown;
      }
    | undefined;
  const requestMode = meta?.custom?.requestMode ?? meta?.requestMode;
  return requestMode === "act" || requestMode === "plan" ? requestMode : null;
}

export const IMPLEMENT_PLAN_PROMPT = "Implement the plan.";

/**
 * The mode a reply was written in: its own, else that of the message it
 * answers, since a streamed or reloaded reply carries no request metadata.
 */
export function getReplyRequestMode<T extends { role: string }>(
  messages: readonly T[],
  reply: T | undefined,
): "act" | "plan" | null {
  const own = getRequestModeMetadata(reply);
  if (own || !reply) return own;
  const request = messages
    .slice(0, Math.max(0, messages.indexOf(reply)))
    .findLast((message) => message.role === "user");
  return request ? getRequestModeMetadata(request) : null;
}

export function isBuilderReconnectRunError(info: RunErrorInfo): boolean {
  const code = (info.errorCode ?? "").toLowerCase();
  const message = info.message.toLowerCase();
  const isAuthCode =
    code === "authentication_error" ||
    code === "unauthorized" ||
    code === "http_401" ||
    code === "http_403";
  return (
    code === "builder_auth_error" ||
    message.includes("builder authentication failed") ||
    (isAuthCode &&
      (message.includes("invalid token") ||
        message.includes("personal access token")))
  );
}

function isProviderQueryRunError(info: RunErrorInfo): boolean {
  const text = [info.errorCode, info.message, info.details]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
  return (
    text.includes("bigquery") ||
    text.includes("sql") ||
    text.includes("query") ||
    text.includes("schema") ||
    text.includes("syntax") ||
    text.includes("unknown column") ||
    text.includes("unknown table") ||
    text.includes("type mismatch")
  );
}

function isConnectionRecoveryRunError(info: RunErrorInfo): boolean {
  const code = (info.errorCode ?? "").toLowerCase();
  const message = info.message.toLowerCase();
  return (
    code === "connection_error" ||
    message.includes("connection kept failing") ||
    message.includes("automatic recovery attempts")
  );
}

export function isMissingLlmProviderRunError(info: RunErrorInfo): boolean {
  const code = (info.errorCode ?? "").toLowerCase();
  const text = [info.message, info.details].filter(Boolean).join("\n");
  const hasCredentialSetupText =
    /no llm provider(?: key)? (?:is connected|was found)|missing credentials|missing api key|missing_api_key|(?:api[_ -]?key|auth[_ -]?token)\s*(?:(?:is|was)\s+)?(?:not\s+(?:set|configured|available|present|provided|found)|missing|unavailable|empty|unset|unconfigured)/i.test(
      text,
    );
  // The code decides; the text is any message, including one read back from
  // the run's record ("The agent run failed.").
  return (
    code === "missing_credentials" ||
    code === "missing_api_key" ||
    hasCredentialSetupText
  );
}

function isDesktopChatRelayRunError(info: RunErrorInfo): boolean {
  return [info.message, info.details].some(
    (value): value is string =>
      typeof value === "string" && /desktop app chat relay failed/i.test(value),
  );
}

export function BuilderConnectCta({
  variant = "primary",
  onConnected,
  reconnect = false,
  secondaryAction,
}: {
  variant?: "primary" | "compact";
  onConnected?: (() => void) | undefined;
  reconnect?: boolean;
  /** Compact only: wraps with the Builder button so errors span both. */
  secondaryAction?: ReactNode;
}) {
  const t = useT();
  const connectAttemptRef = useRef<BuilderConnectTelemetryAttempt | null>(null);
  const handleConnected = useCallback(async () => {
    try {
      await onConnected?.();
    } finally {
      if (!connectAttemptRef.current) return;
      connectAttemptRef.current = null;
      trackSetupFunnelEvent(
        "integration_method_outcome",
        "builder",
        "connect",
        "connected",
      );
    }
  }, [onConnected]);
  const flow = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "assistant_chat_builder_cta",
    onConnected: handleConnected,
  });
  const { configured, orgName, connecting } = flow;
  const needsReconnect =
    reconnect ||
    Boolean(flow.authError) ||
    (!configured &&
      Boolean(
        flow.grants?.org?.needsReconnect ||
        flow.grants?.personal?.needsReconnect,
      ));
  const [connectAttempted, setConnectAttempted] = useState(false);
  // A failed status read changes nothing here: the card only shows while AI
  // is missing, and connecting re-reads status. Its retry lives in Settings.
  // A newer status read still must not hide the connect failure before it.
  const error =
    flow.errorKind === "status-read" ? flow.terminalError : flow.error;
  useEffect(() => {
    const attempt = connectAttemptRef.current;
    if (!attempt) return;
    if (!flow.statusUnavailable) attempt.statusAvailableAfterStart = true;
    if (!flow.terminalError) attempt.terminalErrorCleared = true;

    const outcome =
      flow.statusUnavailable &&
      flow.errorKind === "status-read" &&
      attempt.statusAvailableAfterStart
        ? "status_read_failed"
        : flow.terminalError && attempt.terminalErrorCleared
          ? "connection_failed"
          : null;
    if (!outcome) return;
    connectAttemptRef.current = null;
    trackSetupFunnelEvent(
      "integration_method_outcome",
      "builder",
      "connect",
      outcome,
    );
  }, [flow.errorKind, flow.statusUnavailable, flow.terminalError]);

  const startBuilderConnect = useCallback(
    (provisionAccount: boolean) => {
      setConnectAttempted(true);
      connectAttemptRef.current = {
        statusAvailableAfterStart: !flow.statusUnavailable,
        terminalErrorCleared: !flow.terminalError,
      };
      flow.start({ provisionAccount });
    },
    [flow.start, flow.statusUnavailable, flow.terminalError],
  );

  if (variant === "compact") {
    const showConnected = configured && !needsReconnect;
    const connectedLabel = orgName
      ? t("agentChat.setup.connectedTo", { organization: orgName })
      : t("agentChat.setup.connected");

    return (
      <div className="flex min-w-0 max-w-full flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {showConnected ? (
            <span
              data-agent-builder-setup-slot="builder-button"
              title={connectedLabel}
              className="inline-flex h-6 min-w-0 max-w-full items-center gap-1 whitespace-nowrap rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground"
            >
              <IconCheck
                aria-hidden="true"
                className="size-3 shrink-0 text-[hsl(var(--agent-kit-positive))]"
              />
              <span className="truncate">{connectedLabel}</span>
            </span>
          ) : (
            <DeferredBuilderConnectPopover
              flow={flow}
              onConnect={startBuilderConnect}
              cancelSize="xs"
            >
              <Button
                type="button"
                size="xs"
                disabled={connecting}
                onClick={(event) => {
                  trackSetupFunnelEvent(
                    "integration_method_clicked",
                    "builder",
                    "click",
                    "started",
                  );
                  if (needsReconnect) {
                    event.preventDefault();
                    startBuilderConnect(false);
                  }
                }}
                data-agent-builder-setup-slot="builder-button"
                className="shrink-0"
                aria-busy={connecting}
              >
                {connecting ? (
                  <>
                    <Spinner className="size-3" aria-hidden="true" />
                    {t("agentChat.common.waiting")}
                  </>
                ) : needsReconnect ? (
                  t("agentChat.setup.reconnectBuilder")
                ) : (
                  t("agentChat.setup.connectBuilder")
                )}
              </Button>
            </DeferredBuilderConnectPopover>
          )}
          {needsReconnect ? null : secondaryAction}
        </div>
        {/* Inline-size containment keeps a long error from widening the
            buttons; it wraps to their width instead. */}
        {error && !showConnected && (!needsReconnect || connectAttempted) && (
          <p
            {...SESSION_REPLAY_MASK_PROPS}
            className="contain-inline-size text-[10px] leading-snug text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  const containerClass =
    "flex items-center gap-3 rounded-md border border-border px-3 py-3";

  if (configured) {
    return (
      <div className={containerClass}>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-foreground">Builder.io</div>
          {orgName ? (
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {t("agentChat.setup.connectedOrganization", {
                organization: orgName,
              })}
            </p>
          ) : null}
        </div>
        <span className="ms-auto inline-flex items-center gap-1 shrink-0 rounded-md bg-[hsl(var(--agent-kit-positive)/0.1)] px-2 py-0.5 text-[10px] font-medium text-[hsl(var(--agent-kit-positive))]">
          <IconCheck size={10} />
          {t("agentChat.setup.connected")}
        </span>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-foreground">
          {t("agentChat.setup.connectBuilder")}
        </div>
        <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[220px]">
          {t("agentChat.setup.freeCredits")}
        </p>
        {error && (
          <p
            {...SESSION_REPLAY_MASK_PROPS}
            className="mt-1 text-[10px] text-destructive"
          >
            {error}
          </p>
        )}
      </div>
      <DeferredBuilderConnectPopover
        flow={flow}
        onConnect={startBuilderConnect}
      >
        <button
          type="button"
          disabled={connecting}
          onClick={() =>
            trackSetupFunnelEvent(
              "integration_method_clicked",
              "builder",
              "click",
              "started",
            )
          }
          className="ms-auto inline-flex items-center gap-1 shrink-0 rounded-md bg-foreground px-3 py-1.5 text-[11px] font-medium no-underline text-background hover:opacity-90 disabled:opacity-60 disabled:cursor-wait"
          aria-busy={connecting}
        >
          {connecting ? (
            <>
              <IconLoader2 size={10} className="animate-spin" />
              {t("agentChat.common.waiting")}
            </>
          ) : (
            t("agentChat.common.connect")
          )}
        </button>
      </DeferredBuilderConnectPopover>
    </div>
  );
}

export type BuilderSetupCardLayout = "default" | "sidebar";

export function BuilderSetupContent({
  onConnected,
  onRetry,
  retryDisabled = false,
  statusUnavailable = false,
  layout = "default",
}: {
  onConnected?: () => void;
  onRetry?: () => void;
  retryDisabled?: boolean;
  /** Setup was last confirmed missing, but the status can't be read now. */
  statusUnavailable?: boolean;
  layout?: BuilderSetupCardLayout;
}) {
  const t = useT();
  const sidebarLayout = layout === "sidebar";
  // Model providers moved to Agent › Model in the redesigned Settings.
  const redesign = useFeatureFlagState(SETTINGS_REDESIGN_FLAG.key);
  const settingsRoute = buildSettingsRoute(redesign.enabled ? "model" : "keys");
  const trackCustomKeysClick = () =>
    trackSetupFunnelEvent(
      "integration_method_clicked",
      "custom_keys",
      "click",
      "started",
    );
  const trackEnvironmentVariableClick = () =>
    trackSetupFunnelEvent(
      "integration_method_clicked",
      "environment_variable",
      "click",
      "started",
    );
  const customKeysVariant = sidebarLayout ? "ghost" : "outline";
  // The attached card's panel is tinted, so an outline fill would show as a
  // separate chip on it.
  const customKeysClassName = cn(
    "shrink-0",
    !sidebarLayout && "bg-transparent dark:bg-transparent",
  );

  const settingsLink = (
    <Button
      asChild
      size="xs"
      variant={customKeysVariant}
      data-agent-builder-setup-slot="key-button"
      className={customKeysClassName}
    >
      <Link
        to={settingsRoute}
        state={{ providerSetupTrackingFlow: "chat_setup" }}
        onClick={trackCustomKeysClick}
      >
        {t("agentPanel.addOwnKeys", {
          defaultValue: "Custom keys",
        })}
      </Link>
    </Button>
  );

  const customKeysAction = import.meta.env.DEV ? (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant={customKeysVariant}
          data-agent-builder-setup-slot="key-button"
          className={customKeysClassName}
        >
          {t("agentPanel.addOwnKeys", {
            defaultValue: "Custom keys",
          })}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2">
        <div className="flex flex-col gap-1">
          <Link
            to={settingsRoute}
            state={{ providerSetupTrackingFlow: "chat_setup" }}
            onClick={trackCustomKeysClick}
            className="flex flex-col gap-0.5 rounded-sm px-2.5 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-xs font-medium text-foreground">
              {t("agentChat.setup.addKeyInSettings", {
                defaultValue: "Add a key in Settings",
              })}
            </span>
            <span className="text-[11px] leading-4 text-muted-foreground">
              {t("agentChat.setup.addKeyInSettingsDescription", {
                defaultValue: "For your account or organization.",
              })}
            </span>
          </Link>
          <a
            href="https://www.agent-native.com/docs/environment-variables#llm-provider-keys"
            target="_blank"
            rel="noreferrer"
            onClick={trackEnvironmentVariableClick}
            className="flex flex-col gap-0.5 rounded-sm px-2.5 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-xs font-medium text-foreground">
              {t("agentChat.setup.setEnvironmentVariable", {
                defaultValue: "Set an environment variable",
              })}
            </span>
            <span className="text-[11px] leading-4 text-muted-foreground">
              {t("agentChat.setup.setEnvironmentVariableDescription", {
                defaultValue: "One provider key for everyone in this app.",
              })}
            </span>
          </a>
        </div>
      </PopoverContent>
    </Popover>
  ) : (
    settingsLink
  );

  // The buttons name both choices, so the card carries no description.
  return (
    <div
      className={cn(
        "agent-builder-setup-content",
        sidebarLayout && "agent-builder-setup-card--sidebar",
      )}
    >
      {/* Top-aligned so a connect error under the buttons leaves the title
          on the first line. */}
      <div className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1.5">
        <div className="agent-builder-setup-card__copy me-auto flex min-h-6 min-w-0 items-center gap-1">
          {statusUnavailable ? (
            <h3 className="truncate text-[13px] font-medium text-foreground">
              <span role="status">
                {t("agentChat.setup.providerStatusUnavailable")}
              </span>
            </h3>
          ) : (
            <h3 className="truncate text-[13px] font-medium text-foreground">
              {t("agentPanel.connectAi", { defaultValue: "Connect AI" })}
            </h3>
          )}
          {onRetry ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onRetry}
              disabled={retryDisabled}
              aria-label={t("agentChat.common.retry")}
              title={t("agentChat.common.retry")}
              className="text-muted-foreground disabled:cursor-wait"
            >
              <IconRefresh aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        <div
          data-agent-builder-setup-slot="actions"
          className="flex min-w-0 max-w-full flex-row items-start gap-1"
        >
          <BuilderConnectCta
            variant="compact"
            onConnected={onConnected}
            secondaryAction={customKeysAction}
          />
        </div>
      </div>
    </div>
  );
}

export function BuilderSetupCard({
  onConnected,
  onDismiss,
  onRetry,
  bouncePulse,
  attached = false,
  fullWidth,
  statusUnavailable = false,
  retryRepeatable = false,
  layout = "default",
}: {
  onConnected?: () => void;
  onDismiss?: () => void;
  onRetry?: () => void;
  /** Setup was last confirmed missing, but the status can't be read now. */
  statusUnavailable?: boolean;
  /** Keeps Retry usable after each attempt without changing the label. */
  retryRepeatable?: boolean;
  bouncePulse?: number;
  attached?: boolean;
  fullWidth?: boolean;
  layout?: BuilderSetupCardLayout;
}) {
  const sidebarLayout = layout === "sidebar";
  const t = useT();
  const retryRequestedRef = useRef(false);
  const [retryRequested, setRetryRequested] = useState(false);
  const exposureTrackedRef = useRef(false);

  useEffect(() => {
    if (exposureTrackedRef.current) return;
    exposureTrackedRef.current = true;
    trackSetupFunnelEvent(
      "integration_setup_exposed",
      "setup_card",
      "view",
      "exposed",
    );
  }, []);

  const repeatableRetry = statusUnavailable || retryRepeatable;
  const handleRetry = useCallback(() => {
    if (!onRetry || retryRequestedRef.current) return;
    // An unreadable status can need several tries; a missing one rechecks once.
    if (!repeatableRetry) {
      retryRequestedRef.current = true;
      setRetryRequested(true);
    }
    onRetry();
  }, [onRetry, repeatableRetry]);

  // A one-shot recheck spent while setup was missing must not carry into an
  // unreadable status, where each unanswered probe needs another manual try.
  useEffect(() => {
    if (!repeatableRetry) return;
    retryRequestedRef.current = false;
    setRetryRequested(false);
  }, [repeatableRetry]);

  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!bouncePulse) return;
    const el = cardRef.current;
    if (!el) return;
    el.classList.remove("animate-bounce-once");
    void el.offsetWidth;
    el.classList.add("animate-bounce-once");
  }, [bouncePulse]);

  return (
    <div
      ref={cardRef}
      className={cn(
        "agent-builder-setup-card",
        sidebarLayout && "agent-builder-setup-card--sidebar",
        attached && "agent-builder-setup-card--attached",
        attached
          ? "p-3"
          : fullWidth
            ? "w-full p-3"
            : sidebarLayout
              ? "mx-auto w-full max-w-[42rem] p-3"
              : "mx-auto w-full max-w-[42rem] p-3 sm:w-fit",
      )}
    >
      <div
        className={cn(
          "agent-builder-setup-card__panel rounded-lg border border-border/80 bg-background/80 shadow-sm backdrop-blur",
          sidebarLayout ? "p-2.5" : "p-3",
        )}
      >
        {onDismiss ? (
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <BuilderSetupContent
                onConnected={onConnected}
                onRetry={onRetry ? handleRetry : undefined}
                retryDisabled={retryRequested}
                statusUnavailable={statusUnavailable}
                layout={layout}
              />
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t("agentChat.common.dismiss")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <IconX size={14} />
            </button>
          </div>
        ) : (
          <BuilderSetupContent
            onConnected={onConnected}
            onRetry={onRetry ? handleRetry : undefined}
            retryDisabled={retryRequested}
            statusUnavailable={statusUnavailable}
            layout={layout}
          />
        )}
      </div>
    </div>
  );
}

export function RunErrorRecoveryCard({
  info,
  verificationEmail,
  verificationCallbackURL,
  onContinue,
  onRetry,
  onRetryWithoutAttachments,
  onRetryWithoutAttachment,
  retryHasUnavailableAttachment = false,
  onFork,
  onDismiss,
  onProviderConnected,
  continueError,
}: {
  info: RunErrorInfo;
  verificationEmail?: string | null;
  verificationCallbackURL?: string;
  /** Absent when the stopped run can no longer be continued. */
  onContinue?: () => void;
  continueError?: string | null;
  onRetry: () => void;
  /** Resends the rejected request without its attachments. */
  onRetryWithoutAttachments?: () => void;
  onRetryWithoutAttachment?: () => void;
  retryHasUnavailableAttachment?: boolean;
  onFork?: () => void | boolean | Promise<void | boolean>;
  onDismiss: () => void;
  onProviderConnected?: () => void;
}) {
  const t = useT();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const formattedMessage = localizeKnownChatErrorText(info.message, t);
  const newChatLink = /\n\n\[([^\]]+)\]\(agent-native:new-chat\)$/.exec(
    formattedMessage,
  );
  const message = newChatLink
    ? formattedMessage.slice(0, newChatLink.index)
    : formattedMessage;
  const details =
    info.details?.trim() === message.replace(/^Error: /, "").trim()
      ? undefined
      : info.details;
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const [forking, setForking] = useState(false);
  const [forkError, setForkError] = useState<string | null>(null);
  const [verificationEmailStatus, setVerificationEmailStatus] = useState<
    "idle" | "sending" | "sent" | "failed"
  >("idle");
  const retryRequestedRef = useRef(false);
  const builderReconnect = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "assistant_chat_reconnect_error",
  });
  // Retrying or continuing sends the rejected attachment again.
  const attachmentRejected = info.errorCode === "invalid_attachment";
  const canRecover = info.recoverable === true && !attachmentRejected;
  const manuallyRetryableProviderError = isManuallyRetryableProviderError(
    info.errorCode,
  );
  const retryWithoutAttachments =
    onRetryWithoutAttachments ?? onRetryWithoutAttachment;
  const canRetryWithoutAttachments =
    attachmentRejected && retryWithoutAttachments;
  const isBuilderCreditsLimit = isCreditsLimitErrorCode(info.errorCode);
  const shouldShowBuilderReconnect = isBuilderReconnectRunError(info);
  const isProviderAuthError = isProviderAuthenticationError(
    [info.message, info.details].filter(Boolean).join("\n"),
    info.errorCode,
  );
  const shouldShowProviderSetup =
    isMissingLlmProviderRunError(info) ||
    isDesktopChatRelayRunError(info) ||
    (isProviderAuthError && !shouldShowBuilderReconnect);
  const isUnblockableExternally =
    info.errorCode === "email_verification_required";
  const requestVerification = useCallback(async () => {
    if (
      !verificationEmail ||
      verificationEmailStatus === "sending" ||
      verificationEmailStatus === "sent"
    ) {
      return;
    }
    setVerificationEmailStatus("sending");
    try {
      await requestVerificationEmail(
        verificationEmail,
        verificationCallbackURL ??
          `${window.location.origin}${window.location.pathname}`,
      );
      setVerificationEmailStatus("sent");
    } catch {
      setVerificationEmailStatus("failed");
    }
  }, [verificationCallbackURL, verificationEmail, verificationEmailStatus]);
  // Rejected provider keys keep their setup path below — update/connect the
  // credential and the setup callback re-runs the turn. They ALSO get a retry
  // now, which the old comment here ruled out because "retry replays the same
  // rejected credential and turns a permanent auth failure into a loop". That
  // is no longer true: a 401 fingerprints the credential and skips it for a
  // backing-off window (`recordProviderCredentialAuthFailure`), so the next
  // attempt reaches for a different one, or fails closed as missing
  // credentials. Without this the common case — a rejected workspace or
  // deployment credential the reader cannot see, let alone edit — rendered a
  // "Connected ✓" panel with no action at all.
  const canRetry =
    canRecover ||
    isUnblockableExternally ||
    isProviderAuthError ||
    manuallyRetryableProviderError;
  const builderReconnectResolved =
    shouldShowBuilderReconnect &&
    builderReconnect.hasFetchedStatus &&
    builderReconnect.configured;
  const isQueryError = isProviderQueryRunError(info);
  const isConnectionRecoveryError = isConnectionRecoveryRunError(info);
  const copyLabel =
    info.runId || info.errorCode || info.details
      ? t("agentChat.recovery.copyDebug")
      : t("agentChat.common.copy");
  const copyDetails = useCallback(() => {
    // The packet names app, thread link, run, code, time and build, so a pasted
    // report opens the failing run without asking the reporter for anything.
    const text = [
      formatClientFailureReport({
        message: info.message,
        ...(info.errorCode ? { errorCode: info.errorCode } : {}),
        ...(info.runId ? { runId: info.runId } : {}),
      }),
      info.details ? `Details:\n${info.details}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    void writeClipboardText(text)
      .then((ok) => {
        setCopyState(ok ? "copied" : "failed");
        setTimeout(() => setCopyState("idle"), 1600);
      })
      .catch(() => {
        setCopyState("failed");
        setTimeout(() => setCopyState("idle"), 1600);
      });
  }, [info]);
  const startNewChat = useCallback(() => {
    window.dispatchEvent(new CustomEvent("agent-chat:new-chat"));
    onDismiss();
  }, [onDismiss]);

  const handleProviderConnected = useCallback(() => {
    onProviderConnected?.();
    if (retryHasUnavailableAttachment) return;
    onRetry();
    onDismiss();
  }, [onDismiss, onProviderConnected, onRetry, retryHasUnavailableAttachment]);

  const handleMissingProviderConnected = useCallback(() => {
    onProviderConnected?.();
  }, [onProviderConnected]);
  const handleMissingProviderRetry = useCallback(() => {
    if (retryRequestedRef.current || retryHasUnavailableAttachment) return;
    retryRequestedRef.current = true;
    onRetry();
  }, [onRetry, retryHasUnavailableAttachment]);

  const handleFork = useCallback(async () => {
    if (!onFork || forking) return;
    setForking(true);
    setForkError(null);
    try {
      const result = await onFork();
      if (result === false) {
        setForkError(t("agentChat.recovery.forkFailed"));
      }
    } catch {
      setForkError(t("agentChat.recovery.forkFailed"));
    } finally {
      setForking(false);
    }
  }, [forking, onFork, t]);

  useEffect(() => {
    if (builderReconnectResolved) {
      onDismiss();
    }
  }, [builderReconnectResolved, onDismiss]);

  useEffect(() => {
    if (verificationEmailStatus !== "sent") return;
    const timeout = window.setTimeout(
      () => setVerificationEmailStatus("idle"),
      60_000,
    );
    return () => window.clearTimeout(timeout);
  }, [verificationEmailStatus]);

  if (shouldShowProviderSetup) {
    return (
      <div className="w-full">
        <BuilderSetupCard
          fullWidth
          layout="sidebar"
          onConnected={
            isProviderAuthError
              ? handleProviderConnected
              : handleMissingProviderConnected
          }
          onRetry={
            retryHasUnavailableAttachment
              ? undefined
              : handleMissingProviderRetry
          }
        />
        {retryHasUnavailableAttachment && (
          <p className="mx-auto mt-1 w-full max-w-[42rem] px-3 text-xs leading-relaxed text-muted-foreground">
            {t("agentChat.recovery.retryAttachmentUnavailable")}
          </p>
        )}
        {/*
          Deliberately not gated on `providerConnected`. That gate assumed
          connecting here is the only route out, which is false for the reader
          this card now most often reaches: a rejected workspace or deployment
          credential is skipped for a backing-off window, so the next run can
          report missing credentials while the actual fix is someone else
          repairing the shared credential, or simply the window expiring.
          Withholding retry until they connect a provider they may have no
          permission to add left an already-connected panel with no action —
          the same dead end the rejected-credential card was just changed to
          stop producing, one step later. `handleMissingProviderRetry` fires at
          most once per card, so offering it cannot loop.
        */}
      </div>
    );
  }

  if (isBuilderCreditsLimit && commercialSurfacesHidden()) {
    return (
      <div className="@container relative min-w-0 rounded-lg border border-border bg-card p-3 pe-11 text-sm">
        <div className="flex min-w-0 flex-col gap-3 @md:flex-row @md:items-center">
          <p className="w-full min-w-0 font-medium text-foreground @md:flex-1 @md:w-auto">
            {t("agentChat.error.failed")}
          </p>
          {canRecover ? (
            <div className="flex w-full items-center @md:w-auto">
              <Button size="sm" onClick={() => onRetry()}>
                {t("agentChat.common.retry")}
              </Button>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("agentChat.common.dismiss")}
          className="absolute end-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <IconX size={14} />
        </button>
      </div>
    );
  }

  if (isBuilderCreditsLimit) {
    return (
      <div className="@container relative min-w-0 rounded-lg border border-border bg-card p-3 pe-11 text-sm">
        <div className="flex min-w-0 flex-col gap-3 @md:flex-row @md:items-center">
          <p className="w-full min-w-0 font-medium text-foreground @md:flex-1 @md:w-auto">
            {t("agentChat.errorMessages.creditsLimitReached", {
              defaultValue: "You've reached your AI credits limit.",
            })}
          </p>
          <div className="flex w-full items-center @md:w-auto">
            <Button asChild size="sm">
              <a href={builderSubscriptionUrl} target="_blank" rel="noreferrer">
                {t("agentChat.errorMessages.addCreditsInBuilder", {
                  defaultValue: "Add credits in Builder",
                })}
                <IconArrowUpRight />
              </a>
            </Button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("agentChat.common.dismiss")}
          className="absolute end-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <IconX size={14} />
        </button>
        <BuilderReferralInviteRow className="mt-3 border-t border-border/70 pt-3" />
      </div>
    );
  }

  return (
    <div className="min-w-0 rounded-lg border border-[hsl(var(--agent-kit-warning)/0.4)] bg-[hsl(var(--agent-kit-warning)/0.1)] p-3 text-sm">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[hsl(var(--agent-kit-warning)/0.1)] text-[hsl(var(--agent-kit-warning))]">
          <IconAlertTriangle size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <div role="status" className="font-medium text-foreground">
            {runErrorHeadline(info, {
              recoverable: t("agentChat.error.stopped"),
              terminal: t("agentChat.error.failed"),
            })}
          </div>
          <p
            {...SESSION_REPLAY_MASK_PROPS}
            className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground"
          >
            {message}
          </p>
          {newChatLink && (
            <a
              href={NEW_CHAT_ACTION_HREF}
              onClick={(event) => {
                event.preventDefault();
                startNewChat();
              }}
              className="mt-2 inline-block text-xs font-medium text-foreground underline"
            >
              {newChatLink[1]}
            </a>
          )}
          {shouldShowBuilderReconnect && !builderReconnectResolved && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t("agentChat.recovery.credentialRejected")}
            </p>
          )}
          {isConnectionRecoveryError && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t("agentChat.recovery.newChatHint")}
            </p>
          )}
          {retryHasUnavailableAttachment && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t("agentChat.recovery.retryAttachmentUnavailable")}
            </p>
          )}
          {isUnblockableExternally && verificationEmail && (
            <div className="mt-3">
              <Button
                size="sm"
                variant="outline"
                disabled={
                  verificationEmailStatus === "sending" ||
                  verificationEmailStatus === "sent"
                }
                onClick={() => void requestVerification()}
              >
                {verificationEmailStatus === "sending" && (
                  <IconLoader2 size={14} className="animate-spin" />
                )}
                {t(
                  verificationEmailStatus === "sending"
                    ? "agentChat.recovery.sendingVerificationEmail"
                    : "agentChat.recovery.resendVerificationEmail",
                )}
              </Button>
              {verificationEmailStatus === "sent" && (
                <p role="status" className="mt-2 text-xs text-muted-foreground">
                  {t("agentChat.recovery.verificationEmailRequested")}
                </p>
              )}
              {verificationEmailStatus === "failed" && (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {t("agentChat.recovery.verificationEmailFailed")}
                </p>
              )}
            </div>
          )}
          {(info.runId || info.errorCode || details) && (
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              <IconChevronDown
                size={12}
                className={cn(
                  "transition-transform",
                  detailsOpen && "rotate-180",
                )}
              />
              {t("agentChat.common.details")}
            </button>
          )}
          {detailsOpen && (
            <div className="mt-2 rounded-md border border-border/60 bg-background/70 p-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
              {info.runId && <div>run: {info.runId}</div>}
              {info.errorCode && <div>code: {info.errorCode}</div>}
              {details && (
                <pre
                  {...SESSION_REPLAY_MASK_PROPS}
                  className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words font-mono"
                >
                  {details}
                </pre>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("agentChat.common.dismiss")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background/80 hover:text-foreground"
        >
          <IconX size={14} />
        </button>
      </div>
      <div className="mt-3 flex min-w-0 items-center gap-2">
        {shouldShowBuilderReconnect && !builderReconnectResolved && (
          <DeferredBuilderConnectPopover flow={builderReconnect}>
            <button
              type="button"
              disabled={builderReconnect.connecting}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
            >
              {builderReconnect.connecting ? (
                <IconLoader2 size={13} className="animate-spin" />
              ) : null}
              {builderReconnect.connecting
                ? t("agentChat.recovery.connectingBuilder")
                : t("agentChat.recovery.reconnectBuilder")}
            </button>
          </DeferredBuilderConnectPopover>
        )}
        {canRecover && onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-medium text-background hover:opacity-90"
          >
            <IconPlayerPlay size={13} />
            <span className="truncate">{t("agentChat.common.continue")}</span>
          </button>
        )}
        {canRetryWithoutAttachments && (
          <button
            type="button"
            onClick={retryWithoutAttachments}
            className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-medium text-background hover:opacity-90"
          >
            <IconRefresh size={13} />
            <span className="truncate">
              {t("agentChat.recovery.retryWithoutAttachment")}
            </span>
          </button>
        )}
        <div className="flex shrink-0 items-center gap-0.5">
          {canRetry && !retryHasUnavailableAttachment && (
            <button
              type="button"
              onClick={onRetry}
              title={
                isQueryError
                  ? t("agentChat.recovery.diagnoseRetry")
                  : t("agentChat.common.retry")
              }
              aria-label={
                isQueryError
                  ? t("agentChat.recovery.diagnoseRetry")
                  : t("agentChat.common.retry")
              }
              className={cn(
                "inline-flex h-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground",
                manuallyRetryableProviderError ? "gap-1.5 px-2" : "w-7",
              )}
            >
              <IconRefresh size={14} />
              {manuallyRetryableProviderError && (
                <span className="text-[11px] font-medium">
                  {t("agentChat.common.retry")}
                </span>
              )}
            </button>
          )}
          {canRecover && isConnectionRecoveryError && (
            <button
              type="button"
              onClick={startNewChat}
              title={t("agentChat.tabs.newChat")}
              aria-label={t("agentChat.tabs.newChat")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <IconPlus size={14} />
            </button>
          )}
          {canRecover && onFork && !isConnectionRecoveryError && (
            <button
              type="button"
              onClick={handleFork}
              disabled={forking}
              title={t("agentChat.recovery.forkDescription")}
              aria-label={t("agentChat.recovery.forkDescription")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:cursor-wait disabled:opacity-70"
            >
              {forking ? (
                <IconLoader2 size={14} className="animate-spin" />
              ) : (
                <IconGitFork size={14} />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={copyDetails}
            title={
              copyState === "copied"
                ? t("agentChat.common.copied")
                : copyState === "failed"
                  ? t("agentChat.recovery.copyFailed")
                  : copyLabel
            }
            aria-label={
              copyState === "copied"
                ? t("agentChat.common.copied")
                : copyState === "failed"
                  ? t("agentChat.recovery.copyFailed")
                  : copyLabel
            }
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {copyState === "copied" ? (
              <IconCheck size={14} />
            ) : copyState === "failed" ? (
              <IconX size={14} />
            ) : (
              <IconCopy size={14} />
            )}
            <span className="sr-only" aria-live="polite">
              {copyState === "copied"
                ? t("agentChat.common.copied")
                : copyState === "failed"
                  ? t("agentChat.recovery.copyFailed")
                  : copyLabel}
            </span>
          </button>
        </div>
      </div>
      {shouldShowBuilderReconnect && builderReconnect.error && (
        <p
          {...SESSION_REPLAY_MASK_PROPS}
          className="mt-2 text-xs leading-relaxed text-destructive"
        >
          {builderReconnect.error}
        </p>
      )}
      {forkError && (
        <p
          {...SESSION_REPLAY_MASK_PROPS}
          className="mt-2 text-xs leading-relaxed text-destructive"
        >
          {forkError}
        </p>
      )}
      {continueError && (
        <p
          role="alert"
          className="mt-2 text-xs leading-relaxed text-foreground"
        >
          {continueError}
        </p>
      )}
    </div>
  );
}

export function LoopLimitContinueCard({
  info,
  onContinue,
}: {
  info: LoopLimitInfo;
  onContinue: () => void;
}) {
  const t = useT();
  const formatters = useFormatters();
  const formatNumber = formatters.formatNumber.bind(formatters);
  const [settings, setSettings] = useState<AgentLoopSettingsResponse | null>(
    null,
  );
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    fetch(agentNativePath("/_agent-native/agent-loop-settings"))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AgentLoopSettingsResponse | null) => {
        if (cancelled || !data) return;
        setSettings(data);
        setValue(String(data.maxIterations));
      })
      .catch(() => {
        if (!cancelled) setValue(String(info.maxIterations ?? ""));
      });
    return () => {
      cancelled = true;
    };
  }, [info.maxIterations]);

  useEffect(() => load(), [load]);

  const currentLimit = settings?.maxIterations ?? info.maxIterations;
  const numericValue = Number(value);
  const hasPendingChange =
    !!settings &&
    settings.canUpdate &&
    Number.isInteger(numericValue) &&
    numericValue !== settings.maxIterations;
  const scopeLabel =
    settings?.scope === "org"
      ? settings.orgName
        ? t("agentChat.limit.namedOrganization", {
            organization: settings.orgName,
          })
        : t("agentChat.limit.organization")
      : t("agentChat.limit.account");

  const saveLimit = useCallback(async (): Promise<boolean> => {
    if (!settings?.canUpdate) return false;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch(
        agentNativePath("/_agent-native/agent-loop-settings"),
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ maxIterations: numericValue }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          body?.error ??
            t("agentChat.common.saveFailedStatus", { status: res.status }),
        );
      }
      setSettings(body as AgentLoopSettingsResponse);
      setValue(String((body as AgentLoopSettingsResponse).maxIterations));
      setSaved(true);
      window.dispatchEvent(
        new CustomEvent("agent-loop-settings:changed", { detail: body }),
      );
      setTimeout(() => setSaved(false), 2000);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("agentChat.common.saveFailed"),
      );
      return false;
    } finally {
      setSaving(false);
    }
  }, [numericValue, settings?.canUpdate, t]);

  const handleContinue = useCallback(async () => {
    if (hasPendingChange) {
      const ok = await saveLimit();
      if (!ok) return;
    }
    onContinue();
  }, [hasPendingChange, onContinue, saveLimit]);

  const openSettings = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent("agent-panel:open-settings", {
        detail: { section: "limits" },
      }),
    );
  }, []);

  return (
    <div className="rounded-lg border border-[hsl(var(--agent-kit-warning)/0.4)] bg-[hsl(var(--agent-kit-warning)/0.1)] px-3 py-3 shadow-sm">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[hsl(var(--agent-kit-warning)/0.1)] text-[hsl(var(--agent-kit-warning))]">
          <IconGauge size={14} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            {t("agentChat.limit.reached")}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {currentLimit
              ? t("agentChat.limit.descriptionWithCount", {
                  count: currentLimit,
                  formattedCount: formatNumber(currentLimit),
                  scope: scopeLabel,
                })
              : t("agentChat.limit.descriptionAll", { scope: scopeLabel })}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-[116px] flex-1 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            {t("agentChat.limit.maxSteps")}
          </span>
          <input
            type="number"
            min={settings?.minMaxIterations ?? 1}
            max={settings?.maxMaxIterations ?? 1000}
            value={value}
            disabled={!settings?.canUpdate || saving}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring disabled:opacity-60"
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={saveLimit}
          disabled={!hasPendingChange || saving}
          aria-busy={saving || undefined}
          className="text-xs"
        >
          {saving ? (
            <Spinner className="size-3.5" aria-hidden="true" />
          ) : saved ? (
            <IconCheck
              className="text-[hsl(var(--agent-kit-positive))]"
              aria-hidden="true"
            />
          ) : null}
          {t("agentChat.common.save")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={openSettings}
          className="text-xs"
        >
          <IconSettings aria-hidden="true" />
          {t("agentChat.common.settings")}
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleContinue}
          disabled={saving}
          className="ms-auto text-xs"
        >
          {hasPendingChange
            ? t("agentChat.limit.saveAndContinue")
            : t("agentChat.limit.keepGoing")}
          <IconArrowRight aria-hidden="true" />
        </Button>
      </div>

      {settings && !settings.canUpdate && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {t("agentChat.limit.ownerOnly")}
        </p>
      )}
      {error && (
        <p
          {...SESSION_REPLAY_MASK_PROPS}
          className="mt-2 text-[11px] text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function PlanModeCallout({
  onImplementPlan,
}: {
  onImplementPlan: () => void;
}) {
  const t = useT();
  return (
    <div className="agent-plan-mode-callout shrink-0 px-3">
      <div className="ms-auto flex w-fit max-w-full items-center gap-2 rounded-full border border-border/70 bg-background/95 px-2 py-1.5 text-xs text-muted-foreground shadow-sm">
        <IconClipboardList size={13} className="shrink-0" />
        <span className="min-w-0 truncate">{t("agentChat.plan.ready")}</span>
        <button
          type="button"
          onClick={onImplementPlan}
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-foreground px-2.5 text-[11px] font-medium text-background hover:opacity-90"
        >
          <IconPlayerPlay size={12} />
          {t("agentChat.plan.implement")}
        </button>
      </div>
    </div>
  );
}

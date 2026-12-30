import {
  AN_STUDIO_LIMIT_ERROR_CODE,
  isCreditsLimitErrorCode,
  studioLimitKind,
} from "@agent-native/core/agent/engine/error-detail";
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
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { Link as InlineLink } from "@agent-native/toolkit/ui/base-ui/link";
import {
  Popover,
  PopoverBody,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconCheck,
  IconCopy,
  IconX,
  IconChevronDown,
  IconGitFork,
  IconGauge,
  IconHistory,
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

import { isPeerEndpointBlocked } from "../../agentkit/react/work-failure.js";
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

// The limit's server message ends with its reset time as an ISO timestamp.
const ISO_TIMESTAMP = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/;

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
  const orgNeedsReconnect = Boolean(flow.grants?.org?.needsReconnect);
  const personalNeedsReconnect = Boolean(flow.grants?.personal?.needsReconnect);
  const personalRestrictedNeedsReconnect = Boolean(
    flow.grants?.personal?.needsReconnect && flow.grants.personal.restricted,
  );
  const orgReconnectRequiresAdmin =
    !configured &&
    ((orgNeedsReconnect &&
      !flow.canConnect.org &&
      !(personalNeedsReconnect && flow.canConnect.personal)) ||
      (personalRestrictedNeedsReconnect &&
        !flow.canConnect.personal &&
        !flow.canConnect.org));
  const needsReconnect =
    reconnect ||
    Boolean(flow.authError) ||
    (!configured && (orgNeedsReconnect || personalNeedsReconnect));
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
            <Badge
              color="success"
              data-agent-builder-setup-slot="builder-button"
              title={connectedLabel}
              className="min-w-0 max-w-full"
            >
              <IconCheck aria-hidden="true" />
              <span className="truncate">{connectedLabel}</span>
            </Badge>
          ) : orgReconnectRequiresAdmin ? (
            <span
              role="status"
              data-agent-builder-setup-slot="builder-admin-reconnect-notice"
              className="text-xs leading-snug text-fg-muted"
            >
              {t("agentChat.setup.askAdminReconnectBuilder")}
            </span>
          ) : (
            <DeferredBuilderConnectPopover
              flow={flow}
              onConnect={startBuilderConnect}
              cancelSize="xs"
            >
              <Button
                type="button"
                size="sm"
                aria-busy={connecting || undefined}
                onClick={(event) => {
                  if (connecting) {
                    event.preventDefault();
                    return;
                  }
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
              >
                {connecting ? <Spinner /> : null}
                {needsReconnect
                  ? t("agentChat.setup.reconnectBuilder")
                  : t("agentChat.setup.connectBuilder")}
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
            className="contain-inline-size text-[10px] leading-snug text-fg-danger"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  const containerClass =
    "flex items-center gap-3 rounded-md border border-line px-3 py-3";

  if (configured) {
    return (
      <div className={containerClass}>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-fg">Builder.io</div>
          {orgName ? (
            <p className="text-[11px] text-fg-muted mt-0.5">
              {t("agentChat.setup.connectedOrganization", {
                organization: orgName,
              })}
            </p>
          ) : null}
        </div>
        <Badge color="success" className="ms-auto shrink-0">
          <IconCheck aria-hidden="true" />
          {t("agentChat.setup.connected")}
        </Badge>
      </div>
    );
  }

  if (orgReconnectRequiresAdmin) {
    return (
      <div className={containerClass}>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-fg">Builder.io</div>
          <p
            role="status"
            data-agent-builder-setup-slot="builder-admin-reconnect-notice"
            className="text-[11px] text-fg-muted mt-0.5"
          >
            {t("agentChat.setup.askAdminReconnectBuilder")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-fg">
          {t("agentChat.setup.connectBuilder")}
        </div>
        <p className="text-[11px] text-fg-muted mt-0.5 max-w-[220px]">
          {t("agentChat.setup.freeCredits")}
        </p>
        {error && (
          <p
            {...SESSION_REPLAY_MASK_PROPS}
            className="mt-1 text-[10px] text-fg-danger"
          >
            {error}
          </p>
        )}
      </div>
      <DeferredBuilderConnectPopover
        flow={flow}
        onConnect={startBuilderConnect}
      >
        <Button
          type="button"
          size="sm"
          loading={connecting}
          onClick={() =>
            trackSetupFunnelEvent(
              "integration_method_clicked",
              "builder",
              "click",
              "started",
            )
          }
          className="ms-auto shrink-0"
        >
          {t(
            connecting
              ? "agentChat.common.waiting"
              : "agentChat.common.connect",
          )}
        </Button>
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
  const customKeysLabel = t("agentPanel.addOwnKeys", {
    defaultValue: "Custom keys",
  });
  const settingsLink = (
    <ButtonLink
      size="sm"
      variant={customKeysVariant}
      color="gray"
      data-agent-builder-setup-slot="key-button"
      className="shrink-0"
      render={
        <Link
          to={settingsRoute}
          state={{ providerSetupTrackingFlow: "chat_setup" }}
          onClick={trackCustomKeysClick}
        />
      }
    >
      {customKeysLabel}
    </ButtonLink>
  );

  const customKeysAction = import.meta.env.DEV ? (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant={customKeysVariant}
            color="gray"
            data-agent-builder-setup-slot="key-button"
            className="shrink-0"
          />
        }
      >
        {customKeysLabel}
      </PopoverTrigger>
      <PopoverPopup align="end" width="18rem" aria-label={customKeysLabel}>
        <PopoverBody>
          <div className="flex flex-col gap-2">
            <div>
              <InlineLink
                render={
                  <Link
                    to={settingsRoute}
                    state={{ providerSetupTrackingFlow: "chat_setup" }}
                    onClick={trackCustomKeysClick}
                  />
                }
              >
                {t("agentChat.setup.addKeyInSettings", {
                  defaultValue: "Add a key in Settings",
                })}
              </InlineLink>
              <p className="text-sm text-fg-muted">
                {t("agentChat.setup.addKeyInSettingsDescription", {
                  defaultValue: "For your account or organization.",
                })}
              </p>
            </div>
            <div>
              <InlineLink
                href="https://www.agent-native.com/docs/environment-variables#llm-provider-keys"
                target="_blank"
                rel="noreferrer"
                onClick={trackEnvironmentVariableClick}
              >
                {t("agentChat.setup.setEnvironmentVariable", {
                  defaultValue: "Set an environment variable",
                })}
              </InlineLink>
              <p className="text-sm text-fg-muted">
                {t("agentChat.setup.setEnvironmentVariableDescription", {
                  defaultValue: "One provider key for everyone in this app.",
                })}
              </p>
            </div>
          </div>
        </PopoverBody>
      </PopoverPopup>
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
            <h3 className="truncate text-[13px] font-medium text-fg">
              <span role="status">
                {t("agentChat.setup.providerStatusUnavailable")}
              </span>
            </h3>
          ) : (
            <h3 className="truncate text-[13px] font-medium text-fg">
              {t("agentPanel.connectAi", { defaultValue: "Connect AI" })}
            </h3>
          )}
          {onRetry ? (
            <IconButton
              type="button"
              variant="ghost"
              color="gray"
              size="sm"
              onClick={onRetry}
              disabled={retryDisabled}
              aria-label={t("agentChat.common.retry")}
              title={t("agentChat.common.retry")}
            >
              <IconRefresh aria-hidden="true" />
            </IconButton>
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
  statusUnavailable?: boolean;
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
    if (!repeatableRetry) {
      retryRequestedRef.current = true;
      setRetryRequested(true);
    }
    onRetry();
  }, [onRetry, repeatableRetry]);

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
          "agent-builder-setup-card__panel rounded-lg border border-line bg-surface-raised",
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
            <IconButton
              type="button"
              onClick={onDismiss}
              aria-label={t("agentChat.common.dismiss")}
              variant="ghost"
              color="gray"
              size="sm"
            >
              <IconX aria-hidden="true" />
            </IconButton>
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
  onStartSuccessor,
  onRetry,
  onRetryWithoutAttachments,
  onRetryWithoutAttachment,
  leaseAttachmentUnavailable = false,
  retryHasUnavailableAttachment = false,
  onFork,
  onDismiss,
  onProviderConnected,
  continueError,
  compact = false,
}: {
  info: RunErrorInfo;
  compact?: boolean;
  verificationEmail?: string | null;
  verificationCallbackURL?: string;
  /** Absent when the stopped run can no longer be continued. */
  onContinue?: () => void;
  /** User action only. A fenced execution must never be resumed or retried. */
  onStartSuccessor?: () => void;
  continueError?: string | null;
  onRetry?: () => void;
  /** Resends the rejected request without its attachments. */
  onRetryWithoutAttachments?: () => void;
  onRetryWithoutAttachment?: () => void;
  leaseAttachmentUnavailable?: boolean;
  retryHasUnavailableAttachment?: boolean;
  onFork?: () => void | boolean | Promise<void | boolean>;
  onDismiss: () => void;
  onProviderConnected?: () => void;
}) {
  const t = useT();
  const { formatResetTime } = useFormatters();
  const peerBlocked = isPeerEndpointBlocked(info.errorCode, info.message);
  const formattedMessage = peerBlocked
    ? t("agentChat.recovery.peerEndpointBlockedHint")
    : localizeKnownChatErrorText(info.message, t);
  const newChatLink = /\n\n\[([^\]]+)\]\(agent-native:new-chat\)$/.exec(
    formattedMessage,
  );
  const message = newChatLink
    ? formattedMessage.slice(0, newChatLink.index)
    : formattedMessage;
  const details = peerBlocked
    ? info.details?.trim() || info.message
    : info.details?.trim() === message.replace(/^Error: /, "").trim()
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
  const leaseLost = info.errorCode === "aborted_execution_lease_lost";
  const canRecover =
    !leaseLost &&
    info.recoverable === true &&
    !attachmentRejected &&
    !peerBlocked;
  const manuallyRetryableProviderError = isManuallyRetryableProviderError(
    info.errorCode,
  );
  const retryWithoutAttachments =
    onRetryWithoutAttachments ?? onRetryWithoutAttachment;
  const canRetryWithoutAttachments =
    attachmentRejected && retryWithoutAttachments;
  const isBuilderCreditsLimit = isCreditsLimitErrorCode(info.errorCode);
  const shouldShowBuilderReconnect =
    !peerBlocked && isBuilderReconnectRunError(info);
  const isProviderAuthError = isProviderAuthenticationError(
    [info.message, info.details].filter(Boolean).join("\n"),
    info.errorCode,
  );
  const shouldShowProviderSetup =
    !peerBlocked &&
    (isMissingLlmProviderRunError(info) ||
      isDesktopChatRelayRunError(info) ||
      (isProviderAuthError && !shouldShowBuilderReconnect));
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
    onRetry &&
    !leaseLost &&
    !peerBlocked &&
    !retryHasUnavailableAttachment &&
    (canRecover ||
      isUnblockableExternally ||
      isProviderAuthError ||
      manuallyRetryableProviderError);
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
    if (!onRetry || retryHasUnavailableAttachment) return;
    onRetry();
    onDismiss();
  }, [onDismiss, onProviderConnected, onRetry, retryHasUnavailableAttachment]);

  const handleMissingProviderConnected = useCallback(() => {
    onProviderConnected?.();
  }, [onProviderConnected]);
  const handleMissingProviderRetry = useCallback(() => {
    if (!onRetry || retryRequestedRef.current || retryHasUnavailableAttachment)
      return;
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
            !onRetry || retryHasUnavailableAttachment
              ? undefined
              : handleMissingProviderRetry
          }
        />
        {retryHasUnavailableAttachment && (
          <p className="mx-auto mt-1 w-full max-w-[42rem] px-3 text-xs leading-relaxed text-fg-muted">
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

  const dismiss = (
    <IconButton
      type="button"
      onClick={onDismiss}
      size="md"
      variant="ghost"
      color="gray"
      aria-label={t("agentChat.common.dismiss")}
      title={t("agentChat.common.dismiss")}
    >
      <IconX aria-hidden="true" />
    </IconButton>
  );

  const studioLimit = studioLimitKind(info.message);
  if (info.errorCode === AN_STUDIO_LIMIT_ERROR_CODE || studioLimit) {
    // Retrying can't help before the reset, so this offers only dismiss.
    const resetsAt = ISO_TIMESTAMP.exec(info.message)?.[0];
    return (
      <Callout color="gray" variant="surface" className="my-1 min-w-0">
        <CalloutText>
          {resetsAt
            ? t(
                studioLimit === "monthly"
                  ? "agentChat.errorMessages.workspaceOutOfCreditsUntil"
                  : "agentChat.errorMessages.outOfCreditsUntil",
                { time: formatResetTime(resetsAt) },
              )
            : message}
        </CalloutText>
        <CalloutActions>{dismiss}</CalloutActions>
      </Callout>
    );
  }

  if (isBuilderCreditsLimit) {
    const hideCommercial = commercialSurfacesHidden();
    return (
      <Callout color="gray" variant="surface" className="my-1 min-w-0">
        <CalloutText>
          {hideCommercial
            ? t("agentChat.error.failed")
            : t("agentChat.errorMessages.creditsLimitReached", {
                defaultValue: "You've reached your AI credits limit.",
              })}
        </CalloutText>
        <CalloutActions>{dismiss}</CalloutActions>
        {hideCommercial ? (
          canRecover &&
          onRetry && (
            <div>
              <Button type="button" size="md" onClick={onRetry}>
                {t("agentChat.common.retry")}
              </Button>
            </div>
          )
        ) : (
          <div className="flex min-w-0 flex-col items-start gap-2">
            <ButtonLink
              size="md"
              href={builderSubscriptionUrl}
              target="_blank"
              rel="noreferrer"
            >
              {t("agentChat.errorMessages.addCreditsInBuilder", {
                defaultValue: "Add credits in Builder",
              })}
              <IconArrowUpRight aria-hidden="true" />
            </ButtonLink>
            <BuilderReferralInviteRow />
          </div>
        )}
      </Callout>
    );
  }

  const timedOut = info.errorCode === "run_timeout";
  const headline = peerBlocked
    ? t("agentChat.recovery.peerEndpointBlocked")
    : timedOut
      ? t("agentChat.toolCells.timedOut")
      : runErrorHeadline(info, {
          recoverable: t("agentChat.error.stopped"),
          terminal: t("agentChat.error.failed"),
        });
  const reconnectBuilder =
    shouldShowBuilderReconnect && !builderReconnectResolved;
  const orgGrantNeedsReconnect = Boolean(
    builderReconnect.grants?.org?.needsReconnect,
  );
  const personalGrantNeedsReconnect = Boolean(
    builderReconnect.grants?.personal?.needsReconnect,
  );
  const personalRestrictedGrantNeedsReconnect = Boolean(
    builderReconnect.grants?.personal?.needsReconnect &&
    builderReconnect.grants.personal.restricted,
  );
  const builderReconnectRequiresAdmin =
    reconnectBuilder &&
    ((orgGrantNeedsReconnect &&
      !builderReconnect.canConnect.org &&
      !(personalGrantNeedsReconnect && builderReconnect.canConnect.personal)) ||
      (personalRestrictedGrantNeedsReconnect &&
        !builderReconnect.canConnect.personal &&
        !builderReconnect.canConnect.org));
  const canReconnectBuilder =
    reconnectBuilder && !builderReconnectRequiresAdmin;
  const continueAction = leaseLost
    ? !peerBlocked
      ? onStartSuccessor
      : undefined
    : canRecover
      ? onContinue
      : undefined;
  const canContinue = Boolean(continueAction);
  const retryLabel = isQueryError
    ? t("agentChat.recovery.diagnoseRetry")
    : t("agentChat.common.retry");
  const copyStatusLabel =
    copyState === "copied"
      ? t("agentChat.common.copied")
      : copyState === "failed"
        ? t("agentChat.recovery.copyFailed")
        : copyLabel;
  const hasDetails = timedOut || info.runId || info.errorCode || details;

  const recovery = (
    <Collapsible className="flex min-w-0 flex-col gap-2">
      {!timedOut && (
        <CalloutText
          {...SESSION_REPLAY_MASK_PROPS}
          className="whitespace-pre-wrap break-words text-fg-muted"
        >
          {message}
        </CalloutText>
      )}
      {newChatLink && (
        <div>
          <InlineLink
            href={NEW_CHAT_ACTION_HREF}
            color="gray"
            onClick={(event) => {
              event.preventDefault();
              startNewChat();
            }}
          >
            {newChatLink[1]}
          </InlineLink>
        </div>
      )}
      {reconnectBuilder && (
        <CalloutText className="text-fg-muted">
          {t("agentChat.recovery.credentialRejected")}
        </CalloutText>
      )}
      {isConnectionRecoveryError && (
        <CalloutText className="text-fg-muted">
          {t("agentChat.recovery.newChatHint")}
        </CalloutText>
      )}
      {leaseLost && leaseAttachmentUnavailable && (
        <CalloutText className="text-fg-muted">
          {t("agentChat.recovery.leaseAttachmentUnavailable")}
        </CalloutText>
      )}
      {/* Retry may refer to a later prompt than the run that lost its lease. */}
      {!leaseLost && retryHasUnavailableAttachment && (
        <CalloutText className="text-fg-muted">
          {t("agentChat.recovery.retryAttachmentUnavailable")}
        </CalloutText>
      )}
      {isUnblockableExternally && verificationEmail && (
        <div className="flex flex-col items-start gap-2">
          <Button
            type="button"
            size="md"
            variant="outline"
            color="gray"
            loading={verificationEmailStatus === "sending"}
            disabled={verificationEmailStatus === "sent"}
            onClick={() => void requestVerification()}
          >
            {t(
              verificationEmailStatus === "sending"
                ? "agentChat.recovery.sendingVerificationEmail"
                : "agentChat.recovery.resendVerificationEmail",
            )}
          </Button>
          {verificationEmailStatus === "sent" && (
            <p role="status" className="text-fg-muted">
              {t("agentChat.recovery.verificationEmailRequested")}
            </p>
          )}
          {verificationEmailStatus === "failed" && (
            <p role="alert" className="text-fg-danger">
              {t("agentChat.recovery.verificationEmailFailed")}
            </p>
          )}
        </div>
      )}
      {builderReconnectRequiresAdmin && (
        <CalloutText
          role="status"
          data-agent-builder-setup-slot="builder-admin-reconnect-notice"
          className="text-fg-muted"
        >
          {t("agentChat.setup.askAdminReconnectBuilder")}
        </CalloutText>
      )}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {canReconnectBuilder && (
          <DeferredBuilderConnectPopover flow={builderReconnect}>
            <Button
              type="button"
              size="md"
              loading={builderReconnect.connecting}
            >
              {builderReconnect.connecting
                ? t("agentChat.recovery.connectingBuilder")
                : t("agentChat.recovery.reconnectBuilder")}
            </Button>
          </DeferredBuilderConnectPopover>
        )}
        {canContinue && (
          <Button
            type="button"
            size="md"
            color="accent"
            onClick={continueAction}
          >
            <IconPlayerPlay aria-hidden="true" />
            {t("agentChat.common.continue")}
          </Button>
        )}
        {canRetryWithoutAttachments && (
          <Button
            type="button"
            size="md"
            color="accent"
            onClick={retryWithoutAttachments}
          >
            <IconRefresh aria-hidden="true" />
            {t("agentChat.recovery.retryWithoutAttachment")}
          </Button>
        )}
        {canRetry && (
          <Button
            type="button"
            size="md"
            variant={canContinue || canReconnectBuilder ? "outline" : "solid"}
            color={canContinue || canReconnectBuilder ? "gray" : "accent"}
            onClick={onRetry}
            aria-label={retryLabel}
          >
            <IconRefresh aria-hidden="true" />
            {retryLabel}
          </Button>
        )}
        {hasDetails && (
          <CollapsibleTrigger
            render={
              <Button type="button" size="md" variant="ghost" color="gray" />
            }
          >
            {t("agentChat.common.details")}
            <IconChevronDown
              className="collapsible-chevron"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
        )}
        {canRecover && isConnectionRecoveryError && (
          <IconButton
            type="button"
            size="md"
            variant="ghost"
            color="gray"
            onClick={startNewChat}
            title={t("agentChat.tabs.newChat")}
            aria-label={t("agentChat.tabs.newChat")}
          >
            <IconPlus aria-hidden="true" />
          </IconButton>
        )}
        {canRecover && onFork && !isConnectionRecoveryError && (
          <IconButton
            type="button"
            size="md"
            variant="ghost"
            color="gray"
            onClick={() => void handleFork()}
            loading={forking}
            title={t("agentChat.recovery.forkDescription")}
            aria-label={t("agentChat.recovery.forkDescription")}
          >
            <IconGitFork aria-hidden="true" />
          </IconButton>
        )}
        <IconButton
          type="button"
          size="md"
          variant="ghost"
          color="gray"
          onClick={copyDetails}
          title={copyStatusLabel}
          aria-label={copyStatusLabel}
        >
          {copyState === "copied" ? (
            <IconCheck aria-hidden="true" />
          ) : copyState === "failed" ? (
            <IconX aria-hidden="true" />
          ) : (
            <IconCopy aria-hidden="true" />
          )}
        </IconButton>
        <span className="sr-only" role="status">
          {copyState !== "idle" ? copyStatusLabel : null}
        </span>
      </div>
      {hasDetails && (
        <CollapsiblePanel>
          <div
            {...SESSION_REPLAY_MASK_PROPS}
            className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-control bg-surface-sunken p-2 font-mono text-fg-muted"
          >
            {info.runId && <div>run: {info.runId}</div>}
            {info.errorCode && <div>code: {info.errorCode}</div>}
            {timedOut && <div>{message}</div>}
            {details && <div>{details}</div>}
          </div>
        </CollapsiblePanel>
      )}
      {shouldShowBuilderReconnect && builderReconnect.error && (
        <p {...SESSION_REPLAY_MASK_PROPS} className="text-fg-danger">
          {builderReconnect.error}
        </p>
      )}
      {forkError && (
        <p {...SESSION_REPLAY_MASK_PROPS} className="text-fg-danger">
          {forkError}
        </p>
      )}
      {continueError && (
        <p role="alert" className="text-fg">
          {continueError}
        </p>
      )}
    </Collapsible>
  );

  return (
    <Callout
      color={compact ? "gray" : "warning"}
      variant={compact ? "outline" : "surface"}
      className="my-1 min-w-0"
    >
      <CalloutIcon>
        <IconAlertTriangle />
      </CalloutIcon>
      {compact ? (
        <Collapsible className="min-w-0">
          <CollapsibleTrigger
            render={
              <Button type="button" size="md" variant="ghost" color="gray" />
            }
          >
            {headline}
            <IconChevronDown
              className="collapsible-chevron"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <div className="mt-2">{recovery}</div>
          </CollapsiblePanel>
        </Collapsible>
      ) : (
        <CalloutText role="status">
          <strong>{headline}</strong>
        </CalloutText>
      )}
      <CalloutActions>{dismiss}</CalloutActions>
      {!compact && recovery}
    </Callout>
  );
}

export function RunTimeoutHistory({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <Collapsible className="my-1">
      <CollapsibleTrigger
        render={<Button type="button" size="md" variant="ghost" color="gray" />}
      >
        <IconHistory aria-hidden="true" />
        {t("agentChat.recovery.timeoutHistory")}
        <IconChevronDown className="collapsible-chevron" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="grid gap-1 ps-3">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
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
    <Callout color="warning" variant="surface" className="my-1 min-w-0">
      <CalloutIcon>
        <IconGauge />
      </CalloutIcon>
      <CalloutText>
        <strong>{t("agentChat.limit.reached")}</strong>
      </CalloutText>
      <CalloutText className="text-fg-muted">
        {currentLimit
          ? t("agentChat.limit.descriptionWithCount", {
              count: currentLimit,
              formattedCount: formatNumber(currentLimit),
              scope: scopeLabel,
            })
          : t("agentChat.limit.descriptionAll", { scope: scopeLabel })}
      </CalloutText>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[116px] flex-1 space-y-1">
          <span className="text-xs font-medium text-fg-muted">
            {t("agentChat.limit.maxSteps")}
          </span>
          <Input
            size="sm"
            type="number"
            min={settings?.minMaxIterations ?? 1}
            max={settings?.maxMaxIterations ?? 1000}
            value={value}
            disabled={!settings?.canUpdate || saving}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            className="w-full"
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          color="gray"
          onClick={saveLimit}
          disabled={!hasPendingChange}
          loading={saving}
        >
          {saved && (
            <IconCheck className="text-status-success-fg" aria-hidden="true" />
          )}
          {t("agentChat.common.save")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          color="gray"
          onClick={openSettings}
        >
          <IconSettings aria-hidden="true" />
          {t("agentChat.common.settings")}
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleContinue}
          disabled={saving}
          className="ms-auto"
        >
          {hasPendingChange
            ? t("agentChat.limit.saveAndContinue")
            : t("agentChat.limit.keepGoing")}
          <IconArrowRight aria-hidden="true" />
        </Button>
      </div>

      {settings && !settings.canUpdate && (
        <p className="mt-2 text-[11px] text-fg-muted">
          {t("agentChat.limit.ownerOnly")}
        </p>
      )}
      {error && (
        <p
          {...SESSION_REPLAY_MASK_PROPS}
          className="mt-2 text-[11px] text-fg-danger"
        >
          {error}
        </p>
      )}
    </Callout>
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
      <div className="ms-auto flex w-fit max-w-full items-center gap-2 rounded-full border border-line bg-surface-raised px-2 py-1.5 text-xs text-fg-muted shadow-sm">
        <IconClipboardList size={13} className="shrink-0" />
        <span className="min-w-0 truncate">{t("agentChat.plan.ready")}</span>
        <Button
          type="button"
          size="sm"
          onClick={onImplementPlan}
          className="shrink-0"
        >
          <IconPlayerPlay aria-hidden="true" />
          {t("agentChat.plan.implement")}
        </Button>
      </div>
    </div>
  );
}

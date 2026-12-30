// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const clipboardMock = vi.hoisted(() => ({
  writeClipboardText: vi.fn(),
}));
const resendVerificationEmailMock = vi.hoisted(() => vi.fn());
const setupTelemetryMock = vi.hoisted(() => vi.fn());
const builderConnectMock = vi.hoisted(() => ({
  onConnect: undefined as ((provisionAccount: boolean) => void) | undefined,
}));

function SetupTrackingFlowProbe() {
  const { state } = useLocation();
  const trackingFlow = (state as { providerSetupTrackingFlow?: string } | null)
    ?.providerSetupTrackingFlow;
  return <div data-testid="setup-tracking-flow">{trackingFlow}</div>;
}
const builderFlowMock = vi.hoisted(() => ({
  onConnected: undefined as
    | ((state: { orgName: string | null }) => void | Promise<void>)
    | undefined,
  state: {
    configured: false,
    grants: null as {
      org?: { needsReconnect: boolean };
      personal?: { needsReconnect: boolean; restricted?: boolean };
    } | null,
    canConnect: { org: true, personal: true } as {
      org: boolean;
      personal: boolean;
    },
    authError: null as { message: string; at: number } | null,
    connecting: false,
    error: null as string | null,
    errorKind: null as "status-read" | "connection" | "launch" | null,
    terminalError: null as string | null,
    statusUnavailable: false,
    statusReadSettledCount: 0,
    hasFetchedStatus: true,
  },
  start: vi.fn(),
}));

vi.mock("@agent-native/core/client/onboarding/use-onboarding", () => ({
  trackOnboardingEvent: setupTelemetryMock,
}));

vi.mock("@agent-native/core/client/auth/resend-verification-email", () => ({
  resendVerificationEmail: resendVerificationEmailMock,
}));

const referralInfoQueryMock = vi.hoisted(() => ({ data: null as unknown }));

vi.mock("@agent-native/core/client/use-action", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/client/use-action")
    >();
  return { ...actual, useActionQuery: () => referralInfoQueryMock };
});

const deferredUiModuleLoads = vi.hoisted(() => ({
  builderConnectPopover: false,
}));

const featureFlagMock = vi.hoisted(() => ({
  state: { status: "ready", enabled: false } as {
    status: "loading" | "ready" | "unavailable";
    enabled: boolean;
  },
}));

vi.mock("@agent-native/core/client/feature-flags", () => ({
  useFeatureFlagState: () => featureFlagMock.state,
}));

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: clipboardMock.writeClipboardText,
}));

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    Link: ({
      to,
      children,
      ...props
    }: {
      to: string;
      children: React.ReactNode;
      className?: string;
    }) =>
      actual.useInRouterContext()
        ? React.createElement(actual.Link, { to, children, ...props })
        : React.createElement("a", { ...props, href: to }, children),
  };
});

const i18nMock = vi.hoisted(() => ({
  locale: "en-US",
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  AgentNativeI18nProvider: ({
    children,
    initialLocale,
  }: {
    children: React.ReactNode;
    initialLocale?: string;
  }) => {
    i18nMock.locale = initialLocale ?? "en-US";
    return React.createElement(React.Fragment, null, children);
  },
  useFormatters: () => ({
    formatNumber: (value: number) =>
      new Intl.NumberFormat(i18nMock.locale).format(value),
    formatResetTime: (value: string) =>
      new Intl.DateTimeFormat(i18nMock.locale, {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(value)),
  }),
  useT: () => (key: string, options?: Record<string, unknown>) => {
    const translations: Record<string, Record<string, string>> = {
      "en-US": {
        "agentChat.setup.connectBuilder": "Use Builder.io",
        "agentChat.setup.reconnectBuilder": "Reconnect Builder.io",
        "agentChat.setup.askAdminReconnectBuilder":
          "Ask a workspace admin to reconnect Builder.io",
        "agentPanel.connectAi": "Connect AI",
        "agentPanel.builderOrOwnKeys": "Choose Builder.io or custom keys.",
        "agentPanel.addOwnKeys": "Custom keys",
        "agentChat.common.waiting": "Waiting",
        "agentChat.common.connect": "Connect",
        "agentChat.common.continue": "Continue",
        "agentChat.common.retry": "Retry",
        "agentChat.setup.providerStatusUnavailable":
          "Couldn't confirm AI is ready.",
        "agentChat.common.details": "Details",
        "agentChat.toolCells.timedOut": englishMessages["toolCells.timedOut"],
        "agentChat.common.dismiss": "Dismiss",
        "agentChat.errorMessages.outOfCreditsUntil":
          englishMessages["errorMessages.outOfCreditsUntil"],
        "agentChat.errorMessages.workspaceOutOfCreditsUntil":
          englishMessages["errorMessages.workspaceOutOfCreditsUntil"],
        "agentChat.common.copied": "Copied",
        "agentChat.usage.inviteFriends": "Invite friends",
        "agentChat.usage.inviteCredits":
          "Earn {{amount}} Builder credits when a friend subscribes.",
        "agentChat.usage.copyInviteLink": "Copy invite link",
        "agentChat.usage.inviteLinkCopied": "Invite link copied",
        "agentChat.recovery.copyDebug": "Copy debug info",
        "agentChat.recovery.copyFailed": "Copy failed",
        "agentChat.recovery.leaseAttachmentUnavailable":
          englishMessages["recovery.leaseAttachmentUnavailable"],
        "agentChat.recovery.retryAttachmentUnavailable":
          "This request included a file that can’t be retried. Attach it again in the message box, then try again.",
        "agentChat.recovery.retryWithoutAttachment": "Retry without attachment",
        "agentChat.recovery.resendVerificationEmail":
          englishMessages["recovery.resendVerificationEmail"],
        "agentChat.errorMessages.emailVerificationRequired":
          englishMessages["errorMessages.emailVerificationRequired"],
        "agentChat.recovery.sendingVerificationEmail": "Sending...",
        "agentChat.recovery.verificationEmailRequested":
          "Verification email requested. Check your inbox and spam folder.",
        "agentChat.recovery.verificationEmailFailed":
          "Couldn't request the verification email. Please try again.",
        "agentChat.recovery.credentialRejected":
          "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
        "agentChat.recovery.newChatHint":
          "This run can be continued in a new chat.",
        "agentChat.recovery.reconnectBuilder": "Use Builder.io",
        "agentChat.recovery.connectingBuilder": "Setting up Builder.io",
        "agentChat.error.stopped": "The agent stopped before finishing",
        "agentChat.error.failed": "The agent run failed before it finished.",
        "agentChat.limit.reached": "Step limit reached",
        "agentChat.limit.descriptionWithCount":
          "{{formattedCount}} steps remain for {{scope}}.",
        "agentChat.limit.descriptionAll": "More steps remain for {{scope}}.",
        "agentChat.limit.namedOrganization": "{{organization}}",
        "agentChat.limit.organization": "your organization",
        "agentChat.limit.account": "your account",
        "agentChat.limit.maxSteps": "Max steps",
        "agentChat.limit.saveAndContinue": "Save and continue",
        "agentChat.limit.keepGoing": "Keep going",
        "agentChat.limit.ownerOnly": "Only the owner can change this.",
        "agentChat.common.save": "Save",
        "agentChat.common.settings": "Settings",
        "agentChat.tabs.newChat": "New chat",
        "agentChat.message.forkChat": "Fork chat",
        "agentChat.recovery.forkDescription": "Fork this chat",
        "agentChat.recovery.forkFailed": "Fork failed",
        "agentChat.recovery.forking": "Forking",
      },
      "de-DE": {
        "agentChat.error.stopped": "The agent stopped before finishing",
        "agentChat.error.failed": "The agent run failed before it finished.",
        "agentChat.recovery.copyDebug": "Debug-Informationen kopieren",
        "agentChat.recovery.copyFailed": "Kopieren fehlgeschlagen",
        "agentChat.common.copied": "Kopiert",
        "agentChat.common.details": "Details",
        "agentChat.common.dismiss": "Schließen",
        "agentChat.common.retry": "Retry",
        "agentChat.errorMessages.providerAuthentication":
          "Der Modellanbieter hat den gespeicherten API-Schlüssel abgelehnt.",
        "agentChat.limit.descriptionWithCount":
          "{{formattedCount}} Schritte bleiben für {{scope}}.",
      },
    };
    const table =
      translations[i18nMock.locale as keyof typeof translations] ??
      translations["en-US"];
    const template =
      table[key] ?? (options?.defaultValue as string | undefined) ?? key;
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) =>
      String(options?.[name] ?? ""),
    );
  },
}));

vi.mock("../../settings/BuilderConnectPopover.js", () => {
  deferredUiModuleLoads.builderConnectPopover = true;
  return {
    BuilderConnectPopover: ({
      children,
      onConnect,
    }: {
      children: React.ReactNode;
      onConnect?: (provisionAccount: boolean) => void;
    }) => {
      builderConnectMock.onConnect = onConnect;
      return children;
    },
  };
});

vi.mock("../../settings/useBuilderStatus.js", () => ({
  useBuilderConnectFlow: (options?: {
    onConnected?: (state: { orgName: string | null }) => void | Promise<void>;
  }) => {
    builderFlowMock.onConnected = options?.onConnected;
    return { ...builderFlowMock.state, start: builderFlowMock.start };
  },
}));

import { formatChatErrorText } from "@agent-native/core/client/agent-chat";
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";

import englishMessages from "../../i18n/catalogs/en-US.js";
import {
  BuilderSetupCard,
  BuilderSetupContent,
  LoopLimitContinueCard,
  RunErrorRecoveryCard,
} from "./run-recovery.js";

describe("run recovery surfaces", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubEnv("DEV", false);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    clipboardMock.writeClipboardText.mockReset();
    resendVerificationEmailMock.mockReset();
    resendVerificationEmailMock.mockResolvedValue(undefined);
    setupTelemetryMock.mockReset();
    builderConnectMock.onConnect = undefined;
    builderFlowMock.onConnected = undefined;
    builderFlowMock.start.mockReset();
    Object.assign(builderFlowMock.state, {
      configured: false,
      grants: null,
      canConnect: { org: true, personal: true },
      authError: null,
      connecting: false,
      error: null,
      errorKind: null,
      terminalError: null,
      statusUnavailable: false,
      statusReadSettledCount: 0,
      hasFetchedStatus: true,
    });
    referralInfoQueryMock.data = null;
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    window.history.replaceState(null, "", "/");
  });

  it("explains how to reattach the original file when lease continuation is blocked", async () => {
    const retry = vi.fn();
    await act(async () =>
      root.render(
        <RunErrorRecoveryCard
          info={{
            message: "Unsaved output may be missing.",
            errorCode: "aborted_execution_lease_lost",
            recoverable: false,
          }}
          leaseAttachmentUnavailable
          onRetry={retry}
          onDismiss={vi.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain(
      "A file from the original message is unavailable.",
    );
    expect(container.textContent).toContain(
      "Attach it to a new message to continue.",
    );
    expect(container.textContent).not.toContain("Continue");
    expect(container.textContent).not.toContain("Retry");
    expect(retry).not.toHaveBeenCalled();
  });

  it("omits a later prompt's retry hint when no successor is available", async () => {
    const retry = vi.fn();
    await act(async () =>
      root.render(
        <RunErrorRecoveryCard
          info={{
            message: "Unsaved output may be missing.",
            errorCode: "aborted_execution_lease_lost",
            recoverable: false,
          }}
          retryHasUnavailableAttachment
          onRetry={retry}
          onDismiss={vi.fn()}
        />,
      ),
    );
    expect(container.textContent).toContain("Unsaved output may be missing.");
    expect(container.textContent).not.toContain("This request included a file");
    expect(container.textContent).not.toContain(
      "A file from the original message",
    );
    expect(container.textContent).not.toContain("Continue");
    expect(retry).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "requires a successor click after lease loss even with an unrelated unavailable retry attachment (%s)",
    async (unavailable) => {
      const successor = vi.fn();
      const retry = vi.fn();
      const resume = vi.fn();
      await act(async () =>
        root.render(
          <RunErrorRecoveryCard
            info={{
              message: "Unsaved output may be missing.",
              errorCode: "aborted_execution_lease_lost",
              recoverable: false,
            }}
            onContinue={resume}
            onStartSuccessor={successor}
            retryHasUnavailableAttachment={unavailable}
            onRetry={retry}
            onDismiss={vi.fn()}
          />,
        ),
      );
      const buttons = Array.from(container.querySelectorAll("button"));
      expect(buttons.some((button) => button.textContent === "Retry")).toBe(
        false,
      );
      expect(container.textContent).not.toContain(
        "This request included a file",
      );
      expect(successor).not.toHaveBeenCalled();
      await act(async () =>
        buttons.find((button) => button.textContent === "Continue")?.click(),
      );
      expect(successor).toHaveBeenCalledTimes(1);
      expect(retry).not.toHaveBeenCalled();
      expect(resume).not.toHaveBeenCalled();
    },
  );

  it.each(["message", "details"] as const)(
    "masks run failure %s without masking recovery controls",
    async (field) => {
      const info = {
        message: "Example Person's example notes are locked.",
        details: "Example Document cannot be opened for Example Person.",
        runId: "run-example",
        errorCode: "runtime_error",
      };
      await act(async () => {
        root.render(
          <RunErrorRecoveryCard
            info={info}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />,
        );
      });
      if (field === "details") {
        await act(async () => {
          Array.from(container.querySelectorAll("button"))
            .find((button) => button.textContent === "Details")!
            .click();
        });
      }
      const message = Array.from(
        container.querySelectorAll(field === "message" ? "p" : "div"),
      ).find((element) => element.textContent === info[field]);
      expect(message?.closest("[data-an-mask]")).toBeTruthy();
      expect(container.firstElementChild?.hasAttribute("data-an-mask")).toBe(
        false,
      );
      expect(
        container.querySelector('[role="status"]')?.closest("[data-an-mask]"),
      ).toBeNull();
      for (const button of container.querySelectorAll("button")) {
        expect(button.closest("[data-an-mask]")).toBeNull();
      }
    },
  );

  it("offers the Builder subscription link for credit limits only", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "You've reached your AI credits limit.",
              errorCode: "credits-limit-daily",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const upgradeLink = container.querySelector<HTMLAnchorElement>(
      'a[href^="https://builder.io/account/subscription"]',
    );
    expect(container.textContent).toContain(
      "You've reached your AI credits limit.",
    );
    expect(container.textContent).not.toMatch(/error/i);
    expect(container.firstElementChild?.getAttribute("data-color")).toBe(
      "gray",
    );
    expect(container.firstElementChild?.getAttribute("data-variant")).toBe(
      "surface",
    );
    expect(upgradeLink?.getAttribute("data-variant")).toBe("solid");
    expect(upgradeLink?.closest("[data-an-mask]")).toBeNull();
    expect(upgradeLink?.textContent).toContain("Add credits in Builder");
    expect(upgradeLink?.target).toBe("_blank");
    expect(new URL(upgradeLink!.href).searchParams.get("utm_content")).toBe(
      "chat_credit_limit",
    );
    const dismissButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Dismiss"]',
    );
    expect(dismissButton?.getAttribute("data-variant")).toBe("ghost");
    expect(dismissButton?.closest("[data-an-mask]")).toBeNull();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The provider is busy.",
              errorCode: "provider_rate_limited",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });
    expect(
      container.querySelector(
        'a[href^="https://builder.io/account/subscription"]',
      ),
    ).toBeNull();
  });

  // A 429 body without a code arrives as plain `rate_limited` or `http_429`.
  it.each(["an_studio_limit_reached", "rate_limited", "http_429"])(
    "shows a Studio credit limit coded %s as its local reset time, with nothing to retry or buy",
    async (errorCode) => {
      await act(async () => {
        root.render(
          <AgentNativeI18nProvider
            initialLocale="en-US"
            initialPreference="en-US"
            persistPreference={false}
          >
            <RunErrorRecoveryCard
              info={{
                message: formatChatErrorText(
                  "Daily credit limit reached. It resets at 2026-12-03T00:00:00.000Z.",
                  undefined,
                  errorCode,
                ),
                errorCode,
                recoverable: true,
              }}
              onContinue={vi.fn()}
              onRetry={vi.fn()}
              onDismiss={vi.fn()}
            />
          </AgentNativeI18nProvider>,
        );
      });

      const time = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date("2026-12-03T00:00:00.000Z"));
      expect(container.textContent).toContain("You're out of credits until");
      expect(container.textContent).toContain(time);
      expect(container.textContent).not.toContain("2026-12-03T00:00:00");
      const buttons = Array.from(container.querySelectorAll("button"));
      expect(
        buttons.map((button) => button.getAttribute("aria-label")),
      ).toEqual(["Dismiss"]);
      expect(container.querySelector("a")).toBeNull();
    },
  );

  it("says a workspace's monthly Studio cap belongs to the workspace", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: formatChatErrorText(
                "This workspace's monthly credit limit is reached. It resets at 2027-01-01T00:00:00.000Z.",
                undefined,
                "rate_limited",
              ),
              errorCode: "rate_limited",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain(
      "Your workspace is out of credits until",
    );
    expect(container.textContent).not.toContain("2027-01-01T00:00:00");
    expect(
      Array.from(container.querySelectorAll("button")).map((button) =>
        button.getAttribute("aria-label"),
      ),
    ).toEqual(["Dismiss"]);
  });

  it("offers only a retry for credit limits where commercial surfaces are hidden", async () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    const onRetry = vi.fn();
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "You've reached your AI credits limit.",
              errorCode: "credits-limit-daily",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain(
      "The agent run failed before it finished.",
    );
    expect(container.textContent).not.toMatch(/credit|invite/i);
    expect(container.querySelector("a")).toBeNull();
    const retry = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry",
    );
    await act(async () => retry!.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("preserves the server-chosen visitor message for email verification errors", async () => {
    await act(async () => {
      root.render(
        <RunErrorRecoveryCard
          info={{
            message: "AI features aren't available on this site right now.",
            errorCode: "email_verification_required",
          }}
          onRetry={vi.fn()}
          onDismiss={vi.fn()}
        />,
      );
    });

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "The agent run failed before it finished.",
    );
    expect(container.querySelector("p[data-an-mask]")?.textContent).toBe(
      "AI features aren't available on this site right now.",
    );
    expect(container.textContent).not.toContain(
      "Verify an eligible email address with the connected AI provider account or space, then retry.",
    );
  });

  it("shows provider verification guidance without app-account resend for a verified account", async () => {
    await act(async () => {
      root.render(
        <RunErrorRecoveryCard
          info={{
            message:
              "AI is paused until an email address in this workspace is verified. Check the inbox for the verification link, then retry.",
            errorCode: "email_verification_required",
          }}
          verificationEmail={null}
          onRetry={vi.fn()}
          onDismiss={vi.fn()}
        />,
      );
    });

    expect(container.textContent).toContain(
      "Verify an eligible email address with the connected AI provider account or space, then retry.",
    );
    expect(container.textContent).not.toContain(
      "Resend app account verification email",
    );
    expect(resendVerificationEmailMock).not.toHaveBeenCalled();
  });

  it("resends a verification email and confirms the request", async () => {
    window.history.replaceState(
      null,
      "",
      "/design/thread?private=value#section",
    );
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message:
                "AI is paused until an email address in this workspace is verified. Check the inbox for the verification link, then retry.",
              errorCode: "email_verification_required",
            }}
            verificationEmail="person@example.com"
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain(
      "Verify an eligible email address with the connected AI provider account or space, then retry.",
    );
    const resendButton = Array.from(container.querySelectorAll("button")).find(
      (button) =>
        button.textContent.includes("Resend app account verification email"),
    );
    expect(resendButton).toBeTruthy();

    await act(async () => {
      resendButton?.click();
      await Promise.resolve();
    });

    expect(resendVerificationEmailMock).toHaveBeenCalledWith(
      "person@example.com",
      `${window.location.origin}/design/thread`,
    );
    expect(
      container.querySelector('p[role="status"]:last-child')?.textContent,
    ).toContain("Check your inbox and spam folder.");
    expect(resendButton?.disabled).toBe(true);
  });

  it("shows a retryable error when the verification email request fails", async () => {
    resendVerificationEmailMock.mockRejectedValue(new Error("service down"));
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message:
                "AI is paused until an email address in this workspace is verified. Check the inbox for the verification link, then retry.",
              errorCode: "email_verification_required",
            }}
            verificationEmail="person@example.com"
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    await act(async () => {
      Array.from(container.querySelectorAll("button"))
        .find((button) =>
          button.textContent.includes("Resend app account verification email"),
        )
        ?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Please try again.",
    );
  });

  it("offers the eligible Builder referral link from the credit-limit card", async () => {
    const inviteUrl = `https://builder.io/signup?fus_ref=${"a".repeat(32)}`;
    referralInfoQueryMock.data = {
      eligible: true,
      inviteUrl,
      creditsPerReferral: 200,
      completedReferrals: 1,
      pendingReferrals: 0,
      creditsEarned: 200,
    };
    clipboardMock.writeClipboardText.mockResolvedValue(true);

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "You've reached your AI credits limit.",
              errorCode: "credits-limit-monthly",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain(
      "Earn 200 Builder credits when a friend subscribes.",
    );
    const copyButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Copy invite link"]',
    );
    expect(copyButton?.textContent).toContain("Copy invite link");

    await act(async () => {
      copyButton?.click();
      await Promise.resolve();
    });

    expect(clipboardMock.writeClipboardText).toHaveBeenCalledWith(inviteUrl);
    expect(
      container.querySelector('button[aria-label="Invite link copied"]'),
    ).not.toBeNull();
  });

  it("loads Builder connect UI only when a setup surface is reached", async () => {
    expect(deferredUiModuleLoads.builderConnectPopover).toBe(false);

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent connection was interrupted.",
              errorCode: "connection_error",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(deferredUiModuleLoads.builderConnectPopover).toBe(false);

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupContent />
        </AgentNativeI18nProvider>,
      );
    });

    await vi.waitFor(() => {
      expect(deferredUiModuleLoads.builderConnectPopover).toBe(true);
    });
    expect(
      container.querySelector('a[href="/settings/keys"]')?.textContent,
    ).toBe("Custom keys");
  });

  it("shows an explicit failure state when Copy debug cannot write clipboard", async () => {
    clipboardMock.writeClipboardText.mockResolvedValue(false);

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="de-DE"
          initialPreference="de-DE"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent connection was interrupted.",
              errorCode: "connection_error",
              runId: "run-123",
              details: "attempted_runs: run-1, run-2",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const copyButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Debug-Informationen kopieren"]',
    );
    expect(copyButton).toBeTruthy();

    await act(async () => {
      copyButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(clipboardMock.writeClipboardText).toHaveBeenCalledWith(
      expect.stringContaining("attempted_runs: run-1, run-2"),
    );
    expect(container.textContent).toContain("Kopieren fehlgeschlagen");
  });

  it("copies a report that names the app, the thread, the run, the code, the time and the build", async () => {
    clipboardMock.writeClipboardText.mockResolvedValue(true);
    window.history.replaceState(null, "", "/inbox?thread=thr_77&token=secret");

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The provider rejected the credential.",
              errorCode: "credential_rejected",
              runId: "run-123",
              details: "attempted_runs: run-1",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });
    const copyButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Copy debug info"]',
    );
    await act(async () => {
      copyButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    const copied = clipboardMock.writeClipboardText.mock.calls.at(-1)?.[0];
    const lines = String(copied).split("\n");
    expect(lines).toContain("error: The provider rejected the credential.");
    expect(lines).toContain(`app: ${window.location.host}`);
    expect(lines).toContain(
      `thread: ${window.location.origin}/?agentThread=thr_77`,
    );
    expect(lines).toContain("run: run-123");
    expect(lines).toContain("code: credential_rejected");
    expect(lines).toContain(
      'inspect: get-agent-thread-debug {"runId":"run-123"}',
    );
    expect(lines.some((line) => line.startsWith("time: "))).toBe(true);
    expect(lines.some((line) => line.startsWith("build: "))).toBe(true);
    expect(copied).toContain("Details:\nattempted_runs: run-1");
    expect(copied).not.toContain("secret");
    window.history.replaceState(null, "", "/");
  });

  it("starts a new chat from the failure link and shows the error once", async () => {
    const onDismiss = vi.fn();
    const newChat = vi.fn();
    window.addEventListener("agent-chat:new-chat", newChat, { once: true });
    try {
      await act(async () => {
        root.render(
          <RunErrorRecoveryCard
            info={{
              message:
                "Error: Gateway unavailable.\n\n[Start new chat](agent-native:new-chat)",
              details: "Gateway unavailable.",
              errorCode: "builder_gateway_error",
              runId: "run-failed",
            }}
            onRetry={vi.fn()}
            onDismiss={onDismiss}
          />,
        );
      });
      const link = container.querySelector<HTMLAnchorElement>(
        'a[href="agent-native:new-chat"]',
      );
      expect(link?.textContent).toBe("Start new chat");
      expect(container.textContent).not.toContain("[Start new chat]");
      const details = Array.from(container.querySelectorAll("button")).find(
        (button) => button.textContent === "Details",
      );
      await act(async () => details?.click());
      expect(
        container.textContent.match(/Gateway unavailable\./g),
      ).toHaveLength(1);
      await act(async () => link?.click());
      expect(newChat).toHaveBeenCalledOnce();
      expect(onDismiss).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener("agent-chat:new-chat", newChat);
    }
  });

  it("keeps recovery actions compact in a narrow chat panel", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent connection was interrupted.",
              errorCode: "connection_error",
              runId: "run-123",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    const newChatButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="New chat"]',
    );
    const copyButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Copy debug info"]',
    );

    expect(retryButton).toBeTruthy();
    expect(newChatButton).toBeTruthy();
    expect(copyButton).toBeTruthy();
    expect(retryButton?.getAttribute("data-variant")).toBe("outline");
    expect(newChatButton?.title).toBe("New chat");
    expect(copyButton?.title).toBe("Copy debug info");
    expect(retryButton?.textContent).toBe("Retry");
    expect(newChatButton?.textContent).toBe("");
  });

  it.each([
    "http_429",
    "http_529",
    "provider_rate_limited",
    "provider_transient_rejection",
  ])("shows a visible Retry action for %s", async (errorCode) => {
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The model provider temporarily rejected this request.",
              errorCode,
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    expect(retryButton?.textContent?.trim()).toBe("Retry");
    await act(async () => retryButton?.click());
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("does not offer Retry for a daily provider request cap", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The daily model request cap was reached.",
              errorCode: "rate_limit_exceeded",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.querySelector('button[aria-label="Retry"]')).toBeNull();
  });

  it("does not offer Retry for a terminal invalid-attachment provider error", async () => {
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message:
                "The model provider rejected this attachment's format or size. For images, export a smaller PNG, JPEG, GIF, or WebP; for documents, use a supported file format or paste the relevant text, then attach it again.",
              errorCode: "invalid_attachment",
              recoverable: false,
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("export a smaller PNG");
    expect(container.querySelector('button[aria-label="Retry"]')).toBeNull();
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("offers a non-retrying recovery that resends without attachments", async () => {
    const onRetryWithoutAttachment = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message:
                "The model provider rejected this attachment's format or size.",
              errorCode: "invalid_attachment",
              recoverable: false,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onRetryWithoutAttachment={onRetryWithoutAttachment}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) =>
        candidate.textContent?.trim() === "Retry without attachment",
    );
    expect(button).toBeTruthy();
    await act(async () => button?.click());
    expect(onRetryWithoutAttachment).toHaveBeenCalledOnce();
  });

  it("offers only an attachment-free retry for a rejected attachment", async () => {
    const onRetry = vi.fn();
    const onRetryWithoutAttachments = vi.fn();
    const onContinue = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The provider rejected this attachment.",
              errorCode: "invalid_attachment",
              runId: "run-attachment",
              // A misreported retryable flag must not bring plain Retry back.
              recoverable: true,
            }}
            onContinue={onContinue}
            onRetry={onRetry}
            onRetryWithoutAttachments={onRetryWithoutAttachments}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    const retryWithout = buttons.find(
      (button) => button.textContent?.trim() === "Retry without attachment",
    );
    expect(container.querySelector('button[aria-label="Retry"]')).toBeNull();
    expect(
      buttons.some((button) => button.textContent?.trim() === "Continue"),
    ).toBe(false);
    expect(
      container.querySelector('button[aria-label="Copy debug info"]'),
    ).not.toBeNull();

    await act(async () => retryWithout?.click());
    expect(onRetryWithoutAttachments).toHaveBeenCalledOnce();
    expect(onRetry).not.toHaveBeenCalled();
    expect(onContinue).not.toHaveBeenCalled();
  });

  it("makes Continue the primary action and keeps auxiliary actions quiet", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent connection was interrupted.",
              errorCode: "connection_error",
              runId: "run-123",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const continueButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent?.trim() === "Continue");
    const actionGroup = continueButton?.parentElement;
    expect(continueButton?.getAttribute("data-variant")).toBe("solid");
    expect(continueButton?.getAttribute("data-size")).toBe("md");
    expect(actionGroup?.classList.contains("flex-wrap")).toBe(true);
    expect(
      actionGroup
        ?.querySelector('button[aria-label="Retry"]')
        ?.getAttribute("data-variant"),
    ).toBe("outline");
    expect(
      actionGroup?.querySelectorAll('button[data-variant="ghost"]'),
    ).toHaveLength(3);
    expect(actionGroup?.querySelectorAll("button")).toHaveLength(5);
  });

  it("summarizes each timeout and keeps its own retry and masked details", async () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    const message =
      "The run reached its time limit before completion was confirmed.";
    await act(async () => {
      root.render(
        <RunErrorRecoveryCard
          info={{
            message,
            errorCode: "run_timeout",
            runId: "run-current",
            recoverable: true,
          }}
          onRetry={onRetry}
          onDismiss={onDismiss}
        />,
      );
    });

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "Timed out",
    );
    expect(container.textContent).not.toContain(message);
    const retry = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    expect(retry?.textContent).toBe("Retry");
    expect(retry?.getAttribute("data-variant")).toBe("solid");
    const disclosure = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Details",
    );
    expect(disclosure?.getAttribute("aria-expanded")).toBe("false");
    await act(async () => disclosure?.click());
    expect(disclosure?.getAttribute("aria-expanded")).toBe("true");
    const details = container.querySelector("[data-an-mask]");
    expect(details?.textContent).toContain("run: run-current");
    expect(details?.textContent).toContain("code: run_timeout");
    expect(details?.textContent).toContain(message);
    await act(async () => retry?.click());
    expect(onRetry).toHaveBeenCalledOnce();
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')
        ?.click();
    });
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("keeps actions for an older timeout behind its compact row", async () => {
    await act(async () => {
      root.render(
        <RunErrorRecoveryCard
          compact
          info={{
            message: "Example timeout",
            errorCode: "run_timeout",
            runId: "run-historic",
            recoverable: true,
          }}
          onRetry={vi.fn()}
          onFork={vi.fn()}
          onDismiss={vi.fn()}
        />,
      );
    });

    const historic = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Timed out",
    );
    expect(historic?.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector('button[aria-label="Retry"]')).toBeNull();
    expect(
      container.querySelector('button[aria-label="Fork this chat"]'),
    ).toBeNull();
    await act(async () => historic?.click());
    expect(historic?.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector('button[aria-label="Retry"]')).toBeTruthy();
    expect(
      container.querySelector('button[aria-label="Fork this chat"]'),
    ).toBeTruthy();
    expect(
      container.querySelector('button[aria-label="Copy debug info"]'),
    ).toBeTruthy();
  });

  it("shows Connect AI instead of recovery warnings for desktop relay failures", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "Desktop app chat relay failed",
              errorCode: "connection_error",
              runId: "run-123",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).toContain("Use Builder.io");
    expect(container.textContent).toContain("Custom keys");
    expect(container.textContent).not.toContain(
      "The agent stopped before finishing",
    );
    expect(
      container.querySelector(
        '.agent-builder-setup-card__copy button[aria-label="Retry"]',
      ),
    ).toBeTruthy();
    expect(container.querySelector('button[aria-label="New chat"]')).toBeNull();
    expect(
      container.querySelector('button[aria-label="Copy debug info"]'),
    ).toBeNull();
  });

  it("keeps Builder credential failures in reconnect recovery", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "Invalid token",
              errorCode: "authentication_error",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Use Builder.io");
    expect(container.textContent).not.toContain("Connect AI");
    expect(container.textContent).not.toContain("Custom keys");
  });

  it("links custom keys to API settings without expanding an inline form", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupContent />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).toContain("Use Builder.io");

    const customKeysLink = container.querySelector<HTMLAnchorElement>(
      'a[href="/settings/keys"]',
    );
    expect(customKeysLink?.textContent).toBe("Custom keys");
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.textContent).not.toContain("Choose a provider");
  });

  it("offers scoped keys and an app-wide environment key in local development", async () => {
    vi.stubEnv("DEV", true);
    const router = createMemoryRouter(
      [
        {
          path: "/ask",
          element: (
            <AgentNativeI18nProvider
              initialLocale="en-US"
              initialPreference="en-US"
              persistPreference={false}
            >
              <BuilderSetupContent />
            </AgentNativeI18nProvider>
          ),
        },
        { path: "/settings/keys", element: <SetupTrackingFlowProbe /> },
      ],
      { initialEntries: ["/ask"] },
    );

    await act(async () => {
      root.render(<RouterProvider router={router} />);
    });

    const customKeysButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent === "Custom keys");
    expect(customKeysButton?.getAttribute("data-variant")).toBe("outline");
    expect(customKeysButton?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      customKeysButton?.click();
    });

    const setupLinks = Array.from(document.querySelectorAll("a"));
    const settingsOption = setupLinks.find((link) =>
      link.textContent?.includes("Add a key in Settings"),
    );
    const environmentOption = setupLinks.find((link) =>
      link.textContent?.includes("Set an environment variable"),
    );
    expect(settingsOption?.getAttribute("href")).toBe("/settings/keys");
    expect(settingsOption?.parentElement?.textContent).toContain(
      "For your account or organization.",
    );
    expect(environmentOption?.getAttribute("href")).toBe(
      "https://www.agent-native.com/docs/environment-variables#llm-provider-keys",
    );
    expect(environmentOption?.parentElement?.textContent).toContain(
      "One provider key for everyone in this app.",
    );

    environmentOption?.addEventListener(
      "click",
      (event) => event.preventDefault(),
      {
        once: true,
      },
    );
    await act(async () => {
      environmentOption?.click();
    });
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_clicked",
      expect.objectContaining({
        method_id: "environment_variable",
        action: "click",
        outcome: "started",
      }),
    );

    await act(async () => {
      settingsOption?.click();
      await Promise.resolve();
    });
    expect(
      container.querySelector('[data-testid="setup-tracking-flow"]')
        ?.textContent,
    ).toBe("chat_setup");
  });

  it("tracks setup card exposure once and the Builder and custom key choices", async () => {
    const renderCard = () => (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard />
      </AgentNativeI18nProvider>
    );

    await act(async () => {
      root.render(renderCard());
    });
    await act(async () => {
      root.render(renderCard());
    });

    expect(setupTelemetryMock).toHaveBeenCalledTimes(1);
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_setup_exposed",
      expect.objectContaining({
        flow: "chat_setup",
        app_name: expect.any(String),
        step_id: "connect_ai",
        method_id: "setup_card",
        action: "view",
        outcome: "exposed",
      }),
    );

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-builder-setup-slot="builder-button"]',
        )
        ?.click();
      container
        .querySelector<HTMLAnchorElement>('a[href="/settings/keys"]')
        ?.click();
    });

    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_clicked",
      expect.objectContaining({
        method_id: "builder",
        action: "click",
        outcome: "started",
      }),
    );
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_clicked",
      expect.objectContaining({
        method_id: "custom_keys",
        action: "click",
        outcome: "started",
      }),
    );
  });

  it("keeps the setup card working when setup tracking throws", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setupTelemetryMock.mockImplementation(() => {
      throw new Error("tracker exploded");
    });
    const onConnected = vi.fn();
    const router = createMemoryRouter(
      [
        {
          path: "/home",
          element: (
            <AgentNativeI18nProvider
              initialLocale="en-US"
              initialPreference="en-US"
              persistPreference={false}
            >
              <BuilderSetupCard onConnected={onConnected} />
            </AgentNativeI18nProvider>
          ),
        },
        { path: "/settings/keys", element: <SetupTrackingFlowProbe /> },
      ],
      { initialEntries: ["/home"] },
    );

    await act(async () => {
      root.render(<RouterProvider router={router} />);
    });
    expect(container.querySelector(".agent-builder-setup-card")).not.toBeNull();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-builder-setup-slot="builder-button"]',
        )
        ?.click();
    });
    await vi.waitFor(() =>
      expect(builderConnectMock.onConnect).toBeTypeOf("function"),
    );
    await act(async () => builderConnectMock.onConnect?.(true));
    await act(async () => {
      await expect(
        builderFlowMock.onConnected?.({ orgName: null }),
      ).resolves.toBeUndefined();
    });
    expect(onConnected).toHaveBeenCalledTimes(1);

    await act(async () => {
      container
        .querySelector<HTMLAnchorElement>('a[href="/settings/keys"]')
        ?.click();
      await Promise.resolve();
    });
    expect(router.state.location.pathname).toBe("/settings/keys");
    expect(setupTelemetryMock.mock.calls.map(([name]) => name)).toEqual([
      "integration_setup_exposed",
      "integration_method_clicked",
      "integration_method_outcome",
      "integration_method_clicked",
    ]);
    expect(warn).toHaveBeenCalled();
  });

  it("tracks Builder success only after a selected setup attempt is confirmed", async () => {
    const card = (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard />
      </AgentNativeI18nProvider>
    );
    await act(async () => {
      root.render(card);
    });
    expect(
      setupTelemetryMock.mock.calls.some(
        ([name]) => name === "integration_method_outcome",
      ),
    ).toBe(false);

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-builder-setup-slot="builder-button"]',
        )
        ?.click();
    });
    await vi.waitFor(() =>
      expect(builderConnectMock.onConnect).toBeTypeOf("function"),
    );
    await act(async () => builderConnectMock.onConnect?.(true));
    expect(builderFlowMock.start).toHaveBeenCalledWith({
      provisionAccount: true,
    });

    await act(async () => {
      await builderFlowMock.onConnected?.({ orgName: null });
    });
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_outcome",
      expect.objectContaining({
        method_id: "builder",
        action: "connect",
        outcome: "connected",
      }),
    );
  });

  it("hides a failed Builder status read on the card but keeps connect errors", async () => {
    const renderCard = () => (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard />
      </AgentNativeI18nProvider>
    );
    builderFlowMock.state.statusUnavailable = true;
    builderFlowMock.state.errorKind = "status-read";
    builderFlowMock.state.error = "Connection status is unavailable.";
    await act(async () => {
      root.render(renderCard());
    });
    expect(container.textContent).not.toContain(
      "Connection status is unavailable.",
    );

    builderFlowMock.state.statusUnavailable = false;
    builderFlowMock.state.errorKind = "connection";
    builderFlowMock.state.error = "Builder.io sign-in was cancelled.";
    await act(async () => {
      root.render(renderCard());
    });
    expect(container.textContent).toContain(
      "Builder.io sign-in was cancelled.",
    );

    builderFlowMock.state.statusUnavailable = true;
    builderFlowMock.state.errorKind = "status-read";
    builderFlowMock.state.error = "Connection status is unavailable.";
    builderFlowMock.state.terminalError = "Builder.io sign-in was cancelled.";
    await act(async () => {
      root.render(renderCard());
    });
    expect(container.textContent).toContain(
      "Builder.io sign-in was cancelled.",
    );
    expect(container.textContent).not.toContain(
      "Connection status is unavailable.",
    );
  });

  it.each(["expired-grant", "unreadable-grants"])(
    "offers one reconnect action for %s and preserves attempt failures",
    async (source) => {
      if (source === "expired-grant")
        builderFlowMock.state.grants = { org: { needsReconnect: true } };
      else
        builderFlowMock.state.authError = {
          message: "Builder.io access expired.",
          at: 1,
        };
      builderFlowMock.state.error =
        "Builder.io access expired. Re-authorize in Settings.";
      builderFlowMock.state.terminalError = builderFlowMock.state.error;
      builderFlowMock.state.errorKind = "connection";
      const renderCard = () => <BuilderSetupCard />;
      await act(async () => root.render(renderCard()));

      const button = container.querySelector<HTMLButtonElement>(
        '[data-agent-builder-setup-slot="builder-button"]',
      );
      expect(button?.textContent).toBe("Reconnect Builder.io");
      expect(container.textContent).not.toContain("access expired");
      expect(container.textContent).not.toContain("Custom keys");
      await act(async () => button?.click());
      expect(builderFlowMock.start).toHaveBeenCalledWith({
        provisionAccount: false,
      });

      builderFlowMock.state.error = "Builder.io sign-in was cancelled.";
      builderFlowMock.state.terminalError = builderFlowMock.state.error;
      await act(async () => root.render(renderCard()));
      expect(container.textContent).toContain(
        "Builder.io sign-in was cancelled.",
      );
    },
  );

  it("hides the active Reconnect Builder.io button for non-admin members when the org grant needs reconnect", async () => {
    builderFlowMock.state.grants = { org: { needsReconnect: true } };
    builderFlowMock.state.canConnect = { org: false, personal: false };
    await act(async () => root.render(<BuilderSetupCard attached />));

    expect(
      container.querySelector(
        '[data-agent-builder-setup-slot="builder-button"]',
      ),
    ).toBeNull();
    const notice = container.querySelector(
      '[data-agent-builder-setup-slot="builder-admin-reconnect-notice"]',
    );
    expect(notice?.textContent).toBe(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(container.textContent).not.toContain("Reconnect Builder.io");
    expect(builderFlowMock.start).not.toHaveBeenCalled();
  });

  it("hides the active Reconnect Builder.io button for non-admin members when a restricted personal grant needs reconnect", async () => {
    builderFlowMock.state.grants = { personal: { needsReconnect: true } };
    builderFlowMock.state.canConnect = { org: false, personal: false };
    await act(async () => root.render(<BuilderSetupCard attached />));

    expect(
      container.querySelector(
        '[data-agent-builder-setup-slot="builder-button"]',
      ),
    ).toBeNull();
    const notice = container.querySelector(
      '[data-agent-builder-setup-slot="builder-admin-reconnect-notice"]',
    );
    expect(notice?.textContent).toBe(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(builderFlowMock.start).not.toHaveBeenCalled();
  });

  it("hides the active Reconnect Builder.io button for non-admin members when authError is set without flagged grants", async () => {
    builderFlowMock.state.grants = {};
    builderFlowMock.state.authError = {
      message: "Builder.io authorization expired",
      at: Date.now(),
    };
    builderFlowMock.state.canConnect = { org: false, personal: false };
    await act(async () => root.render(<BuilderSetupCard attached />));

    expect(
      container.querySelector(
        '[data-agent-builder-setup-slot="builder-button"]',
      ),
    ).toBeNull();
    const notice = container.querySelector(
      '[data-agent-builder-setup-slot="builder-admin-reconnect-notice"]',
    );
    expect(notice?.textContent).toBe(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(builderFlowMock.start).not.toHaveBeenCalled();
  });

  it("still shows the Reconnect Builder.io button for workspace admins when the org grant needs reconnect", async () => {
    builderFlowMock.state.grants = { org: { needsReconnect: true } };
    builderFlowMock.state.canConnect = { org: true, personal: false };
    await act(async () => root.render(<BuilderSetupCard attached />));

    const button = container.querySelector<HTMLButtonElement>(
      '[data-agent-builder-setup-slot="builder-button"]',
    );
    expect(button?.textContent).toBe("Reconnect Builder.io");
    expect(
      container.querySelector(
        '[data-agent-builder-setup-slot="builder-admin-reconnect-notice"]',
      ),
    ).toBeNull();
  });

  it("records bounded Builder failure outcomes after a setup attempt", async () => {
    const renderCard = () => (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard />
      </AgentNativeI18nProvider>
    );
    await act(async () => {
      root.render(renderCard());
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-builder-setup-slot="builder-button"]',
        )
        ?.click();
    });
    await vi.waitFor(() =>
      expect(builderConnectMock.onConnect).toBeTypeOf("function"),
    );
    await act(async () => builderConnectMock.onConnect?.(true));

    builderFlowMock.state.statusUnavailable = true;
    builderFlowMock.state.errorKind = "status-read";
    builderFlowMock.state.error = "Builder status unavailable: private text";
    await act(async () => {
      root.render(renderCard());
    });
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_outcome",
      expect.objectContaining({
        method_id: "builder",
        action: "connect",
        outcome: "status_read_failed",
      }),
    );

    setupTelemetryMock.mockClear();
    builderFlowMock.state.statusUnavailable = false;
    builderFlowMock.state.errorKind = null;
    builderFlowMock.state.error = null;
    builderFlowMock.state.terminalError = null;
    await act(async () => {
      root.render(renderCard());
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-builder-setup-slot="builder-button"]',
        )
        ?.click();
    });
    await vi.waitFor(() =>
      expect(builderConnectMock.onConnect).toBeTypeOf("function"),
    );
    await act(async () => builderConnectMock.onConnect?.(true));
    builderFlowMock.state.terminalError = "Private connection error text";
    builderFlowMock.state.errorKind = "connection";
    builderFlowMock.state.error = "Private connection error text";
    await act(async () => {
      root.render(renderCard());
    });
    expect(setupTelemetryMock).toHaveBeenCalledWith(
      "integration_method_outcome",
      expect.objectContaining({
        method_id: "builder",
        action: "connect",
        outcome: "connection_failed",
      }),
    );
    expect(JSON.stringify(setupTelemetryMock.mock.calls)).not.toContain(
      "Private connection error text",
    );
  });

  it("does not report a configured or preexisting Builder error as an outcome", async () => {
    builderFlowMock.state.configured = true;
    builderFlowMock.state.terminalError = "Preexisting connection error";
    builderFlowMock.state.errorKind = "connection";
    const card = (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard />
      </AgentNativeI18nProvider>
    );
    await act(async () => {
      root.render(card);
    });

    expect(
      setupTelemetryMock.mock.calls.some(
        ([name]) => name === "integration_method_outcome",
      ),
    ).toBe(false);
  });

  it("keeps the Custom keys link within a mounted workspace app", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/ask",
          element: (
            <AgentNativeI18nProvider
              initialLocale="en-US"
              initialPreference="en-US"
              persistPreference={false}
            >
              <BuilderSetupContent />
            </AgentNativeI18nProvider>
          ),
        },
      ],
      { basename: "/dispatch", initialEntries: ["/dispatch/ask"] },
    );

    await act(async () => {
      root.render(<RouterProvider router={router} />);
    });

    const customKeysLink = container.querySelector<HTMLAnchorElement>(
      'a[href="/dispatch/settings/keys"]',
    );
    expect(customKeysLink?.textContent).toBe("Custom keys");
    expect(container.querySelector('input[type="password"]')).toBeNull();
  });

  it("passes chat setup attribution through the Custom keys link", async () => {
    featureFlagMock.state = { status: "ready", enabled: false };
    const router = createMemoryRouter(
      [
        {
          path: "/ask",
          element: (
            <AgentNativeI18nProvider
              initialLocale="en-US"
              initialPreference="en-US"
              persistPreference={false}
            >
              <BuilderSetupContent />
            </AgentNativeI18nProvider>
          ),
        },
        { path: "/settings/keys", element: <SetupTrackingFlowProbe /> },
      ],
      { initialEntries: ["/ask"] },
    );

    await act(async () => {
      root.render(<RouterProvider router={router} />);
    });
    const customKeysLink = container.querySelector<HTMLAnchorElement>(
      'a[href="/settings/keys"]',
    );
    expect(customKeysLink).not.toBeNull();

    await act(async () => {
      customKeysLink?.click();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="setup-tracking-flow"]')
        ?.textContent,
    ).toBe("chat_setup");
  });

  it("links custom keys to the Model page with the settings redesign on", async () => {
    featureFlagMock.state = { status: "ready", enabled: true };
    try {
      await act(async () => {
        root.render(
          <AgentNativeI18nProvider
            initialLocale="en-US"
            initialPreference="en-US"
            persistPreference={false}
          >
            <BuilderSetupContent />
          </AgentNativeI18nProvider>,
        );
      });

      const customKeysLink = Array.from(container.querySelectorAll("a")).find(
        (link) => link.textContent?.includes("Custom keys"),
      );
      expect(customKeysLink?.getAttribute("href")).toBe("/settings/model");
      expect(container.querySelector('input[type="password"]')).toBeNull();
    } finally {
      featureFlagMock.state = { status: "ready", enabled: false };
    }
  });

  it("keeps sidebar provider actions in a horizontal row", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupContent layout="sidebar" />
        </AgentNativeI18nProvider>,
      );
    });

    const actions = container.querySelector(
      '[data-agent-builder-setup-slot="actions"]',
    );
    expect(actions).not.toBeNull();
    expect(actions?.className).toContain("flex-row");
    expect(actions?.className).not.toContain("flex-col");
  });

  it.each(["default", "sidebar"] as const)(
    "renders the %s setup card as one row with a title and no description",
    async (layout) => {
      await act(async () => {
        root.render(
          <AgentNativeI18nProvider
            initialLocale="en-US"
            initialPreference="en-US"
            persistPreference={false}
          >
            <BuilderSetupCard layout={layout} />
          </AgentNativeI18nProvider>,
        );
      });

      const title = container.querySelector("h3");
      const actions = container.querySelector(
        '[data-agent-builder-setup-slot="actions"]',
      );
      expect(title?.textContent).toBe("Connect AI");
      expect(container.querySelector("p")).toBeNull();
      expect(container.textContent).not.toContain(
        "Choose Builder.io or custom keys.",
      );
      // Title and both choices share one wrapping row.
      const row = actions?.parentElement;
      expect(row?.contains(title)).toBe(true);
      expect(row?.className).toContain("flex-wrap");
      expect(row?.className).not.toContain("flex-col");
      expect(
        container.querySelector(
          ".agent-builder-setup-card__content, .agent-builder-setup-card__actions, .agent-builder-setup-card__builder-button, .agent-builder-setup-card__key-button",
        ),
      ).toBeNull();
      const choices = actions?.querySelectorAll("a, button");
      expect(choices).toHaveLength(2);
      choices?.forEach((choice) =>
        expect(choice.getAttribute("data-size")).toBe("sm"),
      );
    },
  );

  it("keeps retry available on the shared provider setup card", async () => {
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupCard onRetry={onRetry} />
        </AgentNativeI18nProvider>,
      );
    });

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    expect(retryButton).toBeTruthy();
    expect(
      retryButton?.closest(".agent-builder-setup-card__panel"),
    ).toBeTruthy();
    expect(
      retryButton?.closest(".agent-builder-setup-card__copy"),
    ).toBeTruthy();

    await act(async () => {
      retryButton?.click();
      retryButton?.click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect((retryButton as HTMLButtonElement).disabled).toBe(true);
  });

  it("labels the setup card unavailable and keeps Connect and a repeatable Retry", async () => {
    const onRetry = vi.fn();
    const card = (statusUnavailable: boolean) => (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard
          statusUnavailable={statusUnavailable}
          onRetry={onRetry}
        />
      </AgentNativeI18nProvider>
    );
    const retryButton = () =>
      container.querySelector<HTMLButtonElement>('button[aria-label="Retry"]');

    await act(async () => root.render(card(false)));
    await act(async () => retryButton()?.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(retryButton()?.disabled).toBe(true);

    await act(async () => root.render(card(true)));
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "Couldn't confirm AI is ready.",
    );
    expect(container.textContent).not.toContain("Connect AI");
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent.trim() === "Use Builder.io",
      ),
    ).toBe(true);
    expect(retryButton()?.disabled).toBe(false);

    await act(async () => retryButton()?.click());
    expect(retryButton()?.disabled).toBe(false);
    await act(async () => retryButton()?.click());
    expect(retryButton()?.disabled).toBe(false);
    expect(onRetry).toHaveBeenCalledTimes(3);

    await act(async () => root.render(card(false)));
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.textContent).toContain("Connect AI");
  });

  it("keeps the Connect AI label and a repeatable Retry when only retryRepeatable is set", async () => {
    const onRetry = vi.fn();
    const card = (retryRepeatable: boolean) => (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <BuilderSetupCard retryRepeatable={retryRepeatable} onRetry={onRetry} />
      </AgentNativeI18nProvider>
    );
    const retryButton = () =>
      container.querySelector<HTMLButtonElement>('button[aria-label="Retry"]');

    await act(async () => root.render(card(true)));
    expect(container.textContent).toContain("Connect AI");
    expect(container.querySelector('[role="status"]')).toBeNull();
    await act(async () => retryButton()?.click());
    expect(retryButton()?.disabled).toBe(false);
    await act(async () => retryButton()?.click());
    expect(retryButton()?.disabled).toBe(false);
    expect(onRetry).toHaveBeenCalledTimes(2);

    onRetry.mockClear();
    await act(async () => root.render(card(false)));
    await act(async () => {
      retryButton()?.click();
      retryButton()?.click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(retryButton()?.disabled).toBe(true);
  });

  it("keeps the Builder mark out of the shared Use Builder.io button", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupCard />
        </AgentNativeI18nProvider>,
      );
    });

    const builderButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Use Builder.io",
    );
    expect(builderButton).toBeTruthy();
    expect(builderButton?.querySelector("svg")).toBeNull();
  });

  it("keeps provider setup dismissible when requested", async () => {
    const onDismiss = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <BuilderSetupCard onDismiss={onDismiss} />
        </AgentNativeI18nProvider>,
      );
    });

    const dismissButton = container.querySelector(
      'button[aria-label="Dismiss"]',
    );
    expect(dismissButton).toBeTruthy();

    await act(async () => {
      dismissButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("opens the Max iterations setting by its section, not the URL hash", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const sections: unknown[] = [];
    const listener = (event: Event) =>
      sections.push((event as CustomEvent<{ section?: string }>).detail);
    window.addEventListener("agent-panel:open-settings", listener);
    const hashBefore = window.location.hash;
    try {
      await act(async () => {
        root.render(
          <AgentNativeI18nProvider
            initialLocale="en-US"
            initialPreference="en-US"
            persistPreference={false}
          >
            <LoopLimitContinueCard
              info={{ maxIterations: 40 }}
              onContinue={vi.fn()}
            />
          </AgentNativeI18nProvider>,
        );
      });
      const settingsButton = Array.from(
        container.querySelectorAll("button"),
      ).find((button) => /settings/i.test(button.textContent ?? ""));
      await act(async () => {
        settingsButton?.click();
      });
      expect(sections).toEqual([{ section: "limits" }]);
      expect(window.location.hash).toBe(hashBefore);
    } finally {
      window.removeEventListener("agent-panel:open-settings", listener);
    }
  });

  it("formats the step limit with the selected locale", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="de-DE"
          initialPreference="de-DE"
          persistPreference={false}
        >
          <LoopLimitContinueCard
            info={{ maxIterations: 12_345 }}
            onContinue={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain("12.345 Schritte");
    });
  });

  // Prod, 2026-08-26 (slides): this exact shape — a 401 whose body is the
  // gateway's absent-credential sentence — reached users whose own key was
  // fine, because the rejected credential belonged to the workspace. They got
  // a setup panel for a connection already marked good and no way forward. The
  // retry premise ("replays the same rejected credential") stopped being true
  // once a 401 started fingerprinting and skipping that credential, so the
  // setup flow and a retry now ship together.
  //
  // The setup state keeps retry inside the card so attached spacing stays intact.
  it("shows the AI setup flow AND a retry button for a rejected provider key", async () => {
    const onRetry = vi.fn();
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "Missing Authentication header",
              errorCode: "http_401",
              details: '401 {"error":{"type":"authentication_error"}}',
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Use Builder.io");
    expect(container.textContent).toContain("Custom keys");

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    expect(retryButton).toBeTruthy();
    expect(
      retryButton?.closest(".agent-builder-setup-card__panel"),
    ).toBeTruthy();
    await act(async () => {
      retryButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("offers retry on the missing-provider card without connecting first", async () => {
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "No LLM provider is connected.",
              errorCode: "missing_credentials",
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    expect(retryButton).toBeTruthy();

    await act(async () => {
      retryButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
      retryButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("explains when a saved attachment prevents retrying", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent stopped before finishing.",
              recoverable: true,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            retryHasUnavailableAttachment
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain(
      "This request included a file that can’t be retried. Attach it again in the message box, then try again.",
    );
    expect(container.querySelector('button[aria-label="Retry"]')).toBeNull();
    expect(container.textContent).toContain("Continue");
  });

  it("routes missing-provider errors to API settings and retries on click", async () => {
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "No LLM provider is connected.",
              errorCode: "missing_credentials",
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).not.toContain("The agent hit an error");
    expect(container.textContent).not.toContain(
      "No LLM provider is connected.",
    );
    expect(onRetry).not.toHaveBeenCalled();

    const customKeysLink = Array.from(container.querySelectorAll("a")).find(
      (link) => link.textContent?.includes("Custom keys"),
    );
    expect(customKeysLink?.getAttribute("href")).toBe("/settings/keys");
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Retry"]')).toBeTruthy();
    expect(onRetry).not.toHaveBeenCalled();

    const retryButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry"]',
    );
    await act(async () => {
      retryButton?.click();
      retryButton?.click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect((retryButton as HTMLButtonElement).disabled).toBe(true);
  });

  it("offers setup for a missing provider read back from the run's record", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "The agent run failed.",
              errorCode: "missing_credentials",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
  });

  it("routes structured provider-key errors to inline setup recovery", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "ANTHROPIC_API_KEY is not set",
              errorCode: "missing_credentials",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).not.toContain("The agent hit an error");
  });

  it("renders invalid provider keys as setup without the warning", async () => {
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: "Invalid API key",
              errorCode: "authentication_error",
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).toContain("Use Builder.io");
    expect(container.textContent).not.toContain("The agent hit an error");
    const builderButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Use Builder.io",
    );
    expect(builderButton?.querySelector("svg")).toBeNull();
  });

  it("routes rejected provider keys to API settings without retrying or dismissing", async () => {
    const onDismiss = vi.fn();
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message:
                "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
              errorCode: "authentication_error",
            }}
            onContinue={vi.fn()}
            onRetry={onRetry}
            onDismiss={onDismiss}
          />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toContain("Connect AI");
    expect(container.textContent).not.toContain("The agent hit an error");

    const customKeysLink = Array.from(container.querySelectorAll("a")).find(
      (link) => link.textContent?.includes("Custom keys"),
    );
    expect(customKeysLink?.getAttribute("href")).toBe("/settings/keys");
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(onRetry).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("wraps a long unbroken error message instead of overflowing the card", async () => {
    const longUnbrokenMessage =
      "400 " +
      JSON.stringify({
        type: "error",
        error: {
          type: "invalid_request_error",
          message:
            "messages.0.content.0.pdf.source.base64.data: The PDF specified is password protected.",
        },
        request_id:
          "req_011Cf4z4ndjZtcUm5pPTkjPAreallyreallyreallyreallyreallylongtoken",
      });

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <RunErrorRecoveryCard
            info={{
              message: longUnbrokenMessage,
              errorCode: "invalid_request_error",
              recoverable: false,
            }}
            onContinue={vi.fn()}
            onRetry={vi.fn()}
            onDismiss={vi.fn()}
          />
        </AgentNativeI18nProvider>,
      );
    });

    const messageParagraph = Array.from(container.querySelectorAll("p")).find(
      (paragraph) => paragraph.textContent === longUnbrokenMessage,
    );

    expect(messageParagraph).toBeTruthy();
    expect(messageParagraph?.className).toContain("break-words");
  });
});

// @vitest-environment happy-dom
import {
  listIntegrationStatuses,
  listManagedIntegrationInstallations,
  saveIntegrationEnvVars,
} from "@agent-native/core/client/integrations";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MessagingSetupPanel } from "./messaging-setup-panel";
import { TooltipProvider } from "./ui/tooltip";

const clientState = vi.hoisted(() => ({
  statuses: [] as any[],
  envStatuses: [] as any[],
  installations: [] as Record<string, unknown>[],
}));

const saveScope = vi.hoisted(() => ({
  scope: "user" as "user" | "org" | null,
  canChoose: false,
}));

vi.mock("@agent-native/toolkit/app/settings", () => ({
  useCredentialSaveScope: () => ({
    ...saveScope,
    setScope: () => {},
    orgName: "",
    roleUnavailable: false,
    retry: () => {},
  }),
  WhoField: ({ scope }: { scope: string }) =>
    React.createElement("div", { "data-who-field": scope }),
}));

vi.mock("@agent-native/core/client/integrations", async () => ({
  // The shared channel helpers are real; only the network calls are faked.
  ...(await vi.importActual<
    typeof import("@agent-native/core/client/integrations")
  >("@agent-native/core/client/integrations")),
  disconnectManagedIntegrationInstallation: vi.fn(() => Promise.resolve()),
  listManagedIntegrationBudgets: vi.fn(() => Promise.resolve([])),
  listManagedIntegrationInstallations: vi.fn(() =>
    Promise.resolve(clientState.installations),
  ),
  listManagedIntegrationScopes: vi.fn(() => Promise.resolve([])),
  listIntegrationStatuses: vi.fn(() => Promise.resolve(clientState.statuses)),
  listIntegrationEnvStatuses: vi.fn(() =>
    Promise.resolve(clientState.envStatuses),
  ),
  managedIntegrationOAuthUrl: vi.fn(
    (platform: string) => `/_agent-native/integrations/${platform}/oauth/start`,
  ),
  managedSlackAgentManifestUrl: vi.fn(
    () => "/_agent-native/integrations/slack/manifest",
  ),
  saveIntegrationEnvVars: vi.fn(),
  saveManagedIntegrationBudget: vi.fn(() => Promise.resolve()),
  saveManagedIntegrationScope: vi.fn(() => Promise.resolve()),
  setIntegrationEnabled: vi.fn(),
  setupIntegration: vi.fn(),
  testManagedIntegrationInstallation: vi.fn(() => Promise.resolve()),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: (value: Date | number | string) =>
      new Date(value).toLocaleDateString("en-US"),
  }),
  useT: () => (key: string, values?: Record<string, unknown>) =>
    (
      ({
        "messaging.slackBotToken.rejectedStatus": "Token rejected",
        "messaging.slackBotToken.rejectedTitle": "Slack rejected the bot token",
        "messaging.slackBotToken.rejectedReason": "Slack answered {{code}}.",
        "messaging.slackBotToken.rejectedFix":
          "Reinstall the Slack app and save its new bot token, or connect the workspace with Add to Slack.",
        "messaging.slackBotToken.rejected": "Rejected",
        "messaging.slackBotToken.sharedRejected":
          "The bot token this server provides doesn't work, so connect the workspace with Add to Slack.",
        "messaging.managed.title": "Managed Slack workspaces",
        "messaging.managed.description":
          "Install managed Slack workspaces with channel identities.",
        "messaging.managed.agentManifest": "Agent manifest",
        "messaging.managed.agentManifestDescription":
          "The Agent manifest enables Slack's Agent view and direct messages.",
        "messaging.managed.addToSlack": "Add to Slack",
        "messaging.managed.disconnect": "Disconnect",
        "messaging.managed.requiredCredentials":
          "Save the required Slack app credentials below to enable Add to Slack.",
        "dispatch.pages.dataLoadFailed": "Could not load data",
        "dispatch.pages.tryAgain": "Try again",
      }) as Record<string, string>
    )[key]?.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
      String(values?.[name]),
    ) ?? key,
}));

vi.mock("@agent-native/core/integrations/catalog", () => ({
  listBuiltInChannelIntegrations: () => [
    {
      id: "slack",
      name: "Slack",
      iconKey: "slack",
      description: "Slack description",
      documentation: { href: "/docs/messaging#slack" },
      setup: { steps: ["Create a Slack app."] },
      credentialRequirements: [
        {
          key: "SLACK_BOT_TOKEN",
          label: "Slack Bot Token (legacy)",
          required: false,
        },
        {
          key: "SLACK_CLIENT_ID",
          label: "Slack OAuth Client ID",
          required: true,
        },
      ],
    },
    {
      id: "email",
      name: "Email",
      iconKey: "email",
      description: "Email description",
      documentation: { href: "/docs/messaging#email" },
      setup: { steps: ["Choose a provider."] },
      credentialRequirements: [
        {
          key: "RESEND_API_KEY",
          label: "Resend API Key",
          required: true,
          alternativeGroup: "email-provider",
        },
        {
          key: "SENDGRID_API_KEY",
          label: "SendGrid API Key",
          required: true,
          alternativeGroup: "email-provider",
        },
      ],
    },
  ],
}));

describe("MessagingSetupPanel", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    clientState.statuses = [];
    clientState.envStatuses = [];
    clientState.installations = [];
    saveScope.scope = "user";
    saveScope.canChoose = false;
    vi.mocked(saveIntegrationEnvVars).mockClear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("offers Slack installation when the OAuth credentials are saved and no workspace is connected", async () => {
    clientState.statuses = [
      { platform: "slack", label: "Slack", configured: false, enabled: false },
    ];
    clientState.envStatuses = [
      { key: "SLACK_CLIENT_ID", required: true, configured: true },
    ];
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
    });
    const slack = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Slack"),
    );
    await act(async () => slack?.click());

    expect(container.textContent).toContain("No workspaces connected yet");
    expect(
      container.querySelector(
        'a[href="/_agent-native/integrations/slack/oauth/start"]',
      )?.textContent,
    ).toContain("Add to Slack");
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent === "Enable",
      ),
    ).toBe(false);
  });

  it("shows a retry when managed workspace status is unavailable", async () => {
    vi.mocked(listManagedIntegrationInstallations).mockRejectedValueOnce(
      Object.assign(new Error("Fixture database is unavailable"), {
        status: 503,
      }),
    );
    clientState.installations = [
      {
        id: "fixture",
        platform: "slack",
        status: "connected",
        health: "healthy",
        teamName: "Example workspace",
        scopes: ["chat:write"],
        updatedAt: "2026-12-09T00:00:00Z",
      },
    ];
    clientState.statuses = [
      { platform: "slack", label: "Slack", configured: true, enabled: true },
    ];
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
    });
    expect(container.textContent).toContain("Could not load data");
    expect(container.textContent).toContain("HTTP 503");
    expect(container.textContent).not.toContain("Not configured");
    const retry = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Try again"),
    );
    await act(async () => retry?.click());
    expect(container.textContent).not.toContain("Could not load data");
    expect(container.textContent).toContain("Connected");
  });

  it("renders catalog-backed channel cards", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Slack");
    expect(container.textContent).toContain("Slack description");
    expect(container.textContent).toContain("Email");
    expect(container.textContent).toContain("Email description");
    expect(container.textContent).not.toContain("Discord");
    expect(
      container.querySelector(
        'a[href="/_agent-native/integrations/slack/manifest"]',
      ),
    ).toBeNull();
    const slackTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Slack"),
    );
    expect(slackTrigger).toBeDefined();
    await act(async () => {
      slackTrigger?.click();
      await Promise.resolve();
    });
    const managedTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Managed Slack workspaces"),
    );
    await act(async () => {
      managedTrigger?.click();
      await Promise.resolve();
    });
    const credentialsTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Credentials"),
    );
    await act(async () => {
      credentialsTrigger?.click();
      await Promise.resolve();
    });
    expect(
      container.querySelector(
        'a[href="/_agent-native/integrations/slack/manifest"]',
      )?.textContent,
    ).toContain("Agent manifest");
    expect(container.textContent).toContain(
      "enables Slack's Agent view and direct messages",
    );
    expect(
      container.querySelector(
        'a[href="/_agent-native/integrations/slack/oauth/start"]',
      ),
    ).toBeNull();
    expect(
      [...container.querySelectorAll("button")].find((button) =>
        button.textContent?.includes("Add to Slack"),
      )?.disabled,
    ).toBe(true);
    expect(container.textContent).toContain(
      "Save the required Slack app credentials below",
    );
    expect(container.textContent).toContain("Slack Bot Token (legacy)");
  });

  it("shows connected and alternative credential states", async () => {
    clientState.statuses = [
      { platform: "slack", label: "Slack", configured: true, enabled: true },
    ];
    clientState.envStatuses = [
      {
        key: "SLACK_BOT_TOKEN",
        label: "Slack Bot Token",
        required: true,
        configured: true,
      },
      {
        key: "SLACK_CLIENT_ID",
        label: "Slack OAuth Client ID",
        required: true,
        configured: true,
      },
      {
        key: "RESEND_API_KEY",
        label: "Resend API Key",
        required: true,
        configured: true,
      },
      {
        key: "SENDGRID_API_KEY",
        label: "SendGrid API Key",
        required: true,
        configured: false,
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Connected");
    const slackTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Slack"),
    );
    await act(async () => {
      slackTrigger?.click();
      await Promise.resolve();
    });
    const managedTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Managed Slack workspaces"),
    );
    await act(async () => {
      managedTrigger?.click();
      await Promise.resolve();
    });
    const credentialsTrigger = [...container.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Credentials"),
    );
    await act(async () => {
      credentialsTrigger?.click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("Saved");
    expect(
      container.querySelector(
        'a[href="/_agent-native/integrations/slack/oauth/start"]',
      ),
    ).not.toBeNull();
    expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("Save credentials");
  });

  it("shows when Slack rejects the saved bot token", async () => {
    clientState.statuses = [
      {
        platform: "slack",
        label: "Slack",
        configured: true,
        enabled: true,
        details: {
          hasToken: true,
          botTokenHealth: "revoked",
          botTokenError: "invalid_auth",
        },
      },
    ];
    clientState.envStatuses = [
      {
        key: "SLACK_BOT_TOKEN",
        label: "Slack Bot Token",
        required: false,
        configured: true,
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Token rejected");
    expect(container.textContent).not.toContain("Connected");
    for (const label of ["Slack", "Credentials", "Slack Bot Token (legacy)"]) {
      const trigger = [...container.querySelectorAll("button")].find((button) =>
        button.textContent.includes(label),
      );
      await act(async () => {
        trigger?.click();
        await Promise.resolve();
      });
    }
    expect(container.textContent).toContain("Slack rejected the bot token");
    expect(container.textContent).toContain("Slack answered invalid_auth.");
    expect(container.textContent).not.toContain("Messages are flowing");
    expect(container.textContent).toContain("Rejected");
  });

  it("keeps a connected managed workspace's status when the legacy token is rejected", async () => {
    clientState.statuses = [
      {
        platform: "slack",
        label: "Slack",
        configured: true,
        enabled: true,
        details: {
          hasToken: true,
          botTokenHealth: "revoked",
          botTokenError: "invalid_auth",
        },
      },
    ];
    clientState.envStatuses = [
      {
        key: "SLACK_BOT_TOKEN",
        label: "Slack Bot Token",
        required: false,
        configured: true,
      },
    ];
    clientState.installations = [
      {
        id: "installation-1",
        platform: "slack",
        status: "connected",
        health: "healthy",
        teamId: "T123",
        teamName: "Example workspace",
        scopes: ["chat:write"],
        updatedAt: "2026-11-26T12:00:00Z",
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Connected");
    expect(container.textContent).not.toContain("Token rejected");
    for (const label of ["Slack", "Credentials", "Slack Bot Token (legacy)"]) {
      const trigger = [...container.querySelectorAll("button")].find((button) =>
        button.textContent.includes(label),
      );
      await act(async () => {
        trigger?.click();
        await Promise.resolve();
      });
    }
    expect(container.textContent).toContain("Messages are flowing");
    expect(container.textContent).not.toContain("Slack answered invalid_auth.");
    expect(container.textContent).toContain("Rejected");
  });

  it("shows a rejected server-wide token as setup this workspace hasn't finished", async () => {
    clientState.statuses = [
      {
        platform: "slack",
        label: "Slack",
        configured: false,
        enabled: true,
        details: {
          hasToken: true,
          botTokenShared: true,
          botTokenHealth: "revoked",
          botTokenError: "account_inactive",
        },
      },
    ];
    clientState.envStatuses = [
      {
        key: "SLACK_BOT_TOKEN",
        label: "Slack Bot Token",
        required: false,
        configured: true,
      },
      {
        key: "SLACK_CLIENT_ID",
        label: "Slack OAuth Client ID",
        required: true,
        configured: true,
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Not configured");
    expect(container.textContent).not.toContain("Token rejected");
    expect(container.textContent).not.toContain("Connected");
    for (const label of ["Slack", "Credentials", "Slack Bot Token (legacy)"]) {
      const trigger = [...container.querySelectorAll("button")].find((button) =>
        button.textContent.includes(label),
      );
      await act(async () => {
        trigger?.click();
        await Promise.resolve();
      });
    }
    expect(container.textContent).toContain("Finish setup to connect");
    expect(container.textContent).toContain("1 saved");
    expect(container.textContent).not.toContain("Messages are flowing");
    expect(container.textContent).not.toContain("Slack rejected the bot token");
    expect(container.textContent).not.toContain("Reinstall the Slack app");
    expect(container.textContent).toContain(
      "Slack answered account_inactive. The bot token this server provides doesn't work",
    );
    expect(container.textContent).not.toContain("Rejected");
    expect(
      container.querySelector(
        'input[placeholder="Enter Slack Bot Token (legacy)"]',
      ),
    ).not.toBeNull();
  });

  it("refreshes Slack's status after its last managed workspace is disconnected", async () => {
    const details = {
      hasToken: true,
      botTokenShared: true,
      botTokenHealth: "revoked",
      botTokenError: "account_inactive",
    };
    clientState.statuses = [
      {
        platform: "slack",
        label: "Slack",
        configured: true,
        enabled: true,
        details,
      },
    ];
    clientState.installations = [
      {
        id: "installation-1",
        platform: "slack",
        status: "connected",
        health: "healthy",
        teamId: "T123",
        teamName: "Example workspace",
        scopes: ["chat:write"],
        updatedAt: "2026-11-26T12:00:00Z",
      },
    ];

    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Connected");
    for (const label of ["Slack", "Managed Slack workspaces"]) {
      const trigger = [...container.querySelectorAll("button")].find((button) =>
        button.textContent.includes(label),
      );
      await act(async () => {
        trigger?.click();
        await Promise.resolve();
      });
    }
    expect(container.textContent).toContain("Messages are flowing");

    clientState.statuses = [
      {
        platform: "slack",
        label: "Slack",
        configured: false,
        enabled: true,
        details,
      },
    ];
    clientState.installations = [];
    const disconnect = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Disconnect",
    );
    const statusReads = vi.mocked(listIntegrationStatuses).mock.calls.length;
    await act(async () => {
      disconnect?.click();
      await vi.waitFor(() =>
        expect(
          vi.mocked(listIntegrationStatuses).mock.calls.length,
        ).toBeGreaterThan(statusReads),
      );
    });

    expect(container.textContent).toContain("Not configured");
    expect(container.textContent).toContain("Finish setup to connect");
    expect(container.textContent).not.toContain("Connected");
    expect(container.textContent).not.toContain("Messages are flowing");
  });

  async function openSlackCredentials() {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MessagingSetupPanel />
        </TooltipProvider>,
      );
      await Promise.resolve();
    });
    for (const label of ["Slack", "Credentials"]) {
      const trigger = [...container.querySelectorAll("button")].find((button) =>
        button.textContent?.includes(label),
      );
      await act(async () => {
        trigger?.click();
        await Promise.resolve();
      });
    }
    const input = container.querySelector<HTMLInputElement>(
      'input[placeholder="Enter Slack OAuth Client ID"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "client-id");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    return [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Save credentials",
    )!;
  }

  it("saves an owner's or admin's channel credentials for the organization", async () => {
    saveScope.scope = "org";
    saveScope.canChoose = true;
    const save = await openSlackCredentials();

    expect(container.querySelector('[data-who-field="org"]')).not.toBeNull();
    await act(async () => {
      save.click();
      await Promise.resolve();
    });

    expect(saveIntegrationEnvVars).toHaveBeenCalledWith(
      [{ key: "SLACK_CLIENT_ID", value: "client-id" }],
      { scope: "org" },
    );
  });

  it("saves a member's channel credentials personally with no picker", async () => {
    const save = await openSlackCredentials();

    expect(container.querySelector("[data-who-field]")).toBeNull();
    await act(async () => {
      save.click();
      await Promise.resolve();
    });

    expect(saveIntegrationEnvVars).toHaveBeenCalledWith(
      [{ key: "SLACK_CLIENT_ID", value: "client-id" }],
      { scope: "user" },
    );
  });

  it("keeps Save off until the role is read", async () => {
    saveScope.scope = null;
    const save = await openSlackCredentials();

    expect(save.disabled).toBe(true);
  });
});

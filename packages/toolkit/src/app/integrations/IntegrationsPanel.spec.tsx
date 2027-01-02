// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mcpMocks = vi.hoisted(() => ({
  isMcpServersPending: vi.fn(() => false),
  useCreateMcpServer: vi.fn(),
  useDeleteMcpServer: vi.fn(),
  useMcpServers: vi.fn(),
  useReconnectMcpServer: vi.fn(),
}));

const reconnectMutation = vi.hoisted(() => vi.fn());

const integrationMocks = vi.hoisted(() => ({
  useIntegrationStatus: vi.fn(),
}));

vi.mock("../resources/McpIntegrationDialog.js", () => ({
  McpIntegrationDialog: () => null,
}));

vi.mock("@agent-native/core/client/resources/mcp-integration-catalog", () => ({
  isMcpIntegrationCatalogAvailable: () => false,
  getDefaultMcpIntegrations: () => [
    {
      id: "context7",
      name: "Context7",
      provider: "context7",
      description: "Fetch current library docs in agent chats.",
      descriptionKey: "mcpIntegrations.catalog.context7.description",
      useCase: "documentation",
      url: "https://mcp.context7.com/mcp",
      authMode: "none",
      connectionMode: "direct",
      availability: "ready",
      logoUrl: "",
    },
    {
      id: "builder-cms",
      name: "Builder.io",
      provider: "builder",
      description: "Search Builder Publish and Hybrid Space content.",
      descriptionKey: "mcpIntegrations.catalog.builder.description",
      useCase: "content models",
      url: "https://mcp.builder.io/mcp/publish",
      authMode: "oauth",
      connectionMode: "oauth",
      availability: "ready",
      logoUrl: "",
    },
  ],
}));

vi.mock("@agent-native/core/client/resources/use-mcp-servers", () => mcpMocks);

vi.mock(
  "@agent-native/core/client/integrations/useIntegrationStatus",
  () => integrationMocks,
);

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) => {
    const messages: Record<string, string> = {
      "mcpIntegrations.connectionError": "Connection error",
      "mcpIntegrations.connectionErrorReason": "Reason: {{reason}}",
      "mcpIntegrations.reconnect": "Reconnect",
      "mcpIntegrations.reconnecting": "Reconnecting…",
      "mcpIntegrations.reconnectFailed": "Reconnect failed: {{error}}",
      "mcpIntegrations.connect": "Connect",
      "mcpIntegrations.searchPlaceholder": "Search integrations",
      "integrations.manage": "Manage",
      "integrations.connectedSection": "Connected",
      "integrations.availableSection": "Available integrations",
      "agentChat.setup.reconnectBuilder": "Reconnect Builder.io",
      "agentChat.setup.askAdminReconnectBuilder":
        "Ask a workspace admin to reconnect Builder.io",
      "agentChat.settingsShell.integrations.reconnectRequired":
        "Reconnect required",
    };
    return (messages[key] ?? String(options?.defaultValue ?? key)).replace(
      /\{\{(\w+)\}\}/g,
      (_match, name: string) => String(options?.[name] ?? ""),
    );
  },
}));

import { IntegrationsPanel } from "./IntegrationsPanel.js";

describe("IntegrationsPanel MCP connection errors", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.history.replaceState({}, "", "/settings/integrations");

    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [],
        org: [
          {
            id: "fullstory-1",
            scope: "org",
            name: "fullstory",
            url: "https://fullstory.example/mcp",
            authMode: "headers",
            createdAt: 1,
            mergedId: "org-acme-fullstory",
            status: {
              state: "error",
              error:
                "The MCP server rejected the request. Reconnect or update the required Authorization header.",
            },
          },
        ],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isLoading: false,
    });
    mcpMocks.useCreateMcpServer.mockReturnValue({ mutateAsync: vi.fn() });
    mcpMocks.useDeleteMcpServer.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
    reconnectMutation.mockReset();
    reconnectMutation.mockResolvedValue({ ok: true });
    mcpMocks.useReconnectMcpServer.mockReturnValue({
      mutateAsync: reconnectMutation,
    });
    integrationMocks.useIntegrationStatus.mockReturnValue({
      statuses: [],
      loading: false,
      refetch: vi.fn(),
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("reconnects a saved personal Builder grant from Connected apps using OAuth", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("connection-status/builder")
          ? Response.json({
              configured: true,
              builderEnabled: true,
              credentialSource: "user",
              effective: "personal",
              grants: {
                personal: {
                  connectedAt: 1,
                  needsReconnect: false,
                  restricted: false,
                },
              },
              canConnect: { org: false, personal: true },
              canDisconnect: true,
              connectUrl: "/_agent-native/builder/connect?_an_connect=test",
              agentNativeProvisioningEnabled: true,
            })
          : Response.json({}),
      ),
    );
    const popup = {
      closed: false,
      close: vi.fn(),
      document: document.implementation.createHTMLDocument(),
      location: { href: "" },
    };
    const openPopup = vi.fn(() => popup);
    vi.stubGlobal("open", openPopup);

    await act(async () => root.render(<IntegrationsPanel />));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    const manage = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Manage Builder.io connection"]',
    );
    expect(manage).not.toBeNull();
    act(() => manage?.click());
    const reconnect = [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === "Reconnect Builder.io",
    );
    expect(reconnect).toBeDefined();
    await act(async () => reconnect?.click());

    expect(openPopup).toHaveBeenCalledOnce();
    const url = new URL(popup.location.href);
    expect(url.pathname).toBe("/_agent-native/builder/connect");
    expect(url.searchParams.get("scope")).toBe("personal");
    expect(document.body.textContent).not.toContain("Create and activate");
  });

  it("offers scoped disconnect for an expired stored connection", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("connection-status/builder")) {
        return Response.json({
          configured: false,
          builderEnabled: true,
          effective: null,
          grants: { org: { connectedAt: 1, needsReconnect: true } },
          canConnect: { org: true, personal: false },
          builderReauthorizationRequired: true,
          connectError: { message: "Connection expired", at: Date.now() },
        });
      }
      return Response.json({ disconnected: "org" });
    });
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(<IntegrationsPanel />));
    await vi.waitFor(() =>
      expect(
        container.querySelector(
          'button[aria-label="Manage Builder.io connection"]',
        ),
      ).not.toBeNull(),
    );
    act(() =>
      (
        container.querySelector(
          'button[aria-label="Manage Builder.io connection"]',
        ) as HTMLButtonElement
      ).click(),
    );
    act(() =>
      Array.from(document.body.querySelectorAll("button"))
        .find((button) => button.textContent?.trim() === "Disconnect")
        ?.click(),
    );
    await act(async () =>
      Array.from(document.body.querySelectorAll("button"))
        .find((button) => button.textContent?.trim() === "Confirm disconnect")
        ?.click(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/actions/manage-builder-connection"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ disconnect: "org" }),
      }),
    );
  });

  it("shows an expired org Builder.io connection under Connected with admin guidance for non-admin members", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: { user: [], org: [], orgId: "acme", role: "member" },
      isError: false,
      isLoading: false,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("connection-status/builder")
          ? Response.json({
              configured: false,
              builderEnabled: true,
              effective: null,
              grants: { org: { connectedAt: 1, needsReconnect: true } },
              canConnect: { org: false, personal: false },
              builderReauthorizationRequired: true,
            })
          : Response.json({}),
      ),
    );
    await act(async () => root.render(<IntegrationsPanel />));
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Reconnect required"),
    );

    const connectedSection = Array.from(
      container.querySelectorAll("section"),
    ).find(
      (section) => section.querySelector("h2")?.textContent === "Connected",
    );
    if (!connectedSection) throw new Error("Missing Connected section");
    expect(connectedSection.textContent).toContain("Builder.io");
    expect(connectedSection.textContent).toContain("Reconnect required");
    expect(connectedSection.textContent).toContain(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(
      Array.from(connectedSection.querySelectorAll("button")).find(
        (button) => button.textContent.trim() === "Reconnect",
      ),
    ).toBeUndefined();
  });

  it("shows admin guidance when authError is set without flagged grants and canConnect denies both scopes", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: { user: [], org: [], orgId: "acme", role: "member" },
      isError: false,
      isLoading: false,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("connection-status/builder")
          ? Response.json({
              configured: false,
              builderEnabled: true,
              effective: null,
              canConnect: { org: false, personal: false },
              builderReauthorizationRequired: true,
              authError: { message: "Connection expired", at: Date.now() },
            })
          : Response.json({}),
      ),
    );
    await act(async () => root.render(<IntegrationsPanel />));
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Reconnect required"),
    );

    const connectedSection = Array.from(
      container.querySelectorAll("section"),
    ).find(
      (section) => section.querySelector("h2")?.textContent === "Connected",
    );
    if (!connectedSection) throw new Error("Missing Connected section");
    expect(connectedSection.textContent).toContain(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(
      Array.from(connectedSection.querySelectorAll("button")).find(
        (button) => button.textContent.trim() === "Reconnect",
      ),
    ).toBeUndefined();
  });

  it("scopes the Manage menu reconnect to personal when an admin's personal grant needs reconnect", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("connection-status/builder")
          ? Response.json({
              configured: false,
              builderEnabled: true,
              effective: null,
              grants: {
                personal: {
                  connectedAt: 1,
                  needsReconnect: true,
                  restricted: false,
                },
              },
              canConnect: { org: true, personal: true },
              builderReauthorizationRequired: true,
            })
          : Response.json({}),
      ),
    );
    const popup = {
      closed: false,
      close: vi.fn(),
      document: document.implementation.createHTMLDocument(),
      location: { href: "" },
    };
    const openPopup = vi.fn(() => popup);
    vi.stubGlobal("open", openPopup);

    await act(async () => root.render(<IntegrationsPanel />));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    const manage = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Manage Builder.io connection"]',
    );
    expect(manage).not.toBeNull();
    act(() => manage?.click());
    const reconnect = [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === "Reconnect Builder.io",
    );
    expect(reconnect).toBeDefined();
    await act(async () => reconnect?.click());

    expect(openPopup).toHaveBeenCalledOnce();
    const url = new URL(popup.location.href);
    expect(url.pathname).toBe("/_agent-native/builder/connect");
    expect(url.searchParams.get("scope")).toBe("personal");
  });

  it("shows the connection cause and reconnects the saved server", async () => {
    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    expect(container.textContent).toContain(
      "Reason: The MCP server rejected the request. Reconnect or update the required Authorization header.",
    );
    const reconnectButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent?.includes("Reconnect"));
    expect(reconnectButton).toBeTruthy();

    await act(async () => {
      reconnectButton?.click();
    });

    expect(reconnectMutation).toHaveBeenCalledWith({
      id: "fullstory-1",
      scope: "org",
    });
  });

  it("uses generic reconnect for OAuth rows with non-401 errors", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [],
        org: [
          {
            id: "shared-docs",
            scope: "org",
            name: "Shared docs",
            url: "https://mcp.example.com/mcp",
            authMode: "oauth",
            createdAt: 1,
            status: { state: "error", error: "HTTP 403: Forbidden" },
          },
        ],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isLoading: false,
    });
    const reconnect = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync: reconnect });

    await act(async () => root.render(<IntegrationsPanel />));
    const reconnectButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent.trim() === "Reconnect");
    await act(async () => reconnectButton?.click());

    expect(reconnect).toHaveBeenCalledWith({ id: "shared-docs", scope: "org" });
  });

  it("renders the catalog while saved connections are still loading", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: undefined,
      isError: false,
      isLoading: true,
    });

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    expect(container.textContent).toContain("Available integrations");
    expect(container.textContent).toContain("Context7");
    expect(container.textContent).not.toContain(
      "Search Builder Publish and Hybrid Space content.",
    );
    expect(container.querySelector("#browser")).not.toBeNull();
    expect(container.textContent).not.toContain("settings.mcpClientSetup");
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });

  it("prefills the search from the q URL parameter", async () => {
    window.history.replaceState({}, "", "/settings/integrations?q=Notion");

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search integrations"]',
    );
    expect(search?.value).toBe("Notion");
    expect(container.textContent).not.toContain("Context7");
  });

  it("keeps connected integrations searchable", async () => {
    integrationMocks.useIntegrationStatus.mockReturnValue({
      statuses: [
        {
          platform: "slack",
          label: "Slack",
          enabled: true,
          configured: true,
        },
      ],
      loading: false,
      refetch: vi.fn(),
    });

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search integrations"]',
    );
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      valueSetter?.call(search, "Slack");
      search?.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(
      container.querySelector(
        'button[aria-label="Manage Slack (agent in channels)"]',
      ),
    ).not.toBeNull();
  });

  it("warns Slack webhook users to disable Socket Mode", async () => {
    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    const connectSlack = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Connect Slack (agent in channels)"]',
    );
    await act(async () => connectSlack?.click());

    expect(container.textContent).toContain("Turn off Socket Mode");
  });

  it("removes a channel's stored credentials as their owner", async () => {
    integrationMocks.useIntegrationStatus.mockReturnValue({
      statuses: [
        {
          platform: "slack",
          label: "Slack",
          enabled: false,
          configured: false,
          requiredEnvKeys: [
            {
              key: "SLACK_BOT_TOKEN",
              label: "Slack Bot Token",
              required: false,
            },
            {
              key: "SLACK_SIGNING_SECRET",
              label: "Slack Signing Secret",
              required: true,
            },
          ],
        },
      ],
      loading: false,
      refetch: vi.fn(),
    });
    const deletes: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === "DELETE") {
          deletes.push(url);
          return Response.json({ ok: true, removed: true });
        }
        if (url.endsWith("/_agent-native/secrets/adhoc")) {
          return Response.json([
            { name: "SLACK_BOT_TOKEN", scope: "workspace" },
            { name: "SLACK_SIGNING_SECRET", scope: "org" },
          ]);
        }
        return Response.json({});
      }),
    );

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Connect Slack (agent in channels)"]',
        )
        ?.click(),
    );

    const buttonWithText = (text: string) =>
      Array.from(container.querySelectorAll("button")).find(
        (button) => button.textContent?.trim() === text,
      );
    await act(async () => buttonWithText("secrets.removeCredentials")?.click());
    await act(async () => buttonWithText("secrets.confirmRemove")?.click());

    expect(deletes).toEqual([
      "/_agent-native/secrets/adhoc/SLACK_BOT_TOKEN?managedBy=channels",
    ]);
  });

  it("lists the variables the adapter reports, not a hardcoded set", async () => {
    integrationMocks.useIntegrationStatus.mockReturnValue({
      statuses: [
        {
          platform: "whatsapp",
          label: "WhatsApp",
          enabled: false,
          configured: false,
          requiredEnvKeys: [
            "WHATSAPP_ACCESS_TOKEN",
            "WHATSAPP_VERIFY_TOKEN",
            "WHATSAPP_PHONE_NUMBER_ID",
            "WHATSAPP_APP_SECRET",
          ].map((key) => ({ key, label: key, required: true })),
        },
      ],
      loading: false,
      refetch: vi.fn(),
    });

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Connect WhatsApp"]',
        )
        ?.click(),
    );

    const codes = Array.from(container.querySelectorAll("code")).map(
      (code) => code.textContent,
    );
    expect(codes).toEqual(
      expect.arrayContaining([
        "WHATSAPP_ACCESS_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_APP_SECRET",
      ]),
    );
    expect(codes).not.toContain("WHATSAPP_TOKEN");
  });

  it.each([
    ["Claude Cowork", "claude"],
    ["Claude Code", "claude-code"],
    ["Anthropic", "claude"],
    ["OpenAI", "chatgpt"],
    ["Codex", "codex"],
    ["OpenAI Codex", "codex"],
    ["Cursor", "cursor"],
    ["xAI", "grok"],
  ])("routes %s searches to the shared MCP guide", async (query, guide) => {
    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search integrations"]',
    );
    expect(search).not.toBeNull();
    await act(async () => {
      if (!search) return;
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      valueSetter?.call(search, query);
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(container.textContent).toContain("settings.mcpClientSetup");
    expect(container.textContent).not.toContain(
      "Let Claude Code call this agent via A2A",
    );
    expect(container.textContent).not.toContain(
      `No agent integrations match “${query.toLowerCase()}”`,
    );

    const connect = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Connect settings.mcpClientSetup"]',
    );
    expect(connect).toBeTruthy();
    await act(async () => connect?.click());
    expect(window.location.pathname).toBe("/settings/mcp");
    expect(new URLSearchParams(window.location.search).get("guide")).toBe(
      guide,
    );
  });

  it("keeps the MCP guide route inside the mounted app", async () => {
    vi.stubEnv("VITE_APP_BASE_PATH", "/content");
    window.history.replaceState({}, "", "/content/settings/integrations");

    await act(async () => {
      root.render(<IntegrationsPanel />);
    });

    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search integrations"]',
    );
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      valueSetter?.call(search, "Cursor");
      search?.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const connect = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Connect settings.mcpClientSetup"]',
    );
    await act(async () => connect?.click());

    expect(window.location.pathname).toBe("/content/settings/mcp");
    expect(new URLSearchParams(window.location.search).get("guide")).toBe(
      "cursor",
    );
  });
});

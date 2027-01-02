// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import englishMessages from "../i18n/catalogs/en-US.js";
import type { SettingsAppIntegration } from "../settings/SettingsTabsPage.js";
import type { SettingsShellContextValue } from "../settings/shell/context.js";

const mcpMocks = vi.hoisted(() => ({
  isMcpServersPending: vi.fn(() => false),
  useCreateMcpServer: vi.fn(),
  useDeleteMcpServer: vi.fn(),
  useMcpServers: vi.fn(),
  useReconnectMcpServer: vi.fn(),
}));

const builderMocks = vi.hoisted(() => ({
  useBuilderStatus: vi.fn(),
  useBuilderConnectFlow: vi.fn(),
}));

const dialogMocks = vi.hoisted(() => ({
  McpIntegrationDialog: vi.fn(() => null),
}));

const oauthMocks = vi.hoisted(() => ({
  startMcpOAuthReconnect: vi.fn(),
}));

vi.mock("../resources/McpIntegrationDialog.js", () => dialogMocks);
vi.mock("./IntegrationsPanel.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./IntegrationsPanel.js")>()),
  startMcpOAuthReconnect: oauthMocks.startMcpOAuthReconnect,
}));
vi.mock("@agent-native/core/client/resources/use-mcp-servers", () => mcpMocks);
vi.mock("../settings/useBuilderStatus.js", () => builderMocks);
vi.mock("@agent-native/core/client/integrations/useIntegrationStatus", () => ({
  useIntegrationStatus: () => ({ statuses: [], loading: false, refetch() {} }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, options?: Record<string, unknown>): string => {
      const messages = englishMessages as Record<string, string>;
      const message =
        messages[key.replace(/^agentChat\./, "")] ??
        (key === "mcpIntegrations.searchPlaceholder"
          ? "Search integrations"
          : key);
      return message.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
        String(options?.[name] ?? ""),
      );
    },
}));

import { SettingsShellProvider } from "../settings/shell/context.js";
import { IntegrationsPage } from "./IntegrationsPage.js";

describe("IntegrationsPage", () => {
  let container: HTMLDivElement;
  let root: Root;
  let navigate: ReturnType<typeof vi.fn>;
  let setHeader: ReturnType<typeof vi.fn>;

  function render(appIntegrations?: readonly SettingsAppIntegration[]) {
    const shell: SettingsShellContextValue = {
      route: { page: "integrations", sub: null },
      navigate: navigate as SettingsShellContextValue["navigate"],
      setHeader: setHeader as SettingsShellContextValue["setHeader"],
    };
    return act(async () => {
      root.render(
        <SettingsShellProvider value={shell}>
          <IntegrationsPage appName="Clips" appIntegrations={appIntegrations} />
        </SettingsShellProvider>,
      );
    });
  }

  function typeQuery(value: string) {
    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search integrations"]',
    );
    return act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(search, value);
      search?.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  const headings = () =>
    Array.from(container.querySelectorAll("h2")).map((h) => h.textContent);

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.history.replaceState({}, "", "/settings/integrations");
    navigate = vi.fn();
    setHeader = vi.fn();
    oauthMocks.startMcpOAuthReconnect.mockClear();
    mcpMocks.useMcpServers.mockReturnValue({
      data: { user: [], org: [], orgId: "acme", role: "member" },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    mcpMocks.useCreateMcpServer.mockReturnValue({ mutateAsync: vi.fn() });
    mcpMocks.useDeleteMcpServer.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync: vi.fn() });
    builderMocks.useBuilderStatus.mockReturnValue({
      status: { configured: false },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    builderMocks.useBuilderConnectFlow.mockReturnValue({
      connecting: false,
      start: vi.fn(),
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("recommends Builder.io first until it's connected", async () => {
    await render();

    expect(headings()[0]).toBe("Recommended");
    const builder = container.querySelector<HTMLAnchorElement>(
      'a[data-integration-tile="Builder.io"]',
    );
    expect(builder?.getAttribute("href")).toBe(
      "/settings/integrations/builder",
    );
    expect(builder?.querySelector("svg.tabler-icon-plus")).not.toBeNull();
    await act(async () => builder!.click());
    expect(navigate).toHaveBeenCalledWith("integrations", "builder");
  });

  it("moves Builder.io to Connected and drops the Recommended badge once connected", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: { configured: true },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    expect(headings()).not.toContain("Recommended");
    expect(headings()[0]).toBe("Connected");
    const builder = container.querySelector(
      '[data-integration-tile="Builder.io"]',
    );
    expect(builder).not.toBeNull();
    expect(builder?.querySelector("svg.tabler-icon-plus")).toBeNull();
  });

  it("shows a skeleton, not a guess, while the Builder.io status loads", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: null,
      loading: true,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    expect(headings()).not.toContain("Recommended");
    expect(headings()).not.toContain("Connected");
    expect(
      container.querySelector('[data-integration-tile="Builder.io"]'),
    ).toBeNull();
  });

  it("groups the catalog by category, four tiles each, then See more", async () => {
    await render();

    expect(headings()).toEqual(
      expect.arrayContaining([
        "Engineering",
        "Design",
        "Productivity",
        "Sales",
        "Support",
        "Analytics",
        "Finance",
      ]),
    );
    const engineering = container.querySelector("#integrations-engineering");
    expect(
      engineering?.querySelectorAll("[data-integration-tile]"),
    ).toHaveLength(4);
    const seeMore = Array.from(
      engineering?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent?.startsWith("See "));
    expect(seeMore?.textContent).toMatch(/^See .+, .+, and more$/);
    await act(async () => seeMore?.click());
    expect(
      engineering?.querySelectorAll("[data-integration-tile]").length,
    ).toBeGreaterThan(4);
  });

  it("has no messaging channels, Email row, or Builder Publish entry", async () => {
    await render();

    const text = container.textContent ?? "";
    expect(text).not.toContain("Telegram");
    expect(text).not.toContain("WhatsApp");
    expect(text).not.toContain("Google Docs");
    expect(text).not.toContain("agent in channels");
    expect(text).not.toContain("Resend or SendGrid");
    expect(text).not.toContain("Builder.io Publish");
    // Slack's search tools (the MCP integration) stay.
    expect(
      container.querySelector('[data-integration-tile="Slack"]'),
    ).not.toBeNull();
  });

  it("links the footnote to the MCP server page", async () => {
    await render();

    expect(container.textContent).toContain(
      "These are tools the agent uses. To use Clips from Claude, ChatGPT, or Cursor, see MCP server.",
    );
    const link = Array.from(container.querySelectorAll("a")).find(
      (anchor) => anchor.textContent === "MCP server",
    );
    await act(async () => link?.click());
    expect(navigate).toHaveBeenCalledWith("mcp", null);
  });

  it("puts Add custom integration in the page header", async () => {
    await render();

    const header = setHeader.mock.calls.at(-1)?.[0] as {
      action?: React.ReactElement<{ children: React.ReactNode }>;
    } | null;
    expect(header?.action).toBeTruthy();
  });

  it("shows connected servers under Connected", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "internal-docs",
            scope: "user",
            name: "Internal docs",
            url: "https://mcp.example.com/mcp",
            authMode: "headers",
            createdAt: 1,
            status: { state: "connected", toolCount: 3 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isLoading: false,
    });
    await render();

    expect(headings()).toEqual(
      expect.arrayContaining(["Recommended", "Connected"]),
    );
    expect(container.textContent).toContain("Internal docs");
  });

  it("opens a connected remote MCP server's detail page from its tile", async () => {
    // Steve, 11/6: the connected "notion" tile had no way in — only a "…" menu — so a
    // connected remote MCP server could not be viewed, edited or reconnected. A catalog
    // integration that is connected must open the same page its catalog tile would.
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "notion-personal",
            scope: "user",
            name: "notion",
            url: "https://mcp.notion.com/mcp",
            authMode: "oauth",
            createdAt: 1,
            status: { state: "connected", toolCount: 77 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isLoading: false,
    });
    await render();

    const link = container.querySelector<HTMLAnchorElement>(
      '[data-connected-server-link="notion"]',
    );
    expect(link).not.toBeNull();
    expect(link?.getAttribute("href")).toContain("/integrations/notion");
    await act(async () => {
      link?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });
    expect(navigate).toHaveBeenCalledWith("integrations", "notion");
  });

  it("opens a custom connected server from its tile too, under its own slug", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "custom-1",
            scope: "user",
            name: "Internal Docs",
            url: "https://mcp.example.com/mcp",
            authMode: "headers",
            createdAt: 1,
            status: { state: "connected", toolCount: 3 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isLoading: false,
    });
    await render();

    const link = container.querySelector<HTMLAnchorElement>(
      '[data-connected-server-link="Internal Docs"]',
    );
    expect(link?.getAttribute("href")).toContain("/integrations/internal-docs");
    await act(async () => {
      link?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });
    expect(navigate).toHaveBeenCalledWith("integrations", "internal-docs");
  });

  it("starts Connected from an empty state when nothing is connected", async () => {
    await render();

    const empty = container.querySelector(
      "[data-integrations-connected-empty]",
    );
    expect(empty?.textContent).toContain("Nothing connected yet");
    expect(empty?.textContent).toContain(
      "Connect a tool below and the agent can use it in chat.",
    );
  });

  it("confirms before removing a connected server, naming who loses it", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useDeleteMcpServer.mockReturnValue({
      isPending: false,
      mutateAsync,
    });
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "internal-docs",
            scope: "user",
            name: "Internal docs",
            url: "https://mcp.example.com/mcp",
            authMode: "headers",
            createdAt: 1,
            status: { state: "connected", toolCount: 3 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();

    expect(
      container.querySelector("[data-integrations-connected-empty]"),
    ).toBeNull();
    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="More actions for Internal docs"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const remove = Array.from(
      document.querySelectorAll('[role="menuitem"]'),
    ).find((item) => item.textContent === "Remove") as HTMLElement;
    await act(async () => remove.click());
    expect(mutateAsync).not.toHaveBeenCalled();

    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("Remove Internal docs?");
    expect(dialog?.textContent).toContain(
      "The agent stops using Internal docs for you.",
    );
    const confirm = Array.from(dialog!.querySelectorAll("button")).find(
      (button) => button.textContent === "Remove",
    ) as HTMLButtonElement;
    await act(async () => confirm.click());
    expect(mutateAsync).toHaveBeenCalledWith({
      id: "internal-docs",
      scope: "user",
    });
  });

  it.each([
    [
      "a connected server with an unusable tool",
      {
        state: "connected",
        toolCount: 2,
        error: 'Tool "broken" is unavailable.',
      },
    ],
    [
      "a disconnected server with a network error",
      {
        state: "error",
        error: "Could not reach that MCP server.",
      },
    ],
    [
      "a server with an HTTP permission denial",
      {
        state: "error",
        error:
          "HTTP 403: The MCP server rejected the request. Reconnect or update the required Authorization header.",
      },
    ],
    [
      "a server with an unreadable saved connection",
      {
        state: "error",
        error: "A saved connection could not be decrypted.",
      },
    ],
  ] as const)(
    "uses generic reconnect for OAuth servers with %s",
    async (_description, status) => {
      const mutateAsync = vi.fn().mockResolvedValue(undefined);
      mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync });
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
              status,
            },
          ],
          orgId: "acme",
          role: "member",
        },
        isError: false,
        isSuccess: true,
        isLoading: false,
      });
      await render();

      const tile = container.querySelector(
        '[data-connected-server="Shared docs"]',
      );
      const inlineReconnect = Array.from(
        tile?.querySelectorAll("button") ?? [],
      ).find((button) => button.textContent === "Reconnect");
      expect(inlineReconnect).toBeDefined();
      await act(async () => inlineReconnect?.click());
      expect(oauthMocks.startMcpOAuthReconnect).not.toHaveBeenCalled();
      expect(mutateAsync).toHaveBeenCalledWith({
        id: "shared-docs",
        scope: "org",
      });

      const trigger = tile?.querySelector<HTMLButtonElement>(
        'button[aria-label="More actions for Shared docs"]',
      );
      expect(trigger).not.toBeNull();
      await act(async () => {
        trigger?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
      const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
      expect(items.map((item) => item.textContent)).toEqual(["Reconnect"]);
      await act(async () => (items[0] as HTMLElement).click());
      expect(oauthMocks.startMcpOAuthReconnect).not.toHaveBeenCalled();
      expect(mutateAsync).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    [
      "the authorization refusal sentence",
      "HTTP 401: The MCP server rejected the request. Reconnect or update the required Authorization header.",
    ],
    [
      "an empty error body fallback",
      "HTTP 401: Could not connect to that MCP server.",
    ],
    ["an invalid_token body", "HTTP 401: invalid_token"],
  ])("starts OAuth reconnect for %s", async (_description, error) => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync });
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
            status: {
              state: "connected",
              toolCount: 2,
              error,
            },
          },
        ],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();

    const tile = container.querySelector(
      '[data-connected-server="Shared docs"]',
    );
    const inlineReconnect = Array.from(
      tile?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent === "Reconnect");
    expect(inlineReconnect).toBeDefined();
    await act(async () => inlineReconnect?.click());
    expect(oauthMocks.startMcpOAuthReconnect).toHaveBeenCalledTimes(1);
    expect(oauthMocks.startMcpOAuthReconnect).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "shared-docs", scope: "org" }),
    );
    expect(mutateAsync).not.toHaveBeenCalled();

    const trigger = tile?.querySelector<HTMLButtonElement>(
      'button[aria-label="More actions for Shared docs"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent)).toEqual(["Reconnect"]);
    await act(async () => (items[0] as HTMLElement).click());
    expect(oauthMocks.startMcpOAuthReconnect).toHaveBeenCalledTimes(2);
    expect(oauthMocks.startMcpOAuthReconnect).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "shared-docs", scope: "org" }),
    );
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("keeps generic reconnect after a transient OAuth reconnect failure", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync });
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
            status: { state: "connected", toolCount: 2 },
          },
        ],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();

    const tile = container.querySelector(
      '[data-connected-server="Shared docs"]',
    );
    const trigger = tile?.querySelector<HTMLButtonElement>(
      'button[aria-label="More actions for Shared docs"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent)).toEqual(["Reconnect"]);
    await act(async () => (items[0] as HTMLElement).click());
    expect(oauthMocks.startMcpOAuthReconnect).not.toHaveBeenCalled();
    expect(mutateAsync).toHaveBeenCalledTimes(1);

    mutateAsync.mockRejectedValueOnce(
      new Error("Reconnect service unavailable"),
    );
    await act(async () => {
      trigger?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const retryItem = document.querySelector<HTMLElement>('[role="menuitem"]');
    await act(async () => retryItem?.click());
    expect(tile?.textContent).toContain(
      "Reconnect failed: Reconnect service unavailable",
    );

    const inlineReconnect = Array.from(
      tile?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent === "Reconnect");
    expect(inlineReconnect).toBeDefined();
    await act(async () => inlineReconnect?.click());
    expect(oauthMocks.startMcpOAuthReconnect).not.toHaveBeenCalled();
    expect(mutateAsync).toHaveBeenCalledTimes(3);
  });

  it("opens the connected row's own page, the way its catalog tile does", async () => {
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "notion",
            scope: "user",
            name: "Notion",
            url: "https://mcp.example.com/notion",
            authMode: "oauth",
            createdAt: 1,
            status: { state: "connected", toolCount: 4 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();
    const link = container.querySelector<HTMLAnchorElement>(
      '[data-connected-server-link="Notion"]',
    );
    expect(link).not.toBeNull();
    expect(link!.getAttribute("href")).toContain(
      "/settings/integrations/notion",
    );
  });

  it("offers Reconnect on a healthy connection too, so a stale token can be renewed without Remove", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync });
    mcpMocks.useMcpServers.mockReturnValue({
      data: {
        user: [
          {
            id: "notion",
            scope: "user",
            name: "Notion",
            url: "https://mcp.example.com/notion",
            authMode: "oauth",
            createdAt: 1,
            status: { state: "connected", toolCount: 4 },
          },
        ],
        org: [],
        orgId: "acme",
        role: "member",
      },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();

    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="More actions for Notion"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const items = Array.from(
      document.querySelectorAll('[role="menuitem"]'),
    ).map((item) => item.textContent);
    expect(items).toContain("Reconnect");
    expect(items).toContain("Remove");
  });

  it("starts OAuth again for an OAuth server whose connection was refused", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync });
    oauthMocks.startMcpOAuthReconnect.mockReset();
    const server = {
      id: "shared-docs",
      scope: "org",
      name: "Shared docs",
      url: "https://mcp.example.com/mcp",
      authMode: "oauth",
      createdAt: 1,
      status: {
        state: "error",
        error:
          "HTTP 401: The MCP server rejected the request. Reconnect or update the required Authorization header.",
      },
    };
    mcpMocks.useMcpServers.mockReturnValue({
      data: { user: [], org: [server], orgId: "acme", role: "member" },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
    await render();

    const trigger = container.querySelector<HTMLButtonElement>(
      '[data-connected-server="Shared docs"] button[aria-label="More actions for Shared docs"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent)).toEqual(["Reconnect"]);
    await act(async () => (items[0] as HTMLElement).click());

    expect(oauthMocks.startMcpOAuthReconnect).toHaveBeenCalledWith(server);
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("filters to matching tiles and says when nothing matches", async () => {
    await render();

    await typeQuery("linear");
    expect(
      container.querySelector('[data-integration-tile="Linear"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-integration-tile="Figma"]'),
    ).toBeNull();

    await typeQuery("zzz-nothing");
    expect(container.textContent).toContain(
      "No integrations match. Try another name.",
    );
  });

  it("opens an integration's own page from its tile, never a full-screen dialog", async () => {
    await render();

    const figma = container.querySelector<HTMLAnchorElement>(
      'a[data-integration-tile="Figma"]',
    );
    expect(figma?.getAttribute("href")).toBe("/settings/integrations/figma");
    await act(async () => figma!.click());
    expect(navigate).toHaveBeenCalledWith("integrations", "figma");
    // Only the Add custom integration dialog is mounted, and it's a modal.
    for (const call of dialogMocks.McpIntegrationDialog.mock.calls) {
      const props = (call as unknown[])[0] as Record<string, unknown>;
      expect(props.presentation).toBe("modal");
      expect(props.open).toBe(false);
    }
  });

  it("lists the app's own connections under Connected or Recommended, each opening its page", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: { configured: true },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    const appIntegration = (
      id: string,
      name: string,
      connected: boolean | null,
    ): SettingsAppIntegration => ({ id, name, connected, content: null });
    await render([
      appIntegration("dbt", "dbt Cloud", true),
      appIntegration("warehouse", "Warehouse", null),
    ]);

    const section = (name: string) =>
      container
        .querySelector(`[data-integration-tile="${name}"]`)
        ?.closest("section")
        ?.querySelector("h2")?.textContent;
    expect(section("dbt Cloud")).toBe("Connected");
    // An unknown status is not shown as connected.
    expect(section("Warehouse")).toBe("Recommended");

    const dbt = container.querySelector<HTMLAnchorElement>(
      'a[data-integration-tile="dbt Cloud"]',
    );
    if (!dbt) throw new Error("No dbt Cloud tile");
    expect(dbt.getAttribute("href")).toBe("/settings/integrations/dbt");
    await act(async () => dbt.click());
    expect(navigate).toHaveBeenCalledWith("integrations", "dbt");

    await typeQuery("warehouse");
    expect(
      container.querySelector('[data-integration-tile="Warehouse"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-integration-tile="dbt Cloud"]'),
    ).toBeNull();
  });

  it("lets a modified click open the page in a new tab", async () => {
    await render();

    const linear = container.querySelector<HTMLAnchorElement>(
      'a[data-integration-tile="Linear"]',
    );
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      metaKey: true,
    });
    await act(async () => linear!.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("places an expired Builder.io org grant under Connected with a Reconnect CTA for admins", async () => {
    const start = vi.fn();
    builderMocks.useBuilderConnectFlow.mockReturnValue({
      connecting: false,
      start,
    });
    builderMocks.useBuilderStatus.mockReturnValue({
      status: {
        configured: false,
        builderReauthorizationRequired: true,
        grants: { org: { connectedAt: 1, needsReconnect: true } },
        canConnect: { org: true, personal: false },
      },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    const tile = container.querySelector(
      '[data-integration-tile="Builder.io"]',
    );
    if (!tile) throw new Error("Missing Builder.io tile");
    expect(tile.closest("section")?.querySelector("h2")?.textContent).toBe(
      "Connected",
    );
    expect(
      container.querySelector("[data-integrations-connected-empty]"),
    ).toBeNull();
    expect(tile.textContent).toContain("Reconnect required");
    expect(builderMocks.useBuilderConnectFlow).toHaveBeenCalledWith({
      provisionAccount: false,
      trackingSource: "settings_integrations_page",
    });
    const reconnect = Array.from(tile.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Reconnect",
    );
    expect(reconnect).toBeDefined();
    await act(async () => reconnect?.click());
    expect(start).toHaveBeenCalledWith({
      provisionAccount: false,
      trackingSource: "settings_integrations_page",
      scope: "org",
    });
  });

  it("places an expired Builder.io org grant under Connected with admin guidance and no Reconnect button for non-admin members", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: {
        configured: false,
        builderReauthorizationRequired: true,
        grants: { org: { connectedAt: 1, needsReconnect: true } },
        canConnect: { org: false, personal: false },
      },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    const tile = container.querySelector(
      '[data-integration-tile="Builder.io"]',
    );
    if (!tile) throw new Error("Missing Builder.io tile");
    expect(tile.closest("section")?.querySelector("h2")?.textContent).toBe(
      "Connected",
    );
    expect(
      container.querySelector("[data-integrations-connected-empty]"),
    ).toBeNull();
    expect(tile.textContent).toContain("Reconnect required");
    expect(tile.textContent).toContain(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(tile.querySelectorAll("button").length).toBe(0);
  });

  it("shows admin guidance when builderReauthorizationRequired is set without flagged grants and canConnect denies both scopes", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: {
        configured: false,
        builderReauthorizationRequired: true,
        canConnect: { org: false, personal: false },
      },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    const tile = container.querySelector(
      '[data-integration-tile="Builder.io"]',
    );
    if (!tile) throw new Error("Missing Builder.io tile");
    expect(tile.textContent).toContain("Reconnect required");
    expect(tile.textContent).toContain(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(tile.querySelectorAll("button").length).toBe(0);
  });

  it("shows admin guidance when canConnect is missing instead of defaulting to org reconnect", async () => {
    builderMocks.useBuilderStatus.mockReturnValue({
      status: {
        configured: false,
        builderReauthorizationRequired: true,
        grants: { org: { connectedAt: 1, needsReconnect: true } },
      },
      loading: false,
      error: null,
      stale: false,
      refetch: vi.fn(),
    });
    await render();

    const tile = container.querySelector(
      '[data-integration-tile="Builder.io"]',
    );
    if (!tile) throw new Error("Missing Builder.io tile");
    expect(tile.textContent).toContain(
      "Ask a workspace admin to reconnect Builder.io",
    );
    expect(tile.querySelectorAll("button").length).toBe(0);
  });
});

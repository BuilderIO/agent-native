// @vitest-environment happy-dom

import React, { act, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import englishMessages from "../i18n/catalogs/en-US.js";
import type { SettingsShellContextValue } from "../settings/shell/context.js";
import type { SettingsPageContext } from "../settings/shell/registry.js";

const mcpMocks = vi.hoisted(() => ({
  isMcpServersPending: vi.fn(() => false),
  useCreateMcpServer: vi.fn(),
  useDeleteMcpServer: vi.fn(),
  useMcpServers: vi.fn(),
  useReconnectMcpServer: vi.fn(),
  formatMcpServerError: (error: unknown) =>
    error instanceof Error ? error.message : String(error),
}));
const dialogMocks = vi.hoisted(() => ({
  McpIntegrationDialog: vi.fn(() => null),
}));
const agent = vi.hoisted(() => ({ submitToAgent: vi.fn() }));
const keys = vi.hoisted(() => ({
  saveApiKeyValue: vi.fn(),
  removeApiKeyValue: vi.fn(),
}));
const secrets = vi.hoisted(() => ({
  listRegisteredSecrets: vi.fn(async (): Promise<unknown[]> => []),
}));
const oauth = vi.hoisted(() => ({
  navigateToMcpOAuthStart: vi.fn(() => true),
}));

vi.mock("@agent-native/core/client/resources/use-mcp-servers", () => mcpMocks);
vi.mock("../resources/McpIntegrationDialog.js", () => dialogMocks);
vi.mock("../shared/index.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../shared/index.js")>()),
  ...agent,
}));
vi.mock("../settings/api-keys/api-keys-client.js", () => keys);
vi.mock("@agent-native/core/client/secrets", () => secrets);
vi.mock("@agent-native/core/client/org/hooks", () => ({
  useOrg: () => ({ data: { orgName: "Acme" } }),
}));
vi.mock("@agent-native/core/client/integrations/useIntegrationStatus", () => ({
  useIntegrationStatus: () => ({ statuses: [], loading: false, refetch() {} }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock(
  "@agent-native/core/client/resources/mcp-integration-catalog",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@agent-native/core/client/resources/mcp-integration-catalog")
    >()),
    navigateToMcpOAuthStart: oauth.navigateToMcpOAuthStart,
  }),
);

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, options?: Record<string, unknown>): string => {
      const messages = englishMessages as Record<string, string>;
      const fallback: Record<string, string> = {
        "mcpIntegrations.connect": "Connect",
        "mcpIntegrations.connecting": "Connecting…",
        "mcpIntegrations.connected": "Connected",
        "mcpIntegrations.personal": "Personal",
        "mcpIntegrations.auth.oauth": "OAuth",
        "mcpIntegrations.status.beta": "Beta",
        "mcpIntegrations.viewSetup": "Open setup guide",
        "mcpIntegrations.toolsAvailable": "{{count}} tools available",
      };
      const message =
        messages[key.replace(/^agentChat\./, "")] ??
        fallback[key] ??
        (options?.defaultValue as string | undefined) ??
        key;
      return message.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
        String(options?.[name] ?? ""),
      );
    },
}));

import { SettingsShellProvider } from "../settings/shell/context.js";
import { IntegrationDetailPage } from "./IntegrationDetailPage.js";

const OWNER: SettingsPageContext = {
  role: "owner",
  isOwner: true,
  isAdmin: true,
  hasOrganization: true,
  soloDeploymentAdmin: false,
  appId: "clips",
  labs: {},
  flags: {},
};
const MEMBER: SettingsPageContext = {
  ...OWNER,
  role: "member",
  isOwner: false,
  isAdmin: false,
};

describe("IntegrationDetailPage", () => {
  let container: HTMLDivElement;
  let headerContainer: HTMLDivElement;
  let root: Root;
  let headerRoot: Root;
  let navigate: ReturnType<typeof vi.fn>;
  let setHeader: ReturnType<typeof vi.fn>;
  let createServer: ReturnType<typeof vi.fn>;

  function Providers({ children }: { children: ReactNode }) {
    const shell: SettingsShellContextValue = {
      route: { page: "integrations", sub: null },
      navigate: navigate as SettingsShellContextValue["navigate"],
      setHeader: setHeader as SettingsShellContextValue["setHeader"],
    };
    return (
      <SettingsShellProvider value={shell}>{children}</SettingsShellProvider>
    );
  }

  async function render(
    id: string,
    context = OWNER,
    extensionContent?: ReactNode,
  ) {
    await act(async () => {
      root.render(
        <Providers>
          <IntegrationDetailPage
            id={id}
            appName="Clips"
            context={context}
            extensionContent={extensionContent}
          />
        </Providers>,
      );
    });
  }

  function lastHeader() {
    return setHeader.mock.calls.at(-1)?.[0] as
      | { title?: ReactNode; action?: ReactNode }
      | null
      | undefined;
  }

  /** Render what the page handed the shell's header. */
  async function renderHeader() {
    const header = lastHeader();
    await act(async () => {
      headerRoot.render(
        <Providers>
          <span data-title="">{header?.title}</span>
          {header?.action ?? null}
        </Providers>,
      );
    });
    return {
      title: headerContainer.querySelector("[data-title]"),
      action: headerContainer.querySelector("button"),
    };
  }

  const rowText = (id: string) =>
    container.querySelector(`[id="${id}"]`)?.textContent ?? "";

  const typeInto = (input: HTMLInputElement, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

  function servers(user: unknown[] = [], role: "owner" | "member" = "owner") {
    mcpMocks.useMcpServers.mockReturnValue({
      data: { user, org: [], orgId: "acme", role },
      isError: false,
      isSuccess: true,
      isLoading: false,
    });
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    headerContainer = document.createElement("div");
    document.body.append(container, headerContainer);
    root = createRoot(container);
    headerRoot = createRoot(headerContainer);
    navigate = vi.fn();
    setHeader = vi.fn();
    createServer = vi.fn().mockResolvedValue(undefined);
    servers();
    mcpMocks.useCreateMcpServer.mockReturnValue({ mutateAsync: createServer });
    mcpMocks.useDeleteMcpServer.mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    });
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync: vi.fn() });
    keys.saveApiKeyValue.mockResolvedValue(undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    act(() => headerRoot.unmount());
    container.remove();
    headerContainer.remove();
    document.body.innerHTML = "";
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders the Figma integration detail page with its logo, prompts, callout, and groups", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    await render("figma");

    const { title, action } = await renderHeader();
    expect(title?.textContent).toBe("Figma");
    expect(title?.querySelector("img")?.getAttribute("src")).toMatch(
      /^data:image\//,
    );
    expect(action?.textContent).toBe("Add access token");

    const prompts = Array.from(
      container.querySelectorAll("[data-integration-hero] button"),
      (button) => button.textContent,
    );
    expect(prompts).toEqual([
      "FigmaSummarize the components in this Figma file",
      "FigmaList the color variables in our design system",
      "FigmaDescribe the layout of this frame",
    ]);
    expect(container.textContent).toContain(
      "The agent uses the access token you add, so it sees what that token can see.",
    );
    expect(
      container.querySelector("[data-integration-callout]")?.textContent,
    ).toContain("Connects with an access token");
    expect(rowText("who-can-use-it")).toContain(
      "Each person connects their own account.",
    );
    expect(rowText("sign-in")).toContain("Access token");
    expect(rowText("developer")).toContain("Figma");
    expect(rowText("category")).toContain("Design");
    // The token goes to Figma's REST API, not the restricted server.
    expect(container.querySelector('[id="server-url"]')).toBeNull();
    expect(
      container.querySelector('[id="documentation"] a')?.getAttribute("href"),
    ).toBe("https://developers.figma.com/docs/figma-mcp-server/");
  });

  it("renders optional app settings within the shared integration page", async () => {
    await render(
      "notion",
      OWNER,
      <section data-testid="app-integration-settings">
        Workspace settings
      </section>,
    );

    expect(
      container.querySelector('[data-testid="app-integration-settings"]')
        ?.textContent,
    ).toBe("Workspace settings");
    expect(container.querySelector("#connection")).not.toBeNull();
    expect(container.querySelector("#information")).not.toBeNull();
  });

  it("asks the agent when a prompt is clicked", async () => {
    await render("linear");
    const prompt = Array.from(
      container.querySelectorAll("[data-integration-hero] button"),
    ).find((button) =>
      button.textContent?.includes("What's left in the current cycle?"),
    ) as HTMLButtonElement;
    await act(async () => prompt.click());
    expect(agent.submitToAgent).toHaveBeenCalledWith(
      "What's left in the current cycle?",
    );
  });

  it("saves Figma's token as its API key, in a dialog on the page", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    await render("figma");
    const { action } = await renderHeader();
    await act(async () => action?.click());

    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Connect Figma");
    expect(dialog?.textContent).toContain(
      "Create a personal access token in Figma, then paste it here.",
    );
    const submit = dialog?.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );
    expect(submit?.disabled).toBe(true);
    await typeInto(
      dialog!.querySelector<HTMLInputElement>('input[type="password"]')!,
      "fake-figma-token",
    );
    await act(async () => submit?.click());

    expect(keys.saveApiKeyValue).toHaveBeenCalledWith({
      name: "FIGMA_ACCESS_TOKEN",
      value: "fake-figma-token",
      registered: true,
    });
    expect(createServer).not.toHaveBeenCalled();
    expect(oauth.navigateToMcpOAuthStart).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("shows a saved Figma token as connected instead of offering another", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    secrets.listRegisteredSecrets.mockResolvedValueOnce([
      { key: "FIGMA_ACCESS_TOKEN", status: "set", scope: "user" },
    ]);
    await render("figma");
    expect(lastHeader()?.action).toBeNull();
    expect(container.textContent).toContain("Connected");
    const remove = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Remove",
    );
    await act(async () => remove?.click());
    expect(keys.removeApiKeyValue).toHaveBeenCalledWith("FIGMA_ACCESS_TOKEN");
  });

  it("shows a saved token it can't decrypt as unreadable, with Remove", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    secrets.listRegisteredSecrets.mockResolvedValueOnce([
      { key: "FIGMA_ACCESS_TOKEN", status: "unreadable", scope: "user" },
    ]);
    await render("figma");
    expect(container.textContent).toContain("Unreadable");
    expect(container.textContent).toContain(
      "Saved, but this deployment can't decrypt it.",
    );
    const remove = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Remove",
    );
    await act(async () => remove?.click());
    expect(keys.removeApiKeyValue).toHaveBeenCalledWith("FIGMA_ACCESS_TOKEN");
  });

  it("offers a retry when the store answers that the token status is unknown", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    secrets.listRegisteredSecrets.mockResolvedValueOnce([
      { key: "FIGMA_ACCESS_TOKEN", status: "unknown" },
    ]);
    await render("figma");
    const action = lastHeader()?.action as ReactElement<{
      children: ReactNode;
    }>;
    expect(action.props.children).toBe("Try again");
  });

  it("offers a retry, never a token, while the saved-token status is unreadable", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    secrets.listRegisteredSecrets.mockRejectedValueOnce(new Error("down"));
    await render("figma");
    const action = lastHeader()?.action as ReactElement<{
      children: ReactNode;
      onClick: () => void;
    }>;
    expect(action.props.children).toBe("Try again");
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't check for a saved access token.",
    );

    secrets.listRegisteredSecrets.mockResolvedValueOnce([]);
    await act(async () => action.props.onClick());
    expect(secrets.listRegisteredSecrets).toHaveBeenCalledTimes(2);
    const retried = lastHeader()?.action as ReactElement<{
      children: ReactNode;
    }>;
    expect(retried.props.children).toBe("Add access token");
  });

  it.each(["slides", undefined])(
    "offers neither OAuth nor an unavailable token fallback in %s",
    async (template) => {
      vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template });
      await render("figma");
      expect(lastHeader()?.action).toBeNull();
      expect(rowText("sign-in")).toContain("Not available yet");
      expect(
        container.querySelector("[data-integration-callout]")?.textContent,
      ).toContain("Not available yet");
      expect(oauth.navigateToMcpOAuthStart).not.toHaveBeenCalled();
      expect(keys.saveApiKeyValue).not.toHaveBeenCalled();
      expect(createServer).not.toHaveBeenCalled();
    },
  );

  it("rejects a token submission if the app no longer supports that fallback", async () => {
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "design" });
    await render("figma");
    const { action } = await renderHeader();
    await act(async () => action?.click());
    const dialog = document.querySelector('[role="dialog"]')!;
    await typeInto(
      dialog.querySelector<HTMLInputElement>('input[type="password"]')!,
      "fake-figma-token",
    );
    vi.stubGlobal("__AGENT_NATIVE_CONFIG__", { template: "slides" });
    await act(async () =>
      dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click(),
    );
    expect(keys.saveApiKeyValue).not.toHaveBeenCalled();
    expect(createServer).not.toHaveBeenCalled();
    expect(oauth.navigateToMcpOAuthStart).not.toHaveBeenCalled();
  });

  it("connects a header integration with the token in its header", async () => {
    await render("github");
    const { action } = await renderHeader();
    await act(async () => action?.click());
    const dialog = document.querySelector('[role="dialog"]')!;
    await typeInto(
      dialog.querySelector<HTMLInputElement>('input[type="password"]')!,
      "fake-gh-token",
    );
    await act(async () =>
      dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click(),
    );
    expect(createServer).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "user",
        name: "GitHub",
        url: "https://api.githubcopilot.com/mcp/",
        headers: { Authorization: "Bearer fake-gh-token" },
      }),
    );
  });

  it("starts OAuth in a popup from Connect, without navigating away", async () => {
    await render("linear");
    const { action } = await renderHeader();
    expect(action?.textContent).toBe("Connect");
    await act(async () => action?.click());

    expect(oauth.navigateToMcpOAuthStart).toHaveBeenCalledTimes(1);
    const url = new URL(
      oauth.navigateToMcpOAuthStart.mock.calls[0]![0] as string,
      "http://localhost",
    );
    expect(url.searchParams.get("url")).toBe("https://mcp.linear.app/mcp");
    expect(url.searchParams.get("scope")).toBe("user");
    expect(navigate).not.toHaveBeenCalled();
    expect(rowText("sign-in")).toContain("OAuth");
  });

  it("connects an admin's server for the organization unless they pick Just me", async () => {
    await render("context7");
    const { action } = await renderHeader();
    await act(async () => action?.click());
    expect(createServer).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: "org" }),
    );
  });

  it("lets an admin share a public server with the organization", async () => {
    await render("context7");
    expect(rowText("who-can-use-it")).toContain(
      "A shared connection lets everyone in Acme use your access.",
    );
    const shared = Array.from(
      container.querySelectorAll<HTMLButtonElement>("#who-can-use-it button"),
    ).find((button) => button.textContent === "Acme");
    await act(async () => shared?.click());
    const { action } = await renderHeader();
    await act(async () => action?.click());
    expect(createServer).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "org",
        url: "https://mcp.context7.com/mcp",
      }),
    );
  });

  it("opens the readiness-gated setup dialog for HubSpot OAuth", async () => {
    servers([], "member");
    await render("hubspot", MEMBER);
    const { action } = await renderHeader();
    expect(action?.textContent).toBe("Connect");

    await act(async () => action?.click());

    expect(oauth.navigateToMcpOAuthStart).not.toHaveBeenCalled();
    const props = dialogMocks.McpIntegrationDialog.mock.calls.at(-1)?.[0] as {
      open: boolean;
      initialIntegrationId: string | null;
    };
    expect(props).toMatchObject({
      open: true,
      initialIntegrationId: "hubspot",
    });
    expect(createServer).not.toHaveBeenCalled();
  });

  it("preserves the supported personal OAuth flow for Canva members", async () => {
    const id = "canva";
    servers([], "member");
    await render(id, MEMBER);
    const { action } = await renderHeader();
    expect(action?.textContent).toBe("Connect");
    expect(container.textContent).not.toContain(
      "An admin needs to set this up",
    );
    await act(async () => action?.click());
    expect(oauth.navigateToMcpOAuthStart).toHaveBeenCalledTimes(1);
    const url = new URL(
      oauth.navigateToMcpOAuthStart.mock.calls[0]![0] as string,
      "http://localhost",
    );
    expect(url.searchParams.get("scope")).toBe("user");
    expect(url.searchParams.get("url")).toBe("https://mcp.canva.com/mcp");
    expect(createServer).not.toHaveBeenCalled();
  });

  it("locks sharing for members", async () => {
    servers([], "member");
    await render("context7", MEMBER);
    expect(rowText("who-can-use-it")).toContain(
      "Only owners and admins can share it with Acme.",
    );
    expect(
      container.querySelector("#who-can-use-it svg.tabler-icon-lock"),
    ).not.toBeNull();
  });

  it.each(["vercel", "slack"])(
    "offers nothing to connect when %s hasn't approved the client",
    async (id) => {
      await render(id);
      expect(lastHeader()?.action).toBeNull();
      expect(
        container.querySelector("[data-integration-callout]")?.textContent,
      ).toContain("Not available yet");
      expect(container.querySelector('[id="server-url"]')).toBeNull();
    },
  );

  it("tells members an admin has to set up a workspace OAuth app", async () => {
    servers([], "member");
    await render("asana", MEMBER);
    expect(lastHeader()?.action).toBeNull();
    const callout = container.querySelector("[data-integration-callout]");
    expect(callout?.textContent).toContain("An admin needs to set this up");
    expect(callout?.textContent).toContain(
      "Ask an owner or admin in Acme to add Asana's client ID and secret.",
    );
  });

  it("opens provider setup in a modal for admins", async () => {
    await render("asana");
    const { action } = await renderHeader();
    expect(action?.textContent).toBe("Set up");
    await act(async () => action?.click());
    const props = (
      dialogMocks.McpIntegrationDialog.mock.calls.at(-1) as unknown[]
    )[0] as Record<string, unknown>;
    expect(props.open).toBe(true);
    expect(props.presentation).toBe("modal");
    expect(props.initialIntegrationId).toBe("asana");
  });

  it("shows a connection instead of Connect once connected", async () => {
    servers([
      {
        id: "linear",
        scope: "user",
        name: "Linear",
        url: "https://mcp.linear.app/mcp",
        authMode: "oauth",
        createdAt: 1,
        mergedId: "user:linear",
        status: { state: "connected", toolCount: 12 },
      },
    ]);
    await render("linear");
    expect(lastHeader()?.action).toBeNull();
    const row = container.querySelector(
      "#connection .agent-native-settings-row",
    );
    expect(row?.textContent).toContain("Connected");
    expect(row?.textContent).toContain("Personal · 12 tools available");
    expect(
      Array.from(
        row?.querySelectorAll("button") ?? [],
        (button) => button.textContent,
      ),
    ).toEqual(["Reconnect", "Remove"]);
  });

  it("opens a custom connected server by its slug, with Reconnect and Remove", async () => {
    // The tile links a custom integration (one added by URL, with no catalog entry) to a
    // slug of its name; this is that slug resolving back to the server, so the page has
    // the facts and the actions a built-in's page has.
    servers([
      {
        id: "custom-1",
        scope: "user",
        name: "Internal Docs",
        url: "https://mcp.example.com/mcp",
        authMode: "headers",
        createdAt: 1,
        mergedId: "user:custom-1",
        status: { state: "error", error: "the server refused the token" },
      },
    ]);
    await render("internal-docs");
    const detail = container.querySelector("[data-connected-server-detail]");
    expect(detail).not.toBeNull();
    expect(detail?.textContent).toContain("Internal Docs");
    expect(detail?.textContent).toContain("https://mcp.example.com/mcp");
    expect(detail?.textContent).toContain("Connection error");
    expect(detail?.textContent).toContain("the server refused the token");
    const labels = Array.from(detail?.querySelectorAll("button") ?? []).map(
      (button) => button.textContent?.trim(),
    );
    expect(labels).toContain("Reconnect");
    expect(labels).toContain("Remove");
  });

  it("uses generic reconnect for OAuth detail rows with non-401 errors", async () => {
    const reconnect = vi.fn().mockResolvedValue(undefined);
    mcpMocks.useReconnectMcpServer.mockReturnValue({ mutateAsync: reconnect });
    servers([
      {
        id: "custom-1",
        scope: "user",
        name: "Internal Docs",
        url: "https://mcp.example.com/mcp",
        authMode: "oauth",
        createdAt: 1,
        mergedId: "user:custom-1",
        status: { state: "error", error: "HTTP 403: Forbidden" },
      },
    ]);
    await render("internal-docs");

    const reconnectButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent.trim() === "Reconnect");
    await act(async () => reconnectButton?.click());

    expect(reconnect).toHaveBeenCalledWith({ id: "custom-1", scope: "user" });
  });

  it("marks a beta integration", async () => {
    await render("grafana");
    expect(rowText("status")).toContain("Beta");
  });

  it("keeps the breadcrumb on an id that isn't in the catalog", async () => {
    await render("not-a-real-integration");
    expect(lastHeader()?.title).toBe("Not found");
    expect(
      container.querySelector("[data-integration-not-found]")?.textContent,
    ).toBe("This integration isn't in the catalog.");
  });

  it("sends an old Integrations link for a channel to Channels", async () => {
    await render("telegram");
    expect(navigate).toHaveBeenCalledWith("channels", "telegram", {
      replace: true,
    });
    await render("google-workspace");
    expect(navigate).toHaveBeenCalledWith("channels", "google-docs", {
      replace: true,
    });
  });
});

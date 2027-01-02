// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { TooltipProvider } from "@agent-native/toolkit/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
import { SecretsSection } from "./SecretsSection.js";

const toolkitI18nCatalog = createToolkitI18nCatalog({ messages: {} });

const { mountFailurePaths, callActionMock } = vi.hoisted(() => ({
  mountFailurePaths: new Set<string>(),
  callActionMock: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction: callActionMock,
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (path: string) => {
    if (mountFailurePaths.has(path))
      throw new Error("Workspace mount unavailable");
    return path;
  },
  appMountedPath: (path: string) => path,
}));

vi.mock("../org/workspace-app-links.js", () => ({
  useOrgSwitcherAppLinks: () => ({
    isWorkspace: true,
    dispatchVaultHref: "/dispatch/vault",
    apps: [],
    isLoading: false,
    dispatchHref: "",
    dispatchAllAppsHref: "",
  }),
}));

const registeredSecrets = [
  {
    key: "OPENAI_API_KEY",
    label: "OpenAI API key",
    description: "OpenAI services",
    scope: "user",
    kind: "api-key",
    required: false,
    status: "set",
    source: "personal",
    managedHere: true,
    last4: "1234",
  },
  {
    key: "JEV_API_KEY",
    label: "Decision model (Jev)",
    description: "Semantic tool and skill selection",
    scope: "user",
    kind: "api-key",
    required: false,
    status: "unset",
  },
  {
    key: "BRAVE_SEARCH_API_KEY",
    label: "Brave Search API Key",
    description: "Web search through Brave",
    scope: "workspace",
    kind: "api-key",
    required: false,
    status: "unset",
  },
  {
    key: "TAVILY_API_KEY",
    label: "Tavily API Key",
    description: "Web search through Tavily",
    scope: "workspace",
    kind: "api-key",
    required: false,
    status: "unset",
  },
];

function findButton(text: string) {
  return Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent?.trim() === text,
  );
}

function renderSecretsSection(root: Root, focusKey?: string) {
  root.render(
    <AgentNativeI18nProvider
      catalog={toolkitI18nCatalog}
      persistPreference={false}
    >
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <TooltipProvider>
          <SecretsSection focusKey={focusKey} />
        </TooltipProvider>
      </QueryClientProvider>
    </AgentNativeI18nProvider>,
  );
}

async function click(element: Element | undefined | null) {
  expect(element).toBeTruthy();
  await act(async () => {
    element!.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

async function openNewMenu() {
  await click(findButton("New"));
}

async function openRow(label: string) {
  const toggle = Array.from(document.querySelectorAll("button")).find(
    (button) =>
      button.hasAttribute("aria-expanded") &&
      button.textContent?.includes(label),
  );
  await click(toggle);
}

const adminOrgMe = {
  email: "admin@example.test",
  orgId: "org-1",
  orgName: "Acme",
  role: "admin",
  icon: null,
  iconRevision: 0,
};

function mockFetchWithSecrets(
  secrets: unknown[],
  orgMe: unknown = adminOrgMe,
  customKeyName = "CUSTOM_TOKEN",
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/org/me")) return Response.json(orgMe);
      if (url.endsWith("/secrets/adhoc")) {
        return Response.json([
          {
            name: customKeyName,
            scope: "user",
            scopeId: "user-1",
            source: "personal",
            description: "Custom service",
            last4: "5678",
            createdAt: 1,
            updatedAt: 1,
          },
        ]);
      }
      return Response.json(secrets);
    }),
  );
}

describe("SecretsSection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mountFailurePaths.clear();
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    mockFetchWithSecrets(registeredSecrets);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    mountFailurePaths.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ["light", "rgb(71, 57, 130)", "rgb(255, 255, 255)"],
    ["dark", "rgb(245, 193, 193)", "rgb(11, 13, 20)"],
  ])(
    "uses the host's %s primary colors for saving a key",
    async (_theme, background, foreground) => {
      const themeStyles = document.createElement("style");
      themeStyles.textContent = `.bg-primary { background-color: ${background}; } .text-primary-foreground { color: ${foreground}; }`;
      document.head.appendChild(themeStyles);
      try {
        await act(async () => {
          renderSecretsSection(root, "TAVILY_API_KEY");
        });
        const save = findButton("Save");
        expect(save).toBeTruthy();
        expect(getComputedStyle(save!).backgroundColor).toBe(background);
        expect(getComputedStyle(save!).color).toBe(foreground);
      } finally {
        themeStyles.remove();
      }
    },
  );

  it("fails a stalled secrets response and retries it", async () => {
    vi.useFakeTimers();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let requestSignal: AbortSignal | null | undefined;
    let secretRequests = 0;
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      if (String(input).endsWith("/secrets/adhoc")) {
        return Promise.resolve(Response.json([]));
      }
      if (String(input).endsWith("/org/me")) {
        return Promise.resolve(Response.json(adminOrgMe));
      }
      secretRequests += 1;
      if (secretRequests === 1) {
        requestSignal = init?.signal;
        return Promise.resolve({
          ok: true,
          json: () =>
            new Promise<never>((_resolve, reject) => {
              requestSignal?.addEventListener(
                "abort",
                () => reject(new DOMException("Aborted", "AbortError")),
                { once: true },
              );
            }),
        } as Response);
      }
      return Promise.resolve(Response.json(registeredSecrets));
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(requestSignal?.aborted).toBe(true);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Please try again",
    );
    expect(consoleError).toHaveBeenCalledOnce();

    const retryButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Retry",
    );
    await click(retryButton);

    expect(secretRequests).toBe(2);
    expect(container.textContent).toContain("OpenAI API key");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("surfaces a synchronous ad hoc secret path failure and retries it", async () => {
    mountFailurePaths.add("/_agent-native/secrets/adhoc");

    await act(async () => {
      renderSecretsSection(root);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Couldn't load this. Please try again.",
    );
    expect(container.textContent).not.toContain("CUSTOM_TOKEN");

    mountFailurePaths.clear();
    await click(findButton("Retry"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain("CUSTOM_TOKEN");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("surfaces and recovers from a synchronous custom-key save path failure", async () => {
    await act(async () => {
      renderSecretsSection(root);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await openNewMenu();
    const customItem = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((item) => item.textContent?.includes("Custom key"));
    await click(customItem);

    const nameInput = container.querySelector<HTMLInputElement>(
      '[aria-label="Key name"]',
    );
    const valueInput = container.querySelector<HTMLInputElement>(
      '[aria-label="Secret value"]',
    );
    expect(nameInput).toBeTruthy();
    expect(valueInput).toBeTruthy();
    await act(async () => {
      const setInputValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      setInputValue.call(nameInput, "CUSTOM_TOOL_KEY");
      nameInput!.dispatchEvent(new Event("input", { bubbles: true }));
      setInputValue.call(valueInput, "safe-test-value");
      valueInput!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    mountFailurePaths.add("/_agent-native/secrets/adhoc");
    await click(findButton("Save"));
    expect(container.textContent).toContain(
      "Couldn't load this. Please try again.",
    );

    mountFailurePaths.clear();
    await click(findButton("Save"));
    expect(container.textContent).toContain("Key saved");
  });

  it("surfaces and recovers from a synchronous secret save path failure", async () => {
    await act(async () => {
      renderSecretsSection(root);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await openRow("OpenAI API key");
    await click(findButton("Rotate"));

    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="OpenAI API key"]',
    );
    expect(input).toBeTruthy();
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "replacement-test-key");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    mountFailurePaths.add("/_agent-native/secrets");
    await click(findButton("Save"));
    expect(container.textContent).toContain(
      "Couldn't load this. Please try again.",
    );

    mountFailurePaths.clear();
    await click(findButton("Save"));
    expect(container.textContent).toContain("Saved");
  });

  it("localizes a Figma file URL rejected by the secret validator", async () => {
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      const url = String(input);
      if (url.endsWith("/secrets/adhoc")) {
        return Promise.resolve(Response.json([]));
      }
      if (
        url.endsWith("/secrets/FIGMA_ACCESS_TOKEN") &&
        init?.method === "POST"
      ) {
        return Promise.resolve(
          Response.json(
            {
              error: "Paste a Figma access token, not a Figma file URL.",
              errorCode: "secret_rejected",
              validationCode: "figma_file_url_as_token",
            },
            { status: 400 },
          ),
        );
      }
      return Promise.resolve(
        Response.json([
          {
            key: "FIGMA_ACCESS_TOKEN",
            label: "Figma access token",
            scope: "user",
            kind: "api-key",
            required: false,
            status: "unset",
          },
        ]),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root, "FIGMA_ACCESS_TOKEN");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Figma access token"]',
    );
    expect(input).toBeTruthy();
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "https://www.figma.com/design/FileKey1/Checkout");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(findButton("Save"));

    expect(container.textContent).toContain(
      "Paste a Figma access token, not a Figma file URL.",
    );
  });

  it("shows the HTTP status when a secret save response is not JSON", async () => {
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      const url = String(input);
      if (url.endsWith("/org/me"))
        return Promise.resolve(Response.json(adminOrgMe));
      if (url.endsWith("/secrets/adhoc"))
        return Promise.resolve(Response.json([]));
      if (url.endsWith("/secrets/OPENAI_API_KEY") && init?.method === "POST") {
        return Promise.resolve(
          new Response("<html>Bad gateway</html>", {
            status: 502,
            headers: { "Content-Type": "text/html" },
          }),
        );
      }
      return Promise.resolve(Response.json(registeredSecrets));
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await openRow("OpenAI API key");
    await click(findButton("Rotate"));

    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="OpenAI API key"]',
    );
    expect(input).toBeTruthy();
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "replacement-test-key");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(findButton("Save"));

    expect(container.textContent).toContain("Save failed (502)");
    expect(container.textContent).not.toContain(
      "Couldn't load this. Please try again.",
    );
  });

  it("aborts the request on unmount without logging a load error", async () => {
    vi.useFakeTimers();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let requestSignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      if (String(input).endsWith("/secrets/adhoc")) {
        return Promise.resolve(Response.json([]));
      }
      requestSignal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        requestSignal?.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true },
        );
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root);
    });
    await act(async () => {
      root.render(null);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(requestSignal?.aborted).toBe(true);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("keeps key cards and save feedback visible during their refresh", async () => {
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      const url = String(input);
      if (url.endsWith("/secrets/adhoc")) {
        return Promise.resolve(Response.json([]));
      }
      if (url.endsWith("/secrets/OPENAI_API_KEY") && init?.method === "POST") {
        return Promise.resolve(Response.json({}));
      }
      return Promise.resolve(Response.json(registeredSecrets));
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root);
    });
    await openRow("OpenAI API key");
    await click(findButton("Rotate"));

    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="OpenAI API key"]',
    );
    expect(input).toBeTruthy();
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "new-test-key");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(findButton("Save"));

    expect(container.textContent).toContain("OpenAI API key");
    expect(container.textContent).toContain("Saved");
  });

  it.each([
    "CUSTOM_TOKEN",
    "SERVICE_CONNECTOR_CREDENTIAL_0123456789ABCDEF0123456789ABCDEF_ACCESS_TOKEN",
    "workspace.privateKey.11111111-2222-4333-8444-555555555555",
  ])(
    "formats configured key %s while keeping unset providers behind New",
    async (name) => {
      mockFetchWithSecrets(registeredSecrets, adminOrgMe, name);
      await act(async () => {
        renderSecretsSection(root);
      });

      expect(container.textContent).toContain("OpenAI API key");
      expect(
        Array.from(container.querySelectorAll("code")).map(
          (element) => element.textContent,
        ),
      ).toContain(name);
      expect(container.textContent).not.toContain("Brave Search API Key");
      expect(container.textContent).not.toContain("Tavily API Key");
      expect(
        container.querySelector('input[placeholder="Paste key"]'),
      ).toBeNull();

      await openNewMenu();

      expect(document.body.textContent).toContain("Decision model (Jev)");
      expect(document.body.textContent).toContain("Brave Search API Key");
      expect(document.body.textContent).toContain("Tavily API Key");
      expect(document.body.textContent).toContain("Custom key");
      expect(document.body.textContent).not.toContain(
        "Choose a keyOpenAI API key",
      );
    },
  );

  it("opens only the selected preset or custom key form", async () => {
    await act(async () => {
      renderSecretsSection(root);
    });

    await openNewMenu();
    const braveItem = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((item) => item.textContent?.includes("Brave Search API Key"));
    await click(braveItem);

    expect(container.textContent).toContain("Brave Search API Key");
    expect(container.textContent).not.toContain("Tavily API Key");
    expect(
      container.querySelector('input[placeholder="Paste key"]'),
    ).toBeTruthy();

    await openNewMenu();
    const customItem = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((item) => item.textContent?.includes("Custom key"));
    await click(customItem);

    expect(
      container.querySelector('input[placeholder="Paste key"]'),
    ).toBeNull();
    expect(container.querySelector('[aria-label="Key name"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Secret value"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Scope"]')).toBeTruthy();
    expect(
      container.querySelector('[aria-label="Scope"]')?.textContent,
    ).toContain("Workspace");
  });

  it("saves a member's custom key personally without a scope picker", async () => {
    mockFetchWithSecrets(registeredSecrets, { ...adminOrgMe, role: "member" });
    await act(async () => {
      renderSecretsSection(root);
    });
    await openNewMenu();
    const customItem = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((item) => item.textContent?.includes("Custom key"));
    await click(customItem);

    expect(container.querySelector('[aria-label="Key name"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Scope"]')).toBeNull();
  });

  it("filters the key list as you search", async () => {
    await act(async () => {
      renderSecretsSection(root);
    });

    await openNewMenu();
    const search = document.querySelector<HTMLInputElement>(
      'input[placeholder="Search keys..."]',
    );
    expect(search).toBeTruthy();

    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(search, "tavily");
      search!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const optionText = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).map((item) => item.textContent ?? "");
    expect(optionText.some((text) => text.includes("Tavily API Key"))).toBe(
      true,
    );
    expect(
      optionText.some((text) => text.includes("Brave Search API Key")),
    ).toBe(false);
  });

  it("reveals and focuses an unset key requested by a deep link", async () => {
    await act(async () => {
      renderSecretsSection(root, "TAVILY_API_KEY");
    });

    expect(container.textContent).toContain("Tavily API Key");
    expect(container.textContent).not.toContain("Brave Search API Key");
    expect(container.querySelector('input[placeholder="Paste key"]')).toBe(
      document.activeElement,
    );
  });

  it("shows how a key authenticates and whose value is in use", async () => {
    mockFetchWithSecrets([
      {
        key: "STRIPE_SECRET_KEY",
        label: "Stripe secret key",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "workspace",
        managedHere: false,
        method: "api-key",
        secretScope: "org",
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).toContain("API key · Organization's");
  });

  it("explains an unreadable key and offers to remove it", async () => {
    mockFetchWithSecrets([
      {
        key: "STRIPE_SECRET_KEY",
        label: "Stripe secret key",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "unreadable",
        source: "workspace",
        error:
          "STRIPE_SECRET_KEY is saved, but this deployment can't decrypt it.",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root, "STRIPE_SECRET_KEY");
    });

    expect(container.textContent).toContain(
      "Saved, but this deployment can't decrypt it. Save it again or remove it.",
    );
    const remove = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Remove",
    );
    await act(async () => remove?.click());
    expect(container.textContent).toContain("Remove this saved value?");
  });

  it("draws the Set status in a shade that stays legible on a light card", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "vault",
        managedHere: false,
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    const pill = Array.from(container.querySelectorAll("span"))
      .filter((span) => span.textContent?.trim() === "Set · Vault")
      .at(-1);
    expect(pill).toBeTruthy();
    // green-500 on white is 2.2:1, under the 4.5:1 body-text floor; the light
    // theme needs the darker shade and dark mode keeps the bright one.
    expect(pill?.className).not.toMatch(/(^|\s)text-green-500(\s|$)/);
    expect(pill?.className).toContain("text-green-700");
    expect(pill?.className).toContain("dark:text-green-500");
  });

  it("shows a Vault-provided key as shadowed with no Rotate/Remove", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "vault",
        managedHere: false,
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).toContain("Set · Vault");

    await openRow("OpenAI API key");

    expect(container.textContent).toContain(
      "Managed in the workspace Vault. Every app in this workspace uses this value.",
    );
    expect(findButton("Rotate")).toBeUndefined();
    expect(findButton("Delete")).toBeUndefined();
  });

  it("offers a saved personal key back when the organization's answers instead", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "workspace",
        managedHere: false,
        personalUnused: "choice",
        last4: "1234",
      },
    ]);
    callActionMock.mockResolvedValue({
      key: "OPENAI_API_KEY",
      use: "personal",
    });

    await act(async () => {
      renderSecretsSection(root);
    });
    await openRow("OpenAI API key");

    expect(container.textContent).toContain(
      "Your personal key is saved, but the workspace value is used instead.",
    );
    expect(findButton("Use a personal key instead")).toBeUndefined();

    await click(findButton("Use mine"));
    expect(callActionMock).toHaveBeenCalledWith(
      "set-credential-choice",
      { key: "OPENAI_API_KEY", use: "personal" },
      { method: "POST" },
    );
  });

  it("says the organization requires its value when personal keys are restricted", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "vault",
        managedHere: false,
        personalUnused: "policy",
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });
    await openRow("OpenAI API key");

    expect(container.textContent).toContain(
      "Your personal key is saved, but your organization's admins require everyone to use the workspace Vault value.",
    );
    expect(findButton("Use mine")).toBeUndefined();
    expect(findButton("Use a personal key instead")).toBeUndefined();
  });

  it("shows a key its provider rejected as invalid, still with Rotate and Delete", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "invalid",
        error: "The provider rejected this key",
        rejectedAt: 1,
        source: "personal",
        managedHere: true,
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).toContain("Invalid");
    expect(container.textContent).toContain("••••1234");

    await openRow("OpenAI API key");

    expect(findButton("Rotate")).toBeTruthy();
    expect(findButton("Delete")).toBeTruthy();
  });

  it("adds a custom key by typed name from the New search", async () => {
    await act(async () => {
      renderSecretsSection(root);
    });

    await openNewMenu();
    const search = document.querySelector<HTMLInputElement>(
      'input[placeholder="Search keys..."]',
    );
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(search, "hubspot");
      search!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const customItem = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((item) => item.textContent?.includes("HUBSPOT"));
    expect(customItem?.textContent).toContain("Add “HUBSPOT” as a custom key");

    await click(customItem);

    const nameInput = container.querySelector<HTMLInputElement>(
      '[aria-label="Key name"]',
    );
    expect(nameInput?.value).toBe("HUBSPOT");
  });

  it("shows provider tiles when no key is set yet, and opens the picked row", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "unset",
      },
      {
        key: "ANTHROPIC_API_KEY",
        label: "Anthropic API key",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "unset",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).toContain("No keys yet.");
    expect(container.textContent).toContain(
      "Add a key to use your own accounts.",
    );

    const tile = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "OpenAI",
    );
    expect(tile?.querySelector("img")).toBeTruthy();
    await click(tile);

    expect(container.textContent).toContain("OpenAI API key");
    expect(container.querySelector('input[placeholder="Paste key"]')).toBe(
      document.activeElement,
    );
  });

  it("hides the provider tiles once a key is set", async () => {
    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).not.toContain("No keys yet.");
    expect(
      Array.from(container.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === "Brave",
      ),
    ).toBe(false);
  });

  it("shows how many more keys are under New past the first 8 tiles", async () => {
    mockFetchWithSecrets(
      Array.from({ length: 9 }, (_, i) => ({
        key: `PROVIDER_${i}_API_KEY`,
        label: `Provider ${i} API key`,
        scope: "user",
        kind: "api-key",
        required: false,
        status: "unset",
      })),
    );

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(container.textContent).toContain(
      "and 1 more under New, or add any custom key",
    );
  });

  it("shows the overrides note for a personal key shadowing the Vault", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "personal",
        managedHere: true,
        overrides: "vault",
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    await openRow("OpenAI API key");

    expect(container.textContent).toContain(
      "This personal key overrides the workspace Vault value. Remove it to use the Vault key.",
    );
    expect(findButton("Use the organization's")).toBeUndefined();
  });

  it("offers the organization's value when the active organization has one", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "personal",
        managedHere: true,
        overrides: "workspace",
        orgChoosable: true,
        last4: "1234",
      },
    ]);
    callActionMock.mockResolvedValue({ key: "OPENAI_API_KEY", use: "shared" });

    await act(async () => {
      renderSecretsSection(root);
    });
    await openRow("OpenAI API key");

    expect(container.textContent).toContain(
      "This personal key is used instead of the workspace value.",
    );
    await click(findButton("Use the organization's"));
    expect(callActionMock).toHaveBeenCalledWith(
      "set-credential-choice",
      { key: "OPENAI_API_KEY", use: "shared" },
      { method: "POST" },
    );
  });

  it("shows a key another page manages as read-only, naming its owner", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith("/secrets/adhoc")) {
          return Response.json([
            {
              name: "S3_BUCKET",
              scope: "workspace",
              scopeId: "org-1",
              source: "workspace",
              description: null,
              last4: "cket",
              createdAt: 1,
              updatedAt: 1,
              usedFor: [],
              managedBy: {
                id: "storage",
                owner: "File uploads and storage",
                route: "infra",
              },
            },
            {
              name: "CUSTOM_TOKEN",
              scope: "user",
              scopeId: "user-1",
              source: "personal",
              description: null,
              last4: "5678",
              createdAt: 1,
              updatedAt: 1,
              usedFor: [],
            },
          ]);
        }
        return Response.json(registeredSecrets);
      }),
    );

    await act(async () => {
      renderSecretsSection(root);
    });

    expect(
      container.querySelector(
        '[aria-label="Managed in File uploads and storage"]',
      ),
    ).toBeTruthy();
    // Only the unmanaged custom key keeps its trash button.
    expect(container.querySelectorAll(".tabler-icon-trash")).toHaveLength(1);
  });

  it("removes a same-named key at the scope of the row that was deleted", async () => {
    const row = (scope: "user" | "workspace", last4: string) => ({
      name: "GEMINI_API_KEY",
      scope,
      scopeId: scope === "user" ? "user-1" : "org-1",
      source: scope === "user" ? "personal" : "workspace",
      description: null,
      last4,
      createdAt: 1,
      updatedAt: 1,
      usedFor: [],
    });
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === "DELETE") return Response.json({ removed: true });
        if (url.endsWith("/secrets/adhoc")) {
          return Response.json([row("user", "1111"), row("workspace", "9999")]);
        }
        return Response.json(registeredSecrets);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      renderSecretsSection(root);
    });

    const trashButtons = Array.from(
      container.querySelectorAll(".tabler-icon-trash"),
    ).map((icon) => icon.closest("button"));
    expect(trashButtons).toHaveLength(2);
    await click(trashButtons[1]);
    expect(
      Array.from(container.querySelectorAll("button")).filter(
        (button) => button.textContent?.trim() === "Confirm",
      ),
    ).toHaveLength(1);
    await click(findButton("Confirm"));

    const deletes = fetchMock.mock.calls.filter(
      ([, init]) => init?.method === "DELETE",
    );
    expect(deletes.map(([url]) => String(url))).toEqual([
      "/_agent-native/secrets/adhoc/GEMINI_API_KEY?scope=workspace",
    ]);
  });

  it("retains solid primary styling and excludes hover:text-inherit on solid actions", async () => {
    mockFetchWithSecrets([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        description: "OpenAI services",
        scope: "user",
        kind: "api-key",
        required: false,
        status: "set",
        source: "personal",
        managedHere: true,
        last4: "1234",
      },
    ]);

    await act(async () => {
      renderSecretsSection(root);
    });

    await openRow("OpenAI API key");

    const rotateBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button"),
    ).find((btn) => btn.textContent?.includes("Rotate"));

    expect(rotateBtn).toBeDefined();

    const classes = rotateBtn!.className.split(/\s+/);
    expect(classes).not.toContain("hover:text-inherit");
    expect(classes).not.toContain("hover:bg-transparent");
  });
});

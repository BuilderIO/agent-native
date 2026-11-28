// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "./ui/tooltip";
import { WorkspaceAppCard } from "./workspace-app-card";

vi.mock("../../../core/dist/client/use-action.js", () => ({
  useActionMutation: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useActionQuery: () => ({
    data: {
      ownerEmail: "owner@example.com",
      orgId: null,
      visibility: "private",
      role: "owner",
      shares: [],
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(async () => undefined),
  }),
}));

vi.mock("../../../core/dist/client/i18n.js", () => ({
  useOptionalLocale: () => null,
  useT: () => (key: string, values?: Record<string, unknown>) =>
    String(values?.defaultValue ?? key),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: (action: string) => ({
    mutate:
      action === "update-workspace-app-metadata"
        ? metadataMutationState.mutate
        : vi.fn(),
    isPending: false,
  }),
  useActionQuery: () => ({
    data: { resources: [], counts: {} },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useOptionalLocale: () => null,
  useFormatters: () => ({
    formatDate: (value: string) => value,
  }),
  useT: () => (key: string, values?: Record<string, unknown>) =>
    String(values?.defaultValue ?? key),
}));

const frameState = vi.hoisted(() => ({ inBuilderFrame: false }));
const orgRoleState = vi.hoisted(() => ({ role: "owner" as string }));
const metadataMutationState = vi.hoisted(() => ({ mutate: vi.fn() }));

function LocationProbe() {
  const location = useLocation();
  return <output data-location-path>{location.pathname}</output>;
}

vi.mock("@agent-native/core/client/host", () => ({
  getClientSurface: () => "web",
  isInBuilderFrame: () => frameState.inBuilderFrame,
}));

vi.mock("@agent-native/core/client/org", () => ({
  useOrgRole: () => ({
    org: { orgId: "org-123" },
    role: orgRoleState.role,
    isLoading: false,
    error: null,
  }),
}));

function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("WorkspaceAppCard", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    frameState.inBuilderFrame = false;
    orgRoleState.role = "owner";
    metadataMutationState.mutate.mockClear();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("renders the configured catalog icon", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "crm-app",
                name: "CRM",
                path: "/crm-app",
                status: "ready",
                icon: "users",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });
    expect(container.querySelector("svg.tabler-icon-users")).not.toBeNull();
  });

  it("edits the app's when-to-use examples with the existing details form", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                status: "ready",
                whenToUse: [
                  "Explain this week's activation trend",
                  "Compare signup sources",
                ],
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });
    const editItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Edit details"));
    expect(editItem).not.toBeUndefined();

    await act(async () => editItem?.click());

    const whenToUse = document.querySelector<HTMLTextAreaElement>(
      "#app-when-to-use-analytics",
    );
    expect(whenToUse?.value).toBe(
      "Explain this week's activation trend\nCompare signup sources",
    );
    expect(document.body.textContent).toContain("When to use");
  });

  it("validates profile examples and normalizes description line breaks", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                status: "ready",
                whenToUse: ["Compare signup sources"],
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });
    const editItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Edit details"));
    await act(async () => editItem?.click());

    const examples = document.querySelector<HTMLTextAreaElement>(
      "#app-when-to-use-analytics",
    );
    const description = document.querySelector<HTMLTextAreaElement>(
      "#app-description-analytics",
    );
    const save = Array.from(
      document.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((button) => button.textContent?.includes("Save"));
    expect(examples).not.toBeNull();
    expect(description).not.toBeNull();
    expect(save).not.toBeNull();

    await act(async () => {
      setTextareaValue(
        examples!,
        Array.from({ length: 7 }, (_, i) => `Example ${i + 1}`).join("\n"),
      );
    });
    expect(save?.disabled).toBe(true);

    await act(async () => {
      setTextareaValue(examples!, `${"x".repeat(141)}\nValid example`);
    });
    expect(save?.disabled).toBe(true);

    await act(async () => {
      setTextareaValue(examples!, "Safe\u0001 example");
      setTextareaValue(description!, "First line\nSecond line");
    });
    expect(examples?.value).toBe("Safe example");
    expect(description?.value).toBe("First line Second line");
    expect(save?.disabled).toBe(false);
  });

  it("submits only the profile field that changed", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                description: "Original description",
                path: "/analytics",
                status: "ready",
                whenToUse: ["Compare signup sources"],
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });
    const editItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Edit details"));
    await act(async () => editItem?.click());

    const examples = document.querySelector<HTMLTextAreaElement>(
      "#app-when-to-use-analytics",
    );
    const form = examples?.closest("form");
    await act(async () => {
      setTextareaValue(examples!, "Track acquisition by channel");
      form?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(metadataMutationState.mutate).toHaveBeenCalledWith({
      appId: "analytics",
      whenToUse: ["Track acquisition by channel"],
    });
  });

  it("hides Edit details from members", async () => {
    orgRoleState.role = "member";
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });
    expect(
      Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).some((item) => item.textContent?.includes("Edit details")),
    ).toBe(false);
  });

  it("opens ready apps inline and keeps new-tab opening in the chevron menu", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                url: "https://analytics.agent-native.com",
                description: "Explore product and growth performance.",
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const openButton = container.querySelector<HTMLButtonElement>(
      ".app-open-actions__primary",
    );
    expect(openButton).not.toBeNull();
    expect(openButton?.textContent).toContain("Open");
    expect(container.querySelector('a[href="/analytics"]')).toBeNull();

    expect(container.querySelector(".app-open-actions__menu")).not.toBeNull();
    expect(document.body.textContent).not.toContain(
      "dispatch.pages.chatFirstOpenInNewTab",
    );
    expect(document.body.textContent).not.toContain("Add app");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".app-open-actions__menu")
        ?.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
        );
    });
    const newTabItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) =>
      item.textContent.includes("dispatch.pages.chatFirstOpenInNewTab"),
    );
    expect(newTabItem).not.toBeUndefined();
    expect(newTabItem?.getAttribute("href")).toBe(
      "https://analytics.agent-native.com/home",
    );
    expect(newTabItem?.getAttribute("target")).toBe("_blank");
    const openMenu = document.querySelector<HTMLElement>('[role="menu"]');
    expect(openMenu?.className).toContain("w-48");
    expect(openMenu?.className).toContain("min-w-max");
    expect(openMenu?.className).toContain("bg-popover");
    expect(openMenu?.className).toContain("shadow-md");
    expect(newTabItem?.querySelector("svg")).not.toBeNull();

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    expect(settingsButton).not.toBeNull();
    expect(settingsButton?.className).toContain("size-7");
    expect(
      container.querySelector(
        'button[aria-label="More actions for Analytics"]',
      ),
    ).toBeNull();
    expect(
      container.querySelector(
        'button[aria-label="View agent resources for Analytics"]',
      ),
    ).toBeNull();
  });

  it("opens mounted workspace apps at their published URL", async () => {
    frameState.inBuilderFrame = true;
    const originalParent = window.parent;
    const originalTop = window.top;
    const topWindow = { location: { href: "" } } as unknown as Window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: {},
    });
    Object.defineProperty(window, "top", {
      configurable: true,
      value: topWindow,
    });

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <TooltipProvider>
              <WorkspaceAppCard
                app={{
                  id: "feedback-leaderboard",
                  name: "Feedback leaderboard",
                  path: "/feedback-leaderboard",
                  homePath: "/",
                  url: "https://agent-workspace.builder.io/feedback-leaderboard/leaderboard",
                  status: "ready",
                }}
              />
            </TooltipProvider>
          </MemoryRouter>,
        );
      });

      const openButton = container.querySelector<HTMLButtonElement>(
        ".app-open-actions__primary",
      );
      expect(openButton).not.toBeNull();
      expect(openButton?.textContent).toContain("Open");
      expect(
        container.querySelector(
          'a[href="https://agent-workspace.builder.io/feedback-leaderboard/leaderboard"]',
        ),
      ).toBeNull();

      await act(async () => openButton?.click());
      expect(topWindow.location.href).toBe(
        "https://agent-workspace.builder.io/feedback-leaderboard/leaderboard",
      );
    } finally {
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: originalParent,
      });
      Object.defineProperty(window, "top", {
        configurable: true,
        value: originalTop,
      });
    }
  });

  it("opens Dispatch at its overview route instead of applying the app home", async () => {
    frameState.inBuilderFrame = true;
    const originalParent = window.parent;
    const originalTop = window.top;
    const topWindow = { location: { href: "" } } as unknown as Window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: {},
    });
    Object.defineProperty(window, "top", {
      configurable: true,
      value: topWindow,
    });

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <TooltipProvider>
              <WorkspaceAppCard
                app={{
                  id: "dispatch",
                  name: "Dispatch",
                  path: "/dispatch",
                  homePath: "/home",
                  isDispatch: true,
                  status: "ready",
                }}
              />
            </TooltipProvider>
          </MemoryRouter>,
        );
      });

      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(".app-open-actions__primary")
          ?.click(),
      );
      expect(topWindow.location.href).toBe(
        "http://localhost:3000/dispatch/overview",
      );
    } finally {
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: originalParent,
      });
      Object.defineProperty(window, "top", {
        configurable: true,
        value: originalTop,
      });
    }
  });

  it("keeps mounted workspace apps inline outside Builder", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <LocationProbe />
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "feedback-leaderboard",
                name: "Feedback leaderboard",
                path: "/feedback-leaderboard",
                url: "https://agent-workspace.builder.io/feedback-leaderboard/leaderboard",
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".app-open-actions__primary")
        ?.click(),
    );
    expect(container.querySelector("[data-location-path]")?.textContent).toBe(
      "/apps/feedback-leaderboard",
    );
  });

  it("opens in a new tab at the standalone app URL when registry url is Dispatch's host page", async () => {
    const origin = window.location.origin;
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "coach",
                name: "Coach",
                path: "/coach",
                homePath: "/",
                url: `${origin}/dispatch/apps/coach`,
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".app-open-actions__menu")
        ?.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
        );
    });

    const newTabItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) =>
      item.textContent.includes("dispatch.pages.chatFirstOpenInNewTab"),
    );
    expect(newTabItem?.getAttribute("href")).toBe("/coach");
    expect(newTabItem?.getAttribute("target")).toBe("_blank");
  });

  it("opens mounted workspace apps directly at their standalone root when inside an external iframe", async () => {
    const originalTop = window.top;
    const originalHref = window.location.href;
    const topWindow = { location: { href: "https://chatgpt.com/" } };
    Object.defineProperty(window, "top", {
      configurable: true,
      value: topWindow,
    });

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <LocationProbe />
            <TooltipProvider>
              <WorkspaceAppCard
                app={{
                  id: "coach",
                  name: "Coach",
                  path: "/coach",
                  homePath: "/",
                  url: `${window.location.origin}/dispatch/apps/coach`,
                  status: "ready",
                }}
              />
            </TooltipProvider>
          </MemoryRouter>,
        );
      });

      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(".app-open-actions__primary")
          ?.click(),
      );
      expect(topWindow.location.href).toBe("https://chatgpt.com/");
      expect(window.location.pathname).toBe("/coach");
    } finally {
      Object.defineProperty(window, "top", {
        configurable: true,
        value: originalTop,
      });
      window.history.replaceState({}, "", originalHref);
    }
  });

  it("falls back to the Dispatch route when top-window navigation is blocked", async () => {
    frameState.inBuilderFrame = true;
    const originalParent = window.parent;
    const originalTop = window.top;
    const location = {} as Location;
    Object.defineProperty(location, "href", {
      configurable: true,
      set: () => {
        throw new Error("Top navigation is blocked");
      },
    });
    const topWindow = { location } as unknown as Window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: {},
    });
    Object.defineProperty(window, "top", {
      configurable: true,
      value: topWindow,
    });

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <LocationProbe />
            <TooltipProvider>
              <WorkspaceAppCard
                app={{
                  id: "feedback-leaderboard",
                  name: "Feedback leaderboard",
                  path: "/feedback-leaderboard",
                  url: "https://agent-workspace.builder.io/feedback-leaderboard/leaderboard",
                  status: "ready",
                }}
              />
            </TooltipProvider>
          </MemoryRouter>,
        );
      });

      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(".app-open-actions__primary")
          ?.click(),
      );

      expect(container.querySelector("[data-location-path]")?.textContent).toBe(
        "/apps/feedback-leaderboard",
      );
    } finally {
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: originalParent,
      });
      Object.defineProperty(window, "top", {
        configurable: true,
        value: originalTop,
      });
    }
  });

  it("opens Share from the app settings menu instead of the card actions", async () => {
    const animationFrameCallbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      animationFrameCallbacks.push(callback);
      return animationFrameCallbacks.length;
    });

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <TooltipProvider>
              <WorkspaceAppCard
                app={{
                  id: "analytics",
                  name: "Analytics",
                  path: "/analytics",
                  status: "ready",
                }}
              />
            </TooltipProvider>
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });

    expect(container.querySelector('button[aria-label="Share"]')).toBeNull();

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    expect(settingsButton).not.toBeNull();

    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });

    const shareItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.trim() === "Share");
    expect(shareItem).not.toBeUndefined();

    await act(async () => shareItem?.click());

    expect(container.querySelector('button[aria-label="Share"]')).toBeNull();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(animationFrameCallbacks).toHaveLength(1);

    await act(async () => animationFrameCallbacks.shift()?.(0));

    expect(
      container.querySelector('button[aria-label="Share"]'),
    ).not.toBeNull();
    expect(
      document.body.querySelector("[data-agent-native-share-overlay]"),
    ).not.toBeNull();

    const shareButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Share"]',
    );
    expect(shareButton).not.toBeNull();

    await act(async () => shareButton?.click());
    expect(animationFrameCallbacks).toHaveLength(1);

    await act(async () => animationFrameCallbacks.shift()?.(0));
    expect(document.activeElement).toBe(settingsButton);
  });

  it("pins from a pressed button beside Open, not from the open menu", async () => {
    const onTogglePinned = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                status: "ready",
              }}
              isPinned
              onTogglePinned={onTogglePinned}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const pinButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="dispatch.pages.unpinApp"]',
    );
    expect(pinButton?.getAttribute("aria-pressed")).toBe("true");
    // The button stays visible while this is set, and on hover otherwise.
    expect(pinButton?.getAttribute("data-pinned")).toBe("true");
    const openActions = container.querySelector(".app-open-actions");
    expect(
      pinButton!.compareDocumentPosition(openActions!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await act(async () => pinButton?.click());
    expect(onTogglePinned).toHaveBeenCalledOnce();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".app-open-actions__menu")
        ?.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
        );
    });
    const menuItems = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).map((item) => item.textContent);
    expect(menuItems.length).toBeGreaterThan(0);
    expect(menuItems.join(" ")).not.toMatch(/pin/i);
  });

  it("labels per-app context as agent resources while preserving workspace scope", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                description: "Explore product and growth performance.",
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );

    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });
    const resourcesItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Agent resources"));
    expect(resourcesItem).not.toBeUndefined();
    const settingsMenu = document.querySelector<HTMLElement>('[role="menu"]');
    expect(settingsMenu?.className).toContain("w-48");
    expect(settingsMenu?.className).toContain("bg-popover");
    expect(settingsMenu?.className).toContain("shadow-md");
    expect(document.querySelectorAll('[role="menuitem"] svg').length).toBe(5);

    await act(async () => resourcesItem?.click());

    expect(document.body.textContent).toContain("Analytics agent resources");
    expect(document.body.textContent).toContain(
      "Workspace-scope agent resources are inherited at runtime.",
    );
    expect(document.body.textContent).toContain(
      "All-app agent resources live once at workspace scope",
    );
  });

  it("opens pending Builder apps in a new tab", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "new-app",
                name: "New app",
                path: "/new-app",
                builderUrl: "https://builder.example.com/projects/new-app",
                branchName: "pending-branch-id",
                status: "pending",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const appLink = container.querySelector<HTMLAnchorElement>(
      'a[href="https://builder.example.com/projects/new-app"]',
    );
    expect(appLink).not.toBeNull();
    expect(appLink?.getAttribute("href")).toBe(
      "https://builder.example.com/projects/new-app",
    );
    expect(appLink?.getAttribute("target")).toBe("_blank");
    expect(appLink?.getAttribute("rel")).toBe("noreferrer");
    expect(container.textContent).toContain("Open in Builder");
    expect(container.textContent).not.toContain("pending-branch-id");
    expect(container.querySelector(".app-open-actions")).toBeNull();
    expect(container.querySelector(".app-open-actions__menu")).toBeNull();
  });

  it("shows ownership metadata in the settings menu", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                createdAt: "2026-07-28T12:00:00.000Z",
                createdBy: "creator@example.com",
                owner: "owner@example.com",
                teams: ["Growth", "Operations"],
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    expect(settingsButton).not.toBeNull();

    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });

    expect(document.body.textContent).toContain("creator@example.com");
    expect(document.body.textContent).toContain("owner@example.com");
    expect(document.body.textContent).toContain("Growth, Operations");
    const renderedLabels = Array.from(
      document.querySelectorAll("span"),
      (span) => span.textContent,
    );
    expect(renderedLabels).not.toContain("agents.dashboardMetadataCreated");
    expect(renderedLabels).not.toContain("agents.notTracked");
  });

  it("hides metadata rows without tracked values", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TooltipProvider>
            <WorkspaceAppCard
              app={{
                id: "analytics",
                name: "Analytics",
                path: "/analytics",
                createdAt: "2026-07-28T12:00:00.000Z",
                createdBy: "Not tracked",
                teams: ["Not tracked"],
                status: "ready",
              }}
            />
          </TooltipProvider>
        </MemoryRouter>,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Settings for Analytics"]',
    );
    expect(settingsButton).not.toBeNull();

    await act(async () => {
      settingsButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });

    const renderedLabels = Array.from(
      document.querySelectorAll("span"),
      (span) => span.textContent,
    );
    expect(renderedLabels).not.toContain("agents.notTracked");
    expect(renderedLabels).not.toContain("agents.dashboardMetadataCreated");
    expect(renderedLabels).not.toContain("dispatch.pages.appMetadataOwner");
    expect(renderedLabels).not.toContain("dispatch.pages.appMetadataTeams");
  });
});

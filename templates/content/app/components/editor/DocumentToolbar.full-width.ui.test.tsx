// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { documentQueryKey } from "@/lib/document-query";

const mocks = vi.hoisted(() => ({
  saves: [] as unknown[],
  saveStatus: 200,
  holdSaves: false,
  releases: [] as Array<() => void>,
}));

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: vi.fn(async () => true),
}));
vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  trackEvent: vi.fn(),
}));
vi.mock("@agent-native/core/client/mcp-app-host", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/mcp-app-host")
  >()),
  useIsMcpAppWidgetEmbed: () => false,
  useIsMcpDirectoryWidgetReadOnlyEmbed: () => false,
  useIsMcpDirectoryWidgetWriteEmbed: () => false,
}));
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, options?: { count?: number }) =>
    options?.count === undefined ? key : `${key}:${options.count}`,
}));
vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sonner")>()),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@agent-native/toolkit/app/sharing", () => ({
  ShareButton: () => null,
}));

import { DocumentToolbar } from "./DocumentToolbar";

const PAGE = "wide-page";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("DocumentToolbar's Full width switch", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  async function renderToolbar(
    props: Partial<ComponentProps<typeof DocumentToolbar>> = {},
  ) {
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(DocumentToolbar, {
                documentId: PAGE,
                utilityPanel: null,
                onUtilityPanelChange: vi.fn(),
                ...props,
              }),
            ),
          ),
        ),
      ),
    );
  }

  async function openPageActions() {
    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editor.toolbar.morePageActions"]',
    );
    if (!trigger) throw new Error("The toolbar has no page actions menu.");
    await act(async () => {
      trigger.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerType: "mouse",
        }),
      );
    });
  }

  function fullWidthSwitch() {
    return Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]'),
    ).find((item) => item.textContent.includes("editor.toolbar.fullWidth"));
  }

  function requireFullWidthSwitch() {
    const item = fullWidthSwitch();
    if (!item) throw new Error("The menu has no Full width switch.");
    return item;
  }

  function cachedFullWidth() {
    return queryClient.getQueryData<{ fullWidth?: boolean }>(
      documentQueryKey(PAGE),
    )?.fullWidth;
  }

  async function settle() {
    for (let i = 0; i < 5; i += 1) {
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    }
  }

  beforeEach(() => {
    mocks.saves.length = 0;
    mocks.saveStatus = 200;
    mocks.holdSaves = false;
    mocks.releases.length = 0;
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const href = String(input);
        if (href.includes("/_agent-native/actions/set-document-full-width")) {
          mocks.saves.push(JSON.parse(String(init?.body)));
          if (mocks.holdSaves) {
            await new Promise<void>((resolve) => mocks.releases.push(resolve));
          }
          return mocks.saveStatus === 200
            ? json({ ok: true, id: PAGE, fullWidth: true, deepLink: "" })
            : json({ error: "Nope" }, mocks.saveStatus);
        }
        return json({});
      }),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    queryClient.setQueryData(documentQueryKey(PAGE), {
      id: PAGE,
      fullWidth: false,
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the page's state and saves a change on the page", async () => {
    await renderToolbar({ fullWidth: false });
    await openPageActions();

    const item = requireFullWidthSwitch();
    expect(item.getAttribute("aria-checked")).toBe("false");

    await act(async () => item.click());
    await settle();

    expect(mocks.saves).toEqual([{ id: PAGE, fullWidth: true }]);
    expect(cachedFullWidth()).toBe(true);
    expect(fullWidthSwitch()).toBeDefined();
  });

  it("puts the page back and says so when the save fails", async () => {
    mocks.saveStatus = 500;
    await renderToolbar({ fullWidth: false });
    await openPageActions();

    await act(async () => requireFullWidthSwitch().click());
    await settle();

    expect(mocks.saves).toHaveLength(1);
    expect(cachedFullWidth()).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(
      "editor.toolbar.fullWidthUpdateFailed",
      expect.anything(),
    );
  });

  it("saves quick clicks one at a time, so the last one wins", async () => {
    mocks.holdSaves = true;
    await renderToolbar({ fullWidth: false });
    await openPageActions();
    await act(async () => requireFullWidthSwitch().click());
    await settle();
    expect(mocks.saves).toEqual([{ id: PAGE, fullWidth: true }]);

    await renderToolbar({ fullWidth: true });
    await act(async () => requireFullWidthSwitch().click());
    await settle();
    expect(mocks.saves).toHaveLength(1);
    expect(cachedFullWidth()).toBe(false);

    await act(async () => mocks.releases.shift()?.());
    await settle();
    expect(mocks.saves).toEqual([
      { id: PAGE, fullWidth: true },
      { id: PAGE, fullWidth: false },
    ]);
    expect(cachedFullWidth()).toBe(false);

    await act(async () => mocks.releases.shift()?.());
    await settle();
    expect(cachedFullWidth()).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("reads on when the page is already wide", async () => {
    await renderToolbar({ fullWidth: true });
    await openPageActions();

    expect(requireFullWidthSwitch().getAttribute("aria-checked")).toBe("true");
  });

  it("leaves the switch out where a page can't change its width", async () => {
    await renderToolbar();
    await openPageActions();

    expect(fullWidthSwitch()).toBeUndefined();
  });
});

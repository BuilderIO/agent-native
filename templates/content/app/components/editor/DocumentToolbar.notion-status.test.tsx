// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

const mocks = vi.hoisted(() => ({
  startupSettled: false,
  fetchUrls: [] as string[],
  answerStatus: null as null | ((body: unknown, status?: number) => void),
  connectionResponse: null as null | Promise<{ body: unknown; status: number }>,
  answerConnection: null as null | ((body: unknown, status?: number) => void),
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
vi.mock(
  "@agent-native/core/client/use-after-paint",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@agent-native/core/client/use-after-paint")
    >()),
    useAfterStartup: () => mocks.startupSettled,
  }),
);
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
  useT: () => (key: string) => key,
  useLocale: () => ({ locale: "en-US" }),
}));
vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sonner")>()),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@agent-native/toolkit/app/sharing", () => ({
  ShareButton: () => null,
}));

import { documentSyncStatusQueryKey } from "@/hooks/use-notion";

import { DocumentToolbar } from "./DocumentToolbar";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("DocumentToolbar's Notion item before the sync status loads", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  async function renderToolbar() {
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
                documentId: "notion-fixture",
                documentTitle: "Roadmap",
                utilityPanel: null,
                onUtilityPanelChange: vi.fn(),
                readOnly: false,
                canEdit: true,
              }),
            ),
          ),
        ),
      ),
    );
    await act(async () => Promise.resolve());
  }

  async function openPageActions() {
    const trigger = container.querySelector<HTMLButtonElement>(
      '[aria-label="editor.toolbar.morePageActions"]',
    );
    if (!trigger) throw new Error("no page actions trigger");
    await act(async () => {
      trigger.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerType: "mouse",
        }),
      );
    });
    await act(async () => Promise.resolve());
  }

  function notionItem() {
    return Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) =>
      [
        "editor.toolbar.notionSync",
        "editor.toolbar.linkToNotion",
        "editor.toolbar.connectNotion",
      ].includes(item.textContent.trim()),
    );
  }

  function answerStatus(body: unknown, status?: number) {
    const answer = mocks.answerStatus;
    if (!answer) throw new Error("the sync status wasn't requested");
    mocks.answerStatus = null;
    answer(body, status);
  }

  function statusRequests() {
    return mocks.fetchUrls.filter((url) =>
      url.includes("refresh-notion-sync-status"),
    );
  }

  beforeEach(() => {
    mocks.startupSettled = false;
    mocks.fetchUrls.length = 0;
    mocks.answerStatus = null;
    mocks.connectionResponse = null;
    mocks.answerConnection = null;
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const href = String(input);
        if (href.includes("/_agent-native/actions/get-actions-batch")) {
          const { requests } = JSON.parse(String(init?.body)) as {
            requests: Array<{ action: string; query: string }>;
          };
          for (const { action } of requests) {
            mocks.fetchUrls.push(`/_agent-native/actions/${action}`);
          }
          const results = await Promise.all(
            requests.map(async ({ action }) => {
              if (
                action === "connect-notion-status" &&
                mocks.connectionResponse
              ) {
                return mocks.connectionResponse;
              }
              return {
                status: 200,
                body:
                  action === "connect-notion-status"
                    ? { connected: true }
                    : action === "search-notion-pages"
                      ? { results: [] }
                      : {},
              };
            }),
          );
          return json({ results });
        }
        mocks.fetchUrls.push(href);
        if (href.includes("connect-notion-status")) {
          if (mocks.connectionResponse) {
            const response = await mocks.connectionResponse;
            return json(response.body, response.status);
          }
          return json({ connected: true });
        }
        if (href.includes("search-notion-pages")) {
          return json({ results: [] });
        }
        if (href.includes("refresh-notion-sync-status")) {
          return new Promise<Response>((resolve) => {
            mocks.answerStatus = (body, status) => resolve(json(body, status));
          });
        }
        return json({});
      }),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("blocks setup while connection status is unresolved or failed, and recovers on retry", async () => {
    mocks.connectionResponse = new Promise((resolve) => {
      mocks.answerConnection = (body, status = 200) =>
        resolve({ body, status });
    });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    queryClient.setQueryData(documentSyncStatusQueryKey("notion-fixture"), {
      connected: false,
      pageId: null,
    });
    await renderToolbar();
    await openPageActions();
    expect(statusRequests()).toEqual([]);
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true);
    await vi.waitFor(() => {
      expect(notionItem()?.getAttribute("aria-busy")).toBe("true");
      expect(notionItem()?.querySelector(".animate-spin")).not.toBeNull();
    });
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.setUpNotion",
    );

    await act(async () =>
      mocks.answerConnection?.({ error: "unavailable" }, 500),
    );
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("database.retry"),
    );
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true);
    expect(notionItem()?.hasAttribute("aria-busy")).toBe(false);
    expect(notionItem()?.querySelector(".animate-spin")).toBeNull();
    expect(
      mocks.fetchUrls.some((url) => url.includes("/api/notion/auth-url")),
    ).toBe(false);

    mocks.connectionResponse = Promise.resolve({
      body: { connected: false },
      status: 200,
    });
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("database.retry"),
    );
    const retry = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent.trim() === "database.retry");
    await act(async () => retry?.click());
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    expect(notionItem()?.textContent.trim()).toBe(
      "editor.toolbar.connectNotion",
    );
    await act(async () => notionItem()?.click());
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("editor.toolbar.setUpNotion"),
    );
  });

  it("opens setup from the keyboard with focus inside it", async () => {
    mocks.connectionResponse = Promise.resolve({
      body: { connected: false },
      status: 200,
    });
    await renderToolbar();
    await openPageActions();
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    await act(async () =>
      notionItem()?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      ),
    );
    await vi.waitFor(() =>
      expect(document.activeElement?.textContent).toBe(
        "editor.toolbar.setUpNotion",
      ),
    );
  });

  it("closes setup when a connection refetch fails despite a cached disconnected answer", async () => {
    mocks.connectionResponse = Promise.resolve({
      body: { connected: false },
      status: 200,
    });
    await renderToolbar();
    await openPageActions();
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    await act(async () => notionItem()?.click());
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("editor.toolbar.setUpNotion"),
    );

    mocks.connectionResponse = Promise.resolve({
      body: { error: "unavailable" },
      status: 500,
    });
    await act(async () => {
      await queryClient.refetchQueries({
        queryKey: ["action", "connect-notion-status"],
      });
    });
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true),
    );
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.setUpNotion",
    );
    expect(
      mocks.fetchUrls.some((url) => url.includes("/api/notion/auth-url")),
    ).toBe(false);
  });

  it("asks for the status when the page actions open, and offers no link form until it answers", async () => {
    await renderToolbar();
    expect(statusRequests()).toEqual([]);

    await openPageActions();

    expect(statusRequests()).toHaveLength(1);
    const waiting = notionItem();
    expect(waiting?.textContent.trim()).toBe("editor.toolbar.notionSync");
    expect(waiting?.hasAttribute("aria-disabled")).toBe(true);
    // A spinner shows the item is checking Notion, not out of reach.
    expect(waiting?.getAttribute("aria-busy")).toBe("true");
    expect(waiting?.querySelector(".animate-spin")).not.toBeNull();
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.linkToNotion",
    );

    await act(async () =>
      answerStatus({
        connected: true,
        pageId: "notion-page-1",
        pageUrl: "https://www.notion.so/notionpage1",
        state: "idle",
        hasConflict: false,
      }),
    );
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );

    expect(notionItem()?.textContent.trim()).toBe("editor.toolbar.notionSync");
    expect(notionItem()?.hasAttribute("aria-busy")).toBe(false);
    expect(notionItem()?.querySelector(".animate-spin")).toBeNull();
  });

  it("offers the link once the status says the page isn't linked", async () => {
    await renderToolbar();
    await openPageActions();
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true);

    await act(async () =>
      answerStatus({
        connected: true,
        pageId: null,
        hasConflict: false,
      }),
    );
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );

    expect(notionItem()?.textContent.trim()).toBe(
      "editor.toolbar.linkToNotion",
    );
  });

  it("stops offering the link when a later status read fails, until a retry succeeds", async () => {
    const unlinked = { connected: true, pageId: null, hasConflict: false };
    await renderToolbar();
    await openPageActions();
    await act(async () => answerStatus(unlinked));
    await vi.waitFor(() =>
      expect(notionItem()?.textContent.trim()).toBe(
        "editor.toolbar.linkToNotion",
      ),
    );

    // The link form is open when a background refetch fails: the cached
    // "unlinked" answer may be stale, so the form closes.
    await act(async () => notionItem()?.click());
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(
        "editor.toolbar.linkToNotionPage",
      ),
    );
    await act(async () => {
      void queryClient.refetchQueries({
        queryKey: ["action", "refresh-notion-sync-status"],
      });
    });
    await vi.waitFor(() => expect(statusRequests()).toHaveLength(2));
    await act(async () =>
      answerStatus({ error: "Notion is unavailable" }, 500),
    );
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true),
    );
    expect(notionItem()?.textContent.trim()).toBe("editor.toolbar.notionSync");
    await vi.waitFor(() =>
      expect(document.body.textContent).not.toContain(
        "editor.toolbar.linkToNotion",
      ),
    );

    // Reopening the page actions retries, and a success offers it again.
    await openPageActions();
    await openPageActions();
    await vi.waitFor(() => expect(statusRequests()).toHaveLength(3));
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true);
    await act(async () => answerStatus(unlinked));
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    expect(notionItem()?.textContent.trim()).toBe(
      "editor.toolbar.linkToNotion",
    );
    // The link form closed with the failure and stays closed.
    await act(async () => Promise.resolve());
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.linkToNotionPage",
    );
  });

  it("doesn't offer the link from an answer cached before it showed the page, until a new read answers", async () => {
    // An earlier visit left "unlinked" cached a minute ago; the page has been
    // linked since.
    queryClient.setQueryData(
      documentSyncStatusQueryKey("notion-fixture"),
      { connected: true, pageId: null, hasConflict: false },
      { updatedAt: Date.now() - 60_000 },
    );
    await renderToolbar();
    await openPageActions();

    expect(statusRequests()).toHaveLength(1);
    const checking = notionItem();
    expect(checking?.textContent.trim()).toBe("editor.toolbar.notionSync");
    expect(checking?.hasAttribute("aria-disabled")).toBe(true);
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.linkToNotion",
    );

    await act(async () =>
      answerStatus({
        connected: true,
        pageId: "notion-page-1",
        state: "idle",
        hasConflict: false,
      }),
    );
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    expect(notionItem()?.textContent.trim()).toBe("editor.toolbar.notionSync");
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.linkToNotion",
    );
  });

  it("offers the link at once from a fresh cached answer, which the app's staleTime doesn't read again", async () => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    queryClient.setQueryData(documentSyncStatusQueryKey("notion-fixture"), {
      connected: true,
      pageId: null,
      hasConflict: false,
    });
    await renderToolbar();
    await openPageActions();

    expect(statusRequests()).toEqual([]);
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false);
    expect(notionItem()?.textContent.trim()).toBe(
      "editor.toolbar.linkToNotion",
    );
  });

  it("keeps the link form open through a background refetch once a read since it showed the page has answered", async () => {
    const unlinked = { connected: true, pageId: null, hasConflict: false };
    await renderToolbar();
    await openPageActions();
    await act(async () => answerStatus(unlinked));
    await vi.waitFor(() =>
      expect(notionItem()?.textContent.trim()).toBe(
        "editor.toolbar.linkToNotion",
      ),
    );
    await act(async () => notionItem()?.click());
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(
        "editor.toolbar.linkToNotionPage",
      ),
    );

    // The status refetches every 30 seconds; one in flight changes nothing.
    await act(async () => {
      void queryClient.refetchQueries({
        queryKey: ["action", "refresh-notion-sync-status"],
      });
    });
    await vi.waitFor(() => expect(statusRequests()).toHaveLength(2));
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false);
    expect(document.body.textContent).toContain(
      "editor.toolbar.linkToNotionPage",
    );

    await act(async () => answerStatus(unlinked));
    await act(async () => Promise.resolve());
    expect(document.body.textContent).toContain(
      "editor.toolbar.linkToNotionPage",
    );
  });

  it("offers no link form when the status read fails, and asks again when the page actions reopen", async () => {
    await renderToolbar();
    await openPageActions();
    expect(statusRequests()).toHaveLength(1);

    await act(async () =>
      answerStatus({ error: "Notion is unavailable" }, 500),
    );
    await act(async () => Promise.resolve());

    const failed = notionItem();
    expect(failed?.textContent.trim()).toBe("editor.toolbar.notionSync");
    expect(failed?.hasAttribute("aria-disabled")).toBe(true);
    expect(document.body.textContent).not.toContain(
      "editor.toolbar.linkToNotion",
    );

    await openPageActions();
    await openPageActions();
    await vi.waitFor(() => expect(statusRequests()).toHaveLength(2));
    expect(notionItem()?.hasAttribute("aria-disabled")).toBe(true);

    await act(async () =>
      answerStatus({
        connected: true,
        pageId: "notion-page-1",
        state: "idle",
        hasConflict: false,
      }),
    );
    await vi.waitFor(() =>
      expect(notionItem()?.hasAttribute("aria-disabled")).toBe(false),
    );
    expect(notionItem()?.textContent.trim()).toBe("editor.toolbar.notionSync");
  });
});

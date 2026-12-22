// @vitest-environment happy-dom
import type { ContentDatabaseSource, Document } from "@shared/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { messagesByLocale } from "@/i18n-data";
import { click, renderUi } from "@/test-utils/render-ui";

const collection = vi.hoisted(() => ({
  read: vi.fn(),
  rowOverlays: vi.fn(),
}));
const resolver = vi.hoisted(() => ({
  action: "",
  options: {} as {
    onSuccess?: (result: { pageStatus: string }) => void;
  },
  mutate: vi.fn(),
  isPending: false,
}));
const toasts = vi.hoisted(() => ({ shown: vi.fn() }));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useActionMutation: (action: string, options: typeof resolver.options) => {
    resolver.action = action;
    resolver.options = options;
    return resolver;
  },
}));

vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sonner")>()),
  toast: Object.assign(toasts.shown, { error: vi.fn() }),
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, values?: Record<string, unknown>) => {
    const text = key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown>)[part],
        messagesByLocale["en-US"],
      ) as string;
    return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
      String(values?.[name]),
    );
  },
}));
vi.mock("@/hooks/use-content-database", () => ({
  isContentDatabaseUnavailable: (data: unknown) =>
    (data as { available?: unknown } | undefined)?.available === false,
  useContentDatabaseById: (databaseId: string | null) =>
    collection.read(databaseId),
  useContentDatabaseRowSourceOverlays: (
    databaseId: string | null,
    rowDocumentId: string,
  ) => collection.rowOverlays(databaseId, rowDocumentId),
}));

import { SyncedPageBanner } from "./SyncedPageBanner";

const membership = {
  databaseId: "database-1",
  databaseDocumentId: "collection-1",
  databaseTitle: "Blog",
  systemRole: null,
  position: 0,
  sourceId: "builder-1",
};

function rowPage(overrides: Partial<Document> = {}): Document {
  return {
    id: "page-1",
    title: "Launch post",
    databaseMembership: membership,
    ...overrides,
  } as unknown as Document;
}

function builderSource(
  metadata: Partial<ContentDatabaseSource["metadata"]> = {},
): ContentDatabaseSource {
  return {
    id: "builder-1",
    sourceType: "builder-cms",
    sourceName: "Blog articles",
    capabilities: { liveWritesEnabled: false },
    metadata: { primaryKey: "id", titleField: "title", ...metadata },
  } as unknown as ContentDatabaseSource;
}

const notionSource = {
  id: "notion-1",
  sourceType: "notion-database",
  sourceName: "Roadmap",
  capabilities: {},
  metadata: { federation: { role: "secondary" } },
} as unknown as ContentDatabaseSource;

function banner() {
  return document.querySelector<HTMLElement>("[data-synced-page-banner]");
}

describe("Synced page banner", () => {
  beforeEach(() => {
    collection.read.mockReset();
    collection.read.mockReturnValue({ data: undefined });
    collection.rowOverlays.mockReset();
    collection.rowOverlays.mockReturnValue({ state: "pending" });
  });

  it("says a GitHub page is view only, with Open in GitHub, without reading its collection", () => {
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          source: {
            mode: "github",
            url: "https://github.com/acme/handbook/blob/main/docs/a.md",
          },
        })}
      />,
    );
    expect(banner()?.dataset.syncedPageBanner).toBe("github");
    expect(banner()?.textContent).toContain(
      "View only. This page follows a file in GitHub",
    );
    expect(banner()?.querySelector("a")?.getAttribute("href")).toBe(
      "https://github.com/acme/handbook/blob/main/docs/a.md",
    );
    expect(collection.read).toHaveBeenCalledWith(null);
  });

  it("says what happens to edits on a review page, rather than view only", () => {
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          source: {
            mode: "github",
            writeMode: "review",
            url: "https://github.com/acme/handbook/blob/main/docs/a.md",
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain(
      "If Content's GitHub bot is installed on the repository, it proposes edits made here in a pull request. Each push merges with those edits.",
    );
    expect(banner()?.textContent).not.toContain("View only");
  });

  const fileUrl = "https://github.com/acme/handbook/blob/main/docs/a.md";
  const pullRequest = {
    number: 12,
    url: "https://github.com/acme/handbook/pull/12",
  };
  const reviewPage = (source: Partial<NonNullable<Document["source"]>>) =>
    rowPage({
      source: { mode: "github", writeMode: "review", url: fileUrl, ...source },
    });
  const links = () =>
    Array.from(banner()?.querySelectorAll("a") ?? [], (link) => [
      link.textContent,
      link.getAttribute("href"),
    ]);

  it("links the pull request that carries a page's edits, beside its file", () => {
    renderUi(
      <SyncedPageBanner
        document={reviewPage({ githubWriteBack: { pullRequest } })}
      />,
    );
    expect(links()).toEqual([
      ["In PR #12", pullRequest.url],
      ["Open in GitHub", fileUrl],
    ]);
    expect(banner()?.querySelector("a")?.getAttribute("target")).toBe("_blank");
    expect(banner()?.textContent).toBe(
      "This page follows a file in GitHub. Edits here go to a pull request, and each push merges with them. In PR #12 · Open in GitHub",
    );
  });

  it.each([
    [
      "waiting",
      { reason: "waiting", message: "The branch moved." },
      "New edits to this page are waiting to be sent to GitHub. The branch moved.",
    ],
    [
      "refused",
      { reason: "refused", message: "This column isn't text.", line: 4 },
      "New edits to this page can't be sent to GitHub. This column isn't text. See line 4 of the file.",
    ],
  ] as const)(
    "says why edits are %s when no pull request carries any",
    (_reason, note, said) => {
      renderUi(
        <SyncedPageBanner
          document={reviewPage({ githubWriteBack: { note } })}
        />,
      );
      expect(banner()?.textContent).toContain(`${said} Open in GitHub`);
      expect(links()).toEqual([["Open in GitHub", fileUrl]]);
    },
  );

  it("keeps the pull request's link while newer edits wait, and says they aren't sent", () => {
    renderUi(
      <SyncedPageBanner
        document={reviewPage({
          githubWriteBack: {
            pullRequest,
            note: { reason: "waiting", message: "The branch moved." },
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain(
      "In PR #12 · New edits to this page are waiting to be sent to GitHub. The branch moved. Open in GitHub",
    );
    expect(links()).toEqual([
      ["In PR #12", pullRequest.url],
      ["Open in GitHub", fileUrl],
    ]);
  });

  it("keeps a held page's offer beside its pull request", () => {
    resolver.isPending = false;
    renderUi(
      <SyncedPageBanner
        document={{
          ...reviewPage({
            syncState: "conflicted",
            githubWriteBack: { pullRequest },
          }),
          canEdit: true,
        }}
      />,
    );
    expect(banner()?.textContent).toContain(
      "Use GitHub's version · In PR #12 · Open in GitHub",
    );
  });

  it.each([
    ["nothing", undefined],
    ["an empty report", {}],
  ])("says what the bot does when it has sent %s", (_, githubWriteBack) => {
    renderUi(
      <SyncedPageBanner
        document={reviewPage(githubWriteBack ? { githubWriteBack } : {})}
      />,
    );
    expect(banner()?.textContent).toBe(
      "This page follows a file in GitHub. If Content's GitHub bot is installed on the repository, it proposes edits made here in a pull request. Each push merges with those edits. Open in GitHub",
    );
  });

  it("offers GitHub's version of a held page, after asking", async () => {
    resolver.mutate.mockReset();
    resolver.isPending = false;
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          canEdit: true,
          source: {
            mode: "github",
            writeMode: "review",
            syncState: "conflicted",
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain(
      "this page kept its edits and skipped that version of the file",
    );
    const offer = Array.from(banner()?.querySelectorAll("button") ?? []).find(
      (candidate) => candidate.textContent === "Use GitHub's version",
    );
    if (!offer) throw new Error("No offer to use GitHub's version");
    await click(offer);
    expect(resolver.mutate).not.toHaveBeenCalled();

    const confirm = document.querySelector('[role="alertdialog"]');
    expect(confirm?.textContent).toContain(
      "Earlier text and the title stay in History",
    );
    const take = Array.from(confirm?.querySelectorAll("button") ?? []).find(
      (candidate) => candidate.textContent === "Use GitHub's version",
    );
    if (!take) throw new Error("No confirm button");
    await click(take);
    expect(resolver.action).toBe("resolve-github-sync-conflict");
    expect(resolver.mutate).toHaveBeenCalledWith({ documentId: "page-1" });

    toasts.shown.mockReset();
    resolver.options.onSuccess?.({ pageStatus: "synced" });
    resolver.options.onSuccess?.({ pageStatus: "not-linked" });
    expect(toasts.shown).not.toHaveBeenCalled();
    resolver.options.onSuccess?.({ pageStatus: "taking-file" });
    expect(toasts.shown).toHaveBeenLastCalledWith(
      "Content will take GitHub's version at the next sync, unless someone edits the page first.",
    );
    resolver.options.onSuccess?.({ pageStatus: "conflicted" });
    expect(toasts.shown).toHaveBeenLastCalledWith(
      "The page was edited after you asked, so Content kept those edits and didn't take GitHub's version.",
    );
  });

  it("shows a held page to viewers without the offer", () => {
    resolver.isPending = false;
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          canEdit: false,
          source: {
            mode: "github",
            writeMode: "review",
            syncState: "conflicted",
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain(
      "this page kept its edits and skipped that version of the file",
    );
    expect(banner()?.querySelector("button")).toBe(null);
  });

  it("lets an editor ask again while a page waits for GitHub's version", () => {
    resolver.isPending = false;
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          canEdit: true,
          source: {
            mode: "github",
            writeMode: "review",
            syncState: "taking-file",
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain("Taking GitHub's version…");
    expect(banner()?.querySelector("button")?.textContent).toBe("Try again");
  });

  it("says a held page is taking GitHub's version", () => {
    resolver.isPending = false;
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          source: {
            mode: "github",
            writeMode: "review",
            syncState: "taking-file",
          },
        })}
      />,
    );
    expect(banner()?.textContent).toContain("Taking GitHub's version…");
    expect(banner()?.querySelector("button")).toBe(null);
  });

  it.each([
    ["read_only", "Edits here aren’t sent to Builder."],
    [
      "stage_only",
      "Edits here can be saved to Builder after review, never published.",
    ],
    ["publish_updates", "Edits here can be published to Builder after review."],
  ] as const)(
    "says a Builder page's model and what editing does in %s",
    (writeMode, said) => {
      collection.read.mockReturnValue({
        data: { sources: [builderSource({ writeMode })] },
      });
      renderUi(<SyncedPageBanner document={rowPage()} />);
      expect(banner()?.dataset.syncedPageBanner).toBe("builder");
      expect(banner()?.textContent).toBe(
        `This page comes from the Blog articles model in Builder. ${said}`,
      );
    },
  );

  it("says which Notion database adds details to a page it matched", () => {
    collection.read.mockReturnValue({ data: { sources: [notionSource] } });
    collection.rowOverlays.mockReturnValue({
      state: "read",
      overlays: [{ sourceId: "notion-1" }],
    });
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          databaseMembership: { ...membership, sourceId: null },
        })}
      />,
    );
    expect(collection.rowOverlays).toHaveBeenCalledWith("database-1", "page-1");
    expect(banner()?.dataset.syncedPageBanner).toBe("notion");
    expect(banner()?.textContent).toContain(
      "Some details on this page come from the Roadmap database in Notion",
    );
  });

  it.each([
    ["Notion matched no row for it", { state: "read", overlays: [] }],
    ["its row hasn't been read yet", { state: "pending" }],
  ])("says nothing of Notion on a page when %s", (_, overlays) => {
    collection.read.mockReturnValue({ data: { sources: [notionSource] } });
    collection.rowOverlays.mockReturnValue(overlays);
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          databaseMembership: { ...membership, sourceId: null },
        })}
      />,
    );
    expect(banner()).toBe(null);
  });

  it("says it couldn't check the page's source when its Notion row can't be read, and tries again", () => {
    const retry = vi.fn();
    collection.read.mockReturnValue({ data: { sources: [notionSource] } });
    collection.rowOverlays.mockReturnValue({ state: "unreadable", retry });
    renderUi(
      <SyncedPageBanner
        document={rowPage({
          databaseMembership: { ...membership, sourceId: null },
        })}
      />,
    );
    expect(banner()?.textContent).toBe(
      "Couldn’t check where this page comes from. Try again",
    );
    banner()?.querySelector("button")?.click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("reads no row when no Notion database adds details", () => {
    collection.read.mockReturnValue({
      data: { sources: [builderSource({ writeMode: "read_only" })] },
    });
    renderUi(<SyncedPageBanner document={rowPage()} />);
    expect(collection.rowOverlays).toHaveBeenCalledWith(null, "page-1");
  });

  it("shows nothing on a page no source fills", () => {
    collection.read.mockReturnValue({ data: { sources: [] } });
    renderUi(<SyncedPageBanner document={rowPage()} />);
    expect(banner()).toBe(null);
  });

  it("says it couldn't check the page's source when the collection can't be read, and tries again", () => {
    const refetch = vi.fn(() => Promise.resolve());
    collection.read.mockReturnValue({
      data: undefined,
      isError: true,
      refetch,
    });
    renderUi(<SyncedPageBanner document={rowPage()} />);
    expect(banner()?.textContent).toBe(
      "Couldn’t check where this page comes from. Try again",
    );
    banner()?.querySelector("button")?.click();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it.each(["not_found", "deleted"] as const)(
    "says it couldn't check the page's source when its collection reads as %s",
    (reason) => {
      const refetch = vi.fn(() => Promise.resolve());
      collection.read.mockReturnValue({
        data: { available: false, reason, databaseId: "database-1" },
        refetch,
      });
      renderUi(<SyncedPageBanner document={rowPage()} />);
      expect(banner()?.textContent).toBe(
        "Couldn’t check where this page comes from. Try again",
      );
      banner()?.querySelector("button")?.click();
      expect(refetch).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["not_found", "deleted"] as const)(
    "drops the banner from the last read when a later read finds the collection %s",
    (reason) => {
      collection.read.mockReturnValue({
        data: { sources: [builderSource({ writeMode: "read_only" })] },
      });
      const { rerender } = renderUi(<SyncedPageBanner document={rowPage()} />);
      expect(banner()?.dataset.syncedPageBanner).toBe("builder");
      collection.read.mockReturnValue({
        data: { available: false, reason, databaseId: "database-1" },
        refetch: vi.fn(),
      });
      rerender(<SyncedPageBanner document={rowPage()} />);
      expect(banner()?.textContent).toBe(
        "Couldn’t check where this page comes from. Try again",
      );
    },
  );

  it("keeps the banner from the last read when a later read fails without data", () => {
    collection.read.mockReturnValue({
      data: { sources: [builderSource({ writeMode: "read_only" })] },
    });
    const { rerender } = renderUi(<SyncedPageBanner document={rowPage()} />);
    collection.read.mockReturnValue({
      data: undefined,
      isError: true,
      refetch: vi.fn(),
    });
    rerender(<SyncedPageBanner document={rowPage()} />);
    expect(banner()?.dataset.syncedPageBanner).toBe("builder");
  });

  it("keeps the banner from the last read when a later read fails", () => {
    collection.read.mockReturnValue({
      data: { sources: [builderSource({ writeMode: "read_only" })] },
      isError: true,
      refetch: vi.fn(),
    });
    renderUi(<SyncedPageBanner document={rowPage()} />);
    expect(banner()?.dataset.syncedPageBanner).toBe("builder");
  });
});

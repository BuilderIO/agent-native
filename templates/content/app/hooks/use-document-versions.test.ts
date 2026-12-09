import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  useActionMutation,
  useActionQuery,
  invalidateQueries,
  patchDocumentCaches,
  patchContentSpaceNameCaches,
} = vi.hoisted(() => ({
  useActionMutation: vi.fn((_name, options) => options),
  useActionQuery: vi.fn((_name, _input, options) => options),
  invalidateQueries: vi.fn(),
  patchDocumentCaches: vi.fn(),
  patchContentSpaceNameCaches: vi.fn(() => false),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation,
  useActionQuery,
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({
    invalidateQueries,
    getQueryCache: () => ({ findAll: () => [] }),
  }),
}));

vi.mock("./use-documents", () => ({
  documentQueryFilter: (documentId: string) => ({
    queryKey: ["document", documentId],
  }),
  patchDocumentCaches,
  patchContentSpaceNameCaches,
}));

import {
  useDocumentHistoryChanges,
  useDocumentHistoryCheckpoint,
  useDocumentHistoryCheckpoints,
  useDocumentHistoryPage,
  useRestoreDocumentVersion,
  useUndoDocumentChange,
} from "./use-document-versions";

describe("document history hooks", () => {
  beforeEach(() => {
    useActionMutation.mockClear();
    useActionQuery.mockClear();
    invalidateQueries.mockReset();
    patchDocumentCaches.mockClear();
    patchContentSpaceNameCaches.mockReset().mockReturnValue(false);
  });

  it("requests paged metadata without coercing failed responses to empty data", () => {
    useDocumentHistoryPage("page-1", "groups-cursor");
    useDocumentHistoryCheckpoints("page-1", "group-1", "versions-cursor");
    useDocumentHistoryCheckpoint("page-1", "version-1");

    expect(useActionQuery).toHaveBeenNthCalledWith(
      1,
      "list-document-history",
      { documentId: "page-1", limit: 30, cursor: "groups-cursor" },
      expect.objectContaining({
        enabled: true,
        staleTime: 0,
        refetchOnMount: "always",
      }),
    );
    expect(useActionQuery.mock.calls[0]?.[2]).not.toHaveProperty("select");
    expect(useActionQuery).toHaveBeenNthCalledWith(
      2,
      "list-document-history-checkpoints",
      {
        documentId: "page-1",
        groupId: "group-1",
        limit: 50,
        cursor: "versions-cursor",
      },
      expect.objectContaining({
        enabled: true,
        staleTime: 0,
        refetchOnMount: "always",
      }),
    );
    expect(useActionQuery).toHaveBeenNthCalledWith(
      3,
      "get-document-history-checkpoint",
      { documentId: "page-1", versionId: "version-1" },
      { enabled: true },
    );
  });

  it("installs the committed document before invalidating restore queries", () => {
    const options = useRestoreDocumentVersion("page-1") as unknown as {
      onSuccess: (restored: Record<string, unknown>) => void;
    };
    const restored = {
      id: "page-1",
      title: "Draft A",
      content: "Restored body A",
      updatedAt: "2026-09-08T14:00:00.000Z",
      revision: "8:restored-hash",
      bodyRevision: 8,
      contentHash: "restored-hash",
    };
    options.onSuccess(restored);

    expect(patchDocumentCaches).toHaveBeenCalledWith(
      expect.anything(),
      "page-1",
      {
        title: "Draft A",
        content: "Restored body A",
        updatedAt: "2026-09-08T14:00:00.000Z",
        revision: "8:restored-hash",
        bodyRevision: 8,
        contentHash: "restored-hash",
      },
    );
    expect(patchDocumentCaches.mock.invocationCallOrder[0]).toBeLessThan(
      invalidateQueries.mock.invocationCallOrder[0]!,
    );

    const client = new QueryClient();
    const refreshed = [
      ["action", "list-document-history", { documentId: "page-1" }],
      ["action", "list-document-history-checkpoints", { documentId: "page-1" }],
      ["action", "get-document-history-checkpoint", { documentId: "page-1" }],
      ["action", "list-content-databases"],
      ["action", "list-trashed-content-databases"],
      ["document", "page-1"],
    ];
    for (const key of refreshed) client.setQueryData(key, {});
    for (const [filter] of invalidateQueries.mock.calls) {
      void client.invalidateQueries(filter);
    }
    for (const key of refreshed) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
    client.clear();
  });

  it("invalidates filtered and paged membership after a title restore, including absent rows", async () => {
    const client = new QueryClient();
    const filtered = [
      "action",
      "get-content-database",
      { documentId: "db-a", tableQuery: { search: "Draft A" } },
    ];
    const paged = [
      "action",
      "query-content-database-items",
      { documentId: "db-b", cursor: "page-2" },
    ];
    const unconstrained = [
      "action",
      "get-content-database",
      { documentId: "db-c" },
    ];
    const unrelated = ["action", "list-comments", { documentId: "page-1" }];
    const search = ["action", "search-documents", { query: "Draft" }];
    const titles = ["action", "list-document-titles", {}];
    for (const key of [
      filtered,
      paged,
      unconstrained,
      unrelated,
      search,
      titles,
    ]) {
      client.setQueryData(key, { items: [] });
    }
    invalidateQueries.mockImplementation((filter) =>
      client.invalidateQueries(filter),
    );
    const options = useRestoreDocumentVersion("page-1") as unknown as {
      onSuccess: (restored: Record<string, unknown>) => void;
    };
    options.onSuccess({
      id: "page-1",
      title: "Draft A",
      content: "Restored body",
      updatedAt: "2026-09-08T14:00:00.000Z",
    });
    expect(client.getQueryState(filtered)?.isInvalidated).toBe(true);
    expect(client.getQueryState(paged)?.isInvalidated).toBe(true);
    expect(client.getQueryState(unconstrained)?.isInvalidated).toBe(true);
    expect(client.getQueryState(search)?.isInvalidated).toBe(true);
    expect(client.getQueryState(titles)?.isInvalidated).toBe(true);
    expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false);
    const refetch = vi.fn(async () => ({
      items: [{ id: "page-1", title: "Draft A" }],
    }));
    expect(
      await client.fetchQuery({
        queryKey: filtered,
        queryFn: refetch,
        staleTime: Infinity,
      }),
    ).toEqual({ items: [{ id: "page-1", title: "Draft A" }] });
    expect(refetch).toHaveBeenCalledOnce();
    client.clear();
  });
  it("refreshes the page's children branch and blocks-field properties, not unrelated branches", () => {
    const client = new QueryClient();
    const branch = (parentId: string | null) => [
      "action",
      "query-content-database-items",
      { databaseId: "files", limit: 20, navigation: { parentId } },
    ];
    const children = branch("page-1");
    const parentBranch = branch("parent");
    const unrelatedBranch = branch("other");
    const properties = [
      "action",
      "list-document-properties",
      { documentId: "page-1", databaseId: "files" },
    ];
    client.setQueryData(children, { items: [] });
    client.setQueryData(parentBranch, {
      items: [{ documentId: "page-1", title: "Page" }],
    });
    client.setQueryData(unrelatedBranch, {
      items: [{ documentId: "other-child", title: "Other" }],
    });
    client.setQueryData(properties, { properties: [] });
    invalidateQueries.mockImplementation((filter) =>
      client.invalidateQueries(filter),
    );
    const options = useRestoreDocumentVersion("page-1") as unknown as {
      onSuccess: (restored: Record<string, unknown>) => void;
    };

    options.onSuccess({
      id: "page-1",
      title: "Page",
      content: "Restored body with an inline collection",
      updatedAt: "2026-09-08T14:00:00.000Z",
    });

    expect(client.getQueryState(children)?.isInvalidated).toBe(true);
    expect(client.getQueryState(parentBranch)?.isInvalidated).toBe(true);
    expect(client.getQueryState(properties)?.isInvalidated).toBe(true);
    expect(client.getQueryState(unrelatedBranch)?.isInvalidated).toBe(false);
    client.clear();
  });
  it("refreshes space names when restoring a space files page", () => {
    patchContentSpaceNameCaches.mockReturnValue(true);
    const options = useRestoreDocumentVersion("files-page") as unknown as {
      onSuccess: (restored: Record<string, unknown>) => void;
    };
    options.onSuccess({
      id: "files-page",
      title: "Earlier space name",
      content: "",
      updatedAt: "2026-09-08T14:00:00.000Z",
    });
    expect(patchContentSpaceNameCaches).toHaveBeenCalledWith(
      expect.anything(),
      "files-page",
      "Earlier space name",
    );
    expect(
      patchContentSpaceNameCaches.mock.invocationCallOrder[0],
    ).toBeLessThan(invalidateQueries.mock.invocationCallOrder[0]!);
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["action", "list-content-spaces"],
    });
  });

  it("reads one entry's changes only once an entry is chosen", () => {
    useDocumentHistoryChanges("page-1", null);
    useDocumentHistoryChanges("page-1", "group-1");
    expect(useActionQuery).toHaveBeenNthCalledWith(
      1,
      "get-document-history-change",
      undefined,
      { enabled: false },
    );
    expect(useActionQuery).toHaveBeenNthCalledWith(
      2,
      "get-document-history-change",
      { documentId: "page-1", groupId: "group-1" },
      { enabled: true },
    );
  });

  it("installs the page an undo wrote, and leaves the caches when it wrote nothing", () => {
    const options = useUndoDocumentChange("page-1") as unknown as {
      onSuccess: (result: Record<string, unknown>) => void;
    };
    const page = {
      id: "page-1",
      title: "Draft A",
      content: "Undone body",
      updatedAt: "2026-09-08T14:00:00.000Z",
      revision: "9:undone-hash",
      bodyRevision: 9,
      contentHash: "undone-hash",
    };
    options.onSuccess({ ...page, outcome: "already-undone", keptBack: [] });
    expect(patchDocumentCaches).not.toHaveBeenCalled();

    options.onSuccess({ ...page, outcome: "undone", undoGroupId: "undo:1" });
    expect(patchDocumentCaches).toHaveBeenCalledWith(
      expect.anything(),
      "page-1",
      {
        title: "Draft A",
        content: "Undone body",
        updatedAt: "2026-09-08T14:00:00.000Z",
        revision: "9:undone-hash",
        bodyRevision: 9,
        contentHash: "undone-hash",
      },
    );

    const client = new QueryClient();
    const refreshed = [
      ["action", "list-document-history", { documentId: "page-1" }],
      ["action", "get-document-history-change", { documentId: "page-1" }],
      ["document", "page-1"],
    ];
    for (const key of refreshed) client.setQueryData(key, {});
    for (const [filter] of invalidateQueries.mock.calls) {
      void client.invalidateQueries(filter);
    }
    for (const key of refreshed) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
    client.clear();
  });

  // The restored body's live-document update can reach an open editor after
  // the body does. Without the marker the editor applies the body itself and
  // the update then inserts the restored text a second time.
  it("tells the open page that a restore or undo is already in its live document", () => {
    const restore = useRestoreDocumentVersion("page-1") as unknown as {
      onSuccess: (restored: Record<string, unknown>) => void;
    };
    const undo = useUndoDocumentChange("page-1") as unknown as {
      onSuccess: (result: Record<string, unknown>) => void;
    };
    const page = {
      id: "page-1",
      title: "Draft A",
      content: "Restored body A",
      updatedAt: "2026-09-08T14:00:00.000Z",
      revision: "8:restored-hash",
      bodyRevision: 8,
      contentHash: "restored-hash",
    };
    const sharedPatch = {
      title: "Draft A",
      content: "Restored body A",
      updatedAt: "2026-09-08T14:00:00.000Z",
      revision: "8:restored-hash",
      bodyRevision: 8,
      contentHash: "restored-hash",
    };

    restore.onSuccess({ ...page, collabContentRevision: "8:restored-hash" });
    undo.onSuccess({
      ...page,
      collabContentRevision: "8:restored-hash",
      outcome: "undone",
      undoGroupId: "undo:1",
    });
    // A legacy page's body is not in a live document.
    restore.onSuccess({ ...page, collabContentRevision: null });

    expect(patchDocumentCaches.mock.calls).toEqual([
      [
        expect.anything(),
        "page-1",
        sharedPatch,
        { ...sharedPatch, collabContentRevision: "8:restored-hash" },
      ],
      [
        expect.anything(),
        "page-1",
        sharedPatch,
        { ...sharedPatch, collabContentRevision: "8:restored-hash" },
      ],
      [
        expect.anything(),
        "page-1",
        sharedPatch,
        { ...sharedPatch, collabContentRevision: null },
      ],
    ]);
  });
});

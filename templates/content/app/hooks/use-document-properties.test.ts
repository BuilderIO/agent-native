import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const useActionMutation = vi.hoisted(() => vi.fn());
const useActionQuery = vi.hoisted(() => vi.fn());
const useQueryClient = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
const reportWriteFailure = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/hooks", () => ({
  actionErrorMessage: (error: { actionMessage?: string }) =>
    error.actionMessage,
  useActionMutation,
  useActionQuery,
}));

vi.mock("@tanstack/react-query", async () => ({
  ...(await vi.importActual("@tanstack/react-query")),
  useQueryClient,
}));

vi.mock("sonner", () => ({
  toast: { error: toastError },
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/write-failure", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/write-failure")
  >()),
  reportWriteFailure,
}));

import {
  documentPropertiesPlaceholder,
  documentPropertiesReadFailed,
  documentPropertiesResponseMatchesScope,
  propertyReadPrecondition,
  useConfigureDocumentProperty,
  useDeleteDocumentProperty,
  useDocumentProperties,
  useSetBlocksFieldFreezeRule,
  useSetDocumentProperty,
  useUpdateDatabaseItems,
  type SetBlocksFieldFreezeRuleRequest,
} from "./use-document-properties";
import { documentPropertiesQueryKey } from "./use-documents";

describe("documentPropertiesResponseMatchesScope", () => {
  it("rejects placeholder data from another database for the same row", () => {
    expect(
      documentPropertiesResponseMatchesScope("row-1", "database-2", {
        documentId: "row-1",
        databaseId: "database-1",
        properties: [],
      }),
    ).toBe(false);
  });

  it("accepts data only when both active identities match", () => {
    expect(
      documentPropertiesResponseMatchesScope("row-1", "database-1", {
        documentId: "row-1",
        databaseId: "database-1",
        properties: [],
      }),
    ).toBe(true);
  });
});

describe("documentPropertiesReadFailed", () => {
  const answer = {
    documentId: "row-1",
    databaseId: "database-1",
    canEditValues: true,
    canManageSchema: true,
    properties: [],
  };
  const stopped = {
    data: undefined,
    dataUpdatedAt: 0,
    fetchStatus: "idle",
    isError: true,
    isPlaceholderData: false,
  };

  it.each([
    { state: "no answer at all", query: stopped, failed: true },
    {
      state: "only the row's early copy",
      query: { ...stopped, data: answer },
      failed: true,
    },
    {
      state: "another row's answer",
      query: {
        ...stopped,
        data: { ...answer, documentId: "row-2" },
        dataUpdatedAt: 1,
      },
      failed: true,
    },
    {
      state: "a confirmed answer whose refresh failed",
      query: { ...stopped, data: answer, dataUpdatedAt: 1 },
      failed: false,
    },
    {
      state: "a retry still running",
      query: { ...stopped, data: answer, fetchStatus: "fetching" },
      failed: false,
    },
    {
      state: "a retry paused offline",
      query: { ...stopped, data: answer, fetchStatus: "paused" },
      failed: false,
    },
    {
      state: "a read with no error",
      query: { ...stopped, isError: false },
      failed: false,
    },
  ])("reads $state as failed: $failed", ({ query, failed }) => {
    expect(
      documentPropertiesReadFailed("row-1", "database-1", query as never),
    ).toBe(failed);
  });
});

describe("documentPropertiesPlaceholder", () => {
  const field = (databaseId: string | null, id = "blocks") =>
    ({
      definition: { id, databaseId, type: "blocks" },
      value: "Body",
      editable: true,
    }) as never;

  it("lets the page read stand in for its own collection without edit rights", () => {
    expect(
      documentPropertiesPlaceholder("row-1", "database-1", [
        field("database-1"),
        field("database-1", "notes"),
      ]),
    ).toEqual({
      documentId: "row-1",
      databaseId: "database-1",
      canEditValues: false,
      canManageSchema: false,
      properties: [field("database-1"), field("database-1", "notes")],
    });
  });

  it("does not stand in for another scope or an unknown field list", () => {
    expect(
      documentPropertiesPlaceholder("row-1", "database-2", [
        field("database-1"),
      ]),
    ).toBeUndefined();
    expect(
      documentPropertiesPlaceholder("row-1", "database-1", [
        field("database-1"),
        field(null, "shared"),
      ]),
    ).toBeUndefined();
    expect(
      documentPropertiesPlaceholder("row-1", "database-1", []),
    ).toBeUndefined();
    expect(
      documentPropertiesPlaceholder("row-1", "database-1", undefined),
    ).toBeUndefined();
    expect(
      documentPropertiesPlaceholder("row-1", null, [field(null)]),
    ).toBeUndefined();
  });
});

describe("useDocumentProperties", () => {
  beforeEach(() => {
    useActionQuery.mockReset();
    useActionQuery.mockReturnValue({ data: undefined, isError: false });
  });

  it("can use the page read as the property snapshot without a second request", () => {
    const placeholder = {
      documentId: "doc-1",
      databaseId: "database-1",
      canEditValues: false,
      canManageSchema: false,
      properties: [],
    };

    useDocumentProperties("doc-1", "database-1", {
      enabled: false,
      placeholder,
    });

    const [actionName, args, options] = useActionQuery.mock.calls[0] as [
      string,
      Record<string, unknown>,
      {
        enabled: boolean;
        placeholderData: (previous: unknown) => unknown;
      },
    ];
    expect(actionName).toBe("list-document-properties");
    expect(args).toEqual({ documentId: "doc-1", databaseId: "database-1" });
    expect(options.enabled).toBe(false);
    expect(options.placeholderData({ documentId: "stale" })).toBe(placeholder);
  });

  it("keeps a row's first real read out of a batch, even behind its early copy", () => {
    useDocumentProperties("doc-1", "database-1");

    expect(useActionQuery.mock.calls[0]?.[2]).toMatchObject({
      batchRefetches: false,
    });
  });
});

describe("useUpdateDatabaseItems", () => {
  beforeEach(() => {
    useActionMutation.mockReset();
    useActionQuery.mockReset();
    useQueryClient.mockReset();
    useActionMutation.mockImplementation((_name, options) => options);
  });

  it("refreshes active filtered memberships and the Files sidebar without fetching inactive or unrelated results", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    useQueryClient.mockReturnValue(queryClient);
    const returnedPage = {
      items: [{ id: "item-1", document: { id: "row-1" } }],
    };
    const boundedKey = [
      "action",
      "query-content-database-items",
      { documentId: "database-page", tableQuery: { filters: ["matching"] } },
    ] as const;
    const legacyKey = [
      "action",
      "get-content-database",
      { documentId: "database-page", tableQuery: { filters: ["matching"] } },
    ] as const;
    const inactiveKey = [
      "action",
      "query-content-database-items",
      { documentId: "database-page", tableQuery: { filters: ["inactive"] } },
    ] as const;
    const unrelatedKey = [
      "action",
      "query-content-database-items",
      { documentId: "other-database", tableQuery: { filters: ["matching"] } },
    ] as const;
    const sidebarKey = [
      "action",
      "query-content-database-items",
      { databaseId: "database-1", limit: 50, navigation: { parentId: null } },
    ] as const;
    const reads = [
      boundedKey,
      legacyKey,
      inactiveKey,
      unrelatedKey,
      sidebarKey,
    ].map((queryKey) => {
      const queryFn = vi.fn(async () => returnedPage);
      queryClient.setQueryData(queryKey, { items: [] });
      const observer = new QueryObserver(queryClient, { queryKey, queryFn });
      return { queryKey, queryFn, observer };
    });
    const subscriptions = reads
      .filter((_, index) => index !== 2)
      .map(({ observer }) => observer.subscribe(() => {}));

    try {
      useUpdateDatabaseItems("database-page", "database-1");
      const mutation = useActionMutation.mock.calls.find(
        ([name]) => name === "update-database-items",
      )![1];
      mutation.onSuccess(
        { databaseId: "database-1", results: [] },
        { databaseId: "database-1", itemIds: [], propertyId: "turn" },
        undefined,
      );
      mutation.onSettled();

      await vi.waitFor(() => {
        expect(queryClient.getQueryData(boundedKey)).toEqual(returnedPage);
        expect(queryClient.getQueryData(legacyKey)).toEqual(returnedPage);
        expect(queryClient.getQueryData(sidebarKey)).toEqual(returnedPage);
      });
      expect(reads[0].queryFn).toHaveBeenCalledTimes(1);
      expect(reads[1].queryFn).toHaveBeenCalledTimes(1);
      expect(reads[2].queryFn).not.toHaveBeenCalled();
      expect(queryClient.getQueryState(inactiveKey)?.isInvalidated).toBe(true);
      expect(reads[3].queryFn).not.toHaveBeenCalled();
      expect(queryClient.getQueryState(unrelatedKey)?.isInvalidated).toBe(
        false,
      );
    } finally {
      subscriptions.forEach((unsubscribe) => unsubscribe());
      queryClient.clear();
    }
  });
});

describe("useUpdateDatabaseItems optimistic edits", () => {
  const databaseKey = [
    "action",
    "get-content-database",
    { documentId: "database-page" },
  ] as const;
  const turn = (value: string | null) => ({
    definition: { id: "turn", position: 0 },
    value,
  });
  const row = (id: string, value: string) => ({
    id: `item-${id}`,
    document: { id: `row-${id}` },
    properties: [turn(value)],
  });
  const turns = (queryClient: QueryClient) =>
    (
      queryClient.getQueryData(databaseKey) as {
        items: Array<{ properties: Array<{ value: unknown }> }>;
      }
    ).items.map((item) => item.properties[0]?.value);
  const bulkEdit = {
    databaseId: "database-1",
    itemIds: ["item-1", "item-2"],
    propertyId: "turn",
    value: "agent",
  };

  function useBulkEditSetup() {
    const queryClient = new QueryClient();
    queryClient.setQueryData(databaseKey, {
      properties: [turn(null)],
      items: [row("1", "alice"), row("2", "alice"), row("3", "alice")],
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockReset();
    useActionMutation.mockImplementation((_name, options) => options);
    useUpdateDatabaseItems("database-page", "database-1");
    useSetDocumentProperty("database-page", "database-1", "database-page");
    const options = (name: string) =>
      useActionMutation.mock.calls.find(([called]) => called === name)?.[1];
    return {
      queryClient,
      bulk: options("update-database-items"),
      cell: options("set-document-property"),
    };
  }

  it("shows the value on every selected row before the save answers, and puts back the rows it couldn't save", async () => {
    const { queryClient, bulk } = useBulkEditSetup();

    const context = await bulk.onMutate(bulkEdit);
    expect(turns(queryClient)).toEqual(["agent", "agent", "alice"]);

    bulk.onSuccess(
      {
        databaseId: "database-1",
        results: [
          { itemId: "item-1", documentId: "row-1", success: true },
          { itemId: "item-2", documentId: "row-2", success: false },
        ],
      },
      bulkEdit,
      context,
    );
    expect(turns(queryClient)).toEqual(["agent", "alice", "alice"]);
  });

  it("rolls back a refused edit without undoing a newer edit to one of its cells", async () => {
    const { queryClient, bulk, cell } = useBulkEditSetup();

    const context = await bulk.onMutate(bulkEdit);
    await cell.onMutate({
      documentId: "row-2",
      databaseId: "database-1",
      propertyId: "turn",
      value: "sarah",
    });
    bulk.onError(new Error("refused"), bulkEdit, context);

    expect(turns(queryClient)).toEqual(["alice", "sarah", "alice"]);
  });

  it("puts back only its own cell when a cell edit fails beside a bulk edit", async () => {
    const { queryClient, bulk, cell } = useBulkEditSetup();
    const cellEdit = {
      documentId: "row-3",
      databaseId: "database-1",
      propertyId: "turn",
      value: "sarah",
    };

    await bulk.onMutate(bulkEdit);
    const context = await cell.onMutate(cellEdit);
    expect(turns(queryClient)).toEqual(["agent", "agent", "sarah"]);
    cell.onError(new Error("refused"), cellEdit, context);

    expect(turns(queryClient)).toEqual(["agent", "agent", "alice"]);
  });

  it("counts a cell edit made while a bulk edit is starting as the newer one", async () => {
    const { queryClient, bulk, cell } = useBulkEditSetup();

    const starting = bulk.onMutate(bulkEdit);
    await cell.onMutate({
      documentId: "row-2",
      databaseId: "database-1",
      propertyId: "turn",
      value: "sarah",
    });
    bulk.onError(new Error("refused"), bulkEdit, await starting);

    expect(turns(queryClient)).toEqual(["alice", "sarah", "alice"]);
  });

  it("waits for the last queued write to the collection before refetching it", async () => {
    const { queryClient, bulk } = useBulkEditSetup();
    const queryFn = vi.fn(async () => queryClient.getQueryData(databaseKey));
    const unsubscribe = new QueryObserver(queryClient, {
      queryKey: databaseKey,
      queryFn,
      staleTime: Infinity,
    }).subscribe(() => {});
    const pending = [0, 1].map(() =>
      new MutationObserver(queryClient, {
        mutationFn: () => new Promise(() => {}),
        scope: { id: "content-document-properties:database-1" },
      }).mutate(),
    );
    void pending;

    try {
      const context = await bulk.onMutate(bulkEdit);
      bulk.onSuccess(
        {
          databaseId: "database-1",
          results: [
            { itemId: "item-1", documentId: "row-1", success: true },
            { itemId: "item-2", documentId: "row-2", success: true },
          ],
        },
        bulkEdit,
        context,
      );

      bulk.onSettled();

      expect(queryClient.getQueryState(databaseKey)?.isInvalidated).toBe(true);
      expect(queryFn).not.toHaveBeenCalled();
      expect(turns(queryClient)).toEqual(["agent", "agent", "alice"]);
    } finally {
      unsubscribe();
      queryClient.clear();
    }
  });

  it("refetches the collection when the last write settles, even a cell edit that saved after it", async () => {
    const { queryClient, bulk, cell } = useBulkEditSetup();
    const queryFn = vi.fn(async () => queryClient.getQueryData(databaseKey));
    const unsubscribe = new QueryObserver(queryClient, {
      queryKey: databaseKey,
      queryFn,
      staleTime: Infinity,
    }).subscribe(() => {});
    const cellEdit = {
      documentId: "row-3",
      databaseId: "database-1",
      propertyId: "turn",
      value: "sarah",
    };

    try {
      const context = await bulk.onMutate(bulkEdit);
      const cellContext = await cell.onMutate(cellEdit);
      bulk.onSuccess(
        {
          databaseId: "database-1",
          results: [
            { itemId: "item-1", documentId: "row-1", success: true },
            { itemId: "item-2", documentId: "row-2", success: true },
          ],
        },
        bulkEdit,
        context,
      );
      cell.onSuccess(
        { properties: [{ ...turn("sarah") }] },
        cellEdit,
        cellContext,
      );
      expect(queryFn).not.toHaveBeenCalled();
      expect(queryClient.getQueryState(databaseKey)?.isInvalidated).toBe(false);

      cell.onSettled();
      await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
    } finally {
      unsubscribe();
      queryClient.clear();
    }
  });

  it("rereads every row after a Blocked by edit, because another row's Blocking changes with it", async () => {
    const { queryClient, cell } = useBulkEditSetup();
    const queryFn = vi.fn(async () => queryClient.getQueryData(databaseKey));
    const unsubscribe = new QueryObserver(queryClient, {
      queryKey: databaseKey,
      queryFn,
      staleTime: Infinity,
    }).subscribe(() => {});
    const turnEdit = {
      documentId: "row-3",
      databaseId: "database-1",
      propertyId: "turn",
      value: "sarah",
    };
    const blockedByEdit = {
      documentId: "row-3",
      databaseId: "database-1",
      propertyId: "blocked-by",
      value: ["row-1"],
    };
    const blockedBy = {
      definition: {
        id: "blocked-by",
        type: "relation",
        options: {
          relation: { databaseId: "database-1", dependency: "blocked_by" },
        },
      },
      value: ["row-1"],
    };

    try {
      const turnContext = await cell.onMutate(turnEdit);
      cell.onSuccess({ properties: [turn("sarah")] }, turnEdit, turnContext);
      cell.onSettled();
      await Promise.resolve();
      expect(queryClient.getQueryState(databaseKey)?.isInvalidated).toBe(false);
      expect(queryFn).not.toHaveBeenCalled();

      const context = await cell.onMutate(blockedByEdit);
      cell.onSuccess({ properties: [blockedBy] }, blockedByEdit, context);
      cell.onSettled();
      await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
    } finally {
      unsubscribe();
      queryClient.clear();
    }
  });

  it("rereads a filtered view whose first read started before the last write saved", async () => {
    const { queryClient, bulk } = useBulkEditSetup();
    const filteredKey = [
      "action",
      "query-content-database-items",
      { documentId: "database-page", tableQuery: { filters: ["agent"] } },
    ] as const;
    const fresh = { items: [row("1", "agent")] };
    const queryFn = vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValue(fresh);
    const context = await bulk.onMutate(bulkEdit);
    const unsubscribe = new QueryObserver(queryClient, {
      queryKey: filteredKey,
      queryFn,
      retry: false,
    }).subscribe(() => {});

    try {
      expect(queryFn).toHaveBeenCalledTimes(1);
      bulk.onSuccess(
        {
          databaseId: "database-1",
          results: [
            { itemId: "item-1", documentId: "row-1", success: true },
            { itemId: "item-2", documentId: "row-2", success: true },
          ],
        },
        bulkEdit,
        context,
      );
      bulk.onSettled();

      await vi.waitFor(() =>
        expect(queryClient.getQueryData(filteredKey)).toEqual(fresh),
      );
      expect(queryFn).toHaveBeenCalledTimes(2);
    } finally {
      unsubscribe();
      queryClient.clear();
    }
  });
});

describe("useDeleteDocumentProperty", () => {
  beforeEach(() => {
    useActionMutation.mockReset();
    useQueryClient.mockReset();
    useActionMutation.mockImplementation((_name, options) => options);
  });

  it("rereads open table rows except reads that sort or filter on the deleted property", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    useQueryClient.mockReturnValue(queryClient);
    const returnedPage = { items: [] };
    const tableQuery = (constraints: Record<string, unknown>) => ({
      search: "",
      filters: [],
      sorts: [],
      ...constraints,
    });
    const deletedFilter = {
      filters: [
        { key: "deleted", label: "Deleted", operator: "equals", value: "x" },
      ],
    };
    const tableRead = (constraints: Record<string, unknown>) =>
      [
        "action",
        "query-content-database-items",
        { documentId: "database-page", tableQuery: tableQuery(constraints) },
      ] as const;
    const searchKey = tableRead({ search: "draft" });
    const filteredKey = tableRead(deletedFilter);
    const sortedKey = tableRead({
      sorts: [{ key: "deleted", label: "Deleted", direction: "asc" }],
    });
    const databaseKey = [
      "action",
      "get-content-database",
      { documentId: "database-page" },
    ] as const;
    const filteredDatabaseKey = [
      "action",
      "get-content-database",
      { documentId: "database-page", tableQuery: tableQuery(deletedFilter) },
    ] as const;
    const reads = [
      searchKey,
      filteredKey,
      sortedKey,
      databaseKey,
      filteredDatabaseKey,
    ].map((queryKey) => {
      const queryFn = vi.fn(async () => returnedPage);
      queryClient.setQueryData(
        queryKey,
        queryKey[1] === "get-content-database"
          ? { database: { id: "database-1" }, properties: [], items: [] }
          : { items: [{ id: "item-1" }] },
      );
      const observer = new QueryObserver(queryClient, { queryKey, queryFn });
      return { queryFn, unsubscribe: observer.subscribe(() => {}) };
    });

    try {
      useDeleteDocumentProperty("database-page", "database-1");
      const call = useActionMutation.mock.calls.find(
        ([name]) => name === "delete-document-property",
      );
      if (!call) throw new Error("delete-document-property was not wired");
      const mutation = call[1];
      mutation.onSuccess(
        {
          documentId: "database-page",
          databaseId: "database-1",
          properties: [],
        },
        {
          documentId: "database-page",
          databaseId: "database-1",
          propertyId: "deleted",
        },
      );

      await vi.waitFor(() => {
        expect(queryClient.getQueryData(searchKey)).toEqual(returnedPage);
        expect(queryClient.getQueryData(databaseKey)).toEqual(returnedPage);
      });
      expect(reads.map(({ queryFn }) => queryFn.mock.calls.length)).toEqual([
        1, 0, 0, 1, 0,
      ]);
    } finally {
      reads.forEach(({ unsubscribe }) => unsubscribe());
      queryClient.clear();
    }
  });
});

describe("useConfigureDocumentProperty", () => {
  beforeEach(() => {
    useActionMutation.mockReset();
    useActionQuery.mockReset();
    useQueryClient.mockReset();
  });

  it.each([{ version: 1, kind: "emoji", emoji: "🚀" } as const, null])(
    "preserves an icon selection or removal through the guarded transport: %j",
    async (icon) => {
      const transport = vi.fn(async (_input: unknown) => undefined);
      const queryClient = new QueryClient();
      queryClient.setQueryData(
        ["action", "get-content-database", { documentId: "database-page" }],
        {
          database: { id: "database-1" },
          mutationContract: {
            target: {
              spaceId: "space-1",
              databaseId: "database-1",
              databaseDocumentId: "database-page",
            },
            schemaRevision: "S0",
          },
          properties: [
            {
              definition: {
                id: "text-1",
                name: "Text",
                type: "text",
                options: {},
              },
            },
          ],
        },
      );
      useQueryClient.mockReturnValue(queryClient);
      useActionMutation.mockReturnValue({ mutateAsync: transport });
      const configure = useConfigureDocumentProperty(
        "database-page",
        "database-1",
      );
      await configure.mutateAsync({
        id: "text-1",
        documentId: "database-page",
        name: "Text",
        type: "text",
        icon,
      });
      expect(transport.mock.calls[0][0]).toMatchObject({
        operation: "update",
        patch: { icon },
      });
      await configure.mutateAsync({
        documentId: "database-page",
        name: "New",
        type: "text",
        icon,
      });
      expect(transport.mock.calls[1][0]).toMatchObject({
        operation: "create",
        definition: { icon },
      });
    },
  );

  it("reports a save made from an old read, and reads the column again", async () => {
    const queryClient = new QueryClient();
    const databaseKey = [
      "action",
      "get-content-database",
      { documentId: "database-page" },
    ];
    const propertiesKey = documentPropertiesQueryKey(
      "database-page",
      "database-1",
    );
    queryClient.setQueryData(databaseKey, { database: { id: "database-1" } });
    queryClient.setQueryData(propertiesKey, { properties: [] });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockReturnValue({ mutateAsync: vi.fn() });
    reportWriteFailure.mockReset();
    useConfigureDocumentProperty("database-page", "database-1");
    const options = useActionMutation.mock.lastCall?.[1] as
      | { onError: (error: unknown) => void }
      | undefined;
    if (!options) throw new Error("The hook made no mutation.");
    const { onError } = options;

    onError(Object.assign(new Error("Invalid input"), { errorCode: "BAD" }));
    expect(reportWriteFailure).not.toHaveBeenCalled();

    const stale = Object.assign(new Error("Shift changed since it was read."), {
      errorCode: "PROPERTY_CHANGED",
    });
    onError(stale);
    expect(reportWriteFailure).toHaveBeenCalledWith(stale, {
      label: "editor.properties.propertyChangedElsewhere",
    });
    for (const key of [databaseKey, propertiesKey]) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });

  it("sends a column's name, type and options as the read a save was made from", () => {
    expect(
      propertyReadPrecondition({
        name: "Shift",
        type: "select",
        options: {
          options: [{ id: "day", name: "Day", color: "blue" }],
        },
      }),
    ).toEqual({
      expectedName: "Shift",
      expectedType: "select",
      expectedOptions: [{ id: "day", name: "Day" }],
    });
  });

  it("leaves a Blocks field's options out of a rename", async () => {
    const transport = vi.fn(async (_input: unknown) => undefined);
    useQueryClient.mockReturnValue(new QueryClient());
    useActionMutation.mockReturnValue({ mutateAsync: transport });
    const configure = useConfigureDocumentProperty("row-page", "database-1");

    await configure.mutateAsync({
      id: "notes",
      documentId: "row-page",
      name: "Workshop notes",
      type: "blocks",
      description: "",
      visibility: "always_show",
      options: { blocks: { primary: false } },
      icon: null,
    });

    expect(transport.mock.calls[0][0]).toEqual({
      id: "notes",
      documentId: "row-page",
      databaseId: "database-1",
      name: "Workshop notes",
      type: "blocks",
      description: "",
      visibility: "always_show",
      options: undefined,
      icon: null,
    });
  });

  it("adapts a rendered ordinary option edit to the guarded setup contract", async () => {
    const transportMutateAsync = vi.fn(async () => undefined);
    const queryClient = {
      getQueriesData: vi.fn(() => [
        [
          ["action", "get-content-database"],
          {
            database: { id: "database-1" },
            mutationContract: {
              target: {
                authorityScope: { kind: "personal", id: "owner@test.dev" },
                spaceId: "space-1",
                databaseId: "database-1",
                databaseDocumentId: "database-page-1",
              },
              schemaRevision: "schema-rendered",
            },
            properties: [
              {
                definition: {
                  id: "status",
                  databaseId: "database-1",
                  name: "Status",
                  description: "",
                  type: "status",
                  visibility: "always_show",
                  systemRole: null,
                  options: {
                    options: [{ id: "draft", name: "Draft", color: "gray" }],
                  },
                },
                value: null,
                editable: true,
              },
            ],
          },
        ],
      ]),
      setQueriesData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: transportMutateAsync,
    });

    const configure = useConfigureDocumentProperty(
      "database-page-1",
      "database-1",
    );
    await configure.mutateAsync({
      id: "status",
      documentId: "database-page-1",
      name: "Workflow",
      type: "status",
      visibility: "always_show",
      options: {
        options: [
          { id: "draft", name: "Drafting", color: "blue" },
          { id: "ready", name: "Ready", color: "green" },
        ],
      },
    });

    expect(transportMutateAsync).toHaveBeenCalledWith(
      {
        operation: "update",
        target: {
          spaceId: "space-1",
          databaseId: "database-1",
          databaseDocumentId: "database-page-1",
        },
        expectedSchemaRevision: "schema-rendered",
        idempotencyKey: expect.any(String),
        propertyId: "status",
        patch: {
          name: "Workflow",
          optionEdits: [
            {
              operation: "update",
              optionId: "draft",
              patch: { name: "Drafting", color: "blue" },
            },
            {
              operation: "add",
              option: { id: "ready", name: "Ready", color: "green" },
            },
            {
              operation: "reorder",
              optionIds: ["draft", "ready"],
            },
          ],
        },
      },
      undefined,
    );
  });

  it("uses the synchronous receipt cache for a second metadata edit before rerender", async () => {
    const queryClient = new QueryClient();
    useQueryClient.mockReturnValue(queryClient);
    const key = [
      "action",
      "get-content-database",
      { documentId: "database-page-1" },
    ];
    const definition = {
      id: "text-1",
      databaseId: "database-1",
      name: "Name",
      description: "",
      type: "text",
      visibility: "always_show",
      systemRole: null,
      options: null,
    };
    queryClient.setQueryData(key, {
      database: { id: "database-1" },
      mutationContract: {
        target: {
          spaceId: "space-1",
          databaseId: "database-1",
          databaseDocumentId: "database-page-1",
        },
        schemaRevision: "S0",
      },
      configurationRevision: "C0",
      properties: [{ definition, value: null, editable: true }],
      items: [],
    });
    let onSuccess!: (data: unknown) => void;
    const transport = vi.fn(async (_input: unknown) => {
      onSuccess({
        value: { ...definition, name: "Renamed" },
        receipt: { revisions: { schemaAfter: "S1", configurationAfter: "C1" } },
      });
    });
    useActionMutation.mockImplementation((_name, options) => {
      onSuccess = options.onSuccess;
      return { mutateAsync: transport };
    });
    const configure = useConfigureDocumentProperty(
      "database-page-1",
      "database-1",
    );
    await configure.mutateAsync({
      documentId: "database-page-1",
      id: "text-1",
      name: "Renamed",
      type: "text",
    });
    await configure.mutateAsync({
      documentId: "database-page-1",
      id: "text-1",
      name: "Renamed",
      description: "Details",
      type: "text",
    });
    expect(transport.mock.calls[0][0]).toMatchObject({
      expectedSchemaRevision: "S0",
    });
    expect(transport.mock.calls[1][0]).toMatchObject({
      expectedSchemaRevision: "S1",
      patch: { description: "Details" },
    });
  });

  it("preserves the legacy request for computed property editing", async () => {
    const transportMutateAsync = vi.fn(async () => undefined);
    useQueryClient.mockReturnValue({
      getQueriesData: vi.fn(() => []),
      setQueriesData: vi.fn(),
      invalidateQueries: vi.fn(),
    });
    useActionMutation.mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: transportMutateAsync,
    });
    const configure = useConfigureDocumentProperty(
      "database-page-1",
      "database-1",
    );

    await configure.mutateAsync({
      id: "formula-1",
      documentId: "database-page-1",
      name: "Score",
      type: "formula",
      options: { formula: "1 + 1" },
    });

    expect(transportMutateAsync).toHaveBeenCalledWith(
      {
        id: "formula-1",
        documentId: "database-page-1",
        databaseId: "database-1",
        name: "Score",
        type: "formula",
        options: { formula: "1 + 1" },
      },
      undefined,
    );
  });

  describe("after a property is added", () => {
    const key = [
      "action",
      "get-content-database",
      { documentId: "database-page-1" },
    ];

    function useCollectionConfigureSetup() {
      const queryClient = new QueryClient();
      queryClient.setQueryData(key, {
        database: { id: "database-1" },
        mutationContract: {
          target: {
            spaceId: "space-1",
            databaseId: "database-1",
            databaseDocumentId: "database-page-1",
          },
          schemaRevision: "S0",
        },
        configurationRevision: "C0",
        properties: [],
        items: [],
      });
      useQueryClient.mockReturnValue(queryClient);
      useActionMutation.mockReturnValue({ mutateAsync: vi.fn() });
      useConfigureDocumentProperty("database-page-1", "database-1");
      const options = useActionMutation.mock.lastCall?.[1] as
        | { onSuccess: (data: unknown) => void }
        | undefined;
      if (!options) throw new Error("The hook made no mutation.");
      return { queryClient, onSuccess: options.onSuccess };
    }

    function definition(id: string, type: string) {
      return {
        id,
        databaseId: "database-1",
        name: id,
        description: "",
        type,
        visibility: "always_show",
        systemRole: null,
        position: 0,
        options: {},
      };
    }

    it("reads the collection again after a Blocks property, whose save returns no schema revision", () => {
      const { queryClient, onSuccess } = useCollectionConfigureSetup();

      onSuccess({
        documentId: "database-page-1",
        databaseId: "database-1",
        propertyId: "notes",
        properties: [
          {
            definition: definition("notes", "blocks"),
            value: null,
            editable: true,
          },
        ],
      });

      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
      expect(queryClient.getQueryData(key)).toMatchObject({
        properties: [{ definition: { id: "notes" } }],
      });
    });

    it("takes a Text property's new schema revision from its receipt without reading again", () => {
      const { queryClient, onSuccess } = useCollectionConfigureSetup();

      onSuccess({
        value: definition("status", "text"),
        receipt: {
          revisions: { schemaAfter: "S1", configurationAfter: "C1" },
        },
      });

      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryData(key)).toMatchObject({
        mutationContract: { schemaRevision: "S1" },
        properties: [{ definition: { id: "status" } }],
      });
    });
  });

  it("sends an ordinary option removal as a guarded remove edit", async () => {
    const transportMutateAsync = vi.fn(async () => undefined);
    useQueryClient.mockReturnValue({
      getQueriesData: vi.fn(() => [
        [
          ["action", "get-content-database"],
          {
            database: { id: "database-1" },
            mutationContract: {
              target: {
                authorityScope: { kind: "personal", id: "owner@test.dev" },
                spaceId: "space-1",
                databaseId: "database-1",
                databaseDocumentId: "database-page-1",
              },
              schemaRevision: "schema-rendered",
            },
            properties: [
              {
                definition: {
                  id: "status",
                  databaseId: "database-1",
                  name: "Status",
                  description: "",
                  type: "status",
                  visibility: "always_show",
                  systemRole: null,
                  options: {
                    options: [
                      { id: "draft", name: "Draft", color: "gray" },
                      { id: "review", name: "Review", color: "blue" },
                      { id: "ready", name: "Ready", color: "green" },
                    ],
                  },
                },
                value: null,
                editable: true,
              },
            ],
          },
        ],
      ]),
      setQueriesData: vi.fn(),
      invalidateQueries: vi.fn(),
    });
    useActionMutation.mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: transportMutateAsync,
    });
    const configure = useConfigureDocumentProperty(
      "database-page-1",
      "database-1",
    );

    await configure.mutateAsync({
      id: "status",
      documentId: "database-page-1",
      name: "Status",
      type: "status",
      visibility: "always_show",
      options: {
        options: [
          { id: "draft", name: "Draft", color: "gray" },
          { id: "ready", name: "Ready", color: "green" },
        ],
      },
    });

    expect(transportMutateAsync).toHaveBeenCalledTimes(1);
    expect(transportMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "update",
        expectedSchemaRevision: "schema-rendered",
        propertyId: "status",
        patch: {
          optionEdits: [{ operation: "remove", optionId: "review" }],
        },
      }),
      undefined,
    );
  });

  it("sends an ordinary semantic no-op through schema CAS", async () => {
    const transportMutateAsync = vi.fn(async () => undefined);
    useQueryClient.mockReturnValue({
      getQueriesData: vi.fn(() => [
        [
          ["action", "get-content-database"],
          {
            database: { id: "database-1" },
            mutationContract: {
              target: {
                authorityScope: { kind: "personal", id: "owner@test.dev" },
                spaceId: "space-1",
                databaseId: "database-1",
                databaseDocumentId: "database-page-1",
              },
              schemaRevision: "schema-rendered",
            },
            properties: [
              {
                definition: {
                  id: "publish-date",
                  databaseId: "database-1",
                  name: "Publish date",
                  description: "",
                  type: "date",
                  visibility: "always_show",
                  systemRole: null,
                  options: {},
                },
                value: null,
                editable: true,
              },
            ],
          },
        ],
      ]),
      setQueriesData: vi.fn(),
      invalidateQueries: vi.fn(),
    });
    useActionMutation.mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: transportMutateAsync,
    });
    const configure = useConfigureDocumentProperty(
      "database-page-1",
      "database-1",
    );

    await configure.mutateAsync({
      id: "publish-date",
      documentId: "database-page-1",
      name: "Publish date",
      type: "date",
      visibility: "always_show",
      options: {},
    });

    expect(transportMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "update",
        expectedSchemaRevision: "schema-rendered",
        propertyId: "publish-date",
        patch: { name: "Publish date" },
      }),
      undefined,
    );
  });
});

describe("useSetDocumentProperty", () => {
  beforeEach(() => {
    useActionMutation.mockReset();
    useActionQuery.mockReset();
    useQueryClient.mockReset();
    toastError.mockReset();
  });

  it("uses only the existing narrow cache reconciliation", () => {
    const queryClient = {
      isMutating: vi.fn(() => 0),
      cancelQueries: vi.fn(),
      getQueriesData: vi.fn(() => []),
      getQueryState: vi.fn(),
      setQueriesData: vi.fn(),
      setQueryData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page-1");

    expect(useActionMutation).toHaveBeenCalledWith(
      "set-document-property",
      expect.objectContaining({
        skipActionQueryInvalidation: true,
        scope: {
          id: "content-document-properties:database-1",
        },
      }),
    );

    const options = useActionMutation.mock.calls[0][1];
    options.onSuccess(
      {
        properties: [
          {
            definition: { id: "status" },
            value: "Published",
          },
        ],
      },
      {
        documentId: "row-1",
        propertyId: "status",
        value: "Draft",
      },
    );

    const invalidations = queryClient.invalidateQueries.mock.calls.map(
      ([filters]) => filters,
    );
    expect(
      invalidations.some(
        (filters) =>
          Array.isArray(filters.queryKey) &&
          filters.queryKey.length === 1 &&
          filters.queryKey[0] === "action" &&
          filters.predicate === undefined,
      ),
    ).toBe(false);
    expect(invalidations).toEqual(
      expect.arrayContaining([
        {
          queryKey: [
            "action",
            "list-document-properties",
            { documentId: "row-1", databaseId: "database-1" },
          ],
        },
        expect.objectContaining({
          queryKey: ["action", "get-document"],
          predicate: expect.any(Function),
        }),
        {
          queryKey: [
            "action",
            "get-content-database-source",
            { documentId: "database-page-1" },
          ],
        },
      ]),
    );
  });

  it("rereads the collection's Files sidebar after a saved value, except a Blocks field's", () => {
    const queryClient = {
      isMutating: vi.fn(() => 0),
      cancelQueries: vi.fn(),
      getQueriesData: vi.fn(() => []),
      getQueryState: vi.fn(),
      setQueriesData: vi.fn(),
      setQueryData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);
    useSetDocumentProperty("row-1", "database-1", "database-page-1");
    const options = useActionMutation.mock.lastCall?.[1];
    const rereadsSidebar = (databaseId: string) =>
      queryClient.invalidateQueries.mock.calls.some(
        ([filters]) =>
          filters.queryKey[1] === "query-content-database-items" &&
          filters.predicate?.({
            queryKey: [
              "action",
              "query-content-database-items",
              { databaseId, limit: 50, navigation: { parentId: null } },
            ],
          }) === true,
      );

    options.onSuccess(
      {
        properties: [
          { definition: { id: "stage", type: "select" }, value: "done" },
        ],
      },
      { documentId: "row-1", propertyId: "stage", value: "done" },
    );
    expect(rereadsSidebar("database-1")).toBe(true);
    expect(rereadsSidebar("database-2")).toBe(false);

    queryClient.invalidateQueries.mockClear();
    options.onSuccess(
      {
        properties: [
          { definition: { id: "notes", type: "blocks" }, value: [] },
        ],
      },
      { documentId: "row-1", propertyId: "notes", value: [] },
    );
    expect(rereadsSidebar("database-1")).toBe(false);
  });

  it("refetches the field revision after a rejected stale write", () => {
    const queryClient = {
      isMutating: vi.fn(() => 0),
      cancelQueries: vi.fn(),
      getQueriesData: vi.fn(() => []),
      setQueriesData: vi.fn(),
      setQueryData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page-1");
    const options = useActionMutation.mock.calls[0][1];
    options.onError(
      new Error("Blocks field revision conflict"),
      {
        documentId: "row-1",
        propertyId: "notes",
        value: "stale edit",
        expectedBlocksFieldRevision: 2,
      },
      { previous: [] },
    );

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: [
        "action",
        "list-document-properties",
        { documentId: "row-1", databaseId: "database-1" },
      ],
    });
  });

  it("leaves error notification to a caller that opts into caller ownership", () => {
    const queryClient = {
      isMutating: vi.fn(() => 0),
      cancelQueries: vi.fn(),
      getQueriesData: vi.fn(() => []),
      setQueriesData: vi.fn(),
      setQueryData: vi.fn(),
      invalidateQueries: vi.fn(),
    };
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page-1", {
      errorNotification: "caller",
    });
    const options = useActionMutation.mock.calls[0][1];
    options.onError(
      new Error("Update failed"),
      {
        documentId: "row-1",
        propertyId: "status",
        value: "Draft",
      },
      { previous: [[["cached"], { value: "Published" }]] },
    );

    expect(toastError).not.toHaveBeenCalled();
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: [
        "action",
        "list-document-properties",
        { documentId: "row-1", databaseId: "database-1" },
      ],
    });
  });

  it("patches the bounded result and reconciles its filtered membership", async () => {
    const queryClient = new QueryClient();
    const baseKey = [
      "action",
      "get-content-database",
      { documentId: "database-page", limit: 100 },
    ] as const;
    const pageKey = [
      "action",
      "query-content-database-items",
      {
        documentId: "database-page",
        limit: 100,
        tableQuery: {
          search: "",
          filters: [
            {
              key: "checked",
              label: "Checked",
              operator: "is_checked",
              value: "",
            },
          ],
          sorts: [],
          filterMode: "and",
        },
      },
    ] as const;
    const property = {
      definition: { id: "checked", position: 0 },
      value: true,
    };
    const item = {
      id: "item-1",
      databaseId: "database-1",
      position: 0,
      document: { id: "row-1" },
      properties: [property],
    };
    queryClient.setQueryData(baseKey, {
      database: { id: "database-1" },
      properties: [property],
      items: [item],
    });
    queryClient.setQueryData(pageKey, {
      items: [item],
      pagination: {
        offset: 0,
        limit: 100,
        totalItems: 1,
        returnedItems: 1,
        hasMore: false,
      },
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0][1];
    const variables = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "checked",
      value: false,
    };
    const context = await options.onMutate(variables);

    expect(
      queryClient.getQueryData<{ items: (typeof item)[] }>(pageKey)?.items[0]
        ?.properties[0]?.value,
    ).toBe(false);

    options.onSuccess(
      {
        properties: [{ ...property, value: false }],
      },
      variables,
      context,
    );

    expect(queryClient.getQueryState(pageKey)?.isInvalidated).toBe(true);
  });

  it("shows a saved value without waiting on the refresh after it", async () => {
    const queryClient = new QueryClient();
    const key = documentPropertiesQueryKey("row-1", "database-1");
    const saved = { definition: { id: "marker" }, value: "before" };
    const other = { definition: { id: "other" }, value: "kept" };
    queryClient.setQueryData(key, {
      documentId: "row-1",
      databaseId: "database-1",
      canEditValues: true,
      canManageSchema: true,
      properties: [saved, other],
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0]?.[1];
    const variables = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "marker",
      value: "after",
    };
    const context = await options.onMutate(variables);
    options.onSuccess(
      { properties: [{ ...saved, value: "after" }] },
      variables,
      context,
    );

    expect(queryClient.getQueryData(key)).toMatchObject({
      canEditValues: true,
      properties: [{ value: "after" }, { value: "kept" }],
    });
  });

  it("keeps a row's early copy unconfirmed after saving one of its Properties", async () => {
    const queryClient = new QueryClient();
    const key = documentPropertiesQueryKey("row-1", "database-1");
    const saved = { definition: { id: "marker" }, value: "before" };
    queryClient.setQueryData(
      key,
      {
        documentId: "row-1",
        databaseId: "database-1",
        canEditValues: false,
        canManageSchema: false,
        properties: [saved],
      },
      { updatedAt: 0 },
    );
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0]?.[1];
    const variables = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "marker",
      value: "after",
    };
    const context = await options.onMutate(variables);
    options.onSuccess(
      { properties: [{ ...saved, value: "after" }] },
      variables,
      context,
    );

    expect(queryClient.getQueryData(key)).toMatchObject({
      properties: [{ value: "after" }],
    });
    expect(queryClient.getQueryState(key)?.dataUpdatedAt).toBe(0);
  });

  it("keeps a row's failed read failed when one of its Properties saves", async () => {
    const queryClient = new QueryClient();
    const key = documentPropertiesQueryKey("row-1", "database-1");
    const saved = { definition: { id: "marker" }, value: "before" };
    queryClient.setQueryData(
      key,
      {
        documentId: "row-1",
        databaseId: "database-1",
        canEditValues: false,
        canManageSchema: false,
        properties: [saved],
      },
      { updatedAt: 0 },
    );
    await queryClient
      .fetchQuery({
        queryKey: key,
        queryFn: () => Promise.reject(new Error("refused")),
        retry: false,
      })
      .catch(() => undefined);
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0]?.[1];
    const variables = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "marker",
      value: "after",
    };
    const context = await options.onMutate(variables);
    options.onSuccess(
      { properties: [{ ...saved, value: "after" }] },
      variables,
      context,
    );

    expect(queryClient.getQueryState(key)?.status).toBe("error");
  });

  it("keeps a saved value when the edit queued behind it fails", async () => {
    const queryClient = new QueryClient();
    const key = documentPropertiesQueryKey("row-1", "database-1");
    const saved = { definition: { id: "marker" }, value: "first" };
    queryClient.setQueryData(key, {
      documentId: "row-1",
      databaseId: "database-1",
      canEditValues: true,
      canManageSchema: true,
      properties: [saved],
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0]?.[1];
    const edit = (value: string) => ({
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "marker",
      value,
    });
    const earlierContext = await options.onMutate(edit("second"));
    const laterContext = await options.onMutate(edit("third"));
    options.onSuccess(
      { properties: [{ ...saved, value: "second" }] },
      edit("second"),
      earlierContext,
    );
    options.onError(new Error("refused"), edit("third"), laterContext);

    expect(queryClient.getQueryData(key)).toMatchObject({
      properties: [{ value: "second" }],
    });
  });

  it("does not let an older property response overwrite a newer edit", async () => {
    const queryClient = new QueryClient();
    const pageKey = [
      "action",
      "query-content-database-items",
      {
        documentId: "database-page",
        limit: 100,
        tableQuery: {
          search: "",
          filters: [],
          sorts: [],
          filterMode: "and",
        },
      },
    ] as const;
    const property = {
      definition: { id: "date", position: 0 },
      value: "2026-09-01",
    };
    queryClient.setQueryData(pageKey, {
      items: [
        {
          id: "item-1",
          databaseId: "database-1",
          position: 0,
          document: { id: "row-1" },
          properties: [property],
        },
      ],
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0][1];
    const older = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "date",
      value: "2026-09-02",
    };
    const newer = { ...older, value: "2026-09-03" };
    const olderContext = await options.onMutate(older);
    const newerContext = await options.onMutate(newer);

    options.onSuccess(
      { properties: [{ ...property, value: "2026-09-03" }] },
      newer,
      newerContext,
    );
    options.onSuccess(
      { properties: [{ ...property, value: "2026-09-02" }] },
      older,
      olderContext,
    );

    expect(
      queryClient.getQueryData<{
        items: Array<{ properties: (typeof property)[] }>;
      }>(pageKey)?.items[0]?.properties[0]?.value,
    ).toBe("2026-09-03");
  });

  it("refetches canonical database results when a series of writes all fail", async () => {
    const queryClient = new QueryClient();
    const baseKey = [
      "action",
      "get-content-database",
      { documentId: "database-page", limit: 100 },
    ] as const;
    const pageKey = [
      "action",
      "query-content-database-items",
      {
        documentId: "database-page",
        limit: 100,
        tableQuery: {
          search: "",
          filters: [],
          sorts: [],
          filterMode: "and",
        },
      },
    ] as const;
    const property = {
      definition: { id: "date", position: 0 },
      value: "2026-09-01",
    };
    const item = {
      id: "item-1",
      databaseId: "database-1",
      position: 0,
      document: { id: "row-1" },
      properties: [property],
    };
    queryClient.setQueryData(baseKey, {
      database: { id: "database-1" },
      properties: [property],
      items: [item],
    });
    queryClient.setQueryData(pageKey, { items: [item] });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetDocumentProperty("row-1", "database-1", "database-page");
    const options = useActionMutation.mock.calls[0][1];
    const first = {
      documentId: "row-1",
      databaseId: "database-1",
      propertyId: "date",
      value: "2026-09-02",
    };
    const second = { ...first, value: "2026-09-03" };
    const firstContext = await options.onMutate(first);
    const secondContext = await options.onMutate(second);

    options.onError(new Error("first failed"), first, firstContext);
    options.onError(new Error("second failed"), second, secondContext);

    expect(toastError).toHaveBeenNthCalledWith(1, "Something went wrong", {
      description: "first failed",
    });
    expect(toastError).toHaveBeenNthCalledWith(2, "Something went wrong", {
      description: "second failed",
    });

    const databaseInvalidations = invalidateQueries.mock.calls
      .map(([filter]) => filter)
      .filter(
        (filter) =>
          filter !== undefined &&
          Array.isArray(filter.queryKey) &&
          filter.queryKey[0] === "action" &&
          typeof filter.predicate === "function",
      );
    expect(databaseInvalidations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ queryKey: ["action"] }),
      ]),
    );
    expect(queryClient.getQueryState(baseKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(pageKey)?.isInvalidated).toBe(true);
  });
});

describe("useSetBlocksFieldFreezeRule", () => {
  beforeEach(() => {
    useActionMutation.mockReset();
    useQueryClient.mockReset();
    toastError.mockReset();
  });

  it("sends rule changes in click order and keeps a later click when an earlier one fails", async () => {
    const queryClient = new QueryClient();
    const key = [
      "action",
      "list-document-properties",
      { documentId: "row-1", databaseId: "database-1" },
    ];
    queryClient.setQueryData(key, {
      documentId: "row-1",
      databaseId: "database-1",
      properties: [
        {
          definition: { id: "spec", type: "blocks", options: {} },
          value: "",
        },
      ],
    });
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);

    useSetBlocksFieldFreezeRule("row-1", "database-1", "database-page-1");

    expect(useActionMutation).toHaveBeenCalledWith(
      "set-blocks-field-freeze-rule",
      expect.objectContaining({
        scope: { id: "content-column-rules:database-1" },
      }),
    );
    const options = useActionMutation.mock.lastCall?.[1];
    const approved = {
      databaseId: "database-1",
      propertyId: "spec",
      rule: { propertyId: "status", optionIds: ["approved"] },
    };
    const both = {
      ...approved,
      rule: { propertyId: "status", optionIds: ["approved", "published"] },
    };
    await options.onMutate(approved);
    await options.onMutate(both);
    options.onError(
      Object.assign(
        new Error(
          "Action set-blocks-field-freeze-rule failed: The Spec tab's rule changed.",
        ),
        { actionMessage: "The Spec tab's rule changed." },
      ),
      approved,
    );

    expect(
      queryClient.getQueryData<{
        properties: Array<{
          definition: { options: { blocks?: { freezeWhen?: unknown } } };
        }>;
      }>(key)?.properties[0]?.definition.options.blocks?.freezeWhen,
    ).toEqual(both.rule);
    expect(toastError).toHaveBeenCalledWith(expect.any(String), {
      description: "The Spec tab's rule changed.",
    });
  });

  it("rereads the rule only after the last queued change lands", async () => {
    const queryClient = new QueryClient();
    const key = [
      "action",
      "list-document-properties",
      { documentId: "row-1", databaseId: "database-1" },
    ];
    queryClient.setQueryData(key, {
      documentId: "row-1",
      databaseId: "database-1",
      properties: [
        {
          definition: { id: "spec", type: "blocks", options: {} },
          value: "",
        },
      ],
    });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    useQueryClient.mockReturnValue(queryClient);
    useActionMutation.mockImplementation((_name, options) => options);
    useSetBlocksFieldFreezeRule("row-1", "database-1", "database-page-1");
    const options = useActionMutation.mock.lastCall?.[1];
    // Each request waits until the test lets it finish.
    const waiting: Array<() => void> = [];
    let started = 0;
    const finishNext = () => waiting.shift()?.();
    const click = (optionIds: string[]) =>
      new MutationObserver<
        { ok: true },
        Error,
        SetBlocksFieldFreezeRuleRequest
      >(queryClient, {
        ...options,
        mutationFn: () =>
          new Promise((resolve) => {
            started += 1;
            waiting.push(() => resolve({ ok: true }));
          }),
      }).mutate({
        databaseId: "database-1",
        propertyId: "spec",
        rule: { propertyId: "status", optionIds },
      });
    const shownRule = () =>
      queryClient.getQueryData<{
        properties: Array<{
          definition: { options: { blocks?: { freezeWhen?: unknown } } };
        }>;
      }>(key)?.properties[0]?.definition.options.blocks?.freezeWhen;
    const rereads = () =>
      invalidate.mock.calls.filter(
        ([filters]) =>
          JSON.stringify(filters?.queryKey) === JSON.stringify(key),
      ).length;
    const last = {
      propertyId: "status",
      optionIds: ["approved", "published", "archived"],
    };

    const clicks = [
      click(["approved"]),
      click(["approved", "published"]),
      click(last.optionIds),
    ];
    // Changes go one at a time, and every click shows at once.
    await vi.waitFor(() => expect(started).toBe(1));
    expect(shownRule()).toEqual(last);
    finishNext();
    await vi.waitFor(() => expect(started).toBe(2));
    finishNext();
    await vi.waitFor(() => expect(started).toBe(3));
    expect(rereads()).toBe(0);
    expect(shownRule()).toEqual(last);
    finishNext();
    await Promise.all(clicks);
    expect(rereads()).toBe(1);
  });
});

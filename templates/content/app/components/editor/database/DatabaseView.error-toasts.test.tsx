// @vitest-environment happy-dom
//
// Mount the real DatabaseView with an empty mocked database so UI regressions
// can cover its composed controls and mutation error paths without heavier row
// and property subtrees.
import { appPath } from "@agent-native/core/client/api-path";
import type {
  BuilderCmsModelSummary,
  ContentDatabaseItem,
  ContentDatabaseResponse,
  ContentDatabaseSource,
  ContentDatabaseTableQuery,
  DocumentProperty,
} from "@shared/api";
import type { QueryClient as QueryClientType } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastErrorMock = vi.hoisted(() => vi.fn());
const toastSuccessMock = vi.hoisted(() => vi.fn());
const writeClipboardTextMock = vi.hoisted(() => vi.fn());
const widgetEmbed = vi.hoisted(() => ({ active: false }));
const contentDatabaseQueryMock = vi.hoisted(() => vi.fn());
const databaseItemsState = vi.hoisted(() => ({ settled: true, failed: false }));
const databaseQueryState = vi.hoisted(() => ({
  isError: false,
  unanswered: false,
  // A sorted or filtered view's own read stays in flight unless a test
  // answers it.
  tableQueryAnswered: false,
}));
const databaseRetryItemsMock = vi.hoisted(() => vi.fn());
const databaseRefetchMock = vi.hoisted(() =>
  vi.fn(
    async (): Promise<{
      data: ContentDatabaseResponse | undefined;
      isError?: boolean;
    }> => ({ data: undefined }),
  ),
);
const updateViewMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

vi.mock("sonner", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sonner")>();
  return {
    ...actual,
    toast: Object.assign({}, actual.toast, {
      error: toastErrorMock,
      success: toastSuccessMock,
    }),
  };
});

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: writeClipboardTextMock,
}));

const benignMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn().mockResolvedValue(undefined),
  isPending: false,
}));

const rowMutations = vi.hoisted(() => {
  const mutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  });
  return {
    removeItems: mutation(),
    duplicateItems: mutation(),
    duplicateItem: mutation(),
    deleteDocument: mutation(),
  };
});

const addItemMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

const createDocumentMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

const attachSourceMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

const changeSourceRoleMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

const processBuilderBodiesMutation = vi.hoisted(() => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn(),
  isPending: false,
}));

const builderModel = vi.hoisted<BuilderCmsModelSummary>(() => ({
  id: "model-1",
  name: "article",
  displayName: "Article",
  kind: "data",
  fields: [],
}));

const secondBuilderModel = vi.hoisted<BuilderCmsModelSummary>(() => ({
  id: "model-2",
  name: "author",
  displayName: "Author model",
  kind: "data",
  fields: [],
}));

const builderCmsModelsQuery = vi.hoisted(() => ({
  data: {
    state: "live",
    models: [builderModel, secondBuilderModel],
    fetchedAt: "",
    message: null,
  },
  isLoading: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  generateTabId: () => "database-error-toasts-test",
  fetchAgentEngineConfiguredState: vi.fn(async () => "configured"),
  useAgentEngineConfigured: () => ({
    canChat: true,
    missing: false,
    state: "configured",
  }),
  useChatModels: () => ({
    availableModels: [],
    configuredModels: [],
    defaultModel: "",
    selectedModel: "",
    selectedEngine: "",
    selectedEffort: "medium",
    isLoading: false,
    selectionReady: true,
    unavailableSelection: null,
    onModelChange: vi.fn(),
    onEffortChange: vi.fn(),
    refreshEngines: vi.fn(),
  }),
  useCodeMode: () => ({
    isCodeMode: false,
    canToggle: false,
    isLoading: false,
    setCodeMode: vi.fn(),
  }),
}));

vi.mock("@agent-native/core/client/mcp-app-host", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/mcp-app-host")
  >()),
  useIsMcpAppWidgetEmbed: () => widgetEmbed.active,
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/app/settings", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/toolkit/app/settings")
  >()),
  BuilderConnectPopover: () => null,
  useBuilderStatus: () => ({
    status: {
      configured: true,
      builderEnabled: true,
      connectUrl: "",
      appHost: "",
      apiHost: "",
      publicKeyConfigured: true,
      privateKeyConfigured: true,
      orgName: "Test Org",
      spaces: [{ id: "space-1", name: "Test Space" }],
    },
    loading: false,
    error: null,
    stale: false,
    refetch: vi.fn(),
  }),
  useBuilderConnectFlow: () => ({
    configured: true,
    envManaged: false,
    builderEnabled: true,
    orgName: "Test Org",
    connecting: false,
    error: null,
    hasFetchedStatus: true,
    start: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-content-database", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-content-database")>()),
  isContentDatabaseUnavailable: () => false,
  useContentDatabase: (
    documentId: string,
    limit: number,
    tableQuery?: ContentDatabaseTableQuery,
  ) => {
    contentDatabaseQueryMock(documentId, limit, tableQuery);
    const response = databaseResponseForDocument(documentId);
    return {
      data: databaseQueryState.unanswered ? undefined : response,
      isLoading: false,
      isError: databaseQueryState.isError,
      isFetching:
        limit !== response.pagination?.limit ||
        (Boolean(tableQuery) && !databaseQueryState.tableQueryAnswered),
      itemsSettled: databaseItemsState.settled,
      itemsFailed: databaseItemsState.failed,
      itemsRetrying: false,
      retryItems: () => databaseRetryItemsMock(),
      refetch: () => databaseRefetchMock(),
    };
  },
  useAddDatabaseItem: () => addItemMutation,
  useUpdateDatabaseItem: () => benignMutation,
  useAddContentDatabaseSourceFieldProperty: () => benignMutation,
  useContentDatabases: () => ({ data: undefined, isLoading: false }),
  useAttachContentDatabaseSource: () => attachSourceMutation,
  useBuilderCmsAttachPreview: () => ({
    data: undefined,
    isLoading: false,
    isFetching: false,
    error: null,
  }),
  writeBuilderAttachPreviewToCache: vi.fn(),
  useChangeContentDatabaseSourceRole: () => changeSourceRoleMutation,
  useRefreshContentDatabaseSource: () => benignMutation,
  useDisconnectContentDatabaseSource: () => benignMutation,
  useProcessBuilderBodyHydration: () => processBuilderBodiesMutation,
  usePrepareBuilderSourceReview: () => benignMutation,
  useExecuteBuilderSourceExecution: () => benignMutation,
  useCancelPreparedBuilderSourceUpdate: () => benignMutation,
  useSetContentDatabaseSourceWriteMode: () => benignMutation,
  useContentDatabasePersonalView: () => ({ data: undefined, isLoading: false }),
  useUpdateContentDatabasePersonalView: () => benignMutation,
  contentPersonalViewSaveKey: (databaseId: string | null) => [
    "content-personal-view-save",
    databaseId,
  ],
  refreshAfterPersonalViewSave: vi.fn(),
  useUpdateContentDatabaseView: () => updateViewMutation,
  useRemoveDatabaseItems: () => rowMutations.removeItems,
  useDuplicateDatabaseItem: () => rowMutations.duplicateItem,
  useDuplicateDatabaseItems: () => rowMutations.duplicateItems,
  useMoveDatabaseItem: () => benignMutation,
  useBuilderCmsModels: () => builderCmsModelsQuery,
  useMaterializeBuilderRequiredFields: () => benignMutation,
  useSuggestSourceJoinKey: () => ({
    data: undefined,
    isLoading: false,
    isFetching: false,
    error: null,
  }),
}));

vi.mock("@/hooks/use-document-properties", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-document-properties")>()),
  useSetDocumentProperty: () => benignMutation,
  useContentDatabaseRowSearch: () => ({ data: undefined, isLoading: false }),
  useConfigureDocumentProperty: () => benignMutation,
  useUpdateDatabaseItems: () => benignMutation,
  useDuplicateDocumentProperty: () => benignMutation,
  useReorderDocumentProperty: () => benignMutation,
  useDeleteDocumentProperty: () => benignMutation,
  useSetBuilderEntryStatus: () => benignMutation,
}));

const contentSpacesData = vi.hoisted(() => ({
  spaces: [],
  catalogDocumentId: null as string | null,
}));

vi.mock("@/hooks/use-content-spaces", () => ({
  useContentSpaces: () => ({
    data: contentSpacesData,
    isLoading: false,
  }),
  useCreateContentSpace: () => benignMutation,
  useDeleteContentSpace: () => benignMutation,
}));

vi.mock("@/hooks/use-documents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-documents")>()),
  useDocument: (documentId: string) => ({
    data: documentForId(documentId),
  }),
  seedDatabaseItemDocumentCaches: vi.fn(),
  startDatabaseItemPreviewReads: vi.fn(),
  useCreateDocument: () => createDocumentMutation,
  useDeleteDocument: () => rowMutations.deleteDocument,
  useUpdateDocument: () => benignMutation,
}));

// Every table cell renders one, so its render count per row shows which rows
// a table update redrew.
const cellRendersByItemId = vi.hoisted(() => new Map<string, number>());
vi.mock("./database-cell-comments", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./database-cell-comments")>()),
  DatabaseCellComments: ({ item }: { item: ContentDatabaseItem }) => {
    cellRendersByItemId.set(
      item.id,
      (cellRendersByItemId.get(item.id) ?? 0) + 1,
    );
    return null;
  },
  DatabaseCellCommentButtons: ({ item }: { item: ContentDatabaseItem }) => {
    cellRendersByItemId.set(
      item.id,
      (cellRendersByItemId.get(item.id) ?? 0) + 1,
    );
    return null;
  },
}));

const pageSurfaces = vi.hoisted(() => ({
  props: [] as object[],
}));
vi.mock("../DocumentEditor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../DocumentEditor")>();
  const { createElement } = await import("react");
  return {
    ...actual,
    PageEditorSurface: (
      props: Parameters<typeof actual.PageEditorSurface>[0],
    ) => {
      pageSurfaces.props.push(props);
      return createElement(actual.PageEditorSurface, props);
    },
  };
});

// The header and every row lay out their cells through one, so its render
// count shows whether an update reached the table at all.
const tableGridRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock("./DatabaseTableGrid", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./DatabaseTableGrid")>();
  return {
    ...actual,
    DatabaseTableGrid: (
      props: Parameters<typeof actual.DatabaseTableGrid>[0],
    ) => {
      tableGridRenders.count += 1;
      return actual.DatabaseTableGrid(props);
    },
  };
});

import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { messagesByLocale } from "@/i18n-data";

import {
  createDatabaseView,
  DatabaseView,
  defaultDatabaseViewConfig,
} from "./DatabaseView";
import { RowActionsCell as SharedRowActionsCell } from "./shared";

const databaseViewConfig = defaultDatabaseViewConfig();

const databasePagination: NonNullable<ContentDatabaseResponse["pagination"]> = {
  offset: 0,
  limit: 100,
  totalItems: 0,
  returnedItems: 0,
  hasMore: false,
};

const databaseResponse: ContentDatabaseResponse = {
  database: {
    id: "database-1",
    documentId: "document-1",
    title: "Test database",
    systemRole: null,
    viewConfig: databaseViewConfig,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  properties: [],
  items: [],
  source: null,
  sources: [],
  pagination: databasePagination,
  mutationContract: {
    target: {
      authorityScope: { kind: "personal", id: "owner@example.com" },
      spaceId: "space-1",
      databaseId: "database-1",
      databaseDocumentId: "document-1",
    },
    schemaRevision: "sha256:test-schema-revision",
    naturalKeyPropertyId: null,
    properties: [],
  },
};

const fakeDocument = {
  id: "document-1",
  parentId: null,
  title: "Test database",
  content: "",
  icon: null,
  position: 0,
  isFavorite: false,
  hideFromSearch: false,
  canEdit: true,
  canManage: true,
  database: databaseResponse.database,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const secondDatabaseResponse: ContentDatabaseResponse = {
  ...databaseResponse,
  database: {
    ...databaseResponse.database,
    id: "database-2",
    documentId: "document-2",
    title: "Second test database",
    viewConfig: defaultDatabaseViewConfig(),
  },
  mutationContract: {
    ...databaseResponse.mutationContract!,
    target: {
      ...databaseResponse.mutationContract!.target,
      databaseId: "database-2",
      databaseDocumentId: "document-2",
    },
  },
};

const secondFakeDocument = {
  ...fakeDocument,
  id: "document-2",
  title: "Second test database",
  database: secondDatabaseResponse.database,
};

const workspaceFilesResponse: ContentDatabaseResponse = {
  ...databaseResponse,
  database: {
    ...databaseResponse.database,
    id: "database-3",
    documentId: "document-3",
    spaceId: "space-foobar",
    title: "Foobar",
    systemRole: "files",
    viewConfig: defaultDatabaseViewConfig(),
  },
  mutationContract: undefined,
};

const workspaceFilesDocument = {
  ...fakeDocument,
  id: "document-3",
  title: "Foobar",
  database: workspaceFilesResponse.database,
};

function workspaceFilesItem(documentId: string): ContentDatabaseItem {
  return {
    id: `item-${documentId}`,
    databaseId: "database-3",
    position: 0,
    properties: [],
    document: {
      ...fakeDocument,
      id: documentId,
      title: "",
      database: undefined,
    },
  };
}

function databaseResponseForDocument(documentId: string) {
  if (documentId === "document-2") return secondDatabaseResponse;
  if (documentId === "document-3") return workspaceFilesResponse;
  return databaseResponse;
}

function documentForId(documentId: string) {
  if (documentId === "document-2") return secondFakeDocument;
  if (documentId === "document-3") return workspaceFilesDocument;
  return fakeDocument;
}

const failedToCreateRow = messagesByLocale["en-US"].database.failedToCreateRow;
const failedToAttachSource =
  messagesByLocale["en-US"].database.failedToAttachSource;

let currentRoute = "";
let navigateRoute: ReturnType<typeof useNavigate> | null = null;

function RouteProbe() {
  const location = useLocation();
  navigateRoute = useNavigate();
  currentRoute = `${location.pathname}${location.search}`;
  return null;
}

function findButtonByText(container: HTMLElement, text: string) {
  const buttons = [...container.querySelectorAll("button")];
  return (
    buttons.find((button) => button.textContent?.trim() === text) ??
    buttons.find((button) => button.textContent?.trim().startsWith(text))
  );
}

function selectableRow(id: string, title: string): ContentDatabaseItem {
  return {
    id: `item-${id}`,
    databaseId: "database-1",
    document: {
      id: `document-${id}`,
      parentId: "document-1",
      title,
      content: "",
      icon: null,
      position: 0,
      isFavorite: false,
      hideFromSearch: false,
      accessRole: "viewer",
      canView: true,
      canEdit: false,
      canManage: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    position: 0,
    properties: [],
    bodyHydration: {
      status: "hydrated",
      attemptedAt: null,
      error: null,
      version: null,
    },
  };
}

describe("DatabaseView UI regressions", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClientType;
  let cleanupRowsVisibleListener: (() => void) | null = null;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    toastErrorMock.mockReset();
    toastSuccessMock.mockReset();
    writeClipboardTextMock.mockReset().mockResolvedValue(true);
    widgetEmbed.active = false;
    contentDatabaseQueryMock.mockReset();
    databaseItemsState.settled = true;
    databaseItemsState.failed = false;
    databaseQueryState.isError = false;
    databaseQueryState.unanswered = false;
    databaseQueryState.tableQueryAnswered = false;
    databaseRetryItemsMock.mockReset();
    addItemMutation.mutateAsync.mockReset();
    createDocumentMutation.mutateAsync.mockReset();
    databaseRefetchMock.mockReset().mockResolvedValue({ data: undefined });
    attachSourceMutation.mutateAsync.mockReset();
    changeSourceRoleMutation.mutateAsync
      .mockReset()
      .mockResolvedValue(databaseResponse);
    processBuilderBodiesMutation.mutate.mockReset();
    benignMutation.mutateAsync.mockReset().mockResolvedValue(undefined);
    for (const mutation of Object.values(rowMutations)) {
      mutation.mutate.mockReset();
      mutation.mutateAsync
        .mockReset()
        .mockImplementation((input: unknown) =>
          benignMutation.mutateAsync(input),
        );
    }
    updateViewMutation.mutate.mockReset();
    updateViewMutation.mutateAsync
      .mockReset()
      .mockResolvedValue(databaseResponse);
    contentSpacesData.catalogDocumentId = null;
    databaseResponse.items = [];
    databaseResponse.properties = [];
    databaseResponse.source = null;
    databaseResponse.sources = [];
    databaseResponse.database.viewConfig = defaultDatabaseViewConfig();
    secondDatabaseResponse.database.viewConfig = defaultDatabaseViewConfig();
    databasePagination.totalItems = 0;
    databasePagination.hasMore = false;
    currentRoute = "";
    navigateRoute = null;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 200 })),
    );

    const { QueryClient } = await import("@tanstack/react-query");
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanupRowsVisibleListener?.();
    cleanupRowsVisibleListener = null;
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = false;
  });

  async function renderDatabaseView(viewId?: string, canEdit = true) {
    const { QueryClientProvider } = await import("@tanstack/react-query");
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AppToolkitProvider>
            <MemoryRouter>
              <RouteProbe />
              <TooltipProvider>
                <DatabaseView
                  databaseId="database-1"
                  databaseDocumentId="document-1"
                  canEdit={canEdit}
                  viewId={viewId}
                />
              </TooltipProvider>
            </MemoryRouter>
          </AppToolkitProvider>
        </QueryClientProvider>,
      );
    });
  }

  async function renderWorkspaceFilesView({
    layerContainer,
  }: { layerContainer?: HTMLElement } = {}) {
    const { QueryClientProvider } = await import("@tanstack/react-query");
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AppToolkitProvider>
            <MemoryRouter>
              <RouteProbe />
              <TooltipProvider>
                <DatabaseView
                  databaseId="database-3"
                  databaseDocumentId="document-3"
                  layerContainer={layerContainer}
                />
              </TooltipProvider>
            </MemoryRouter>
          </AppToolkitProvider>
        </QueryClientProvider>,
      );
    });
  }

  async function renderInlineDatabaseViews() {
    const { QueryClientProvider } = await import("@tanstack/react-query");
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AppToolkitProvider>
            <MemoryRouter>
              <RouteProbe />
              <TooltipProvider>
                <DatabaseView
                  databaseId="database-1"
                  databaseDocumentId="document-1"
                  renderMode="inline"
                />
                <DatabaseView
                  databaseId="database-2"
                  databaseDocumentId="document-2"
                  renderMode="inline"
                />
              </TooltipProvider>
            </MemoryRouter>
          </AppToolkitProvider>
        </QueryClientProvider>,
      );
    });
  }

  it("keeps URL-selected views local through remote hydration and agent URL commands", async () => {
    vi.useFakeTimers();
    const editorial = createDatabaseView("Editorial", "editorial");
    const numbers = createDatabaseView("Numbers", "numbers", {
      tableColumnOrderIds: ["name", "number"],
    });
    databaseResponse.database.viewConfig = {
      activeViewId: editorial.id,
      views: [editorial, numbers],
      sorts: editorial.sorts,
      filters: editorial.filters,
      columnWidths: editorial.columnWidths,
    };

    await renderDatabaseView();
    await act(async () => {
      await Promise.resolve();
    });
    expect(
      new URL(currentRoute, "http://content.test").searchParams.get(
        "databaseViewId",
      ),
    ).toBe(editorial.id);
    expect(
      container.querySelector('[aria-label="Editorial view menu"]'),
    ).toBeTruthy();

    databaseResponse.database.viewConfig = {
      activeViewId: numbers.id,
      views: [
        { ...editorial, columnWidths: { name: 320 } },
        {
          ...numbers,
          name: "Numbers synced",
          tableColumnOrderIds: ["number", "name"],
        },
      ],
      sorts: numbers.sorts,
      filters: numbers.filters,
      columnWidths: numbers.columnWidths,
    };
    await renderDatabaseView();
    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(
      container.querySelector('[aria-label="Editorial view menu"]'),
    ).toBeTruthy();
    expect(container.textContent).toContain("Numbers synced");
    expect(updateViewMutation.mutateAsync).not.toHaveBeenCalled();

    await act(async () => {
      navigateRoute?.("/page/document-1?databaseViewId=numbers", {
        replace: true,
      });
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(
      container.querySelector('[aria-label="Numbers synced view menu"]'),
    ).toBeTruthy();
    expect(updateViewMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("converges missing URL selections for two inline database instances", async () => {
    vi.useFakeTimers();
    await renderInlineDatabaseViews();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });

    const params = new URL(currentRoute, "http://content.test").searchParams;
    expect(params.get("databaseViewId:database-1")).toBe("default");
    expect(params.get("databaseViewId:database-2")).toBe("default");
    expect(updateViewMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("never offers to save a linked view's tabs to its collection", async () => {
    vi.useFakeTimers();
    const editorial = createDatabaseView("Editorial", "editorial");
    const numbers = createDatabaseView("Numbers", "numbers");
    const { QueryClientProvider } = await import("@tanstack/react-query");
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AppToolkitProvider>
            <MemoryRouter>
              <RouteProbe />
              <TooltipProvider>
                <DatabaseView
                  databaseId="database-1"
                  databaseDocumentId="document-1"
                  renderMode="inline"
                  canEdit={false}
                  linkedViews={{
                    key: "linked-collection-1",
                    viewConfig: {
                      activeViewId: editorial.id,
                      views: [editorial, numbers],
                    },
                  }}
                />
              </TooltipProvider>
            </MemoryRouter>
          </AppToolkitProvider>
        </QueryClientProvider>,
      );
    });
    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    const settingsButton = container.querySelector<HTMLElement>(
      'button[aria-label="Collection settings"]',
    );
    if (!settingsButton) {
      throw new Error("The linked view has no Collection settings button.");
    }
    await press(settingsButton);
    const layoutRow = findButtonByText(document.body, "Layout");
    if (!layoutRow) throw new Error("Collection settings has no Layout row.");
    await press(layoutRow);
    const wrapSwitch = [
      ...document.querySelectorAll<HTMLElement>('[role="switch"]'),
    ].find((option) => option.textContent.trim() === "Wrap all columns");
    if (!wrapSwitch) throw new Error("Layout has no Wrap all columns switch.");
    await press(wrapSwitch);
    expect(wrapSwitch.getAttribute("aria-checked")).toBe("true");
    await press(settingsButton);
    const numbersTab = findButtonByText(container, "Numbers");
    if (!numbersTab) throw new Error("The linked view has no Numbers tab.");

    await act(async () => {
      numbersTab.click();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(
      new URL(currentRoute, "http://content.test").searchParams.get(
        "databaseViewId:database-1:linked-collection-1",
      ),
    ).toBe(numbers.id);
    expect(findButtonByText(container, "Not saved")).toBeUndefined();
    expect(updateViewMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("adds a linked view's Form tab to the block, never to its collection", async () => {
    vi.useFakeTimers();
    const editorial = createDatabaseView("Editorial", "editorial");
    const onViewConfigChange = vi.fn();
    const { QueryClientProvider } = await import("@tanstack/react-query");
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AppToolkitProvider>
            <MemoryRouter>
              <RouteProbe />
              <TooltipProvider>
                <DatabaseView
                  databaseId="database-1"
                  databaseDocumentId="document-1"
                  renderMode="inline"
                  linkedViews={{
                    key: "linked-collection-1",
                    viewConfig: {
                      activeViewId: editorial.id,
                      views: [editorial],
                    },
                    onViewConfigChange,
                  }}
                />
              </TooltipProvider>
            </MemoryRouter>
          </AppToolkitProvider>
        </QueryClientProvider>,
      );
    });
    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    const addView = container.querySelector<HTMLElement>(
      'button[aria-label="Add collection view"]',
    );
    if (!addView) throw new Error("The linked view has no Add view button.");
    await mousePointerDown(addView);
    const formType = findButtonByText(document.body, "Form");
    if (!formType) throw new Error("New view offers no Form type.");

    await act(async () => {
      formType.click();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(onViewConfigChange).toHaveBeenCalledWith(
      expect.objectContaining({
        views: [
          expect.objectContaining({ id: editorial.id }),
          expect.objectContaining({ type: "form" }),
        ],
      }),
    );
    expect(updateViewMutation.mutateAsync).not.toHaveBeenCalled();
  });

  // oracle-change(templates/content/app/components/editor/database/DatabaseView.error-toasts.test.tsx): the Sort button opened a menu of fields; it now opens a panel like Filter's, holding the sorts and their field picker
  it("opens the toolbar's Sort and Filter panels with a click", async () => {
    await renderDatabaseView();

    const sortButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Sort"]',
    );
    const filterButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Filter"]',
    );
    expect(sortButton).toBeTruthy();
    expect(filterButton).toBeTruthy();
    expect(sortButton?.getAttribute("aria-haspopup")).toBe("dialog");
    expect(filterButton?.getAttribute("aria-haspopup")).toBe("dialog");

    await act(async () => {
      sortButton?.focus();
      sortButton?.click();
      await Promise.resolve();
    });

    expect(sortButton?.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector("[role=dialog]")).toBeTruthy();

    await act(async () => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
      );
      await Promise.resolve();
    });

    expect(sortButton?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      filterButton?.click();
      await Promise.resolve();
    });

    expect(filterButton?.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector("[role=dialog]")).toBeTruthy();
  });

  it("holds the placeholder until the first rows land, then keeps the view through later reads", async () => {
    databaseItemsState.settled = false;
    await renderDatabaseView();
    expect(findButtonByText(container, "New")).toBeUndefined();
    expect(
      container.querySelector('[data-startup-anchor="database-table"]'),
    ).toBeTruthy();

    databaseItemsState.settled = true;
    await renderDatabaseView();
    expect(findButtonByText(container, "New")).toBeTruthy();

    databaseItemsState.settled = false;
    await renderDatabaseView();
    expect(findButtonByText(container, "New")).toBeTruthy();
  });

  it("draws a sorted view's rows the tab already read at once, while it rereads them", async () => {
    const sorted = createDatabaseView("Sorted", "sorted", {
      sorts: [{ key: "name", label: "Name", direction: "asc" }],
    });
    databaseResponse.database.viewConfig = {
      activeViewId: sorted.id,
      views: [sorted],
      sorts: sorted.sorts,
      filters: sorted.filters,
      columnWidths: sorted.columnWidths,
    };
    databaseItemsState.settled = true;
    databaseQueryState.tableQueryAnswered = false;
    await renderDatabaseView();
    await act(async () => {
      await Promise.resolve();
    });

    expect(contentDatabaseQueryMock).toHaveBeenLastCalledWith(
      "document-1",
      expect.any(Number),
      expect.objectContaining({ sorts: sorted.sorts }),
    );
    expect(findButtonByText(container, "New")).toBeTruthy();
  });

  it("shows a retryable error instead of rows when the view's rows cannot be read", async () => {
    databaseItemsState.failed = true;
    await renderDatabaseView();
    expect(
      container.querySelector('[data-startup-anchor="database-table"]'),
    ).toBeNull();
    const retry = findButtonByText(container, "database.retry");
    expect(retry).toBeTruthy();
    await act(async () => retry!.click());
    expect(databaseRetryItemsMock).toHaveBeenCalledOnce();
  });

  it("keeps an exact saved-view URL on the retryable collection error", async () => {
    databaseItemsState.failed = true;
    databaseQueryState.isError = true;
    const exactViewId = databaseResponse.database.viewConfig.views[0]!.id;

    await renderDatabaseView(exactViewId);

    const retry = findButtonByText(container, "database.retry");
    expect(retry).toBeTruthy();
    await act(async () => retry!.click());
    expect(databaseRetryItemsMock).toHaveBeenCalledOnce();
  });

  it.each(["calendar", "timeline"] as const)(
    "draws a %s view's frame around the retryable error when its first read fails",
    async (type) => {
      const view = createDatabaseView("Schedule", "schedule", {}, type);
      databaseResponse.database.viewConfig = {
        activeViewId: view.id,
        views: [view],
        sorts: view.sorts,
        filters: view.filters,
        columnWidths: view.columnWidths,
      };
      databaseItemsState.failed = true;
      databaseQueryState.isError = true;
      databaseQueryState.unanswered = true;

      await renderDatabaseView();

      expect(
        container.querySelector('[data-startup-anchor="database-tabs"]'),
      ).toBeTruthy();
      expect(findButtonByText(container, "database.retry")).toBeTruthy();
    },
  );

  it("offers retry when an exact view the page read does not list cannot be read", async () => {
    databaseItemsState.failed = true;
    databaseQueryState.isError = true;
    databaseQueryState.unanswered = true;

    await renderDatabaseView("view-added-after-page-read");

    const retry = findButtonByText(container, "database.retry");
    expect(retry).toBeTruthy();
    await act(async () => retry!.click());
    expect(databaseRetryItemsMock).toHaveBeenCalledOnce();
  });

  it("creates a workspace page from the Files table New button", async () => {
    createDocumentMutation.mutateAsync.mockResolvedValue({
      id: "created-document",
      spaceId: "space-foobar",
    });
    await renderWorkspaceFilesView();

    const newButton = findButtonByText(container, "New");
    expect(newButton).toBeTruthy();

    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(createDocumentMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(createDocumentMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ spaceId: "space-foobar" }),
    );
    expect(addItemMutation.mutateAsync).not.toHaveBeenCalled();
    expect(toastErrorMock).not.toHaveBeenCalled();
  });

  it("opens the created page in the preview from the Files table New button", async () => {
    createDocumentMutation.mutateAsync.mockResolvedValue({
      id: "created-document",
      spaceId: "space-foobar",
    });
    const createdItem = workspaceFilesItem("created-document");
    databaseRefetchMock.mockResolvedValue({
      data: { ...workspaceFilesResponse, items: [createdItem] },
      isError: false,
    });
    await renderWorkspaceFilesView();

    const newButton = findButtonByText(container, "New");
    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(toastErrorMock).not.toHaveBeenCalled();
    expect(
      window.document.body.querySelector(
        '[role="dialog"] [data-database-preview-controls]',
      ),
    ).toBeTruthy();
  });

  it("opens a row's panel inside the full-screen dialog that shows the view", async () => {
    createDocumentMutation.mutateAsync.mockResolvedValue({
      id: "created-document",
      spaceId: "space-foobar",
    });
    const createdItem = workspaceFilesItem("created-document");
    databaseRefetchMock.mockResolvedValue({
      data: { ...workspaceFilesResponse, items: [createdItem] },
      isError: false,
    });
    const dialog = window.document.createElement("div");
    window.document.body.append(dialog);
    await renderWorkspaceFilesView({ layerContainer: dialog });

    const newButton = findButtonByText(container, "New");
    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    await vi.waitFor(() =>
      expect(
        dialog.querySelector(
          '[role="dialog"] [data-database-preview-controls]',
        ),
      ).toBeTruthy(),
    );
    dialog.remove();
  });

  it("reports a failed collection refresh after the page was created", async () => {
    createDocumentMutation.mutateAsync.mockResolvedValue({
      id: "created-document",
      spaceId: "space-foobar",
    });
    databaseRefetchMock.mockResolvedValue({ data: undefined, isError: true });
    await renderWorkspaceFilesView();

    const newButton = findButtonByText(container, "New");
    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(createDocumentMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledWith(
      messagesByLocale["en-US"].database.pageCreatedCollectionRefreshFailed,
    );
  });

  it("surfaces a create failure from the Files table instead of a bare toast", async () => {
    createDocumentMutation.mutateAsync.mockRejectedValue(
      new Error("network down"),
    );
    await renderWorkspaceFilesView();

    const newButton = findButtonByText(container, "New");
    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(toastErrorMock).toHaveBeenCalledWith(
      failedToCreateRow,
      expect.objectContaining({ description: "network down" }),
    );
  });

  it("shows a toast and does not create a row when addItem.mutateAsync rejects", async () => {
    addItemMutation.mutateAsync.mockRejectedValue(new Error("network down"));
    await renderDatabaseView();

    const newButton = findButtonByText(container, "New");
    expect(newButton).toBeTruthy();

    await act(async () => {
      newButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(addItemMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(addItemMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        target: databaseResponse.mutationContract!.target,
        expectedSchemaRevision:
          databaseResponse.mutationContract!.schemaRevision,
        idempotencyKey: expect.any(String),
      }),
    );
    expect(addItemMutation.mutateAsync.mock.calls[0]?.[0]).not.toHaveProperty(
      "title",
    );
    expect(toastErrorMock).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledWith(
      failedToCreateRow,
      expect.objectContaining({ description: "network down" }),
    );
  });

  it("keeps search page-bounded and hides the partial no-match state", async () => {
    databasePagination.totalItems = 571;
    databasePagination.hasMore = true;
    await renderDatabaseView();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[aria-label="Search"]')
        ?.click();
    });
    const searchInput = container.querySelector<HTMLInputElement>(
      'input[placeholder="Search"]',
    );
    expect(searchInput).toBeTruthy();
    databaseItemsState.settled = false;

    await act(async () => {
      if (!searchInput) return;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(searchInput, "Quiet Comet");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(contentDatabaseQueryMock).toHaveBeenCalledWith(
      "document-1",
      100,
      expect.objectContaining({ search: "Quiet Comet" }),
    );
    expect(container.textContent).toContain(
      messagesByLocale["en-US"].database.loadingDatabase,
    );
    expect(container.textContent).not.toContain(
      messagesByLocale["en-US"].database.noRowsMatchThisView,
    );
  });

  it("shows a toast and stays on the model leaf when the Builder attach rejects", async () => {
    attachSourceMutation.mutateAsync.mockRejectedValue(
      new Error("attach failed"),
    );
    await renderDatabaseView();

    const settingsButton = container.querySelector<HTMLButtonElement>(
      '[aria-label="Collection settings"]',
    );
    expect(settingsButton).toBeTruthy();
    await act(async () => {
      settingsButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const sourcesRow = findButtonByText(document.body, "Sources");
    expect(sourcesRow).toBeTruthy();
    await act(async () => {
      sourcesRow?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const builderRow = findButtonByText(document.body, "Builder");
    expect(builderRow).toBeTruthy();
    await act(async () => {
      builderRow?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const spaceRow = findButtonByText(document.body, "Test Space");
    expect(spaceRow).toBeTruthy();
    await act(async () => {
      spaceRow?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const modelRow = findButtonByText(document.body, "Article");
    expect(modelRow).toBeTruthy();
    await act(async () => {
      modelRow?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const attachButton = findButtonByText(document.body, "Attach");
    expect(attachButton).toBeTruthy();

    await act(async () => {
      attachButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledWith(
      failedToAttachSource,
      expect.objectContaining({ description: "attach failed" }),
    );

    expect(findButtonByText(document.body, "Attach")).toBeTruthy();
    expect(document.body.textContent).toContain("Article");
  });

  it("shows a toast and keeps the source picker retryable when adding another item source fails", async () => {
    const connectedSource = {
      id: "source-1",
      databaseId: "database-1",
      sourceType: "builder-cms",
      sourceName: "Existing articles",
      sourceTable: "existing-article",
      syncState: "idle",
      freshness: "fresh",
      lastRefreshedAt: null,
      lastSourceUpdatedAt: null,
      lastError: null,
      capabilities: {
        canRefresh: true,
        canCreateChangeSets: false,
        canWriteFields: false,
        canWriteBody: false,
        canPush: false,
        canPull: true,
        canPublish: false,
        canDelete: false,
        canStageLocalRevision: false,
        liveWritesEnabled: false,
        readOnlyRefresh: true,
      },
      metadata: { primaryKey: "id", titleField: "title" },
      fields: [],
      rows: [],
      changeSets: [],
    } as ContentDatabaseSource;
    databaseResponse.source = connectedSource;
    databaseResponse.sources = [connectedSource];
    attachSourceMutation.mutateAsync.mockRejectedValue(
      new Error("second attach failed"),
    );
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Article")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        messagesByLocale["en-US"].database.addMoreItemsToThisList,
      )?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(toastErrorMock).toHaveBeenCalledWith(
      failedToAttachSource,
      expect.objectContaining({ description: "second attach failed" }),
    );
    expect(document.body.textContent).toContain("Article");
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();
  });

  it("opens Sources from Add property and keeps Add property closed when canceled", async () => {
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    const connectSource = findButtonByText(
      document.body,
      "editor.properties.connectASource",
    );
    expect(connectSource).toBeTruthy();

    await act(async () => {
      connectSource?.click();
    });
    expect(document.body.textContent).toContain("Sources");
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();

    await act(async () => {
      document.body
        .querySelector<HTMLButtonElement>(
          `[aria-label="${messagesByLocale["en-US"].database.closeDatabaseSettings}"]`,
        )
        ?.click();
    });
    expect(document.body.textContent).not.toContain("Connected sources");
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();
  });

  it("opens Sources with Enter when Connect a source is the only search result", async () => {
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    const searchInput = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="editor.properties.searchPropertyTypes"]',
    );
    expect(searchInput).toBeTruthy();

    await act(async () => {
      if (!searchInput) return;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(searchInput, "source");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      searchInput.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
      );
      await Promise.resolve();
    });

    expect(document.body.textContent).toContain("Sources");
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();
  });

  it.each(["calendar", "board", "timeline"] as const)(
    "offers the source handoff from the %s view Add property entry",
    async (viewType) => {
      const viewConfig = defaultDatabaseViewConfig();
      viewConfig.views[0] = { ...viewConfig.views[0], type: viewType };
      databaseResponse.database.viewConfig = viewConfig;
      attachSourceMutation.mutateAsync.mockResolvedValue(databaseResponse);
      await renderDatabaseView();

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="editor.properties.addProperty"]',
          )
          ?.click();
      });
      await act(async () => {
        findButtonByText(
          document.body,
          "editor.properties.connectASource",
        )?.click();
      });

      expect(document.body.textContent).toContain("Sources");
      await act(async () => {
        findButtonByText(document.body, "Builder")?.click();
      });
      await act(async () => {
        findButtonByText(document.body, "Test Space")?.click();
      });
      await act(async () => {
        findButtonByText(document.body, "Article")?.click();
      });
      await act(async () => {
        findButtonByText(document.body, "Attach")?.click();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        document.body.querySelector(
          'input[aria-label="editor.properties.searchPropertyTypes"]',
        ),
      ).toBeTruthy();
    },
  );

  it("reveals the ready preview while attach is pending and starts hydration from the acknowledgement", async () => {
    let resolveAttach: ((value: unknown) => void) | undefined;
    attachSourceMutation.mutateAsync.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAttach = resolve;
        }),
    );
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Article")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Attach")?.click();
      await Promise.resolve();
    });

    expect(document.body.textContent).not.toContain("Collection settings");
    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveAttach?.({
        responseProjection: "ack",
        databaseId: "database-1",
        documentId: "document-1",
        sourceId: "builder-source-1",
        sourceType: "builder-cms",
        sourceTable: "article",
        importedItemCount: 584,
        fetchedAt: "2026-08-14T17:00:00.000Z",
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(processBuilderBodiesMutation.mutate).toHaveBeenCalledWith(
      { sourceId: "builder-source-1" },
      expect.any(Object),
    );
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeTruthy();
  });

  it("reopens the Builder model leaf when an optimistic attach fails", async () => {
    attachSourceMutation.mutateAsync.mockRejectedValue(
      new Error("Builder attach failed"),
    );
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Article")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Attach")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(document.body.textContent).toContain("Article");
    expect(findButtonByText(document.body, "Attach")).toBeTruthy();
    expect(toastErrorMock).toHaveBeenCalledWith(failedToAttachSource, {
      description: "Builder attach failed",
    });
  });

  it("clears the Add property handoff when backing out of Sources", async () => {
    attachSourceMutation.mutateAsync.mockResolvedValue(databaseResponse);
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      document.body
        .querySelector<HTMLButtonElement>('[aria-label="Back"]')
        ?.click();
    });

    await act(async () => {
      findButtonByText(document.body, "Sources")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Article")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Attach")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();
  });

  it("returns from each successful source connection with Add property reopened", async () => {
    const connectedSource: ContentDatabaseSource = {
      id: "source-1",
      databaseId: "database-1",
      sourceType: "builder-cms",
      sourceName: "Articles",
      sourceTable: "article",
      syncState: "idle",
      freshness: "fresh",
      lastRefreshedAt: null,
      lastSourceUpdatedAt: null,
      lastError: null,
      capabilities: {
        canRefresh: true,
        canCreateChangeSets: false,
        canWriteFields: false,
        canWriteBody: false,
        canPush: false,
        canPull: true,
        canPublish: false,
        canDelete: false,
        canStageLocalRevision: false,
        liveWritesEnabled: false,
        readOnlyRefresh: true,
      },
      metadata: { primaryKey: "id", titleField: "title" },
      fields: [
        {
          id: "source-field-author",
          propertyId: null,
          propertyName: null,
          localFieldKey: "property:author",
          sourceFieldKey: "data.author",
          sourceFieldLabel: "Author",
          sourceFieldType: "text",
          mappingType: "property",
          writeOwner: "source",
          readOnly: true,
          provenance: "builder-cms:article",
          freshness: "fresh",
          lastSyncedAt: null,
        },
      ],
      rows: [],
      changeSets: [],
    };
    attachSourceMutation.mutateAsync.mockImplementation(async () => {
      databaseResponse.source = connectedSource;
      databaseResponse.sources = [connectedSource];
      return databaseResponse;
    });
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Article")?.click();
    });

    await act(async () => {
      findButtonByText(document.body, "Attach")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(1);
    const reopenedPropertySearch = document.body.querySelector(
      'input[aria-label="editor.properties.searchPropertyTypes"]',
    );
    expect(reopenedPropertySearch).toBeTruthy();
    expect(document.activeElement).toBe(reopenedPropertySearch);
    expect(document.body.textContent).toContain("editor.properties.fromSource");
    expect(document.body.textContent).toContain("Author");
    expect(document.body.textContent).not.toContain("Connected sources");

    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Builder")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Test Space")?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Author model")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        messagesByLocale["en-US"].database.addMoreItemsToThisList,
      )?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(attachSourceMutation.mutateAsync).toHaveBeenCalledTimes(2);
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeTruthy();
  });

  it("returns to Add property after changing an attached source role", async () => {
    const secondarySource = {
      id: "source-2",
      databaseId: "database-1",
      sourceType: "builder-cms",
      sourceName: "Authors",
      sourceTable: "author",
      syncState: "idle",
      freshness: "fresh",
      lastRefreshedAt: null,
      lastSourceUpdatedAt: null,
      lastError: null,
      capabilities: {
        canRefresh: true,
        canCreateChangeSets: false,
        canWriteFields: false,
        canWriteBody: false,
        canPush: false,
        canPull: true,
        canPublish: false,
        canDelete: false,
        canStageLocalRevision: false,
        liveWritesEnabled: false,
        readOnlyRefresh: true,
      },
      metadata: {
        primaryKey: "id",
        titleField: "name",
        federation: {
          role: "secondary",
          keyField: "name",
          normalizationFormula: "lower(trim(value))",
          join: {
            kind: "identity",
            collection: null,
            localExpr: "{canonical}",
            remoteKeyField: "name",
            normalizationFormula: "lower(trim(value))",
          },
          canonicalKey: { propertyId: null, label: "Author", type: "text" },
        },
      },
      fields: [],
      rows: [],
      changeSets: [],
    } as ContentDatabaseSource;
    databaseResponse.sources = [secondarySource];
    changeSourceRoleMutation.mutateAsync.mockRejectedValueOnce(
      new Error("role change failed"),
    );
    await renderDatabaseView();

    await act(async () => {
      findButtonByText(document.body, "Add property")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        "editor.properties.connectASource",
      )?.click();
    });
    await act(async () => {
      findButtonByText(document.body, "Authors")?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        messagesByLocale["en-US"].database.sourceMore,
      )?.click();
    });
    await act(async () => {
      findButtonByText(
        document.body,
        messagesByLocale["en-US"].database.addAsItems,
      )?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(toastErrorMock).toHaveBeenCalledWith(
      failedToAttachSource,
      expect.objectContaining({ description: "role change failed" }),
    );
    expect(document.body.textContent).toContain("Authors");
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeNull();

    changeSourceRoleMutation.mutateAsync.mockResolvedValue(databaseResponse);
    await act(async () => {
      findButtonByText(
        document.body,
        messagesByLocale["en-US"].database.addAsItems,
      )?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(changeSourceRoleMutation.mutateAsync).toHaveBeenCalledWith({
      documentId: "document-1",
      sourceId: "source-2",
      relationshipMode: "items",
      join: undefined,
    });
    expect(
      document.body.querySelector(
        'input[aria-label="editor.properties.searchPropertyTypes"]',
      ),
    ).toBeTruthy();
    expect(document.body.textContent).not.toContain("Connected sources");
  });

  it("removes the confirmed selection snapshot without clearing newer selections", async () => {
    databaseResponse.items = [
      selectableRow("a", "Alpha"),
      selectableRow("b", "Beta"),
    ];
    await renderDatabaseView();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[aria-label="Select Alpha"]')
        ?.click();
    });
    await act(async () => {
      findButtonByText(container, "Remove")?.click();
    });
    expect(document.querySelector('[role="alertdialog"]')).toBeTruthy();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[aria-label="Select Beta"]')
        ?.click();
    });
    const confirmRemove = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[role="alertdialog"] button',
      ),
    ].find((button) => button.textContent?.trim() === "Remove");
    expect(confirmRemove).toBeTruthy();

    await act(async () => {
      confirmRemove?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(rowMutations.removeItems.mutateAsync.mock.calls).toEqual([
      [{ documentId: "document-1", itemIds: ["item-a"] }],
    ]);
    expect(rowMutations.deleteDocument.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItems.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItem.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.removeItems.mutate).not.toHaveBeenCalled();
    expect(rowMutations.deleteDocument.mutate).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItems.mutate).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItem.mutate).not.toHaveBeenCalled();
    expect(container.textContent).toContain("1 selected");
    expect(
      container.querySelector<HTMLButtonElement>(
        '[aria-label="Deselect Beta"]',
      ),
    ).toBeTruthy();
  });

  it("duplicates every selected row in one batch call", async () => {
    databaseResponse.items = [
      selectableRow("a", "Alpha"),
      selectableRow("b", "Beta"),
    ];
    await renderDatabaseView();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[aria-label="Select Alpha"]')
        ?.click();
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[aria-label="Select Beta"]')
        ?.click();
    });
    await act(async () => {
      findButtonByText(container, "Duplicate")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(rowMutations.duplicateItems.mutateAsync.mock.calls).toEqual([
      [{ documentId: "document-1", itemIds: ["item-a", "item-b"] }],
    ]);
    expect(rowMutations.duplicateItem.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.removeItems.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.deleteDocument.mutateAsync).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItems.mutate).not.toHaveBeenCalled();
    expect(rowMutations.duplicateItem.mutate).not.toHaveBeenCalled();
    expect(rowMutations.removeItems.mutate).not.toHaveBeenCalled();
    expect(rowMutations.deleteDocument.mutate).not.toHaveBeenCalled();
  });

  // Three rows filtered on a Status property, with that filter's chip.
  async function renderStatusFilteredTable() {
    const status: DocumentProperty = {
      definition: {
        id: "status",
        databaseId: "database-1",
        name: "Status",
        type: "text",
        visibility: "always_show",
        options: {},
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      value: null,
      editable: true,
    };
    const row = (id: string, value: string): ContentDatabaseItem => ({
      id: `item-${id}`,
      databaseId: "database-1",
      document: {
        id: `document-${id}`,
        parentId: "document-1",
        title: id,
        content: "",
        icon: null,
        position: 0,
        isFavorite: false,
        hideFromSearch: false,
        canEdit: true,
        canManage: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      position: 0,
      properties: [{ ...status, value }],
    });
    const filter = {
      key: "status",
      label: "Status",
      operator: "is_not_empty" as const,
      value: "",
    };
    databaseResponse.properties = [status];
    const first = row("a", "active");
    const third = row("c", "next");
    databaseResponse.items = [first, row("b", "active"), third];
    const view = createDatabaseView("Table", "default", { filters: [filter] });
    databaseResponse.database.viewConfig = {
      activeViewId: view.id,
      views: [view],
      sorts: view.sorts,
      filters: view.filters,
      columnWidths: view.columnWidths,
    };
    databaseQueryState.tableQueryAnswered = true;
    await renderDatabaseView();
    const filterButton = container.querySelector<HTMLElement>(
      'button[aria-label="1 active filters"]',
    );
    if (!filterButton) {
      throw new Error("The toolbar's Filter button doesn't count the filter.");
    }
    return { filterButton, row, first, third };
  }

  async function press(target: HTMLElement) {
    await act(async () => {
      target.click();
      await Promise.resolve();
    });
  }

  async function pressEscape() {
    await act(async () => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
      );
      await Promise.resolve();
    });
  }

  async function mousePointerDown(target: Element) {
    await act(async () => {
      target.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerType: "mouse",
        }),
      );
      await Promise.resolve();
    });
  }

  // oracle-change(templates/content/app/components/editor/database/DatabaseView.error-toasts.test.tsx): the filter chips are gone, so the Filter menu opens instead, and the Sort panel offers fields as options rather than menu items
  it("redraws only the rows whose data changed when the Filter menu opens, the table is sorted, a row changes, or a row goes", async () => {
    const { filterButton, row, first, third } =
      await renderStatusFilteredTable();
    expect(cellRendersByItemId.get("item-a")).toBeGreaterThan(0);

    cellRendersByItemId.clear();
    await press(filterButton);
    expect(filterButton.getAttribute("aria-expanded")).toBe("true");
    expect([...cellRendersByItemId.keys()]).toEqual([]);
    await pressEscape();

    // Sorting rebuilds the view but leaves every row's data as it was.
    const sortButton = container.querySelector<HTMLElement>(
      'button[aria-label="Sort"]',
    );
    if (!sortButton) throw new Error("The toolbar has no Sort button.");
    await press(sortButton);
    const statusOption = [
      ...document.querySelectorAll<HTMLElement>('[role="option"]'),
    ].find((option) => option.textContent.trim() === "Status");
    if (!statusOption) throw new Error("The Sort panel doesn't offer Status.");
    await press(statusOption);
    expect(sortButton.getAttribute("aria-label")).toBe("1 active sorts");
    expect(
      container.querySelectorAll("[data-database-row-id]").length,
    ).toBeGreaterThanOrEqual(3);
    expect([...cellRendersByItemId.keys()]).toEqual([]);

    // A refetch after one agent write: structural sharing keeps the other
    // rows' objects, so only the rewritten row redraws.
    databaseResponse.items = [first, row("b", "done"), third];
    cellRendersByItemId.clear();
    await renderDatabaseView();
    expect([...cellRendersByItemId.keys()]).toEqual(["item-b"]);

    // Removing a row moves the rows after it up without redrawing them.
    databaseResponse.items = [first, third];
    cellRendersByItemId.clear();
    await renderDatabaseView();
    expect([...cellRendersByItemId.keys()]).toEqual([]);
  });

  it("keeps a filtered table with no matching rows on screen while it reads its rows again", async () => {
    const { loadingDatabase, noRowsMatchThisView } =
      messagesByLocale["en-US"].database;
    await renderStatusFilteredTable();
    databaseResponse.items = [];
    await renderDatabaseView();
    expect(container.textContent).toContain(noRowsMatchThisView);

    databaseQueryState.tableQueryAnswered = false;
    await renderDatabaseView();
    expect(container.textContent).toContain(noRowsMatchThisView);
    expect(container.textContent).not.toContain(loadingDatabase);
  });

  // oracle-change(templates/content/app/components/editor/database/DatabaseView.error-toasts.test.tsx): the filter chips are gone; the toolbar's Filter menu is the modal popover that keeps clicks off the table now
  it("keeps clicks off the table while the Filter menu is open, and gives them back when it closes", async () => {
    const { filterButton } = await renderStatusFilteredTable();
    await press(filterButton);
    expect(filterButton.getAttribute("aria-expanded")).toBe("true");
    expect(document.body.style.pointerEvents).toBe("none");
    await pressEscape();
    expect(filterButton.getAttribute("aria-expanded")).toBe("false");
    expect(document.body.style.pointerEvents).toBe("");
  });

  // oracle-change(templates/content/app/components/editor/database/DatabaseView.error-toasts.test.tsx): filters are added from the Filter menu's Add filter button now, not a Filter chip on a bar under the toolbar
  it("opens the editor of a filter added from the Filter menu", async () => {
    const { filterButton } = await renderStatusFilteredTable();
    await press(filterButton);
    const addButton = document.querySelector<HTMLElement>("[data-filter-add]");
    if (!addButton) throw new Error("The Filter menu has no Add filter.");
    await press(addButton);
    const nameOption = [
      ...document.querySelectorAll<HTMLElement>('[role="option"]'),
    ].find((option) => option.textContent.trim() === "Name");
    if (!nameOption) throw new Error("The Filter menu doesn't offer Name.");
    await press(nameOption);
    expect(filterButton.getAttribute("aria-expanded")).toBe("true");
    expect(
      document.querySelector('[role="dialog"] input[aria-label="Name"]'),
    ).not.toBeNull();
  });

  // oracle-change(templates/content/app/components/editor/database/DatabaseView.error-toasts.test.tsx): the filter chips are gone, so the toolbar's Filter menu is what opens and closes
  it("opens and closes the Filter menu without re-rendering the table", async () => {
    let resolveRowsVisible!: () => void;
    const rowsVisible = new Promise<void>((resolve) => {
      resolveRowsVisible = resolve;
    });
    const handleRowsVisible = (event: Event) => {
      if (
        (event as CustomEvent<{ documentId: string }>).detail.documentId !==
        "document-1"
      )
        return;
      window.removeEventListener(
        "content-database-rows-visible",
        handleRowsVisible,
      );
      cleanupRowsVisibleListener = null;
      resolveRowsVisible();
    };
    document.documentElement.removeAttribute(
      "data-content-database-rows-visible-document-id",
    );
    window.addEventListener("content-database-rows-visible", handleRowsVisible);
    cleanupRowsVisibleListener = () =>
      window.removeEventListener(
        "content-database-rows-visible",
        handleRowsVisible,
      );

    tableGridRenders.count = 0;
    const { filterButton } = await renderStatusFilteredTable();
    await act(async () => {
      await rowsVisible;
    });
    expect(tableGridRenders.count).toBeGreaterThan(0);

    const settle = async () => {
      let seen = -1;
      let quietTicks = 0;
      await vi.waitFor(
        async () => {
          await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
          quietTicks = tableGridRenders.count === seen ? quietTicks + 1 : 0;
          seen = tableGridRenders.count;
          expect(quietTicks).toBeGreaterThanOrEqual(3);
        },
        { timeout: 15_000, interval: 0 },
      );
    };
    await settle();
    await press(filterButton);
    await pressEscape();
    await settle();

    tableGridRenders.count = 0;
    await press(filterButton);
    expect(filterButton.getAttribute("aria-expanded")).toBe("true");
    await pressEscape();
    expect(filterButton.getAttribute("aria-expanded")).toBe("false");
    expect(tableGridRenders.count).toBe(0);
  });

  function commentableRow(
    id: string,
    title: string,
    canComment: boolean,
  ): ContentDatabaseItem {
    const { database: _database, ...page } = fakeDocument;
    return {
      id: `item-${id}`,
      databaseId: "database-1",
      document: {
        ...page,
        id: `document-${id}`,
        parentId: "document-1",
        title,
        accessRole: canComment ? "commenter" : "viewer",
        canEdit: false,
        canManage: false,
        canComment,
      },
      position: 0,
      properties: [],
    };
  }

  const menuItem = (text: string) =>
    [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find(
      (item) => item.textContent.trim() === text,
    );

  async function selectMenuItem(text: string) {
    const item = menuItem(text);
    if (!item) throw new Error(`No "${text}" in the open menu.`);
    await act(async () => {
      item.click();
      await Promise.resolve();
    });
  }

  it("copies the link that opens the collection on the view whose menu it is", async () => {
    const editorial = createDatabaseView("Editorial", "editorial");
    const numbers = createDatabaseView("Numbers", "numbers");
    databaseResponse.database.viewConfig = {
      activeViewId: numbers.id,
      views: [editorial, numbers],
      sorts: numbers.sorts,
      filters: numbers.filters,
      columnWidths: numbers.columnWidths,
    };
    await renderDatabaseView();
    const tab = container.querySelector('[aria-label="Numbers view menu"]');
    if (!tab) throw new Error("Numbers is not the active view.");

    await mousePointerDown(tab);
    await selectMenuItem("Copy link to view");
    expect(writeClipboardTextMock).toHaveBeenCalledWith(
      `${window.location.origin}${appPath(
        "/page/document-1?databaseId=database-1&viewId=numbers",
      )}`,
    );
    expect(toastSuccessMock).toHaveBeenCalledWith("Copied view link");
    expect(tab.getAttribute("aria-expanded")).toBe("false");

    // The closed menu returns focus to its button on a timer, which would
    // close a menu opened before it runs.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    // A copy the browser refused is not reported as copied.
    toastSuccessMock.mockReset();
    writeClipboardTextMock.mockResolvedValue(false);
    await mousePointerDown(tab);
    await selectMenuItem("Copy link to view");
    expect(toastSuccessMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith(
      "editor.toolbar.couldNotCopyLink",
      { description: "editor.toolbar.clipboardAccessUnavailable" },
    );
  });

  it("copies a row's page link from its menu, and says when the copy fails", async () => {
    databaseResponse.items = [commentableRow("a", "Alpha", false)];
    await renderDatabaseView();
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");

    await mousePointerDown(trigger);
    // Someone who can't comment on the row isn't offered a Comment.
    expect(menuItem("editor.comment")).toBeUndefined();
    await selectMenuItem("sidebar.copyLink");
    expect(writeClipboardTextMock).toHaveBeenCalledWith(
      `${window.location.origin}${appPath("/p/document-a")}`,
    );
    expect(toastSuccessMock).toHaveBeenCalledWith(
      "editor.toolbar.copiedPageLink",
    );
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    // The closed menu returns focus to its button on a timer, which would
    // close a menu opened before it runs.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    toastSuccessMock.mockReset();
    writeClipboardTextMock.mockResolvedValue(false);
    await mousePointerDown(trigger);
    await selectMenuItem("sidebar.copyLink");
    expect(toastSuccessMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith(
      "editor.toolbar.couldNotCopyLink",
      { description: "editor.toolbar.clipboardAccessUnavailable" },
    );
  });

  it.each([
    {
      error: Object.assign(
        new Error("Workspace references cannot be duplicated as pages"),
        {
          errorCode: "WORKSPACE_CATALOG_REFERENCE_PROTECTED",
        },
      ),
      description: "sidebar.workspaceReferenceProtected",
    },
    { error: new Error("Unrelated failure"), description: "Unrelated failure" },
  ])(
    "reports row duplication failures without exposing protected-reference server text",
    async ({ error, description }) => {
      const row = commentableRow("a", "Alpha", true);
      databaseResponse.items = [
        { ...row, document: { ...row.document, canView: true } },
      ];
      benignMutation.mutateAsync.mockRejectedValueOnce(error);
      await renderDatabaseView();
      const trigger = container.querySelector(
        '[aria-label="Row actions for Alpha"]',
      );
      if (!trigger) throw new Error("Alpha has no row menu.");

      await mousePointerDown(trigger);
      await selectMenuItem("Duplicate row");
      expect(toastErrorMock).toHaveBeenCalledWith("Failed to duplicate row", {
        description,
      });
    },
  );

  it.each(
    [
      {
        error: Object.assign(new Error("Protected server detail"), {
          errorCode: "WORKSPACE_CATALOG_REFERENCE_PROTECTED",
        }),
        description: "sidebar.workspaceReferenceProtected",
      },
      {
        error: new Error("Unrelated failure"),
        description: "Unrelated failure",
      },
      { error: null, description: "Something went wrong" },
    ].flatMap((scenario) =>
      (["duplicate", "remove"] as const).map((operation) => ({
        ...scenario,
        operation,
      })),
    ),
  )(
    "reports shared-view $operation errors without exposing protected details",
    async ({ error, description, operation }) => {
      const { QueryClientProvider } = await import("@tanstack/react-query");
      const row = commentableRow("a", "Alpha", true);
      const item = { ...row, document: { ...row.document, canView: true } };
      const onPreviewItem = vi.fn();
      const onDeletedPreviewItem = vi.fn(() => true);
      act(() => {
        root.render(
          <QueryClientProvider client={queryClient}>
            <AppToolkitProvider>
              <SharedRowActionsCell
                item={item}
                databaseDocumentId="document-1"
                onOpenPage={vi.fn()}
                onPreviewItem={onPreviewItem}
                onDeletedPreviewItem={onDeletedPreviewItem}
              />
            </AppToolkitProvider>
          </QueryClientProvider>,
        );
      });
      const trigger = container.querySelector(
        '[aria-label="Row actions for Alpha"]',
      );
      if (!trigger) throw new Error("Alpha has no row menu.");

      benignMutation.mutateAsync.mockRejectedValueOnce(error);
      await mousePointerDown(trigger);
      if (operation === "duplicate") {
        await selectMenuItem("Duplicate row");
      } else {
        await selectMenuItem("Remove from collection");
        const dialog = document.querySelector<HTMLElement>(
          '[role="alertdialog"]',
        );
        const confirm = dialog && findButtonByText(dialog, "Remove");
        if (!confirm) throw new Error("Removal confirmation is not available.");
        await act(async () => {
          confirm.click();
          await Promise.resolve();
        });
      }
      expect(toastErrorMock).toHaveBeenCalledWith(
        operation === "duplicate"
          ? "Failed to duplicate row"
          : "Failed to remove row from collection",
        { description },
      );
      expect(benignMutation.mutateAsync).toHaveBeenCalledWith(
        operation === "duplicate"
          ? { itemId: item.id }
          : { documentId: "document-1", documentIds: [item.document.id] },
      );
      expect(onDeletedPreviewItem.mock.calls).toEqual(
        operation === "remove" ? [[item]] : [],
      );
      expect(onPreviewItem.mock.calls).toEqual(
        operation === "remove" ? [[item]] : [],
      );
    },
  );

  it("shows the protected-reference refusal when removing a row", async () => {
    const row = commentableRow("a", "Alpha", true);
    databaseResponse.items = [
      { ...row, document: { ...row.document, canView: true } },
    ];
    benignMutation.mutateAsync.mockRejectedValueOnce(
      Object.assign(
        new Error("Workspace references cannot be removed as pages"),
        {
          errorCode: "WORKSPACE_CATALOG_REFERENCE_PROTECTED",
        },
      ),
    );
    await renderDatabaseView();
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");
    await mousePointerDown(trigger);
    await selectMenuItem("Remove from collection");
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]');
    const confirm = dialog && findButtonByText(dialog, "Remove");
    if (!confirm) throw new Error("Removal confirmation is not available.");
    await act(async () => {
      confirm.click();
      await Promise.resolve();
    });
    expect(toastErrorMock).toHaveBeenCalledWith(
      "Failed to remove row from collection",
      { description: "sidebar.workspaceReferenceProtected" },
    );
  });

  it.each([
    {
      reader: "someone who can't edit the collection",
      canEdit: false,
      items: ["Open page", "sidebar.copyLink", "editor.comment"],
    },
    {
      reader: "an editor",
      canEdit: true,
      items: [
        "Open page",
        "sidebar.copyLink",
        "editor.comment",
        "Duplicate row",
        "Remove from collection",
      ],
    },
  ])("gives $reader the row menu items they can use", async (role) => {
    const open = commentableRow("a", "Alpha", true);
    const closed = commentableRow("b", "Beta", false);
    databaseResponse.items = [
      { ...open, document: { ...open.document, canView: true } },
      { ...closed, document: { ...closed.document, canView: false } },
    ];
    await renderDatabaseView(undefined, role.canEdit);

    // A row whose page the reader can't open has nothing for them to do.
    expect(
      container.querySelector('[aria-label="Row actions for Beta"]') !== null,
    ).toBe(role.canEdit);
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");
    await mousePointerDown(trigger);
    expect(
      [...document.querySelectorAll<HTMLElement>("[role=menuitem]")].map(
        (item) => item.textContent.trim(),
      ),
    ).toEqual(role.items);
  });

  it("gives a reader in an MCP App widget no row menu", async () => {
    widgetEmbed.active = true;
    const open = commentableRow("a", "Alpha", true);
    databaseResponse.items = [
      { ...open, document: { ...open.document, canView: true } },
    ];
    await renderDatabaseView(undefined, false);

    expect(
      container.querySelector('[aria-label="Row actions for Alpha"]'),
    ).toBeNull();
  });

  // oracle-change: DatabaseView.test.ts's PageEditorSurface source grep became this opened preview
  it("keeps open the preview of the row's own page, in its collection, that a row's menu opened for a comment", async () => {
    databaseResponse.items = [commentableRow("a", "Alpha", true)];
    await renderDatabaseView();
    pageSurfaces.props.length = 0;
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");

    await mousePointerDown(trigger);
    await selectMenuItem("editor.comment");
    await act(async () => {
      // fixed-sleep-ok: lets the closing menu's deferred focus return run, so the check below sees where focus settles
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    // The preview closes when focus leaves it, so the menu must not hand focus
    // back to its button.
    expect(document.activeElement).not.toBe(trigger);
    expect(
      document.body.querySelector(
        '[role="dialog"] [data-database-preview-controls]',
      ),
    ).toBeTruthy();
    expect(pageSurfaces.props[pageSurfaces.props.length - 1]).toMatchObject({
      documentId: "document-a",
      databaseId: "database-1",
      databaseDocumentId: "document-1",
      host: "preview",
    });
  });

  it("marks the row the preview shows, and moves the mark as it steps", async () => {
    databaseResponse.items = [
      commentableRow("a", "Alpha", true),
      commentableRow("b", "Beta", true),
    ];
    await renderDatabaseView();
    const markedRow = () =>
      container
        .querySelector("[data-database-row-preview-open]")
        ?.getAttribute("data-database-row-id") ?? null;
    const control = (label: string) => {
      const button = document.body.querySelector<HTMLElement>(
        `[data-database-preview-controls] [aria-label="${label}"]`,
      );
      if (!button) throw new Error(`The preview has no ${label}.`);
      return button;
    };
    expect(markedRow()).toBeNull();

    const opener = container.querySelector<HTMLElement>(
      '[aria-label="Open Alpha preview"]',
    );
    if (!opener) throw new Error("Alpha has no title button.");
    await act(async () => opener.click());
    await vi.waitFor(() => expect(markedRow()).toBe("item-a"));

    const next = control("Next collection page");
    await act(async () => next.click());
    await vi.waitFor(() => expect(markedRow()).toBe("item-b"));

    const close = control("Close");
    await act(async () => close.click());
    await vi.waitFor(() => expect(markedRow()).toBeNull());
  });

  it("steps through expanded table groups from the occurrence that opened the preview", async () => {
    const channel: DocumentProperty = {
      definition: {
        id: "channel",
        databaseId: "database-1",
        name: "Channel",
        type: "multi_select",
        visibility: "always_show",
        options: {
          options: ["Blog", "Archive", "Docs"].map((name) => ({
            id: name,
            name,
            color: "blue",
          })),
        },
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      value: null,
      editable: true,
    };
    const view = createDatabaseView("Articles", "table", {
      groupByPropertyId: "channel",
      collapsedGroupIds: ["channel:Archive"],
    });
    databaseResponse.database.viewConfig = {
      activeViewId: view.id,
      views: [view],
      sorts: view.sorts,
      filters: view.filters,
      columnWidths: view.columnWidths,
    };
    const article = (title: string, ...value: string[]) => ({
      ...commentableRow(title, title, true),
      properties: [{ ...channel, value }],
    });
    databaseResponse.properties = [channel];
    databaseResponse.items = [
      article("Overview", "Blog", "Docs"),
      article("Retired", "Archive"),
      article("Update", "Blog"),
      article("FAQ", "Docs"),
    ];
    await renderDatabaseView();
    const rows = container.querySelectorAll<HTMLElement>(
      "[data-database-row-id]",
    );
    const openers = container.querySelectorAll<HTMLElement>(
      '[aria-label="Open Overview preview"]',
    );
    expect(openers).toHaveLength(2);
    await act(async () => openers.item(1).click());
    const check = async (index: number) => {
      await vi.waitFor(() => {
        expect(
          [...rows].filter((row) =>
            row.hasAttribute("data-database-row-preview-open"),
          ),
        ).toEqual([rows[index]]);
        expect(
          document.querySelector("[data-database-preview-controls]")
            ?.textContent,
        ).toContain(`${index + 1} of 4`);
      });
    };
    const step = async (direction: "Next" | "Previous") => {
      const button = document.querySelector<HTMLElement>(
        `[aria-label="${direction} collection page"]`,
      );
      if (!button) throw new Error(`Missing ${direction} button`);
      await act(async () => button.click());
    };
    await check(2);
    await step("Previous");
    await check(1);
    await step("Next");
    await check(2);
    await step("Next");
    await check(3);
  });

  it("offers a comment from a board card's menu", async () => {
    const done: DocumentProperty = {
      definition: {
        id: "done",
        databaseId: "database-1",
        name: "Done",
        type: "checkbox",
        visibility: "always_show",
        options: {},
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      value: null,
      editable: true,
    };
    const view = createDatabaseView(
      "Board",
      "board",
      { groupByPropertyId: "done" },
      "board",
    );
    databaseResponse.database.viewConfig = {
      activeViewId: view.id,
      views: [view],
      sorts: view.sorts,
      filters: view.filters,
      columnWidths: view.columnWidths,
    };
    databaseResponse.properties = [done];
    databaseResponse.items = [
      { ...commentableRow("a", "Alpha", true), properties: [done] },
    ];
    await renderDatabaseView();
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha's board card has no row menu.");

    await mousePointerDown(trigger);
    expect(menuItem("editor.comment")).toBeDefined();
  });

  it("adds a board group from the column it last read, so an older read is refused", async () => {
    const shift: DocumentProperty = {
      definition: {
        id: "shift",
        databaseId: "database-1",
        name: "Shift",
        type: "select",
        visibility: "always_show",
        options: {
          options: [
            { id: "day", name: "Day", color: "blue" },
            { id: "night", name: "Night", color: "purple" },
          ],
        },
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      value: null,
      editable: true,
    };
    const view = createDatabaseView(
      "Board",
      "board",
      { groupByPropertyId: "shift" },
      "board",
    );
    databaseResponse.database.viewConfig = {
      activeViewId: view.id,
      views: [view],
      sorts: view.sorts,
      filters: view.filters,
      columnWidths: view.columnWidths,
    };
    databaseResponse.properties = [shift];
    await renderDatabaseView();
    const input = container.querySelector<HTMLInputElement>(
      '[aria-label="New board group name"]',
    );
    if (!input) throw new Error("The board has no new group field.");

    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, "Swing");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });

    expect(benignMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "shift",
        name: "Shift",
        expectedName: "Shift",
        expectedType: "select",
        expectedOptions: [
          { id: "day", name: "Day" },
          { id: "night", name: "Night" },
        ],
      }),
    );
  });

  it("offers no page link or comment on a workspace's row, which opens the workspace", async () => {
    contentSpacesData.catalogDocumentId = "document-1";
    databaseResponse.items = [commentableRow("a", "Alpha", true)];
    await renderDatabaseView();
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");

    await mousePointerDown(trigger);
    expect(menuItem("Open page")).toBeDefined();
    expect(menuItem("sidebar.copyLink")).toBeUndefined();
    expect(menuItem("editor.comment")).toBeUndefined();
  });

  it("opens a full-page row on a new comment on the whole page from its menu", async () => {
    const view = createDatabaseView("Pages", "pages", {
      openPagesIn: "full_page",
    });
    databaseResponse.database.viewConfig = {
      activeViewId: view.id,
      views: [view],
      sorts: view.sorts,
      filters: view.filters,
      columnWidths: view.columnWidths,
    };
    databaseResponse.items = [commentableRow("a", "Alpha", true)];
    await renderDatabaseView();
    const trigger = container.querySelector(
      '[aria-label="Row actions for Alpha"]',
    );
    if (!trigger) throw new Error("Alpha has no row menu.");

    await mousePointerDown(trigger);
    await selectMenuItem("editor.comment");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const opened = new URL(currentRoute, "http://content.test");
    expect(opened.pathname).toBe("/page/document-a");
    expect(Object.fromEntries(opened.searchParams)).toMatchObject({
      databaseId: "database-1",
      databaseDocumentId: "document-1",
      fromViewId: "pages",
      commentPage: "1",
    });
  });
});

// @vitest-environment happy-dom

import { sourceContentHash } from "@shared/source-workspace";
import { QueryClient } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import {
  assert,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import * as Y from "yjs";

import type { DesignSaveOutboxEntry } from "@/lib/design-save-outbox";
import {
  readPendingGeneration,
  writePendingGeneration,
} from "@/lib/pending-generation";
import type { FileContentSaveRequest } from "@/pages/design-editor/editor-state";

import { runPublishCanonicalContent } from "../commands/publish-canonical-content";
import {
  runQueueFileContentSave,
  runSaveFileContent,
  type QueueFileContentSaveArgs,
  type SaveFileContentArgs,
} from "../commands/save-file-content";
import { usePublishActiveSourceContent } from "../effects/publish-active-source-content";
import { prepareCanonicalSourceContent } from "../source-publication";
import type { DesignData, DesignFile } from "../types";
import type { EditorCore } from "./use-editor-core";
import { useEditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";

function required<T>(value: T | null | undefined): T {
  assert(value !== null && value !== undefined);
  return value;
}

const mocks = vi.hoisted(() => ({
  design: { current: undefined as unknown },
  metadata: { current: undefined as unknown },
  access: { current: { data: undefined as unknown, updatedAt: 1 } },
  reads: [] as string[],
  failIds: new Set<string>(),
  agentGenerating: {
    current: undefined as
      | undefined
      | {
          onComplete?: () => void;
          onFailed?: (
            tabId: string | null,
            failure?: {
              retryable: boolean;
              emailVerificationRequired?: boolean;
            },
          ) => void;
        },
  },
  outputStatus: { current: "no_output" as string },
  toast: {
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    message: vi.fn(),
  },
  outputRead: null as null | (() => Promise<{ status: string }>),
  questionFlow: {
    isContinuing: false,
    refetchPendingQuestionStatus:
      vi.fn<() => Promise<{ status: "pending" | "none" | "error" }>>(),
    questions: null as null | Array<{ id: string; question: string }>,
    handleSubmit: () => {},
    handleSkip: () => {},
    retryProviderStatus: () => {},
  },
}));

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({ toast: mocks.toast }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

vi.mock("@agent-native/core/client/hooks", () => {
  const refetch = async () => ({ isSuccess: true });
  const mutations = new Map<string, unknown>();
  return {
    useActionQuery: (name: string) => ({
      data:
        name === "get-design"
          ? mocks.metadata.current
          : name === "get-resource-access-status"
            ? mocks.access.current.data
            : undefined,
      error: null,
      isError: false,
      isLoading: false,
      isFetching: false,
      dataUpdatedAt:
        name === "get-resource-access-status"
          ? mocks.access.current.updatedAt
          : 1,
      status: "success",
      refetch,
    }),
    useActionMutation: (name: string) => {
      if (!mutations.has(name)) {
        mutations.set(name, {
          mutate: () => {},
          mutateAsync: async () => ({}),
          isPending: false,
        });
      }
      return mutations.get(name);
    },
    actionErrorMessage: () => undefined,
    callAction: async (name: string, params: { fileId?: string }) => {
      if (name === "get-design-generation-output") {
        return mocks.outputRead?.() ?? { status: mocks.outputStatus.current };
      }
      if (name === "get-design" && params.fileId) {
        mocks.reads.push(params.fileId);
        if (mocks.failIds.has(params.fileId))
          throw new Error("source unavailable");
        const design = mocks.design.current as DesignData;
        return {
          ...design,
          files: design.files.filter((file) => file.id === params.fileId),
        };
      }
      return {};
    },
    getBrowserTabId: () => "tab-1",
    readClientAppState: async () => null,
    setClientAppState: async () => {},
    useChangeVersion: () => 0,
    useChangeVersions: () => 0,
    useAvatarUrl: () => undefined,
  };
});

vi.mock("@agent-native/core/client/mcp-app-host", () => ({
  useIsMcpDirectoryWidgetWriteEmbed: () => false,
}));

vi.mock("@agent-native/core/client/review", () => {
  const sendReviewThreadToAgent = () => {};
  return {
    useReviewComments: () => ({ data: undefined }),
    useSendReviewThreadToAgent: () => sendReviewThreadToAgent,
  };
});

vi.mock("@/hooks/use-agent-generating", () => {
  const generation = {
    generating: false,
    submit: () => {},
    reset: () => {},
    track: () => {},
  };
  return {
    useAgentGenerating: (options?: {
      onComplete?: () => void;
      onFailed?: (
        tabId: string | null,
        failure?: { retryable: boolean; emailVerificationRequired?: boolean },
      ) => void;
    }) => {
      if (options?.onComplete) mocks.agentGenerating.current = options;
      return generation;
    },
  };
});

vi.mock("@/hooks/use-question-flow", () => ({
  useQuestionFlow: () => mocks.questionFlow,
}));

vi.mock("@/lib/design-funnel-tracking", () => ({
  useDesignReadyViewTracking: () => {},
}));

type Access = ReturnType<typeof useEditorGenerationAndAccess>;

const DESIGN_ID = "design-1";
const FILE_ID = "screen-1";
const RAW_CONTENT =
  '<html><body><button data-label="initial">Initial</button></body></html>';
const FILES: DesignFile[] = [
  {
    id: FILE_ID,
    filename: "index.html",
    fileType: "html",
    content: RAW_CONTENT,
    createdAt: null,
    updatedAt: "2026-10-24T00:00:00.000Z",
  },
];

function designData(overrides: Partial<DesignData>): DesignData {
  return {
    id: DESIGN_ID,
    title: "Design",
    updatedAt: "2026-10-24T00:00:00.000Z",
    projectType: "prototype",
    accessRole: "editor",
    files: FILES,
    ...overrides,
  };
}

type Surface = {
  isSignedIn: boolean;
  isVisualEditSurface: boolean;
  isLiveCanvasShareLink?: boolean;
};

const unmounts: Array<() => Promise<void>> = [];

async function mountAccess(
  surface: Surface,
  design: DesignData,
  useWithAccess?: (access: () => Access) => void,
  expectedInitialLoaded = design.files.length,
) {
  const queryClient = new QueryClient();
  const editorHistory = {
    shellInput: null,
    setSelectedLayerIdsState: () => {},
    codeLayerOwnerByNodeIdRef: { current: new Map() },
    overviewSelectedScreenIds: [],
    setOverviewSelectedScreenIds: () => {},
    pendingOverviewScreenSelectionRef: { current: null },
    pendingOverviewLayerSelectionRef: { current: null },
    clearPendingOverviewLayerSelectionTimer: () => {},
    schedulePendingOverviewLayerSelectionClear: () => {},
    latestClipboardMutationContentRef: { current: null },
    explicitOverviewScreenSelectionRef: { current: [] },
    captureCurrentSelection: () => null,
  } as unknown as EditorHistory;
  const viewModeRef = { current: "single" };
  const selectedElementRef = { current: null };
  const editorCore = (next: Surface) =>
    ({
      t: (key: string) => key,
      id: DESIGN_ID,
      session: next.isSignedIn ? { email: "person@example.com" } : null,
      isSignedIn: next.isSignedIn,
      sessionResolved: true,
      reviewPreview: false,
      queryClient,
      shellMode: false,
      isVisualEditSurface: next.isVisualEditSurface,
      isLiveCanvasShareLink: next.isLiveCanvasShareLink === true,
      readOnlyWidget: false,
      viewMode: "single",
      viewModeRef,
      setSelectedElement: () => {},
      selectedElementRef,
      setPendingVisualEditPublicationFailed: () => {},
      activeFileId: FILE_ID,
      setActiveFileId: () => {},
    }) as unknown as EditorCore;
  const latest: { current: Access | null } = { current: null };
  function Harness({ surface }: { surface: Surface }) {
    latest.current = useEditorGenerationAndAccess({
      editorCore: editorCore(surface),
      editorHistory,
    });
    useWithAccess?.(() => required(latest.current));
    return null;
  }
  const metadataOf = (value: DesignData) => ({
    ...value,
    files: value.files.map(({ content: _content, ...file }) => file),
  });
  mocks.design.current = design;
  mocks.metadata.current = metadataOf(design);
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Harness surface={surface} />
      </MemoryRouter>,
    ),
  );
  await vi.waitFor(() =>
    expect(required(latest.current).design?.files).toHaveLength(
      expectedInitialLoaded,
    ),
  );
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  return {
    access: () => required(latest.current),
    queryClient,
    readReturns: async (
      read: unknown,
      accessCheck?: { data: unknown; updatedAt: number },
    ) => {
      mocks.metadata.current = read;
      if (accessCheck) mocks.access.current = accessCheck;
      await act(async () =>
        root.render(
          <MemoryRouter>
            <Harness surface={surface} />
          </MemoryRouter>,
        ),
      );
    },
    rerender: async (next: Surface, nextDesign: DesignData) => {
      mocks.design.current = nextDesign;
      mocks.metadata.current = metadataOf(nextDesign);
      await act(async () =>
        root.render(
          <MemoryRouter>
            <Harness surface={next} />
          </MemoryRouter>,
        ),
      );
      await vi.waitFor(() =>
        expect(required(latest.current).design?.files).toHaveLength(
          nextDesign.files.length,
        ),
      );
    },
  };
}

function accessRefusal() {
  return Object.assign(new Error("Forbidden"), { status: 403 });
}

function stored(input: Record<string, unknown>) {
  return {
    updated: true,
    versionHash: sourceContentHash(String(input.content)),
    content: input.content,
  };
}

// Wires the hook's own refs and pending-content bookkeeping into the real
// publish, queue and save commands, the way useEditorFilesAndSaving does.
function sourceSync(
  access: () => Access,
  queryClient: QueryClient,
  updateFile: (input: Record<string, unknown>) => Promise<unknown>,
) {
  const latestFileSaveForUnloadRef: SaveFileContentArgs["latestFileSaveForUnloadRef"] =
    { current: {} };
  const acknowledgeOutboxEntry = vi.fn(async () => {});
  const journalOutboxEntry = vi.fn(async () => true);
  const createFileSaveOutboxEntry = (
    pending: FileContentSaveRequest,
  ): DesignSaveOutboxEntry => ({
    key: `${DESIGN_ID}:${pending.id}:update-file`,
    designId: DESIGN_ID,
    actorScope: "user-1",
    actionName: "update-file",
    resourceId: pending.id,
    operationSource: pending.operationSource,
    operationRevision: pending.operationRevision,
    payload: { id: pending.id, content: pending.content },
    updatedAt: 1,
  });
  const updateFileMutation = { mutateAsync: vi.fn(updateFile) };
  const markPendingLocalFileContent: SaveFileContentArgs["markPendingLocalFileContent"] =
    (...args) => access().markPendingLocalFileContent(...args);
  const saveArgs: SaveFileContentArgs = {
    acknowledgeOutboxEntry,
    canEditDesignRef: access().canEditDesignRef,
    createFileSaveOutboxEntry,
    designId: DESIGN_ID,
    fileSaveChainsRef: { current: {} },
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    rollbackPendingLocalFileContent: (...args) =>
      access().rollbackPendingLocalFileContent(...args),
    markPendingLocalFileContent,
    queryClient,
    setPatchProof: () => {},
    t: (key) => key,
    updateFileMutation:
      updateFileMutation as unknown as SaveFileContentArgs["updateFileMutation"],
    warnChangesWillRetry: () => {},
  };
  const completions: Array<Promise<unknown> | void> = [];
  const queueArgs: QueueFileContentSaveArgs = {
    canEditDesignRef: access().canEditDesignRef,
    createFileSaveOutboxEntry,
    fileSaveOperationRevisionRef: { current: {} },
    fileSaveOutboxJournalPromisesRef: { current: new WeakMap() },
    fileSaveTimersRef: { current: {} },
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    markPendingLocalFileContent,
    operationSource: "tab-1",
    pendingFileSavesRef: { current: {} },
    saveFileContent: (pending, journalPromise, onPersistedContent) =>
      runSaveFileContent(saveArgs, pending, journalPromise, onPersistedContent),
    setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
    clearTimer: (timerId) => window.clearTimeout(timerId),
  };
  const settle = () =>
    act(async () => {
      await Promise.all(completions);
    });
  const publishCanonicalContent = (
    fileId: string,
    sourceContent: string,
    fileType?: string,
  ) =>
    runPublishCanonicalContent(
      {
        canEditDesignRef: access().canEditDesignRef,
        canPersistDesignSourceRef: access().canPersistDesignSourceRef,
        pendingLocalFileContentsRef: access().pendingLocalFileContentsRef,
        cancelIdentityMigration: () => {},
        queueFileContentSave: (fileId, content, options) => {
          completions.push(
            runQueueFileContentSave(queueArgs, fileId, content, options),
          );
        },
      },
      fileId,
      sourceContent,
      fileType,
    );
  return {
    acknowledgeOutboxEntry,
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    updateFileMutation,
    settle,
    publishCanonicalContent,
    publish: async () => {
      let canonical = "";
      await act(async () => {
        canonical = publishCanonicalContent(FILE_ID, RAW_CONTENT, "html");
      });
      await settle();
      return canonical;
    },
    saveUserEdit: async (content: string) => {
      await act(async () => {
        completions.push(
          runQueueFileContentSave(queueArgs, FILE_ID, content, {
            expectedVersionHash: "user-edit-base",
            immediate: true,
          }),
        );
      });
      await settle();
    },
  };
}

const VISUAL_EDIT_SIGNED_IN: Surface = {
  isSignedIn: true,
  isVisualEditSurface: true,
};

describe("automatic canonical source persistence", () => {
  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    for (const fn of Object.values(mocks.toast)) fn.mockClear();
    mocks.reads.length = 0;
    mocks.failIds.clear();
    mocks.outputRead = null;
    mocks.questionFlow.questions = null;
    mocks.questionFlow.isContinuing = false;
    mocks.questionFlow.refetchPendingQuestionStatus
      .mockReset()
      .mockResolvedValue({ status: "none" });
  });

  afterEach(async () => {
    while (unmounts.length) await required(unmounts.pop())();
  });

  it("waits for late intake data before discarding a stale prompt", async () => {
    const key = "design.pending-generation.design-1";
    window.sessionStorage.setItem(
      key,
      JSON.stringify({
        prompt: "Draw the form",
        runTabId: "run-tab",
        createdAt: Date.now(),
      }),
    );
    let showQuestions = () => {};
    const lookup = new Promise<{ status: "pending" }>((resolve) => {
      showQuestions = () => resolve({ status: "pending" });
    });
    mocks.questionFlow.refetchPendingQuestionStatus.mockReturnValue(lookup);
    const { access } = await mountAccess(VISUAL_EDIT_SIGNED_IN, designData({}));
    access().generationOutputReadyRef.current = false;
    await act(async () => {
      access().markGenerationStale();
    });
    expect(window.sessionStorage.getItem(key)).toContain("Draw the form");
    await act(async () => {
      showQuestions();
      await lookup;
    });
    expect(access().generationIssue).toBeNull();
    expect(access().retryablePrompt).toBeNull();
    expect(window.sessionStorage.getItem(key)).toContain("Draw the form");
  });

  it("retires a retry callout but retains the brief for a late question", async () => {
    const key = "design.pending-generation.design-1";
    window.sessionStorage.setItem(
      key,
      JSON.stringify({
        prompt: "Draw the form",
        runTabId: "run-tab",
        createdAt: Date.now(),
      }),
    );
    const { access, rerender } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({}),
    );
    access().generationOutputReadyRef.current = false;
    await act(async () => {
      access().markGenerationStale();
    });
    expect(access().retryablePrompt?.prompt).toBe("Draw the form");
    mocks.questionFlow.questions = [
      { id: "device", question: "Which screen?" },
    ];
    await rerender(VISUAL_EDIT_SIGNED_IN, designData({}));
    expect(access().generationIssue).toBeNull();
    expect(access().retryablePrompt).toBeNull();
    expect(window.sessionStorage.getItem(key)).toContain("Draw the form");
  });

  it("does not report or retry a stale generation while intake questions are visible", async () => {
    mocks.questionFlow.questions = [
      { id: "form_factor", question: "What should this be designed for?" },
    ];
    window.sessionStorage.setItem(
      "design.pending-generation.design-1",
      JSON.stringify({
        prompt: "Create two event templates",
        runTabId: "run-tab",
        currentRunId: "run-1",
        currentTurnId: "turn-1",
        createdAt: Date.now(),
      }),
    );
    const { access } = await mountAccess(VISUAL_EDIT_SIGNED_IN, designData({}));
    access().generationOutputReadyRef.current = false;

    await act(async () => {
      access().markGenerationStale();
      await Promise.resolve();
    });

    expect(access().generationIssue).toBeNull();
    expect(access().retryablePrompt).toBeNull();
    expect(
      window.sessionStorage.getItem("design.pending-generation.design-1"),
    ).not.toBeNull();
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("keeps the pending prompt when questions appear during the stale-output check", async () => {
    let resolveOutput!: (value: { status: string }) => void;
    const outputCheck = new Promise<{ status: string }>((resolve) => {
      resolveOutput = resolve;
    });
    mocks.outputRead = () => outputCheck;
    window.sessionStorage.setItem(
      "design.pending-generation.design-1",
      JSON.stringify({
        prompt: "Create two responsive event templates",
        runTabId: "run-tab",
        currentRunId: "run-1",
        currentTurnId: "turn-1",
        createdAt: Date.now(),
      }),
    );
    const { access, rerender } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({}),
    );
    access().generationOutputReadyRef.current = false;

    await act(async () => {
      access().markGenerationStale();
      await Promise.resolve();
    });
    mocks.questionFlow.questions = [
      { id: "form_factor", question: "Which form factor should this use?" },
    ];
    await rerender(VISUAL_EDIT_SIGNED_IN, designData({}));
    await act(async () => {
      resolveOutput({ status: "no_output" });
      await outputCheck;
    });

    expect(access().generationIssue).toBeNull();
    expect(access().retryablePrompt).toBeNull();
    expect(
      window.sessionStorage.getItem("design.pending-generation.design-1"),
    ).not.toBeNull();
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("keeps a failed source out of editable files instead of publishing an empty body", async () => {
    mocks.failIds.add(FILE_ID);
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({}),
      undefined,
      0,
    );
    await vi.waitFor(() =>
      expect(access().sourceLoader?.get(FILE_ID).status).toBe("error"),
    );
    expect(access().design?.files).toEqual([]);
    expect(access().sourceMetadata.map((file) => file.id)).toEqual([FILE_ID]);
  });

  it("hydrates local dependencies for the selected screen without reading unrelated screens", async () => {
    const files = [
      {
        ...required(FILES[0]),
        id: FILE_ID,
        filename: "index.html",
        content:
          '<link rel="stylesheet" href="styles.css"><script src="app.js"></script>',
      },
      {
        ...required(FILES[0]),
        id: "css",
        filename: "styles.css",
        fileType: "css",
        content: ".card { color: red }",
      },
      {
        ...required(FILES[0]),
        id: "js",
        filename: "app.js",
        fileType: "js",
        content: 'import Card from "./Card.jsx"',
      },
      {
        ...required(FILES[0]),
        id: "component",
        filename: "Card.jsx",
        fileType: "jsx",
        content: "export default function Card() {}",
      },
      {
        ...required(FILES[0]),
        id: "offscreen",
        filename: "other.html",
        content: "<p>unrelated</p>",
      },
    ] as DesignFile[];
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ files }),
      undefined,
      4,
    );
    await vi.waitFor(() =>
      expect(access().design?.files.map((file) => file.id)).toEqual(
        expect.arrayContaining([FILE_ID, "css", "js", "component"]),
      ),
    );
    expect(mocks.reads).not.toContain("offscreen");
    expect(
      access().design?.files.find((file) => file.id === "css")?.content,
    ).toBe(".card { color: red }");
  });

  it("keeps an independent screen ready when another screen source fails", async () => {
    const files = [
      {
        ...required(FILES[0]),
        id: FILE_ID,
        filename: "index.html",
        content: "<p>Ready</p>",
      },
      {
        ...required(FILES[0]),
        id: "failed",
        filename: "failed.html",
        content: "<p>Unavailable</p>",
      },
    ];
    mocks.failIds.add("failed");
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ files }),
      undefined,
      1,
    );
    await act(async () =>
      access().onSourceDemandChange({
        pinned: [FILE_ID, "failed"],
        preview: [],
        inView: [],
      }),
    );
    await vi.waitFor(() =>
      expect(access().sourceLoader?.get("failed").status).toBe("error"),
    );
    expect(
      access().design?.files.find((file) => file.id === FILE_ID)?.sourceState,
    ).toBe("ready");
  });

  it("waits until an independently hydrated body has committed to editor state", async () => {
    const files = [
      {
        ...required(FILES[0]),
        id: FILE_ID,
        filename: "index.html",
        content: "<p>First</p>",
      },
      {
        ...required(FILES[0]),
        id: "second",
        filename: "second.html",
        content: "<p>Second</p>",
      },
    ];
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ files }),
      undefined,
      1,
    );
    const committed = access().awaitCommittedSources(["second"]);
    await act(async () =>
      access().onSourceDemandChange({
        pinned: ["second"],
        preview: [],
        inView: [],
      }),
    );
    await expect(committed).resolves.toBeUndefined();
    expect(
      access().design?.files.find((file) => file.id === "second")?.content,
    ).toBe("<p>Second</p>");
    await expect(access().awaitCommittedSources(["missing"])).rejects.toThrow(
      "unavailable",
    );
  });

  it("rejects a pending commit acknowledgment when the editor unmounts", async () => {
    const files = [
      {
        ...required(FILES[0]),
        id: FILE_ID,
        filename: "index.html",
        content: "<p>First</p>",
      },
      {
        ...required(FILES[0]),
        id: "second",
        filename: "second.html",
        content: "<p>Second</p>",
      },
    ];
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ files }),
      undefined,
      1,
    );
    const result = access()
      .awaitCommittedSources(["second"])
      .then(
        () => "resolved",
        (error: Error) => error.message,
      );
    await required(unmounts.pop())();
    await expect(result).resolves.toBe("Source loader was closed");
  });

  it("loads selected sources without fetching the other 499 screen bodies", async () => {
    const files = Array.from({ length: 500 }, (_, index) => ({
      ...required(FILES[0]),
      id: index === 0 ? FILE_ID : `screen-${index + 1}`,
      filename: index === 0 ? "index.html" : `screen-${index}.html`,
      content: `<p>${index}</p>` + "x".repeat(100_000),
    }));
    const { access } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ files }),
      undefined,
      1,
    );
    expect(access().sourceMetadata).toHaveLength(500);
    expect(mocks.reads).toEqual([FILE_ID]);
    await act(async () =>
      access().onSourceDemandChange({
        pinned: ["screen-500"],
        preview: [],
        inView: [],
      }),
    );
    await vi.waitFor(() =>
      expect(access().design?.files.map((file) => file.id)).toContain(
        "screen-500",
      ),
    );
    expect(mocks.reads).toEqual([FILE_ID, "screen-500"]);
    expect(
      access().design?.files.find((file) => file.id === "screen-500")?.content,
    ).toBe(required(files[499]).content);
  });

  it("syncs on a Visual Edit link when the account itself can edit", async () => {
    const { access, queryClient } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );
    const sync = sourceSync(access, queryClient, async (input) => ({
      updated: true,
      versionHash: "persisted",
      content: input.content,
    }));

    await sync.publish();

    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: FILE_ID,
        identityOnly: true,
        content: expect.stringContaining("data-agent-native-node-id"),
      }),
    );
  });

  it("keeps canonical content in memory without syncing when only the link can edit", async () => {
    const { access, queryClient } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: false }),
    );
    const sync = sourceSync(access, queryClient, async () => ({}));

    const canonical = await sync.publish();

    expect(access().canEditDesign).toBe(true);
    expect(access().canPersistDesignSourceRef.current).toBe(false);
    expect(canonical).toContain("data-agent-native-node-id");
    expect(sync.updateFileMutation.mutateAsync).not.toHaveBeenCalled();
    expect(sync.journalOutboxEntry).not.toHaveBeenCalled();
    expect(access().pendingLocalFileContentsRef.current.size).toBe(0);
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("starts syncing when a refetch grants account access with the same files", async () => {
    const { access, queryClient, rerender } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: false }),
    );
    expect(access().canPersistDesignSourceRef.current).toBe(false);

    await rerender(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );

    expect(
      access().design?.files.map(
        ({ sourceState: _sourceState, ...file }) => file,
      ),
    ).toEqual(FILES);
    expect(access().canPersistDesignSourceRef.current).toBe(true);
    const sync = sourceSync(access, queryClient, async (input) => ({
      updated: true,
      versionHash: "persisted",
      content: input.content,
    }));
    await sync.publish();
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it.each([
    { surface: VISUAL_EDIT_SIGNED_IN, persists: false },
    {
      surface: { isSignedIn: true, isVisualEditSurface: false },
      persists: true,
    },
  ])(
    "treats a missing flag as $persists on visualEdit=$surface.isVisualEditSurface",
    async ({ surface, persists }) => {
      const { access } = await mountAccess(surface, designData({}));

      expect(access().canEditDesign).toBe(true);
      expect(access().canPersistDesignSourceRef.current).toBe(persists);
    },
  );

  it("drops a refused automatic sync quietly and does not queue it again", async () => {
    const { access, queryClient } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );
    const sync = sourceSync(access, queryClient, async () => {
      throw accessRefusal();
    });

    const canonical = await sync.publish();

    expect(canonical).toContain("data-agent-native-node-id");
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(sync.acknowledgeOutboxEntry).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: FILE_ID }),
    );
    expect(sync.latestFileSaveForUnloadRef.current[FILE_ID]).toBeUndefined();
    expect(mocks.toast.error).not.toHaveBeenCalled();

    await sync.publish();

    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("syncs a refused automatic migration once account access returns", async () => {
    const { access, queryClient, rerender } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );
    let refuse = true;
    const sync = sourceSync(access, queryClient, async (input) => {
      if (refuse) throw accessRefusal();
      return stored(input);
    });
    const userEdit = "<html><body>Other screen edit</body></html>";
    await act(async () => {
      access().markPendingLocalFileContent("screen-2", userEdit);
    });

    await sync.publish();
    await rerender(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: false }),
    );
    await sync.publish();
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);

    refuse = false;
    await rerender(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );
    await sync.publish();
    await sync.publish();

    expect(
      access().design?.files.map(
        ({ sourceState: _sourceState, ...file }) => file,
      ),
    ).toEqual(FILES);
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(2);
    expect(sync.updateFileMutation.mutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: FILE_ID, identityOnly: true }),
    );
    expect(
      access().pendingLocalFileContentsRef.current.get("screen-2")?.content,
    ).toBe(userEdit);
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("publishes the active synced screen's raw text when account access arrives", async () => {
    const doc = new Y.Doc();
    doc.getText("content").insert(0, RAW_CONTENT);
    const canonical = prepareCanonicalSourceContent(RAW_CONTENT, {
      fileId: FILE_ID,
      fileType: "html",
    }).content;
    let sync: ReturnType<typeof sourceSync> | undefined;
    function useActiveScreen(access: () => Access) {
      sync ??= sourceSync(access, new QueryClient(), async (input) =>
        stored(input),
      );
      usePublishActiveSourceContent({
        activeFile: FILES[0],
        activeContent: canonical,
        rawActiveContent: canonical,
        canEditDesign: access().canEditDesign,
        canPersistDesignSource: access().canPersistDesignSource,
        isSynced: true,
        publishCanonicalContent: sync.publishCanonicalContent,
        ydoc: doc,
      });
    }
    const { rerender } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: false }),
      useActiveScreen,
    );
    await required(sync).settle();
    expect(
      required(sync).updateFileMutation.mutateAsync,
    ).not.toHaveBeenCalled();

    await rerender(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: true }),
    );
    await required(sync).settle();

    expect(required(sync).updateFileMutation.mutateAsync).toHaveBeenCalledTimes(
      1,
    );
    expect(required(sync).updateFileMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: FILE_ID,
        identityOnly: true,
        content: canonical,
        expectedVersionHash: sourceContentHash(RAW_CONTENT),
      }),
    );
  });

  it("still reports a refused user edit", async () => {
    const { access, queryClient } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({ canPersistSource: false }),
    );
    const sync = sourceSync(access, queryClient, async () => {
      throw accessRefusal();
    });

    await sync.saveUserEdit("<html><body>Edited</body></html>");

    expect(sync.updateFileMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(sync.acknowledgeOutboxEntry).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledTimes(1);
  });
});

describe("shared Visual Edit roles", () => {
  it.each(["private", "public"] as const)(
    "lets %s share viewers stage edits locally while only commenters can suggest",
    async (visibility) => {
      const surface = {
        isSignedIn: true,
        isVisualEditSurface: true,
        isLiveCanvasShareLink: true,
      };
      const { access, rerender } = await mountAccess(
        surface,
        designData({
          visibility,
          accessRole: "viewer",
          canPersistSource: false,
        }),
      );
      expect(access().canEditLiveScreens).toBe(true);
      expect(access().canCommentDesign).toBe(false);
      expect(access().canEditDesign).toBe(false);
      await rerender(
        surface,
        designData({
          visibility,
          accessRole: "commenter",
          canPersistSource: false,
        }),
      );
      expect(access().canEditLiveScreens).toBe(true);
      expect(access().canCommentDesign).toBe(true);
      expect(access().canEditDesign).toBe(false);
    },
  );
});

describe("an open design whose read is lost", () => {
  beforeEach(() => {
    mocks.reads.length = 0;
    mocks.failIds.clear();
    mocks.access.current = { data: undefined, updatedAt: 1 };
  });

  afterEach(async () => {
    while (unmounts.length) await required(unmounts.pop())();
    mocks.access.current = { data: undefined, updatedAt: 1 };
  });

  it.each([
    ["is refused or fails", undefined],
    ["returns something that is not a design", "Bad Gateway"],
  ])(
    "stays open, with its loaded sources, when the refetch %s",
    async (_label, lostRead) => {
      const { access, readReturns } = await mountAccess(
        VISUAL_EDIT_SIGNED_IN,
        designData({}),
      );
      const open = access().design;
      const sourceReads = mocks.reads.length;
      expect(access().designReadState).toBe("live");

      await readReturns(lostRead);

      expect(access().design).toBe(open);
      expect(access().designReadState).toBe("retained");
      expect(access().designLoading).toBe(false);
      expect(access().sourceMetadata.map((file) => file.id)).toEqual([FILE_ID]);
      expect(mocks.reads).toHaveLength(sourceReads);

      await readReturns(lostRead, {
        data: { state: "allowed", role: "editor" },
        updatedAt: 2,
      });
      expect(access().design).toBe(open);
    },
  );

  it("closes once the access check confirms the viewer can no longer read it", async () => {
    const { access, readReturns } = await mountAccess(
      VISUAL_EDIT_SIGNED_IN,
      designData({}),
    );
    expect(access().design).not.toBeNull();

    await readReturns(undefined, {
      data: { state: "denied", canRequest: true },
      updatedAt: 2,
    });

    expect(access().design).toBeNull();
    expect(access().designReadState).toBe("lost");
  });
});

describe("a generation run that completes with nothing saved", () => {
  const SPEC_FILE = {
    path: "prompt.txt",
    originalName: "prompt.txt",
    filename: "prompt.txt",
    type: "text/plain",
    size: 12,
    textContent: "Some notes",
  };
  const RUN = {
    runTabId: "tab-run",
    currentRunId: "run-1",
    currentTurnId: "turn-1",
  };

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    for (const fn of Object.values(mocks.toast)) fn.mockClear();
    window.sessionStorage.clear();
    mocks.outputStatus.current = "no_output";
    mocks.outputRead = null;
    mocks.questionFlow.questions = null;
    mocks.questionFlow.isContinuing = false;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(async () => {
    vi.useRealTimers();
    window.sessionStorage.clear();
    while (unmounts.length) await required(unmounts.pop())();
  });

  async function complete(
    pending: Parameters<typeof writePendingGeneration>[1],
  ) {
    const { access } = await mountAccess(
      { isSignedIn: true, isVisualEditSurface: false },
      designData({}),
    );
    access().generationOutputReadyRef.current = false;
    writePendingGeneration(DESIGN_ID, {
      ...pending,
      ...RUN,
      startedAt: Date.now(),
    });
    await act(async () => {
      required(mocks.agentGenerating.current?.onComplete)();
      await vi.advanceTimersByTimeAsync(4000);
    });
    return access;
  }

  // oracle-change: the retry stays on the canvas instead of in a toast that can be dismissed for good; it still raises no error toast
  it("keeps a retry on the canvas for an attachment-only turn, since the agent may have only replied", async () => {
    const access = await complete({ prompt: "", files: [SPEC_FILE] });

    expect(access().generationIssue).toBe(
      "designEditor.generationStoppedCheckAgent",
    );
    expect(access().generationIssueIsNotice).toBe(true);
    expect(access().retryablePrompt).toMatchObject({
      prompt: "",
      files: [SPEC_FILE],
      autoRetry: false,
    });
    const toasts = Object.values(mocks.toast).flatMap((fn) => fn.mock.calls);
    expect(toasts).toEqual([]);
    expect(
      readPendingGeneration(DESIGN_ID, { allowUntimestamped: true }),
    ).toBeNull();
  });

  it("still reports a typed request that saved nothing, with a retry", async () => {
    const access = await complete({
      prompt: "Make a pricing page",
      files: [SPEC_FILE],
    });

    expect(access().generationIssue).toBe(
      "designEditor.generationStoppedRetry",
    );
    expect(access().retryablePrompt).toMatchObject({
      prompt: "Make a pricing page",
    });
    expect(mocks.toast.error).toHaveBeenCalledTimes(1);
  });

  it("reports a failure without a retry as an error, not a notice", async () => {
    const access = await complete({
      prompt: "",
      files: [
        {
          ...SPEC_FILE,
          originalName: "photo.png",
          filename: "photo.png",
          type: "image/png",
        },
      ],
    });

    expect(access().generationIssue).toBe(
      "designEditor.generationStoppedCheckAgent",
    );
    expect(access().retryablePrompt).toBeNull();
    expect(access().generationIssueIsNotice).toBe(false);
  });

  it("still reports an attachment-only turn whose output could not be checked", async () => {
    mocks.outputStatus.current = "unreadable";
    const access = await complete({ prompt: "", files: [SPEC_FILE] });

    expect(access().generationIssue).toBe(
      "designEditor.generationMayHaveStopped",
    );
    expect(mocks.toast.error).toHaveBeenCalledTimes(1);
  });

  it("names the unverified Builder email and keeps the prompt retryable when the run fails for that reason", async () => {
    const { access } = await mountAccess(
      { isSignedIn: true, isVisualEditSurface: false },
      designData({}),
    );
    access().generationOutputReadyRef.current = false;
    writePendingGeneration(DESIGN_ID, {
      prompt: "Make a pricing page",
      files: [],
      ...RUN,
      startedAt: Date.now(),
    });
    await act(async () => {
      required(mocks.agentGenerating.current?.onFailed)("tab-run", {
        retryable: true,
        emailVerificationRequired: true,
      });
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(access().generationIssue).toBe(
      "designEditor.generationStoppedVerifyEmail",
    );
    expect(access().retryablePrompt).toMatchObject({
      prompt: "Make a pricing page",
    });
  });

  it("keeps an attachment-only turn retryable when the run fails", async () => {
    const { access } = await mountAccess(
      { isSignedIn: true, isVisualEditSurface: false },
      designData({}),
    );
    access().generationOutputReadyRef.current = false;
    writePendingGeneration(DESIGN_ID, {
      prompt: "",
      files: [SPEC_FILE],
      ...RUN,
      startedAt: Date.now(),
    });
    await act(async () => {
      required(mocks.agentGenerating.current?.onFailed)("tab-run");
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(access().generationIssue).toBe(
      "designEditor.generationStoppedRetry",
    );
    expect(access().retryablePrompt).toMatchObject({
      prompt: "",
      files: [SPEC_FILE],
    });
  });
});

// @vitest-environment happy-dom

import {
  AGENT_CHAT_SUBMIT_RESULT_EVENT,
  reportAgentChatSubmitTarget,
} from "@agent-native/core/client/agent-chat";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { partialGenerationFailureSlidesFingerprint } from "../lib/generation-state";

const mocks = vi.hoisted(() => ({
  deck: {
    id: "deck-1",
    title: "New deck",
    createdByMe: true,
    aspectRatio: "16:9",
    slides: [] as unknown[],
    generationContext: {
      generationAttemptId: "attempt-1",
      generationStartedAt: undefined as number | undefined,
      generationMode: undefined as string | undefined,
      originalPrompt: "" as string,
    },
  },
  deckMissing: false,
  broadGenerating: true,
  showInlineEditTrigger: false,
  readOnlyWidget: false,
  writeWidget: false,
  widgetEmbed: false,
  guidedQuestionFlowOptions: [] as unknown[],
  guidedQuestionQuestions: [] as Array<{ id: string; question: string }>,
  guidedQuestionPayload: null as { threadId?: string } | null,
  guidedQuestionAskerThreadId: null as string | null,
  guidedQuestionRefetchPending: vi.fn(),
  pendingUnloadGuard: vi.fn(),
  attemptGenerating: false,
  attemptObservedRun: false,
  attemptRunError: false,
  attemptRunErrorCode: null as string | null,
  attemptTimedOut: false,
  attemptCanContinueAfterStall: false,
  clearStartedGenerationAttempt: vi.fn(),
  targetTabId: "target-tab",
  guidedQuestions: [] as Array<{
    id: string;
    type: "freeform";
    question: string;
  }>,
  guidedFlowOptions: null as { threadId?: string } | null,
  scopedCalls: [] as Array<{ attemptId: string | null; tabId: string | null }>,
  startedTabId: null as string | null,
  analyticsSessionId: "session-1",
  updateDeck: vi.fn((_id: string, _changes: Record<string, unknown>) => {}),
  refreshOpenDeck: vi.fn(),
  flushDeckSave: vi.fn(async (_id: string) => {}),
  hasPendingDeckWrites: false,
  submitAndConfirm: vi.fn(
    async (
      _message: string,
      _context: string,
      _options?: {
        submitMessageId?: string;
        submissionExpiresAt?: number;
        targetTabId?: string;
        openSidebar?: boolean;
        generationAttemptId?: string;
        generationOutputId?: string;
      },
    ) => ({
      tabId: "target-tab",
      delivered: true,
    }),
  ),
  revision: 0,
  listeners: new Set<() => void>(),
  getDeckLatest: vi.fn(),
  sendToAgentChat: vi.fn(),
  sendToAgentChatAndConfirm: vi.fn(async () => ({
    tabId: "generation-thread",
    delivered: true,
  })),
  abortStalledRun: vi.fn(),
  readPreviousGenerationRun: vi.fn(
    async (_threadId: string): Promise<"settled" | "running" | "unreadable"> =>
      "settled",
  ),
  toast: vi.fn(),
  toastError: vi.fn(),
  reportWriteFailure: vi.fn(),
  translate: (key: string) => key,
  presentChannelSupported: true,
  toolbarProps: null as null | {
    onPresent?: (request?: { mode?: "presenter" }) => boolean | void;
    onExportPdf?: (signal: AbortSignal) => Promise<void>;
    onExportPptx?: (signal: AbortSignal) => Promise<void>;
  },
  pptxSources: [] as string[],
  renderSlideCanvases: false,
  pdfAddImage: vi.fn(),
  domToJpeg: vi.fn(async (_node: unknown) => "data:image/jpeg;base64,AA=="),
}));

vi.mock("jspdf", () => ({
  jsPDF: class {
    addImage = mocks.pdfAddImage;
    addMetadata = vi.fn();
    addPage = vi.fn();
    link = vi.fn();
    internal = { scaleFactor: 96 / 72 };
    output = () => new Blob();
    setFontSize = vi.fn();
    setTextColor = vi.fn();
    text = vi.fn();
  },
}));
vi.mock("modern-screenshot", () => ({ domToJpeg: mocks.domToJpeg }));
// The real PPTX builder needs dom-to-pptx layout; keep its slide lookup.
vi.mock("@/lib/export-pptx-client", async () => {
  const { findSlideExportSource } = await import("@/lib/export-pdf-client");
  return {
    exportDeckAsPptx: vi.fn(
      async (_title: string, slides: { id: string }[]) => {
        slides.forEach((slide, index) => {
          const source = findSlideExportSource(slide.id, index, slides.length);
          mocks.pptxSources.push(
            source.getAttribute("data-slide-canvas") ?? "",
          );
        });
        return { blankShapes: 0 };
      },
    ),
  };
});

vi.mock("@/hooks/use-agent-generating", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/hooks/use-agent-generating")>();
  const { useSyncExternalStore } = await import("react");

  return {
    ...original,
    clearStartedGenerationAttempt: mocks.clearStartedGenerationAttempt,
    getStartedGenerationAttemptTabId: () => mocks.startedTabId,
    useAgentGenerating: (options?: { tabId: string | null }) => {
      useSyncExternalStore(
        (listener) => {
          mocks.listeners.add(listener);
          return () => mocks.listeners.delete(listener);
        },
        () => mocks.revision,
        () => mocks.revision,
      );

      const isTargetTab =
        options !== undefined && options.tabId === mocks.targetTabId;
      if (options !== undefined) {
        const generationContext = mocks.deck.generationContext as Record<
          string,
          unknown
        > | null;
        mocks.scopedCalls.push({
          attemptId:
            typeof generationContext?.generationAttemptId === "string"
              ? generationContext.generationAttemptId
              : null,
          tabId: options.tabId ?? null,
        });
      }
      return {
        generating: isTargetTab
          ? mocks.attemptGenerating
          : options === undefined && mocks.broadGenerating,
        runError: isTargetTab && mocks.attemptRunError,
        runErrorCode: isTargetTab ? mocks.attemptRunErrorCode : null,
        stopReason: null,
        observedRun: isTargetTab && mocks.attemptObservedRun,
        timedOut: mocks.attemptTimedOut,
        canContinueAfterStall: mocks.attemptCanContinueAfterStall,
        abortStalledRun: mocks.abortStalledRun,
        submit: vi.fn(),
        submitAndConfirm: mocks.submitAndConfirm,
      };
    },
  };
});

vi.mock("@/context/DeckContext", () => ({
  useDecks: () => ({
    getDeck: () => (mocks.deckMissing ? null : mocks.deck),
    getDeckLatest: mocks.getDeckLatest,
    reloadDecks: vi.fn(),
    reloadDecksWithStatus: vi.fn(),
    refreshOpenDeck: mocks.refreshOpenDeck,
    updateDeck: mocks.updateDeck,
    updateSlide: vi.fn(),
    updateSlides: vi.fn(),
    deleteSlide: vi.fn(),
    deleteSlides: vi.fn(),
    pasteSlides: vi.fn(),
    duplicateDeck: vi.fn(),
    addSlide: vi.fn(),
    flushDeckSave: mocks.flushDeckSave,
    reorderSlides: vi.fn(),
    setDeckSlides: vi.fn(),
    undo: vi.fn(),
    undoAvailability: {},
    subscribeUndoReveal: vi.fn(() => () => {}),
    subscribeAgentChanges: vi.fn(() => () => {}),
    undoAgentChange: vi.fn(),
    undoIfLatest: vi.fn(),
    loading: false,
    loadError: false,
  }),
  useSaveState: () => ({ hasUnsavedChanges: false }),
  clearSlideEditingActive: vi.fn(),
  deckIdFromPathname: vi.fn(),
  defaultSlideContent: { blank: "" },
  flushPendingSaves: vi.fn(),
  hasUnsavedDeckChanges: () => mocks.hasPendingDeckWrites,
  markSlideEditingActive: vi.fn(),
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  AGENT_CHAT_SUBMIT_TARGET_EVENT: "agentNative.chatSubmitTarget",
  AGENT_CHAT_SUBMIT_RESULT_EVENT: "agentNative.chatSubmitResult",
  fetchAgentEngineConfiguredState: async () => "unavailable",
  sendToAgentChat: mocks.sendToAgentChat,
  sendToAgentChatAndConfirm: mocks.sendToAgentChatAndConfirm,
  useAgentEngineConfigured: () => ({
    canChat: false,
    missing: false,
    state: "unknown",
  }),
  useChatModels: () => ({
    availableModels: [],
    configuredModels: [],
    defaultModel: "",
    selectedModel: "",
    selectedEngine: "",
    selectedEffort: "medium",
    isLoading: false,
    selectionReady: false,
    unavailableSelection: null,
    onModelChange: vi.fn(),
    onEffortChange: vi.fn(),
    refreshEngines: vi.fn(),
  }),
}));
vi.mock(
  "@agent-native/toolkit/app/chat/agentkit-chat",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@agent-native/toolkit/app/chat/agentkit-chat")
    >()),
    useGuidedQuestionFlow: (options: { threadId?: string }) => {
      mocks.guidedQuestionFlowOptions.push(options);
      mocks.guidedFlowOptions = options;
      if (mocks.guidedQuestionAskerThreadId) {
        // Like the real hook, a question asked by a thread is shown only to
        // the flow that knows that thread.
        const visible = options.threadId === mocks.guidedQuestionAskerThreadId;
        return {
          payload: null,
          questions: visible ? mocks.guidedQuestionQuestions : null,
          handleSubmit: vi.fn(),
          handleSkip: vi.fn(),
          refetchPendingQuestionStatus: async () =>
            mocks.guidedQuestionQuestions.length > 0 &&
            options.threadId === mocks.guidedQuestionAskerThreadId
              ? { status: "pending" as const }
              : { status: "none" as const },
        };
      }
      return {
        payload: mocks.guidedQuestionPayload,
        questions: mocks.guidedQuestionQuestions.length
          ? mocks.guidedQuestionQuestions
          : mocks.guidedQuestions,
        handleSubmit: vi.fn(),
        handleSkip: vi.fn(),
        refetchPendingQuestionStatus: mocks.guidedQuestionRefetchPending,
      };
    },
  }),
);
const relayTrack = vi.hoisted(() =>
  vi.fn(
    async (_name: string, _properties?: Record<string, unknown>) => undefined,
  ),
);
vi.mock("sonner", () => ({
  toast: Object.assign(mocks.toast, { error: mocks.toastError }),
}));
vi.mock("@agent-native/core/client/write-failure", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/write-failure")
  >()),
  reportWriteFailure: mocks.reportWriteFailure,
}));
vi.mock("@/lib/agent-run-status", () => ({
  readPreviousGenerationRun: mocks.readPreviousGenerationRun,
}));
vi.mock("@agent-native/core/client/analytics", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@agent-native/core/client/analytics")
    >();
  return {
    ...original,
    getAnalyticsSessionId: () => mocks.analyticsSessionId,
    track: relayTrack,
    trackEvent: vi.fn(),
  };
});
vi.mock("@agent-native/core/client/collab", () => ({
  useCollaborativeDoc: () => ({
    activeUsers: [],
    agentActive: false,
    agentPresent: false,
  }),
  emailToColor: () => "#000000",
  emailToName: () => "Test user",
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@agent-native/core/client/hooks")>();
  return {
    ...original,
    useSession: () => ({
      session: { email: "test@example.com" },
      isLoading: false,
    }),
  };
});
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@agent-native/core/client/i18n")>();
  return {
    ...original,
    useT: () => mocks.translate,
  };
});
vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: null, isLoading: false, isError: false }),
}));
vi.mock("@agent-native/core/client/mcp-app-host", () => ({
  useIsMcpAppWidgetEmbed: () => mocks.widgetEmbed,
  useIsMcpDirectoryWidgetReadOnlyEmbed: () => mocks.readOnlyWidget,
  useIsMcpDirectoryWidgetWriteEmbed: () => mocks.writeWidget,
}));

const resetDeckAccessRequest = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-deck-access", () => ({
  useDeckAccessStatus: () => ({
    data: { exists: true, hasAccess: true, visibility: "private" },
    isError: false,
    isLoading: false,
  }),
  useRequestDeckAccess: () => ({
    isPending: false,
    mutateAsync: vi.fn(),
    reset: resetDeckAccessRequest,
  }),
}));
vi.mock("@/hooks/use-deck-design-system", () => ({
  useDeckDesignSystem: () => ({
    designSystem: null,
    imageStyleReferenceUrls: [],
  }),
}));
vi.mock("@/hooks/use-deck-presence", () => ({
  useDeckPresence: () => ({
    slidePresence: new Map(),
    agentPresent: false,
    agentActive: false,
    agentSlideId: null,
    recentEdits: [],
  }),
}));
vi.mock("@/hooks/use-deck-role", () => ({
  useDeckRole: () => ({ canEdit: true, canComment: true }),
}));
vi.mock("@/hooks/use-slide-comments", () => ({
  useSlideComments: () => ({ data: { threads: [] } }),
}));
vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => ({
    data: { configured: true },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/lib/pending-deck-changes", () => ({
  shouldBlockPendingDeckNavigation: (args: {
    hasPendingEdits: boolean;
    currentPathname: string;
    nextPathname: string;
    allowPendingEdits?: boolean;
  }) =>
    args.hasPendingEdits &&
    !args.allowPendingEdits &&
    args.currentPathname !== args.nextPathname,
  usePendingDeckUnloadGuard: mocks.pendingUnloadGuard,
}));

vi.mock(
  "@/components/presentation/present-channel",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/components/presentation/present-channel")
    >()),
    presentChannelSupported: () => mocks.presentChannelSupported,
  }),
);

vi.mock("@/components/editor/EditorToolbar", () => ({
  default: (props: {
    canEdit?: boolean;
    onPresent?: (request?: { mode?: "presenter" }) => boolean | void;
    onExportPdf?: (signal: AbortSignal) => Promise<void>;
    onExportPptx?: (signal: AbortSignal) => Promise<void>;
  }) => {
    mocks.toolbarProps = props;
    return (
      <div data-testid="editor-toolbar" data-can-edit={String(props.canEdit)} />
    );
  },
}));
vi.mock("@/components/editor/QuestionFlow", () => ({
  QuestionFlow: () => <div data-testid="question-flow" />,
}));
vi.mock("@/components/editor/EditorSidebar", () => ({
  default: () => <div data-testid="editor-sidebar" />,
  getSlideSelection: () => [],
  selectionFollowingActiveSlide: () => null,
}));
vi.mock("@/components/editor/SlideEditor", () => ({
  default: ({
    onInlineEditStart,
    readOnly,
    canComment,
  }: {
    onInlineEditStart?: (slideId: string) => void;
    readOnly?: boolean;
    canComment?: boolean;
  }) => (
    <>
      <div
        data-testid="slide-editor"
        data-read-only={String(readOnly)}
        data-can-comment={String(canComment)}
      />
      {mocks.showInlineEditTrigger ? (
        <button
          data-testid="inline-edit-trigger"
          onClick={() => onInlineEditStart?.("slide-1")}
        />
      ) : null}
    </>
  ),
}));
vi.mock("@/components/editor/GeneratingSlidePreview", () => ({
  default: ({ busy = true }: { busy?: boolean }) => (
    <div data-testid="generating-preview" data-busy={String(busy)} />
  ),
}));
vi.mock("@/components/editor/ImageGenPanel", () => ({ default: () => null }));
vi.mock("@/components/editor/AssetLibraryPanel", () => ({
  default: () => null,
}));
vi.mock("@/components/editor/HistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/deck/SlideRenderer", () => ({
  default: ({ slide }: { slide: { id: string } }) =>
    mocks.renderSlideCanvases ? <div data-slide-canvas={slide.id} /> : null,
}));

import { trackEvent } from "@agent-native/core/client/analytics";

import { SLIDES_GENERATION_STARTED_EVENT } from "@/hooks/use-agent-generating";

import { NEW_DECK_GENERATION_START_TIMEOUT_MS } from "../lib/generation-state.js";
import DeckEditor from "./DeckEditor";

function HomeRouteProbe() {
  const location = useLocation();
  return (
    <div data-testid="home-route-state">{JSON.stringify(location.state)}</div>
  );
}

const localStorageState = new Map<string, string>();
const localStorageStub: Storage = {
  get length() {
    return localStorageState.size;
  },
  clear: () => localStorageState.clear(),
  getItem: (key) => localStorageState.get(key) ?? null,
  key: (index) => [...localStorageState.keys()][index] ?? null,
  removeItem: (key) => localStorageState.delete(key),
  setItem: (key, value) => localStorageState.set(key, String(value)),
};
let lockTail: Promise<void> = Promise.resolve();
const lockRequest = vi.fn(
  (_name: string, _options: unknown, callback: (lock: unknown) => unknown) => {
    const previous = lockTail;
    let release: () => void;
    lockTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    return previous.then(async () => {
      try {
        return await callback({});
      } finally {
        release();
      }
    });
  },
);
let originalLocksDescriptor: PropertyDescriptor | undefined;
let restoreVisibilityState: (() => void) | undefined;

function overrideVisibilityState(initialState: DocumentVisibilityState) {
  const original = Object.getOwnPropertyDescriptor(
    Document.prototype,
    "visibilityState",
  );
  let visibilityState = initialState;
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibilityState,
  });
  restoreVisibilityState = () => {
    delete (document as unknown as Record<string, unknown>).visibilityState;
    if (original && !("visibilityState" in document)) {
      Object.defineProperty(Document.prototype, "visibilityState", original);
    }
    restoreVisibilityState = undefined;
  };
  return (state: DocumentVisibilityState) => {
    visibilityState = state;
  };
}

function publishAgentGeneratingChange() {
  mocks.revision += 1;
  for (const listener of mocks.listeners) listener();
}

describe("DeckEditor generation signal wiring", () => {
  let router: ReturnType<typeof createMemoryRouter> | undefined;

  beforeEach(() => {
    originalLocksDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      "locks",
    );
    lockTail = Promise.resolve();
    lockRequest.mockClear();
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: { request: lockRequest },
    });
    window.sessionStorage.clear();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: localStorageStub,
    });
    window.localStorage.clear();
    mocks.deck.slides = [];
    Object.assign(mocks, {
      deckMissing: false,
      broadGenerating: true,
      showInlineEditTrigger: false,
      readOnlyWidget: false,
      writeWidget: false,
      widgetEmbed: false,
      guidedQuestionFlowOptions: [],
      guidedQuestionQuestions: [],
      guidedQuestionPayload: null,
      guidedQuestionAskerThreadId: null,
      attemptGenerating: false,
      attemptObservedRun: false,
      attemptRunError: false,
      attemptRunErrorCode: null,
      targetTabId: "target-tab",
      attemptTimedOut: false,
      attemptCanContinueAfterStall: false,
      startedTabId: null,
      analyticsSessionId: "session-1",
      revision: 0,
      presentChannelSupported: true,
    });
    mocks.updateDeck.mockReset().mockImplementation((_id, changes) => {
      Object.assign(mocks.deck, changes);
      publishAgentGeneratingChange();
    });
    mocks.flushDeckSave.mockReset().mockResolvedValue(undefined);
    mocks.clearStartedGenerationAttempt.mockClear();
    mocks.getDeckLatest
      .mockReset()
      .mockImplementation(() => (mocks.deckMissing ? null : mocks.deck));
    mocks.refreshOpenDeck.mockReset().mockResolvedValue(mocks.deck);
    mocks.submitAndConfirm
      .mockReset()
      .mockResolvedValue({ tabId: "target-tab", delivered: true });
    mocks.guidedQuestionRefetchPending
      .mockReset()
      .mockImplementation(async () =>
        mocks.guidedQuestionQuestions.length > 0 ||
        mocks.guidedQuestions.length > 0
          ? { status: "pending" as const }
          : { status: "none" as const },
      );
    mocks.abortStalledRun.mockReset().mockResolvedValue(true);
    mocks.deck.generationContext = {
      generationAttemptId: "attempt-1",
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt: "",
    };
    mocks.hasPendingDeckWrites = false;
    mocks.scopedCalls = [];
    mocks.guidedQuestions = [];
    mocks.guidedFlowOptions = null;
    mocks.listeners.clear();
    mocks.sendToAgentChat.mockClear();
    mocks.sendToAgentChatAndConfirm.mockClear();
    mocks.pendingUnloadGuard.mockClear();
    mocks.toastError.mockClear();
    mocks.reportWriteFailure.mockClear();
    mocks.toast.mockClear();
    mocks.readPreviousGenerationRun.mockReset().mockResolvedValue("settled");
    mocks.toolbarProps = null;
    mocks.renderSlideCanvases = false;
    mocks.pdfAddImage.mockClear();
    mocks.domToJpeg.mockClear();
    mocks.pptxSources = [];
    window.innerWidth = 390;
    vi.mocked(trackEvent).mockClear();
    relayTrack.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    router?.dispose();
    router = undefined;
    restoreVisibilityState?.();
    if (originalLocksDescriptor) {
      Object.defineProperty(navigator, "locks", originalLocksDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "locks");
    }
    vi.restoreAllMocks();
  });

  it("exports every slide to PDF even when the sidebar has not rendered them", async () => {
    // The slide rail only renders thumbnails near its viewport, so a long deck
    // has slides with no canvas anywhere on the page when export starts.
    mocks.renderSlideCanvases = true;
    mocks.deck.slides = Array.from({ length: 3 }, (_, i) => ({
      id: `slide-${i + 1}`,
      content: `<p>Slide ${i + 1}</p>`,
    }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pdf");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    const { container } = render(<RouterProvider router={router} />);
    await waitFor(() => expect(mocks.toolbarProps?.onExportPdf).toBeTruthy());
    const exportPdf = mocks.toolbarProps?.onExportPdf;
    if (!exportPdf) throw new Error("the toolbar never received onExportPdf");

    await act(async () => {
      await exportPdf(new AbortController().signal);
    });

    expect(
      mocks.domToJpeg.mock.calls.map(([node]) =>
        (node as HTMLElement).getAttribute("data-slide-canvas"),
      ),
    ).toEqual(["slide-1", "slide-2", "slide-3"]);
    expect(mocks.pdfAddImage).toHaveBeenCalledTimes(3);
    expect(container.querySelector("[data-pdf-export-stage]")).toBeNull();
  });

  it("tells the user instead of opening an unsyncable presenter window", async () => {
    mocks.presentChannelSupported = false;
    mocks.deck.slides = [{ id: "slide-1", content: "<p>One</p>" }];
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(mocks.toolbarProps?.onPresent).toBeTruthy());

    act(() => {
      mocks.toolbarProps?.onPresent?.({ mode: "presenter" });
    });

    expect(open).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "editorToolbar.presenterViewUnsupported",
    );
  });

  it("exports every slide to PPTX even when the sidebar has not rendered them", async () => {
    mocks.renderSlideCanvases = true;
    mocks.deck.slides = Array.from({ length: 3 }, (_, i) => ({
      id: `slide-${i + 1}`,
      content: `<p>Slide ${i + 1}</p>`,
    }));
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    const { container } = render(<RouterProvider router={router} />);
    await waitFor(() => expect(mocks.toolbarProps?.onExportPptx).toBeTruthy());
    const exportPptx = mocks.toolbarProps?.onExportPptx;
    if (!exportPptx) throw new Error("the toolbar never received onExportPptx");

    await act(async () => {
      await exportPptx(new AbortController().signal);
    });

    expect(mocks.pptxSources).toEqual(["slide-1", "slide-2", "slide-3"]);
    expect(container.querySelector("[data-pdf-export-stage]")).toBeNull();
  });

  it("guards reloads while an inline edit is active", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "draft" }];
    mocks.showInlineEditTrigger = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => screen.getByTestId("inline-edit-trigger").click());

    expect(mocks.pendingUnloadGuard).toHaveBeenLastCalledWith(true);
  });

  it("disables editing and comments in a read-only directory widget", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "draft" }];
    mocks.readOnlyWidget = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(screen.getByTestId("editor-toolbar")).toBeTruthy(),
    );
    expect(
      screen.getByTestId("editor-toolbar").getAttribute("data-can-edit"),
    ).toBe("false");
    expect(
      screen.getByTestId("slide-editor").getAttribute("data-read-only"),
    ).toBe("true");
    expect(
      screen.getByTestId("slide-editor").getAttribute("data-can-comment"),
    ).toBe("false");
  });

  it.each([
    ["read-only", true, "false"],
    ["writable", false, "true"],
  ])(
    "renders the standard deck editor layout in a %s MCP App widget",
    async (_name, readOnlyWidget, canEdit) => {
      mocks.deck.slides = [{ id: "slide-1", content: "draft" }];
      mocks.widgetEmbed = true;
      mocks.readOnlyWidget = readOnlyWidget;
      router = createMemoryRouter(
        [{ path: "/deck/:id", element: <DeckEditor /> }],
        { initialEntries: ["/deck/deck-1"] },
      );

      const { container } = render(<RouterProvider router={router} />);

      await waitFor(() =>
        expect(screen.getByTestId("editor-toolbar")).toBeTruthy(),
      );
      expect(screen.getByTestId("editor-toolbar").dataset.canEdit).toBe(
        canEdit,
      );
      expect(
        container.querySelector("[data-context-toolbar-host='narrow']"),
      ).not.toBeNull();
      // A pane under 768px collapses the rail behind the toggle, as the app
      // does at that width; the widget does not force it open.
      expect(screen.queryByTestId("editor-sidebar")).toBeNull();
      expect(
        container
          .querySelector("[data-slides-editor-root]")
          ?.hasAttribute("data-slides-widget"),
      ).toBe(false);
      expect(screen.getByTestId("slide-editor").dataset.readOnly).toBe(
        String(readOnlyWidget || false),
      );
      // The widget grant carries no comment actions.
      expect(screen.getByTestId("slide-editor").dataset.canComment).toBe(
        "false",
      );
    },
  );

  it("shows the slide rail beside the slide in a wide MCP App widget", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "draft" }];
    mocks.widgetEmbed = true;
    window.innerWidth = 1040;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(screen.getByTestId("editor-sidebar")).toBeTruthy(),
    );
  });

  it("keeps the deck toolbar and a closed rail on a narrow screen outside a widget", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "draft" }];
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    const { container } = render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(screen.getByTestId("editor-toolbar")).toBeTruthy(),
    );
    expect(
      container.querySelector("[data-context-toolbar-host='narrow']"),
    ).not.toBeNull();
    expect(screen.queryByTestId("editor-sidebar")).toBeNull();
  });

  it("saves before leaving an empty generation deck without restoring its prompt", async () => {
    mocks.hasPendingDeckWrites = true;
    mocks.deck.generationContext.originalPrompt =
      "Create a product launch deck";
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <div>Decks home</div> },
      ],
      {
        initialEntries: [
          "/home",
          "/deck/deck-1?generating=1&generationSubmitId=submit-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await act(async () => {
      void router?.navigate("/home");
    });

    await waitFor(() => expect(router?.state.location.pathname).toBe("/home"));
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
    expect(router?.state.location.state).toBeNull();

    await act(async () => {
      void router?.navigate(-1);
    });
    await waitFor(() => expect(router?.state.location.pathname).toBe("/home"));
  });

  it("keeps the empty generation deck open when saving before Home fails", async () => {
    mocks.hasPendingDeckWrites = true;
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("save failed"));
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <div>Decks home</div> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generationSubmitId=submit-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await act(async () => {
      void router?.navigate("/home");
    });

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(router?.state.location.pathname).toBe("/deck/deck-1");
  });

  it("reopens chat for a pending deck question on its original thread", async () => {
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    mocks.guidedQuestionPayload = { threadId: "generation-thread" };
    mocks.targetTabId = "generation-chat-tab";
    mocks.attemptGenerating = true;
    const openChat = vi.fn();
    window.addEventListener("agent-panel:open", openChat);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generationSubmitId=submit-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(openChat).toHaveBeenCalledOnce());
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId: "submit-1", tabId: "generation-chat-tab" },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: true,
            threadId: "generation-thread",
            tabId: "generation-chat-tab",
          },
        }),
      );
    });

    await waitFor(() =>
      expect(mocks.guidedQuestionFlowOptions.at(-1)).toEqual(
        expect.objectContaining({ threadId: "generation-thread" }),
      ),
    );
    expect(screen.getByTestId("question-flow")).toBeTruthy();
    expect(screen.getByTestId("generating-preview")).toBeTruthy();
    expect(screen.queryByText("deckEditor.tryAgain")).toBeNull();
    window.removeEventListener("agent-panel:open", openChat);
  });

  it("does not finalize an empty deck while a guided question is pending", async () => {
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(screen.getByTestId("question-flow")).toBeTruthy(),
    );

    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_failed",
      expect.anything(),
    );
    expect(
      window.localStorage.getItem(
        "slides:empty-generation-retry-recovery:deck-1",
      ),
    ).toBeNull();
  });

  it("waits on a question asked by a run that ended before the editor mounted", async () => {
    // The deck route loads lazily, so Home's submission can be routed, run,
    // and end on a question before this editor listens for any chat event.
    reportAgentChatSubmitTarget("submit-before-mount", "generation-tab", {
      threadId: "generation-thread",
    });
    mocks.guidedQuestionAskerThreadId = "generation-thread";
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "Which story should the deck tell?" },
    ];
    mocks.targetTabId = "generation-tab";
    mocks.startedTabId = "generation-tab";
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1&generationSubmitId=submit-before-mount",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(screen.getByTestId("question-flow")).toBeTruthy(),
    );
    expect(screen.queryByText("deckEditor.tryAgain")).toBeNull();
    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
  });

  it("persists the prompt when the guided-question check fails", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    let resolveGenerationFailureSave!: () => void;
    const generationFailureSave = new Promise<void>((resolve) => {
      resolveGenerationFailureSave = resolve;
    });
    mocks.flushDeckSave.mockImplementationOnce(() => generationFailureSave);
    mocks.guidedQuestionRefetchPending.mockImplementation(async () => ({
      status: "error",
      error: new Error("question check failed"),
    }));
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <div>Decks home</div> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        "generation_outcome_unresolved",
        expect.objectContaining({ reason: "guided_question_refetch_failed" }),
      ),
    );
    await waitFor(() =>
      expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1"),
    );
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      originalPrompt,
    });
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_failed",
      expect.anything(),
    );
    expect(
      screen.getByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeTruthy();
    expect(screen.getByText(originalPrompt)).toBeTruthy();

    await act(async () => {
      void router?.navigate("/home");
    });
    await waitFor(() => expect(router?.state.location.pathname).toBe("/home"));
    expect(mocks.clearStartedGenerationAttempt).not.toHaveBeenCalled();

    await act(async () => {
      resolveGenerationFailureSave();
      await generationFailureSave;
    });
    await waitFor(() =>
      expect(mocks.clearStartedGenerationAttempt).toHaveBeenCalledWith(
        "attempt-1",
        "deck-1",
      ),
    );
    expect(
      window.localStorage.getItem(
        "slides:empty-generation-retry-recovery:deck-1",
      ),
    ).toBeNull();

    await act(async () => {
      void router?.navigate("/deck/deck-1");
    });
    await waitFor(() =>
      expect(router?.state.location.pathname).toBe("/deck/deck-1"),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeTruthy();
    await act(async () => {
      screen
        .getByRole("button", { name: "deckEditor.checkedDeckTryAgain" })
        .click();
    });
    expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(2);
    expect(mocks.submitAndConfirm).not.toHaveBeenCalled();
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      originalPrompt,
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      "deckEditor.generationOutcomeUnresolved",
    );
  });

  it("rechecks guided questions when the generation run resumes during recovery saving", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    let resolveFailureSave!: () => void;
    const failureSave = new Promise<void>((resolve) => {
      resolveFailureSave = resolve;
    });
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    mocks.flushDeckSave.mockImplementationOnce(() => failureSave);
    mocks.guidedQuestionRefetchPending
      .mockImplementationOnce(async () => ({
        status: "error",
        error: new Error("question check failed"),
      }))
      .mockImplementation(async () => ({ status: "none" }));
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
    mocks.attemptGenerating = true;
    act(publishAgentGeneratingChange);
    expect(screen.getByTestId("generating-preview")).toBeTruthy();
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.clearStartedGenerationAttempt).not.toHaveBeenCalled();

    await act(async () => {
      resolveFailureSave();
      await failureSave;
    });

    await waitFor(() =>
      expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(3),
    );
    await waitFor(() =>
      expect(mocks.clearStartedGenerationAttempt).toHaveBeenCalledWith(
        "attempt-1",
        "deck-1",
      ),
    );
  });

  it("uses a fresh slide baseline when the guided-question check fails after slides arrive", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    const earlierSlides = [{ id: "earlier-slide", content: "Old snapshot" }];
    const currentSlides = [{ id: "current-slide", content: "New snapshot" }];
    let resolveQuestionCheck!: (result: {
      status: "error";
      error: Error;
    }) => void;
    const questionCheck = new Promise<{
      status: "error";
      error: Error;
    }>((resolve) => {
      resolveQuestionCheck = resolve;
    });
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    mocks.refreshOpenDeck.mockResolvedValueOnce({
      ...mocks.deck,
      slides: earlierSlides,
    });
    mocks.guidedQuestionRefetchPending.mockImplementationOnce(
      () => questionCheck,
    );
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(1),
    );
    mocks.deck.slides = currentSlides;
    await act(async () => {
      resolveQuestionCheck({
        status: "error",
        error: new Error("question check failed"),
      });
      await questionCheck;
    });

    const currentFingerprint =
      partialGenerationFailureSlidesFingerprint(currentSlides);
    const earlierFingerprint =
      partialGenerationFailureSlidesFingerprint(earlierSlides);
    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        originalPrompt,
        generationFailureCode: "outcome_unresolved",
        generationFailureSlidesFingerprint: currentFingerprint,
      }),
    );
    expect(mocks.deck.generationContext).not.toMatchObject({
      generationFailureSlidesFingerprint: earlierFingerprint,
    });
    expect(screen.getByText(originalPrompt)).toBeTruthy();
  });

  it("re-settles a run that resumed while an unknown outcome save was pending", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    let resolveFailureSave!: () => void;
    const failureSave = new Promise<void>((resolve) => {
      resolveFailureSave = resolve;
    });
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    mocks.refreshOpenDeck.mockRejectedValue(
      new Error("deck refresh unavailable"),
    );
    mocks.flushDeckSave.mockImplementationOnce(() => failureSave);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.attemptRunError = true;
    mocks.attemptRunErrorCode = "write_tool_outcome_unknown";
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
    expect(mocks.deck.generationContext).toMatchObject({
      originalPrompt,
      generationFailureCode: "outcome_unresolved",
    });
    await waitFor(() => expect(router?.state.location.search).toBe(""));

    mocks.attemptGenerating = true;
    mocks.attemptRunError = false;
    mocks.attemptRunErrorCode = null;
    act(publishAgentGeneratingChange);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", {
          name: "deckEditor.checkedDeckTryAgain",
        }),
      ).toBeNull(),
    );
    expect(screen.getByTestId("generating-preview")).toBeTruthy();
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFailureSave();
      await failureSave;
    });
    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(mocks.clearStartedGenerationAttempt).toHaveBeenCalledWith(
        "attempt-1",
        "deck-1",
      ),
    );
  });

  it("keeps the prompt recoverable when context is missing and saving fails", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext =
      null as unknown as typeof mocks.deck.generationContext;
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("save failed"));
    mocks.refreshOpenDeck.mockRejectedValue(
      new Error("deck refresh unavailable"),
    );
    mocks.guidedQuestionRefetchPending.mockResolvedValue({
      status: "error",
      error: new Error("question check failed"),
    });
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          {
            pathname: "/deck/deck-1",
            search: "?generating=1&generation_attempt_id=attempt-1",
            state: { generationOriginalPrompt: originalPrompt },
          },
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
        originalPrompt,
      }),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    expect(
      JSON.parse(window.localStorage.getItem(recoveryKey) ?? "{}"),
    ).toMatchObject({
      attemptId: "attempt-1",
      failureCode: "outcome_unresolved",
      originalPrompt,
    });
    expect(mocks.clearStartedGenerationAttempt).toHaveBeenCalledWith(
      "attempt-1",
      "deck-1",
    );
  });

  it("keeps the prompt when a failed generation status has no context", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext =
      null as unknown as typeof mocks.deck.generationContext;
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("save failed"));
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.refreshOpenDeck
      .mockResolvedValueOnce(mocks.deck)
      .mockRejectedValueOnce(new Error("refresh failed"))
      .mockResolvedValueOnce(null);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          {
            pathname: "/deck/deck-1",
            search: "?generating=1&generation_attempt_id=attempt-1",
            state: { generationOriginalPrompt: originalPrompt },
          },
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    await waitFor(() => {
      const recovery = JSON.parse(
        window.localStorage.getItem(recoveryKey) ?? "{}",
      ) as Record<string, unknown>;
      expect(recovery).toMatchObject({
        attemptId: "attempt-1",
        originalPrompt,
      });
      expect(typeof recovery.failureCode).toBe("string");
    });
    expect(mocks.deck.generationContext).toMatchObject({
      generationAttemptId: "attempt-1",
      generationFailureAttemptId: "attempt-1",
      originalPrompt,
    });
    expect(
      typeof (mocks.deck.generationContext as Record<string, unknown>)
        .generationFailureCode,
    ).toBe("string");
  });

  it("restores a prompt when deck context and URL omit the attempt ID", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext =
      null as unknown as typeof mocks.deck.generationContext;
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("save failed"));
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
        originalPrompt,
      }),
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
        originalPrompt,
      }),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
    expect(window.localStorage.getItem(recoveryKey)).not.toBeNull();
  });

  it("restores an attempt ID missing from matching failure context", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext = {
      originalPrompt,
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
    } as unknown as typeof mocks.deck.generationContext;
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
        originalPrompt,
      }),
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
        originalPrompt,
      }),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
  });

  it("restores a partial-deck prompt when the first deck refresh failed", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    const persistedGenerationContext = {
      generationAttemptId: "attempt-1",
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt,
    };
    mocks.deck.slides = [];
    mocks.deck.generationContext = { ...persistedGenerationContext };
    mocks.flushDeckSave
      .mockRejectedValueOnce(new Error("initial save failed"))
      .mockRejectedValueOnce(new Error("baseline save failed"));
    mocks.guidedQuestionRefetchPending.mockResolvedValue({
      status: "error",
      error: new Error("question check failed"),
    });
    let refreshCount = 0;
    const partialSlides = [{ id: "slide-1", content: "<p>First slide</p>" }];
    mocks.refreshOpenDeck.mockImplementation(async () => {
      refreshCount += 1;
      if (refreshCount < 3) throw new Error("deck refresh failed");
      mocks.deck.slides = partialSlides;
      return mocks.deck;
    });
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <div>Decks home</div> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureCode,
      ).toBe("outcome_unresolved"),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const serializedRecovery = window.localStorage.getItem(recoveryKey);
    expect(serializedRecovery).not.toBeNull();
    expect(JSON.parse(serializedRecovery ?? "{}")).toMatchObject({
      kind: "generation_failure",
      attemptId: "attempt-1",
      failureCode: "outcome_unresolved",
      failureSlidesFingerprint:
        partialGenerationFailureSlidesFingerprint(partialSlides),
    });

    await act(async () => {
      void router?.navigate("/home");
    });
    await waitFor(() => expect(router?.state.location.pathname).toBe("/home"));
    mocks.deck.generationContext = { ...persistedGenerationContext };
    mocks.deck.slides = partialSlides;

    await act(async () => {
      void router?.navigate("/deck/deck-1");
    });
    await waitFor(() => expect(screen.getByText(originalPrompt)).toBeTruthy());
    expect(
      (mocks.deck.generationContext as Record<string, unknown>)
        .generationFailureAttemptId,
    ).toBe("attempt-1");
    expect(
      screen.getByText("deckEditor.generationOutcomeUnresolvedWithSlides"),
    ).toBeTruthy();
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureSlidesFingerprint:
        partialGenerationFailureSlidesFingerprint(partialSlides),
    });
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
  });

  it.each([
    ["running", "deckEditor.generationStillRunning"],
    ["unreadable", "deckEditor.generationOutcomeUnresolved"],
  ] as const)(
    "refuses a retry while the previous run is %s on the server",
    async (previousRun, message) => {
      const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
      window.localStorage.setItem(
        recoveryKey,
        JSON.stringify({
          kind: "generation_failure",
          attemptId: "attempt-1",
          failureCode: "no_output",
        }),
      );
      Object.assign(mocks.deck.generationContext, {
        generationAttemptId: "attempt-1",
        generationStartedAt: Date.now(),
        originalPrompt: "Original brief",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      });
      mocks.startedTabId = "previous-run-tab";
      mocks.guidedQuestionRefetchPending
        .mockReset()
        .mockResolvedValue({ status: "none" });
      mocks.readPreviousGenerationRun.mockResolvedValue(previousRun);
      router = createMemoryRouter(
        [{ path: "/deck/:id", element: <DeckEditor /> }],
        { initialEntries: ["/deck/deck-1"] },
      );

      render(<RouterProvider router={router} />);

      await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
      await act(async () => {
        screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
      });

      await waitFor(() =>
        expect(mocks.readPreviousGenerationRun).toHaveBeenCalledWith(
          "previous-run-tab",
        ),
      );
      const shown = previousRun === "running" ? mocks.toast : mocks.toastError;
      await waitFor(() => expect(shown).toHaveBeenCalledWith(message));
      expect(mocks.submitAndConfirm).not.toHaveBeenCalled();
      expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1);
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
      });
      expect(router.state.location.search).toBe("");
    },
  );

  it("retries once the server reports the previous run settled", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "no_output",
      }),
    );
    Object.assign(mocks.deck.generationContext, {
      generationAttemptId: "attempt-1",
      generationStartedAt: Date.now(),
      originalPrompt: "Original brief",
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    mocks.startedTabId = "previous-run-tab";
    mocks.guidedQuestionRefetchPending
      .mockReset()
      .mockResolvedValue({ status: "none" });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    await waitFor(() =>
      expect(mocks.submitAndConfirm).toHaveBeenCalledTimes(1),
    );
    expect(mocks.readPreviousGenerationRun).toHaveBeenCalledWith(
      "previous-run-tab",
    );
  });

  it("rechecks guided questions after saving the retry context", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "no_output",
      }),
    );
    Object.assign(mocks.deck.generationContext, {
      generationAttemptId: "attempt-1",
      generationStartedAt: Date.now(),
      originalPrompt: "Original brief",
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    let resolveRetryFlush!: () => void;
    const retryFlush = new Promise<void>((resolve) => {
      resolveRetryFlush = resolve;
    });
    mocks.flushDeckSave
      .mockResolvedValueOnce(undefined)
      .mockReturnValueOnce(retryFlush)
      .mockResolvedValueOnce(undefined);
    mocks.guidedQuestionRefetchPending
      .mockReset()
      .mockResolvedValueOnce({ status: "none" })
      .mockResolvedValueOnce({ status: "pending" });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });
    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(2));
    expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(1);

    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    await act(async () => {
      resolveRetryFlush();
      await retryFlush;
    });

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(3));
    expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(2);
    expect(mocks.submitAndConfirm).not.toHaveBeenCalled();
    expect(mocks.deck.generationContext).toMatchObject({
      generationAttemptId: "attempt-1",
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    expect(router.state.location.search).toBe("");
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.reportWriteFailure).not.toHaveBeenCalled();
  });

  it("rechecks guided questions that arrive while generation refresh is pending", async () => {
    let resolveRefresh!: (deck: typeof mocks.deck) => void;
    const refreshPromise = new Promise<typeof mocks.deck>((resolve) => {
      resolveRefresh = resolve;
    });
    mocks.refreshOpenDeck.mockImplementation(() => refreshPromise);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.refreshOpenDeck).toHaveBeenCalledWith("deck-1"),
    );
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    act(publishAgentGeneratingChange);
    await act(async () => {
      resolveRefresh(mocks.deck);
      await refreshPromise;
    });

    await waitFor(() =>
      expect(screen.getByTestId("question-flow")).toBeTruthy(),
    );

    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_failed",
      expect.anything(),
    );
    expect(
      window.localStorage.getItem(
        "slides:empty-generation-retry-recovery:deck-1",
      ),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "deckEditor.tryAgain" }),
    ).toBeNull();
  });

  it("rechecks deck output after the guided-question refetch", async () => {
    const emptySnapshot = { ...mocks.deck, slides: [] };
    const generatedSnapshot = {
      ...mocks.deck,
      slides: [{ id: "slide-created-during-question-check" }],
    };
    let questionCheckFinished = false;
    mocks.refreshOpenDeck.mockImplementation(async () =>
      questionCheckFinished ? generatedSnapshot : emptySnapshot,
    );
    let resolveQuestionCheck!: (result: unknown) => void;
    const questionCheckPromise = new Promise<unknown>((resolve) => {
      resolveQuestionCheck = resolve;
    });
    mocks.guidedQuestionRefetchPending.mockImplementationOnce(
      () => questionCheckPromise,
    );
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(1),
    );
    await act(async () => {
      questionCheckFinished = true;
      resolveQuestionCheck({ status: "none" });
      await questionCheckPromise;
    });

    await waitFor(() =>
      expect(mocks.refreshOpenDeck.mock.calls.length).toBeGreaterThanOrEqual(2),
    );
    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_failed",
      expect.anything(),
    );
  });

  it("pauses an errored question check when generation resumes while it is pending", async () => {
    let resolveQuestionCheck!: (result: unknown) => void;
    const questionCheckPromise = new Promise<unknown>((resolve) => {
      resolveQuestionCheck = resolve;
    });
    mocks.guidedQuestionRefetchPending.mockImplementationOnce(
      () => questionCheckPromise,
    );
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(1),
    );
    act(() => {
      mocks.attemptGenerating = true;
      publishAgentGeneratingChange();
    });
    await act(async () => {
      resolveQuestionCheck({
        status: "error",
        error: new Error("question check failed"),
      });
      await questionCheckPromise;
    });

    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_outcome_unresolved",
      expect.anything(),
    );
    expect(mocks.flushDeckSave).not.toHaveBeenCalled();
    expect(mocks.clearStartedGenerationAttempt).not.toHaveBeenCalled();
  });

  it("keeps the attempt active when generation resumes during failure persistence", async () => {
    let resolveFailureSave!: () => void;
    const failureSave = new Promise<void>((resolve) => {
      resolveFailureSave = resolve;
    });
    mocks.guidedQuestionRefetchPending.mockResolvedValueOnce({
      status: "error",
      error: new Error("question check failed"),
    });
    mocks.flushDeckSave.mockImplementationOnce(() => failureSave);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(1));
    act(() => {
      mocks.attemptGenerating = true;
      publishAgentGeneratingChange();
    });
    await act(async () => {
      resolveFailureSave();
      await failureSave;
    });

    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
    });
    expect(mocks.clearStartedGenerationAttempt).not.toHaveBeenCalled();
  });

  it("rechecks guided questions after the final deck refresh", async () => {
    let resolveOutcomeRefresh!: (deck: typeof mocks.deck) => void;
    const outcomeRefreshPromise = new Promise<typeof mocks.deck>((resolve) => {
      resolveOutcomeRefresh = resolve;
    });
    let outcomeRefreshStarted = false;
    mocks.refreshOpenDeck.mockImplementation(() => {
      if (mocks.guidedQuestionRefetchPending.mock.calls.length > 0) {
        outcomeRefreshStarted = true;
        return outcomeRefreshPromise;
      }
      return Promise.resolve(mocks.deck);
    });
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() => expect(outcomeRefreshStarted).toBe(true));
    expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(1);
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    await act(async () => {
      resolveOutcomeRefresh(mocks.deck);
      await outcomeRefreshPromise;
    });

    await waitFor(() =>
      expect(mocks.guidedQuestionRefetchPending).toHaveBeenCalledTimes(2),
    );
    expect(mocks.deck.generationContext).not.toHaveProperty(
      "generationFailureCode",
    );
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_failed",
      expect.anything(),
    );
    expect(
      window.localStorage.getItem(
        "slides:empty-generation-retry-recovery:deck-1",
      ),
    ).toBeNull();
  });

  it("routes a reopened deck answer to its original chat thread", async () => {
    window.sessionStorage.setItem(
      "slides:new-deck-generation-active:deck-1",
      JSON.stringify({
        submitMessageId: "submit-restored-question",
        tabId: "generation-chat-tab",
        conversationThreadId: "generation-thread",
      }),
    );
    mocks.guidedQuestionQuestions = [
      { id: "q1", question: "What should the deck focus on?" },
    ];
    mocks.guidedQuestionPayload = { threadId: "generation-thread" };
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    const options = mocks.guidedQuestionFlowOptions.at(-1) as {
      onSubmitMessage: (input: {
        message: string;
        context: string;
      }) => Promise<{ delivered: boolean }>;
    };
    await act(async () => {
      await options.onSubmitMessage({
        message: "Here are my answers.",
        context: "Audience: executives",
      });
    });

    expect(mocks.sendToAgentChatAndConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Here are my answers.",
        context: "Audience: executives",
        submit: true,
        chatTarget: "local",
        targetTabId: "generation-chat-tab",
      }),
      expect.objectContaining({ submitMessageId: expect.any(String) }),
    );
  });

  it("emits one content-free output view after the deck has slides", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "private slide text" }];
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        "output_viewed",
        expect.objectContaining({
          app_name: "slides",
          template_name: "slides",
          output_id: "deck-1",
          output_type: "deck",
          slide_count: 1,
          source: "deck_editor",
          generation_attempt_id: "attempt-1",
        }),
      ),
    );
    const outputViewedEvent = vi
      .mocked(trackEvent)
      .mock.calls.find(([name]) => name === "output_viewed");
    expect(JSON.stringify(outputViewedEvent)).not.toContain(
      "private slide text",
    );

    act(() => publishAgentGeneratingChange());
    expect(
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([name]) => name === "output_viewed"),
    ).toHaveLength(1);
  });

  it("emits one output view per deck even when a deck is revisited", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    const outputViews = () =>
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([name]) => name === "output_viewed");
    await waitFor(() => expect(outputViews()).toHaveLength(1));

    await act(async () => router?.navigate("/deck/deck-2"));
    await waitFor(() => expect(outputViews()).toHaveLength(2));

    await act(async () => router?.navigate("/deck/deck-1"));
    expect(outputViews()).toHaveLength(2);
  });

  it("does not emit a second output view when the editor remounts in the tab", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/other", element: <div>Other</div> },
      ],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    const outputViews = () =>
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([name]) => name === "output_viewed");
    await waitFor(() => expect(outputViews()).toHaveLength(1));

    await act(async () => router?.navigate("/other"));
    await act(async () => router?.navigate("/deck/deck-1"));
    expect(outputViews()).toHaveLength(1);
  });

  it("emits a new output view for the same deck in a new analytics session", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/other", element: <div>Other</div> },
      ],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    const outputViews = () =>
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([name]) => name === "output_viewed");
    await waitFor(() => expect(outputViews()).toHaveLength(1));

    mocks.analyticsSessionId = "session-2";
    await act(async () => router?.navigate("/other"));
    await act(async () => router?.navigate("/deck/deck-1"));

    await waitFor(() => expect(outputViews()).toHaveLength(2));
  });

  it("deduplicates deck views across tabs in the same analytics session", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    window.localStorage.setItem(
      "slides:output-viewed",
      JSON.stringify({ sessionId: "session-1", deckIds: ["deck-1"] }),
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(lockRequest).toHaveBeenCalledOnce());
    expect(
      vi
        .mocked(trackEvent)
        .mock.calls.filter(([name]) => name === "output_viewed"),
    ).toHaveLength(0);
  });

  it("serializes simultaneous deck views and bounds the shared marker", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    window.localStorage.setItem(
      'slides:output-viewed:["previous-session","old-deck"]',
      "1",
    );
    router = createMemoryRouter(
      [
        {
          path: "/deck/:id",
          element: (
            <>
              <DeckEditor />
              <DeckEditor />
            </>
          ),
        },
      ],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(lockRequest).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        vi
          .mocked(trackEvent)
          .mock.calls.filter(([name]) => name === "output_viewed"),
      ).toHaveLength(1),
    );
    expect(window.localStorage.getItem("slides:output-viewed")).toBe(
      JSON.stringify({ sessionId: "session-1", deckIds: ["deck-1"] }),
    );
    expect(
      window.localStorage.getItem(
        'slides:output-viewed:["previous-session","old-deck"]',
      ),
    ).toBeNull();
    expect(window.localStorage.getItem("slides:output-viewed-cleanup-v1")).toBe(
      "1",
    );
  });

  it("does not emit when shared storage cannot persist the cross-tab claim", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "slide" }];
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("storage unavailable");
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => expect(lockRequest).toHaveBeenCalledOnce());
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("clears generation state when the target tab finishes while another chat stays busy", async () => {
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    expect(screen.getByTestId("generating-preview")).toBeTruthy();
    expect(router.state.location.search).toContain("generating=1");

    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });

    mocks.attemptGenerating = false;
    publishAgentGeneratingChange();

    await waitFor(() => {
      const params = new URLSearchParams(router?.state.location.search);
      expect(params.has("generating")).toBe(false);
      expect(params.has("generation_attempt_id")).toBe(false);
      expect(mocks.broadGenerating).toBe(true);
      // The run ended without a slide: a failure with Try again, not an idle
      // empty canvas that reads as still working.
      expect(screen.getByRole("alert").querySelector("button")).toBeTruthy();
      expect(screen.queryByTestId("generating-preview")).toBeNull();
    });
  });

  it("shows recovery guidance without claiming an unresolved run failed", async () => {
    mocks.refreshOpenDeck.mockResolvedValue(null);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });

    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        "generation_outcome_unresolved",
        expect.objectContaining({
          generation_attempt_id: "attempt-1",
          outcome: "unresolved",
          reason: "deck_not_visible_after_refresh",
        }),
      ),
    );
    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
      }),
    );
    await waitFor(() =>
      expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1"),
    );
    expect(
      screen.getByText("deckEditor.generationOutcomeUnresolved"),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeTruthy();
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );

    cleanup();
    router?.dispose();
    router = undefined;
    mocks.broadGenerating = false;
    mocks.deck.generationContext = structuredClone(
      mocks.deck.generationContext,
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    expect(
      screen.getByText("deckEditor.generationOutcomeUnresolved"),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeTruthy();
  });

  it("does not fingerprint the initial snapshot when the outcome refresh fails", async () => {
    const originalPrompt = "Create a deck about customer onboarding.";
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    const initialRefreshSnapshot = {
      ...mocks.deck,
      slides: [{ id: "slide-1", content: "Older slide" }],
    };
    mocks.refreshOpenDeck
      .mockResolvedValueOnce(mocks.deck)
      .mockResolvedValueOnce(initialRefreshSnapshot)
      .mockRejectedValueOnce(new Error("outcome refresh failed"))
      .mockRejectedValue(new Error("later refresh unavailable"));
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("save failed"));
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
        generationFailureSlidesFingerprint: null,
        originalPrompt,
      }),
    );
    expect(mocks.refreshOpenDeck.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(
      JSON.parse(
        window.localStorage.getItem(
          "slides:empty-generation-retry-recovery:deck-1",
        )!,
      ),
    ).toMatchObject({
      failureCode: "outcome_unresolved",
      failureSlidesFingerprint: null,
    });
  });

  it("retries an unknown snapshot refresh so the saved-prompt retry can proceed", async () => {
    vi.useFakeTimers();
    const staleSlides = [{ id: "pre-refresh-slide", content: "Old snapshot" }];
    const refreshedSlides: Parameters<
      typeof partialGenerationFailureSlidesFingerprint
    >[0] = [];
    mocks.broadGenerating = false;
    mocks.deck.generationContext = {
      ...mocks.deck.generationContext,
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      generationFailureSlidesFingerprint: null,
    } as typeof mocks.deck.generationContext;
    const staleLatestDeck = { ...mocks.deck, slides: staleSlides };
    mocks.getDeckLatest.mockReturnValue(staleLatestDeck);
    mocks.refreshOpenDeck
      .mockRejectedValueOnce(new Error("transient refresh failure"))
      .mockResolvedValueOnce({ ...mocks.deck, slides: refreshedSlides });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    const retryButton = screen.getByRole("button", {
      name: "deckEditor.checkedDeckTryAgain",
    }) as HTMLButtonElement;
    expect(retryButton.disabled).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureSlidesFingerprint:
        partialGenerationFailureSlidesFingerprint(refreshedSlides),
    });
    expect(mocks.deck.generationContext).not.toMatchObject({
      generationFailureSlidesFingerprint:
        partialGenerationFailureSlidesFingerprint(staleSlides),
    });
    expect(mocks.refreshOpenDeck).toHaveBeenCalledTimes(2);
    expect(retryButton.disabled).toBe(false);
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
  });

  it("keeps the refreshed snapshot in recovery storage when saving it fails", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const refreshedFingerprint = partialGenerationFailureSlidesFingerprint([]);
    mocks.broadGenerating = false;
    mocks.deck.generationContext = {
      ...mocks.deck.generationContext,
      originalPrompt,
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      generationFailureSlidesFingerprint: null,
    } as typeof mocks.deck.generationContext;
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
        failureSlidesFingerprint: null,
        originalPrompt,
      }),
    );
    mocks.refreshOpenDeck.mockResolvedValue(mocks.deck);
    mocks.flushDeckSave.mockRejectedValue(new Error("save failed"));
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureSlidesFingerprint,
      ).toBe(refreshedFingerprint),
    );
    await waitFor(() =>
      expect(
        JSON.parse(window.localStorage.getItem(recoveryKey) ?? "{}"),
      ).toMatchObject({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
        failureSlidesFingerprint: refreshedFingerprint,
        originalPrompt,
      }),
    );
    expect(mocks.toastError).toHaveBeenCalledWith("settings.saveFailed");
  });

  it("clears an old unknown recovery record after a refreshed snapshot saves", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    mocks.broadGenerating = false;
    mocks.deck.generationContext = {
      ...mocks.deck.generationContext,
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      generationFailureSlidesFingerprint: null,
    } as typeof mocks.deck.generationContext;
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
        failureSlidesFingerprint: null,
      }),
    );
    vi.spyOn(localStorageStub, "setItem").mockImplementation((key, value) => {
      const recovery = JSON.parse(String(value)) as {
        kind?: string;
        failureSlidesFingerprint?: string | null;
      };
      if (
        recovery.kind === "generation_failure" &&
        recovery.failureSlidesFingerprint !== null
      ) {
        throw new Error("Storage is unavailable");
      }
      localStorageState.set(key, String(value));
    });
    mocks.refreshOpenDeck.mockResolvedValue(mocks.deck);
    mocks.flushDeckSave
      .mockRejectedValueOnce(new Error("stale recovery save failed"))
      .mockResolvedValueOnce(undefined);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureSlidesFingerprint,
      ).toBe(partialGenerationFailureSlidesFingerprint([])),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
    expect(mocks.flushDeckSave).toHaveBeenCalledTimes(2);
  });

  it("keeps checking an unknown snapshot while visible and pauses when hidden", async () => {
    vi.useFakeTimers();
    const setVisibilityState = overrideVisibilityState("hidden");
    mocks.broadGenerating = false;
    mocks.deck.generationContext = {
      ...mocks.deck.generationContext,
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      generationFailureSlidesFingerprint: null,
    } as typeof mocks.deck.generationContext;
    mocks.refreshOpenDeck.mockRejectedValue(new Error("refresh unavailable"));
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.refreshOpenDeck).not.toHaveBeenCalled();

    const refreshCountBeforeVisible = mocks.refreshOpenDeck.mock.calls.length;
    setVisibilityState("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(mocks.refreshOpenDeck.mock.calls.length).toBeGreaterThan(
      refreshCountBeforeVisible,
    );
    const refreshCountAfterVisibility = mocks.refreshOpenDeck.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });

    const refreshCountBeforeHidden = mocks.refreshOpenDeck.mock.calls.length;
    expect(refreshCountBeforeHidden).toBeGreaterThanOrEqual(
      refreshCountAfterVisibility + 2,
    );
    setVisibilityState("hidden");
    void act(() => document.dispatchEvent(new Event("visibilitychange")));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(mocks.refreshOpenDeck.mock.calls.length).toBeLessThanOrEqual(
      refreshCountBeforeHidden + 1,
    );

    const refreshCountBeforeVisibleResume =
      mocks.refreshOpenDeck.mock.calls.length;
    setVisibilityState("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(mocks.refreshOpenDeck.mock.calls.length).toBeGreaterThan(
      refreshCountBeforeVisibleResume,
    );
    expect(
      (mocks.deck.generationContext as Record<string, unknown>)
        .generationFailureSlidesFingerprint,
    ).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.checkedDeckTryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("shows the saved prompt when a refresh fails after output arrives", async () => {
    const originalPrompt = "Create a deck about customer onboarding.";
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    let rejectRefresh!: (error: Error) => void;
    const refreshPromise = new Promise<null>((_resolve, reject) => {
      rejectRefresh = reject;
    });
    mocks.refreshOpenDeck.mockImplementation(() => refreshPromise);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.refreshOpenDeck).toHaveBeenCalledWith("deck-1"),
    );
    mocks.deck.slides = [{ id: "slide-1", content: "Generated output" }];
    act(publishAgentGeneratingChange);
    await act(async () => {
      rejectRefresh(new Error("refresh failed"));
      await refreshPromise.catch(() => undefined);
    });

    expect(trackEvent).toHaveBeenCalledWith(
      "generation_outcome_unresolved",
      expect.objectContaining({
        generation_attempt_id: "attempt-1",
        outcome: "unresolved",
        reason: "deck_refresh_failed",
      }),
    );
    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        originalPrompt,
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
      }),
    );
    expect(
      screen.getByText("deckEditor.generationOutcomeUnresolvedWithSlides"),
    ).toBeTruthy();
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
    expect(
      window.localStorage.getItem(
        "slides:empty-generation-retry-recovery:deck-1",
      ),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeNull();
  });

  it("restores a pending guided question and opens its owning chat on a plain deck route", async () => {
    const submitMessageId = "submit-pending-question";
    const tabId = "pending-question-tab";
    const threadId = "pending-question-thread";
    window.sessionStorage.setItem(
      `slides:new-deck-generation-active:deck-1`,
      JSON.stringify({
        submitMessageId,
        tabId,
        conversationThreadId: threadId,
      }),
    );
    mocks.guidedQuestions = [
      {
        id: "deck-style",
        type: "freeform",
        question: "What style should the deck use?",
      },
    ];
    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(mocks.guidedFlowOptions?.threadId).toBe(threadId);
      expect(
        dispatchEvent.mock.calls.some(
          ([event]) =>
            event.type === "agent-chat:open-thread" &&
            (event as CustomEvent).detail?.threadId === tabId,
        ),
      ).toBe(true);
      expect(
        dispatchEvent.mock.calls.some(
          ([event]) => event.type === "agent-panel:open",
        ),
      ).toBe(true);
    });
    expect(
      screen.queryByRole("button", { name: "deckEditor.tryAgain" }),
    ).toBeNull();
  });

  it("does not carry the prior tab into a retry or enable its stale failure", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    mocks.targetTabId = "old-tab";
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: "old-tab",
          },
        }),
      );
    });
    await waitFor(() =>
      expect(mocks.scopedCalls).toContainEqual({
        attemptId: "attempt-1",
        tabId: "old-tab",
      }),
    );

    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-2",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.scopedCalls).toContainEqual({
        attemptId: "attempt-2",
        tabId: null,
      }),
    );
    expect(mocks.scopedCalls).not.toContainEqual({
      attemptId: "attempt-2",
      tabId: "old-tab",
    });
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("clears an unknown unresolved marker from an older generation attempt", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "Completed slide" }];
    mocks.deck.generationContext = {
      generationAttemptId: "attempt-2",
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt: "Make a new deck",
      generationFailureCode: "outcome_unresolved",
      generationFailureAttemptId: "attempt-1",
      generationFailureSlidesFingerprint: null,
    } as typeof mocks.deck.generationContext;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationFailureCode: null,
        generationFailureAttemptId: null,
        generationFailureSlidesFingerprint: null,
      }),
    );
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
  });

  it("recovers a rejected retry after its rollback save fails and the editor reloads", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    mocks.flushDeckSave
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("rollback save failed"))
      .mockResolvedValueOnce(undefined);
    mocks.submitAndConfirm.mockResolvedValueOnce({
      tabId: "retry-tab",
      delivered: false,
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1?source=history"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).not.toBeNull(),
    );
    const recovery = JSON.parse(
      window.localStorage.getItem(recoveryKey) ?? "{}",
    ) as {
      kind: string;
      retryAttemptId: string;
      restoreAttemptId: string;
      ownerTabId: string;
      restoreSearchParams: string;
    };
    expect(recovery.kind).toBe("retry_rollback");
    expect(recovery.restoreAttemptId).toBe("attempt-1");
    expect(recovery.ownerTabId).toEqual(expect.any(String));
    expect(recovery.restoreSearchParams).toBe("source=history");

    cleanup();
    router?.dispose();
    router = undefined;
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: recovery.retryAttemptId,
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          `/deck/deck-1?source=history&generating=1&generation_attempt_id=${recovery.retryAttemptId}&generationSubmitId=submit-1`,
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext.generationAttemptId).toBe(
        "attempt-1",
      ),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
    expect(router.state.location.search).toBe("?source=history");
    expect(mocks.flushDeckSave).toHaveBeenCalledTimes(3);
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("recovers legacy retry journals and keeps unrelated query parameters", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-2",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    window.localStorage.setItem(
      recoveryKey,
      JSON.stringify({
        retryAttemptId: "attempt-2",
        restoreAttemptId: "attempt-1",
      }),
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?source=history&generating=1&generation_attempt_id=attempt-2&generationSubmitId=legacy-submit",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext.generationAttemptId).toBe(
        "attempt-1",
      ),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
    expect(router.state.location.search).toBe("?source=history");
  });

  it("keeps a newer retry journal when an older editor tab has stale context", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const serializedRecovery = JSON.stringify({
      kind: "retry_rollback",
      retryAttemptId: "attempt-2",
      restoreAttemptId: "attempt-1",
    });
    window.localStorage.setItem(recoveryKey, serializedRecovery);
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1?source=history"] },
    );

    render(<RouterProvider router={router} />);

    expect(window.localStorage.getItem(recoveryKey)).toBe(serializedRecovery);
  });

  it("limits retry rollback recovery to the submitting tab", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const ownerKey = "slides:empty-generation-retry-owner:deck-1";
    const serializedRecovery = JSON.stringify({
      kind: "retry_rollback",
      retryAttemptId: "attempt-2",
      restoreAttemptId: "attempt-1",
      ownerTabId: "retry-owner-tab",
      restoreSearchParams: "source=history",
    });
    window.localStorage.setItem(recoveryKey, serializedRecovery);
    window.sessionStorage.setItem(ownerKey, "other-editor-tab");
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-2",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1?source=history"] },
    );

    render(<RouterProvider router={router} />);

    expect(mocks.deck.generationContext.generationAttemptId).toBe("attempt-2");
    expect(window.localStorage.getItem(recoveryKey)).toBe(serializedRecovery);

    cleanup();
    router?.dispose();
    router = undefined;
    window.sessionStorage.setItem(ownerKey, "retry-owner-tab");
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1?source=history"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext.generationAttemptId).toBe(
        "attempt-1",
      ),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
  });

  it("persists the retry tab mapping before a synchronous submit-target event", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    mocks.submitAndConfirm.mockImplementationOnce(
      async (_message, _context, options) => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatSubmitTarget", {
            detail: {
              submitMessageId: options?.submitMessageId,
              tabId: "retry-tab",
            },
          }),
        );
        return { tabId: "retry-tab", delivered: true };
      },
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    const submitMessageId = new URLSearchParams(
      router.state.location.search,
    ).get("generationSubmitId");
    expect(submitMessageId).toBeTruthy();
    expect(
      window.sessionStorage.getItem(
        `slides:new-deck-generation:deck-1:${submitMessageId}`,
      ),
    ).toBe("retry-tab");
  });

  it("shows feedback when retry delivery is rejected", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    mocks.submitAndConfirm.mockResolvedValueOnce({
      tabId: "retry-tab",
      delivered: false,
    });
    const toastError = vi.spyOn(toast, "error");
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(toastError).toHaveBeenCalledWith("home.generationStartFailed");
    expect(mocks.deck.generationContext).toMatchObject({
      generationAttemptId: "attempt-1",
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
  });

  it("recovers an accepted retry after its failure-marker save fails and reloads", async () => {
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    mocks.flushDeckSave
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("accepted retry save failed"))
      .mockResolvedValueOnce(undefined);
    let recoveryAtSubmit: unknown;
    let recoveryAtConfirmation: unknown;
    mocks.submitAndConfirm.mockImplementation(
      async (_message, _context, options) => {
        recoveryAtSubmit = JSON.parse(
          window.localStorage.getItem(
            "slides:empty-generation-retry-recovery:deck-1",
          ) ?? "null",
        );
        window.dispatchEvent(
          new CustomEvent(AGENT_CHAT_SUBMIT_RESULT_EVENT, {
            detail: {
              submitMessageId: options?.submitMessageId,
              delivered: true,
            },
          }),
        );
        recoveryAtConfirmation = JSON.parse(
          window.localStorage.getItem(
            "slides:empty-generation-retry-recovery:deck-1",
          ) ?? "null",
        );
        return { tabId: "retry-tab", delivered: true };
      },
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(recoveryAtSubmit).toMatchObject({ kind: "retry_rollback" });
    expect(recoveryAtConfirmation).toMatchObject({ kind: "retry_accepted" });
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const acceptedRecovery = JSON.parse(
      window.localStorage.getItem(recoveryKey) ?? "{}",
    ) as { kind: string; retryAttemptId: string };
    expect(acceptedRecovery.kind).toBe("retry_accepted");

    cleanup();
    router?.dispose();
    router = undefined;
    Object.assign(mocks.deck, {
      generationContext: {
        generationAttemptId: acceptedRecovery.retryAttemptId,
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      },
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      }),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
    expect(mocks.flushDeckSave).toHaveBeenCalledTimes(3);
  });

  it("shows an idle structural preview while a deck has no slides", () => {
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    expect(
      screen.getByTestId("generating-preview").getAttribute("data-busy"),
    ).toBe("false");
  });

  it("offers a retry after a submit-only generation route fails to start", async () => {
    vi.useFakeTimers();
    mocks.broadGenerating = false;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: ["/deck/deck-1?generationSubmitId=submit-1"],
      },
    );

    render(<RouterProvider router={router} />);
    expect(
      screen.getByTestId("generating-preview").getAttribute("data-busy"),
    ).toBe("true");
    void act(() => vi.runOnlyPendingTimers());

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.tryAgain" }),
    ).toBeTruthy();
    expect(screen.queryByTestId("generating-preview")).toBeNull();
  });

  it("explains when an agent run failed before creating slides", () => {
    Object.assign(mocks.deck.generationContext, {
      generationFailureCode: "agent_error",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    expect(screen.getByText("deckEditor.agentRunFailed")).toBeTruthy();
    expect(screen.queryByText("deckEditor.deckHasNoSlides")).toBeNull();
  });

  it("keeps an uncertain write outcome distinct and asks before retrying", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.attemptRunError = true;
    mocks.attemptRunErrorCode = "write_tool_outcome_unknown";
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureCode,
      ).toBe("outcome_unresolved"),
    );
    expect(mocks.deck.generationContext.originalPrompt).toBe(originalPrompt);
    expect(
      screen.getByText("deckEditor.generationOutcomeUnresolved"),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "deckEditor.checkedDeckTryAgain",
      }),
    ).toBeTruthy();
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(screen.queryByText("deckEditor.agentRunFailed")).toBeNull();
  });

  it("saves the original prompt when the editor closes during failure settlement", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    let resolveRefresh!: (deck: typeof mocks.deck) => void;
    const refreshPromise = new Promise<typeof mocks.deck>((resolve) => {
      resolveRefresh = resolve;
    });
    mocks.refreshOpenDeck.mockImplementation(() => refreshPromise);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.attemptRunError = true;
    mocks.attemptRunErrorCode = "write_tool_outcome_unknown";
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/next", element: <div /> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.refreshOpenDeck).toHaveBeenCalledWith("deck-1"),
    );
    await act(async () => router?.navigate("/next"));
    expect(router?.state.location.pathname).toBe("/next");

    await act(async () => {
      resolveRefresh(mocks.deck);
      await refreshPromise;
      await lockTail;
    });

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "outcome_unresolved",
        originalPrompt,
      }),
    );
    expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1");
    expect(trackEvent).not.toHaveBeenCalledWith(
      "generation_outcome_unresolved",
      expect.objectContaining({ reason: "route_exit" }),
    );

    cleanup();
    router?.dispose();
    mocks.broadGenerating = false;
    mocks.attemptObservedRun = false;
    mocks.attemptRunError = false;
    mocks.refreshOpenDeck.mockReset().mockResolvedValue(mocks.deck);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );
    render(<RouterProvider router={router} />);

    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.checkedDeckTryAgain" }),
    ).toBeTruthy();
  });

  it("shows the saved request after a partial deck fails without offering a retry", async () => {
    const originalPrompt = "Make a deck about sustainable product design.";
    mocks.deck.slides = [{ id: "slide-1", content: "<p>First slide</p>" }];
    mocks.deck.generationContext.originalPrompt = originalPrompt;
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.attemptRunError = true;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureCode,
      ).toBe("agent_error"),
    );
    await waitFor(() =>
      expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1"),
    );
    expect(
      typeof (mocks.deck.generationContext as Record<string, unknown>)
        .generationFailureSlidesFingerprint,
    ).toBe("string");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("deckEditor.partialGenerationFailed")).toBeTruthy();
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(screen.getByTestId("slide-editor")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "deckEditor.tryAgain" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: "deckEditor.checkedDeckTryAgain",
      }),
    ).toBeNull();
    expect(mocks.submitAndConfirm).not.toHaveBeenCalled();

    mocks.deck.slides = [
      { id: "slide-1", content: "<p>Repaired first slide</p>" },
    ];
    act(publishAgentGeneratingChange);
    await waitFor(() =>
      expect(
        screen.queryByText("deckEditor.partialGenerationFailed"),
      ).toBeNull(),
    );
    await waitFor(() =>
      expect(
        (mocks.deck.generationContext as Record<string, unknown>)
          .generationFailureCode,
      ).toBeNull(),
    );
  });

  it("retries an empty failed deck with the saved original request", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    Object.assign(mocks.deck.generationContext, {
      originalPrompt,
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(mocks.submitAndConfirm).toHaveBeenCalledWith(
      originalPrompt,
      expect.stringContaining("Continue the original deck generation"),
      expect.objectContaining({ generationOutputId: "deck-1" }),
    );
  });

  it("allows another retry when an accepted retry never starts", async () => {
    vi.useFakeTimers();
    const originalPrompt = "Create a deck about coastal restoration.";
    Object.assign(mocks.deck.generationContext, {
      originalPrompt,
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });
    expect(
      (mocks.deck.generationContext as Record<string, unknown>)
        .generationFailureAttemptId,
    ).toBe("attempt-1");
    act(publishAgentGeneratingChange);
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(NEW_DECK_GENERATION_START_TIMEOUT_MS);
    });

    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureCode: "start_timeout",
      generationFailureAttemptId:
        mocks.deck.generationContext.generationAttemptId,
    });
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);

    const firstRetryAttemptId =
      mocks.deck.generationContext.generationAttemptId;
    expect(firstRetryAttemptId).not.toBe("attempt-1");

    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(mocks.submitAndConfirm).toHaveBeenCalledTimes(2);
    expect(mocks.submitAndConfirm).toHaveBeenNthCalledWith(
      2,
      originalPrompt,
      expect.stringContaining("Continue the original deck generation"),
      expect.objectContaining({
        generationOutputId: "deck-1",
        submissionExpiresAt:
          (mocks.deck.generationContext.generationStartedAt as number) +
          NEW_DECK_GENERATION_START_TIMEOUT_MS,
      }),
    );
    expect(mocks.deck.generationContext.generationAttemptId).not.toBe(
      firstRetryAttemptId,
    );
  });

  it("keeps retry protection when accepted-delivery recovery storage fails", async () => {
    vi.useFakeTimers();
    vi.spyOn(localStorageStub, "setItem").mockImplementation((key, value) => {
      const recovery = JSON.parse(String(value)) as { kind?: string };
      if (recovery.kind === "retry_accepted") {
        throw new Error("Storage is full");
      }
      localStorageState.set(key, String(value));
    });
    const originalPrompt = "Create a deck about coastal restoration.";
    Object.assign(mocks.deck.generationContext, {
      originalPrompt,
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(NEW_DECK_GENERATION_START_TIMEOUT_MS);
    });

    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(mocks.deck.generationContext).toMatchObject({
      generationFailureCode: "start_timeout",
      generationFailureAttemptId:
        mocks.deck.generationContext.generationAttemptId,
    });
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("keeps the original request visible and reusable after a retry fails", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    Object.assign(mocks.deck.generationContext, {
      originalPrompt,
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    expect(screen.getByText(originalPrompt)).toBeTruthy();

    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    const retryAttemptId = String(
      mocks.deck.generationContext.generationAttemptId,
    );
    expect(retryAttemptId).not.toBe("attempt-1");
    expect(mocks.submitAndConfirm).toHaveBeenNthCalledWith(
      1,
      originalPrompt,
      expect.stringContaining("Continue the original deck generation"),
      expect.objectContaining({ generationOutputId: "deck-1" }),
    );

    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: retryAttemptId,
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    mocks.attemptRunError = true;
    mocks.attemptRunErrorCode = "provider_http_503";
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: retryAttemptId,
        generationFailureCode: "agent_error",
        originalPrompt,
      }),
    );
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.tryAgain" }),
    ).toBeTruthy();

    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });

    expect(mocks.submitAndConfirm).toHaveBeenNthCalledWith(
      2,
      originalPrompt,
      expect.stringContaining("Continue the original deck generation"),
      expect.objectContaining({ generationOutputId: "deck-1" }),
    );
  });

  it("settles a retry error even if the running state never renders", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    Object.assign(mocks.deck.generationContext, {
      originalPrompt,
      generationFailureCode: "no_output",
      generationFailureAttemptId: "attempt-1",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.tryAgain" }).click();
    });
    const retryAttemptId = String(
      mocks.deck.generationContext.generationAttemptId,
    );
    expect(retryAttemptId).not.toBe("attempt-1");

    mocks.attemptGenerating = false;
    mocks.attemptObservedRun = false;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: retryAttemptId,
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptRunError = true;
    mocks.attemptRunErrorCode = "write_tool_outcome_unknown";
    act(() => {
      publishAgentGeneratingChange();
    });

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: retryAttemptId,
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: retryAttemptId,
        originalPrompt,
      }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.checkedDeckTryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("shows and restores the generated request from the missing-deck route", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    mocks.deckMissing = true;
    const recoveryRouter = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <HomeRouteProbe /> },
      ],
      {
        initialEntries: [
          {
            pathname: "/deck/deck-1",
            search: "?generating=1&generation_attempt_id=attempt-1",
            state: { generationOriginalPrompt: originalPrompt },
          },
        ],
      },
    );

    router = recoveryRouter;
    render(<RouterProvider router={recoveryRouter} />);

    expect(await screen.findByText("deckEditor.originalPrompt")).toBeTruthy();
    expect(screen.getByText(originalPrompt)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "deckEditor.backToHome" }),
    ).toBeTruthy();
    expect(
      recoveryRouter.state.location.pathname +
        recoveryRouter.state.location.search,
    ).not.toContain(originalPrompt);

    await act(async () => {
      screen.getByRole("button", { name: "deckEditor.backToHome" }).click();
    });

    await waitFor(() =>
      expect(recoveryRouter.state.location.pathname).toBe("/home"),
    );
    expect(
      JSON.parse(screen.getByTestId("home-route-state").textContent!),
    ).toEqual({ retryPrompt: originalPrompt });
    expect(
      recoveryRouter.state.location.pathname +
        recoveryRouter.state.location.search,
    ).not.toContain(originalPrompt);
  });

  it("keeps the blocked home retry prompt when generation route state is gone", async () => {
    const originalPrompt = "Create a deck about coastal restoration.";
    const recoveryRouter = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/home", element: <HomeRouteProbe /> },
      ],
      {
        initialEntries: [
          {
            pathname: "/deck/deck-1",
            search: "?generating=1&generation_attempt_id=attempt-1",
            state: null,
          },
        ],
      },
    );
    router = recoveryRouter;

    render(<RouterProvider router={recoveryRouter} />);
    await act(async () => {
      await recoveryRouter.navigate("/home", {
        state: { retryPrompt: originalPrompt },
      });
    });

    await waitFor(() =>
      expect(recoveryRouter.state.location.pathname).toBe("/home"),
    );
    expect(
      JSON.parse(screen.getByTestId("home-route-state").textContent!),
    ).toEqual({ retryPrompt: originalPrompt });
  });

  it("explains when generation ends without creating slides", () => {
    Object.assign(mocks.deck.generationContext, {
      generationFailureCode: "no_output",
    });
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    expect(screen.getByText("deckEditor.generationFailed")).toBeTruthy();
    expect(screen.queryByText("deckEditor.deckHasNoSlides")).toBeNull();
  });

  it("recovers an empty-deck failure after its terminal save fails and reloads", async () => {
    mocks.flushDeckSave.mockRejectedValueOnce(new Error("failure save failed"));
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    await waitFor(() =>
      expect(
        JSON.parse(window.localStorage.getItem(recoveryKey) ?? "null"),
      ).toMatchObject({
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "no_output",
        failureSlidesFingerprint: expect.any(String),
      }),
    );

    cleanup();
    router?.dispose();
    router = undefined;
    mocks.attemptObservedRun = false;
    mocks.deck.generationContext = {
      generationAttemptId: "attempt-1",
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt: "",
    };
    mocks.flushDeckSave.mockReset().mockResolvedValue(undefined);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "attempt-1",
      }),
    );
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "deckEditor.tryAgain",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it.each([
    {
      name: "generation failure",
      recovery: {
        kind: "generation_failure",
        attemptId: "attempt-1",
        failureCode: "outcome_unresolved",
      },
      generationContext: {
        generationAttemptId: "attempt-1",
        generationFailureCode: "outcome_unresolved",
        generationFailureAttemptId: "attempt-1",
      },
    },
    {
      name: "accepted retry",
      recovery: {
        kind: "retry_accepted",
        retryAttemptId: "retry-attempt-1",
      },
      generationContext: {
        generationAttemptId: "retry-attempt-1",
        generationFailureCode: null,
        generationFailureAttemptId: null,
      },
    },
    {
      name: "accepted retry with same-attempt failure",
      recovery: {
        kind: "retry_accepted",
        retryAttemptId: "retry-attempt-1",
      },
      generationContext: {
        generationAttemptId: "retry-attempt-1",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "retry-attempt-1",
      },
    },
  ])(
    "keeps a matching $name journal when flush fails",
    async ({ recovery, generationContext }) => {
      const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
      const serializedRecovery = JSON.stringify(recovery);
      window.localStorage.setItem(recoveryKey, serializedRecovery);
      mocks.deck.generationContext = {
        generationStartedAt: Date.now(),
        generationMode: undefined,
        originalPrompt: "",
        ...generationContext,
      };
      const saveFailure = new Error("save failed");
      mocks.flushDeckSave.mockRejectedValueOnce(saveFailure);
      router = createMemoryRouter(
        [{ path: "/deck/:id", element: <DeckEditor /> }],
        { initialEntries: ["/deck/deck-1"] },
      );

      render(<RouterProvider router={router} />);

      await waitFor(() =>
        expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1"),
      );
      await waitFor(() =>
        expect(mocks.reportWriteFailure).toHaveBeenCalledWith(saveFailure, {
          label: "settings.saveFailed",
        }),
      );
      expect(window.localStorage.getItem(recoveryKey)).toBe(serializedRecovery);
      expect(mocks.deck.generationContext).toMatchObject(generationContext);
    },
  );

  it("keeps a newer retry journal and its in-memory guard when an older flush settles", async () => {
    const recoveryKey = "slides:empty-generation-retry-recovery:deck-1";
    const recovery = {
      kind: "generation_failure",
      attemptId: "attempt-1",
      failureCode: "outcome_unresolved",
    };
    const serializedRecovery = JSON.stringify(recovery);
    window.localStorage.setItem(recoveryKey, serializedRecovery);
    Object.assign(mocks.deck.generationContext, {
      generationAttemptId: recovery.attemptId,
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt: "",
      generationFailureCode: recovery.failureCode,
      generationFailureAttemptId: recovery.attemptId,
    });
    let resolveFlush!: () => void;
    const flushPromise = new Promise<void>((resolve) => {
      resolveFlush = resolve;
    });
    let resolveRetryFlush!: () => void;
    const retryFlushPromise = new Promise<void>((resolve) => {
      resolveRetryFlush = resolve;
    });
    mocks.flushDeckSave
      .mockReturnValueOnce(flushPromise)
      .mockReturnValueOnce(retryFlushPromise);
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      { initialEntries: ["/deck/deck-1"] },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.flushDeckSave).toHaveBeenCalledWith("deck-1"),
    );
    act(() => {
      screen
        .getByRole("button", { name: "deckEditor.checkedDeckTryAgain" })
        .click();
    });
    await waitFor(() => expect(mocks.flushDeckSave).toHaveBeenCalledTimes(2));
    const retryAttemptId = mocks.deck.generationContext.generationAttemptId;
    expect(retryAttemptId).not.toBe(recovery.attemptId);
    const retryRecovery = JSON.parse(
      window.localStorage.getItem(recoveryKey) ?? "null",
    );
    expect(retryRecovery).toMatchObject({
      kind: "retry_rollback",
      retryAttemptId,
    });

    await act(async () => {
      resolveFlush();
      await flushPromise;
    });

    expect(window.localStorage.getItem(recoveryKey)).toBe(
      JSON.stringify(retryRecovery),
    );
    act(() => {
      mocks.updateDeck("deck-1", {
        generationContext: {
          ...mocks.deck.generationContext,
          originalPrompt: "Refreshed context",
        },
      });
    });
    expect(mocks.deck.generationContext.generationAttemptId).toBe(
      retryAttemptId,
    );
    expect(mocks.toastError).not.toHaveBeenCalledWith("settings.saveFailed");
    expect(mocks.reportWriteFailure).not.toHaveBeenCalledWith(
      expect.anything(),
      { label: "settings.saveFailed" },
    );

    await act(async () => {
      resolveRetryFlush();
      await retryFlushPromise;
    });
    await waitFor(() =>
      expect(window.localStorage.getItem(recoveryKey)).toBeNull(),
    );
  });

  it("restores retry run tracking from the persisted submit-to-tab mapping", async () => {
    const submitMessageId = "retry-submit";
    const tabId = "retry-tab";
    mocks.deck.generationContext = {
      generationAttemptId: "retry-attempt",
      generationStartedAt: Date.now(),
      generationMode: undefined,
      originalPrompt: "",
    };
    mocks.targetTabId = tabId;
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    window.sessionStorage.setItem(
      `slides:new-deck-generation:deck-1:${submitMessageId}`,
      tabId,
    );
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          `/deck/deck-1?generating=1&generation_attempt_id=retry-attempt&generationSubmitId=${submitMessageId}`,
        ],
      },
    );

    render(<RouterProvider router={router} />);
    await waitFor(() =>
      expect(mocks.scopedCalls).toContainEqual({
        attemptId: "retry-attempt",
        tabId,
      }),
    );

    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);

    await waitFor(() =>
      expect(mocks.deck.generationContext).toMatchObject({
        generationAttemptId: "retry-attempt",
        generationFailureCode: "no_output",
        generationFailureAttemptId: "retry-attempt",
      }),
    );
    expect(trackEvent).toHaveBeenCalledWith(
      "generation_failed",
      expect.objectContaining({
        generation_attempt_id: "retry-attempt",
        failure_code: "no_output",
      }),
    );
  });

  it("reports the owner's first view of a ready deck once per attempt", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "<p>Ready</p>" }];
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;

    await settleNewDeckAttempt("attempt-first-view");
    await waitFor(() =>
      expect(relayTrack).toHaveBeenCalledWith("deck_ready_viewed", {
        generation_attempt_id: "attempt-first-view",
        output_id: "deck-1",
        output_type: "deck",
        slide_count: 1,
        view_mode: "live",
        app_name: "slides",
        template_name: "slides",
      }),
    );

    cleanup();
    router?.dispose();
    mocks.refreshOpenDeck.mockClear();
    mocks.attemptGenerating = true;
    await settleNewDeckAttempt("attempt-first-view");

    expect(
      relayTrack.mock.calls.filter(([name]) => name === "deck_ready_viewed"),
    ).toHaveLength(1);
  });

  async function settleNewDeckAttempt(attemptId: string) {
    mocks.deck.generationContext.generationAttemptId = attemptId;
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          `/deck/deck-1?generating=1&generation_attempt_id=${attemptId}`,
        ],
      },
    );
    render(<RouterProvider router={router} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: attemptId,
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
      publishAgentGeneratingChange();
    });
    mocks.attemptGenerating = false;
    act(publishAgentGeneratingChange);
    await waitFor(() => expect(mocks.refreshOpenDeck).toHaveBeenCalled());
    await act(async () => {
      await lockTail;
    });
  }

  it("treats a finished turn with fewer slides than asked as a completed deck", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "<p>Ready</p>" }];
    (mocks.deck.generationContext as Record<string, unknown>).targetSlideCount =
      3;
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    try {
      await settleNewDeckAttempt("attempt-fewer");

      await waitFor(() =>
        expect(relayTrack).toHaveBeenCalledWith(
          "deck_ready_viewed",
          expect.objectContaining({
            generation_attempt_id: "attempt-fewer",
            slide_count: 1,
            target_slide_count: 3,
          }),
        ),
      );
    } finally {
      delete (mocks.deck.generationContext as Record<string, unknown>)
        .targetSlideCount;
    }
  });

  it("sends no ready view when the turn did not finish", async () => {
    mocks.deck.slides = [{ id: "slide-1", content: "<p>Ready</p>" }];
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    mocks.attemptTimedOut = true;
    try {
      await settleNewDeckAttempt("attempt-timeout");
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });

      expect(
        relayTrack.mock.calls.filter(([name]) => name === "deck_ready_viewed"),
      ).toHaveLength(0);
    } finally {
      mocks.attemptTimedOut = false;
    }
  });

  it("offers a stalled action-owned generation in its original chat", async () => {
    mocks.attemptTimedOut = true;
    mocks.attemptCanContinueAfterStall = true;
    mocks.startedTabId = "target-tab";
    mocks.deck.generationContext.generationMode = "action";
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "deckEditor.generationStalled",
        expect.objectContaining({
          description: "deckEditor.generationStalledDescription",
          action: expect.objectContaining({
            label: "deckEditor.continueInChat",
            onClick: expect.any(Function),
          }),
        }),
      ),
    );

    const options = mocks.toastError.mock.calls[0]?.[1] as {
      action: { onClick: () => void | Promise<void> };
    };
    await act(async () => options.action.onClick());

    expect(mocks.abortStalledRun).toHaveBeenCalledOnce();
    expect(mocks.submitAndConfirm).toHaveBeenCalledWith(
      "deckEditor.continueGenerationPrompt",
      expect.stringContaining("Deck ID: deck-1"),
      expect.objectContaining({
        openSidebar: true,
        targetTabId: "target-tab",
        generationAttemptId: "attempt-1",
        generationOutputId: "deck-1",
      }),
    );
    expect(mocks.sendToAgentChat).not.toHaveBeenCalled();
  });

  it("keeps a submitted attempt open when pagehide enters the back-forward cache", () => {
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
      publishAgentGeneratingChange();
    });

    const persistedPageHide = new Event("pagehide") as PageTransitionEvent;
    Object.defineProperty(persistedPageHide, "persisted", { value: true });
    void act(() => window.dispatchEvent(persistedPageHide));
    expect(trackEvent).not.toHaveBeenCalled();

    void act(() => window.dispatchEvent(new Event("pagehide")));
    expect(trackEvent).toHaveBeenCalledWith(
      "generation_abandoned",
      expect.objectContaining({
        generation_attempt_id: "attempt-1",
        reason: "page_exit",
        started_at_ms: expect.any(Number),
        ended_at_ms: expect.any(Number),
        duration_ms: expect.any(Number),
      }),
    );
  });

  it("closes an attempt when pagehide occurs before agentSubmit", () => {
    router = createMemoryRouter(
      [{ path: "/deck/:id", element: <DeckEditor /> }],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    void act(() => window.dispatchEvent(new Event("pagehide")));

    expect(trackEvent).toHaveBeenCalledWith(
      "generation_outcome_unresolved",
      expect.objectContaining({
        generation_attempt_id: "attempt-1",
        outcome: "unresolved",
        reason: "page_exit_before_submit",
        started_at_ms: expect.any(Number),
        ended_at_ms: expect.any(Number),
        duration_ms: expect.any(Number),
      }),
    );
  });

  it("closes an attempt when client-side navigation unmounts the editor", async () => {
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/next", element: <div /> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    await act(async () => router?.navigate("/next"));

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        "generation_outcome_unresolved",
        expect.objectContaining({
          generation_attempt_id: "attempt-1",
          outcome: "unresolved",
          reason: "route_exit_before_submit",
          started_at_ms: expect.any(Number),
          ended_at_ms: expect.any(Number),
          duration_ms: expect.any(Number),
        }),
      ),
    );
  });

  it("marks an active generation abandoned when client-side navigation leaves the editor", async () => {
    router = createMemoryRouter(
      [
        { path: "/deck/:id", element: <DeckEditor /> },
        { path: "/next", element: <div /> },
      ],
      {
        initialEntries: [
          "/deck/deck-1?generating=1&generation_attempt_id=attempt-1",
        ],
      },
    );

    render(<RouterProvider router={router} />);
    mocks.attemptGenerating = true;
    mocks.attemptObservedRun = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent(SLIDES_GENERATION_STARTED_EVENT, {
          detail: {
            generationAttemptId: "attempt-1",
            outputId: "deck-1",
            tabId: mocks.targetTabId,
          },
        }),
      );
      publishAgentGeneratingChange();
    });

    await act(async () => router?.navigate("/next"));

    await waitFor(() =>
      expect(trackEvent).toHaveBeenCalledWith(
        "generation_abandoned",
        expect.objectContaining({
          generation_attempt_id: "attempt-1",
          reason: "route_exit",
          started_at_ms: expect.any(Number),
          ended_at_ms: expect.any(Number),
          duration_ms: expect.any(Number),
        }),
      ),
    );
  });
});

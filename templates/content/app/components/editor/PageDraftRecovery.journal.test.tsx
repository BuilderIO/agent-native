// @vitest-environment happy-dom
import type { Document } from "@shared/api";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  entries: [] as Array<{
    scope: {
      accountId: string;
      orgId: string;
      documentId: string;
      writerId: string;
    };
    snapshot: {
      title: string;
      content: string;
      baseTitle: string;
      baseContent: string;
      baseUpdatedAt: string | null;
      baseRevision?: string;
      authoredBaseRevision?: string;
      authoredBaseContent?: string;
      authoredCandidateContent?: string;
      editGeneration: number;
      saveAttemptId?: string;
      priorSaveAttemptIds?: string[];
      equivalentSaveAttemptIds?: string[];
    };
    writtenAt: number;
    recoveryStatus?: "retained_in_history";
  }>,
  receipt: vi.fn(),
  rebase: vi.fn(),
  update: vi.fn(),
  upsert: vi.fn(),
  resolve: vi.fn(),
  refetch: vi.fn(),
  cleared: vi.fn(),
  sweep: vi.fn(),
  draft: null as null | Record<string, unknown>,
  read: vi.fn(),
  live: vi.fn(),
  verify: vi.fn(),
  session: null as null | { email: string; orgId: string },
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  isTerminalActionError: (
    await importOriginal<typeof import("@agent-native/core/client/hooks")>()
  ).isTerminalActionError,
  callAction: state.receipt,
  useSession: () => ({ session: state.session }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-query", () => ({
  isCancelledError: () => false,
  useQueryClient: () => ({ refetchQueries: state.refetch }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from "sonner";
vi.mock("@/hooks/use-documents", () => ({
  documentQueryFilter: (id: string) => ({ id }),
  ensurePreviewDocumentDraftRead: (...args: unknown[]) => state.verify(...args),
  isDocumentUpdateConflict: (result: { conflict?: boolean }) =>
    result.conflict === true,
  isDocumentUpdatePreservationRequired: (result: {
    preservationRequired?: boolean;
  }) => result.preservationRequired === true,
  isDocumentUpdateSuperseded: (result: { superseded?: boolean }) =>
    result.superseded === true,
  usePreviewDocumentDraft: () => ({
    data: { draft: state.draft },
    refetch: state.refetch,
  }),
  useUpdateDocument: () => ({ mutateAsync: state.update }),
  useUpdatePreviewDocumentDraft: () => ({ mutateAsync: state.upsert }),
  useResolvePreviewDocumentDraft: () => ({ mutateAsync: state.resolve }),
}));
vi.mock("./page-draft-journal", () => ({
  holdPageDraftWriter: () => () => {},
  liveDraftWriterIds: state.live,
  readPageDraftJournal: state.read,
  sweepLegacyRetainedPageDraftMarkers: state.sweep,
  writePageDraftJournal: (input: {
    scope: { writerId: string };
    snapshot: (typeof state.entries)[number]["snapshot"];
  }) => {
    const current = state.entries.find(
      (item) => item.scope.writerId === input.scope.writerId,
    );
    if (current) current.snapshot = input.snapshot;
    return { snapshot: input.snapshot };
  },
  clearPageDraftJournal: (
    scope: { writerId: string },
    acknowledged: { editGeneration: number; title: string; content: string },
  ) => {
    const current = state.entries.find(
      (entry) => entry.scope.writerId === scope.writerId,
    );
    if (
      !current ||
      current.snapshot.editGeneration !== acknowledged.editGeneration ||
      current.snapshot.title !== acknowledged.title ||
      current.snapshot.content !== acknowledged.content
    )
      return false;
    state.entries = state.entries.filter(
      (entry) => entry.scope.writerId !== scope.writerId,
    );
    state.cleared(scope.writerId);
    return true;
  },
}));
vi.mock("./document-save-rebase", () => ({
  saveDocumentWithRebase: state.rebase,
}));
vi.mock("./DocumentEditorSkeleton", () => ({
  DocumentEditorSkeleton: () => <div data-testid="editor-skeleton" />,
}));

import { journalDisplacedTyping } from "./displaced-typing";
import { useRegisterLiveEditorSession } from "./live-editor-session";
import { PageDraftRecovery } from "./PageDraftRecovery";

const page = {
  id: "page",
  title: "Saved",
  content: "Saved body",
  canEdit: true,
  accessRole: "owner",
  updatedAt: "v2",
  contentHash: "sha256:saved-body",
} as Document;

function entry(writerId: string, content: string, baseUpdatedAt = "v2") {
  return {
    scope: {
      accountId: "writer@example.test",
      orgId: "org",
      documentId: "page",
      writerId,
    },
    snapshot: {
      title: "Saved",
      content,
      baseTitle: "Saved",
      baseContent: "Saved body",
      baseUpdatedAt,
      editGeneration: 1,
    },
    writtenAt: 1,
  };
}

describe("Page browser journal recovery", () => {
  let root: Root;
  let container: HTMLDivElement;
  const render = (currentPage: Document = page) =>
    root.render(
      <PageDraftRecovery document={currentPage}>
        <textarea defaultValue="Live editor" />
      </PageDraftRecovery>,
    );
  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    state.entries = [];
    state.draft = null;
    state.session = { email: "writer@example.test", orgId: "org" };
    state.read.mockImplementation(
      (_scope: unknown, skip: ReadonlySet<string> = new Set()) =>
        state.entries.find(
          (entry) => !entry.recoveryStatus && !skip.has(entry.scope.writerId),
        ) ?? null,
    );
    state.live.mockResolvedValue(new Set());
    state.receipt.mockResolvedValue({ found: false });
    state.refetch.mockResolvedValue({ data: undefined });
    state.verify.mockResolvedValue(undefined);
    state.rebase.mockResolvedValue({ status: "saved", document: page });
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: { title: "Saved", content: "Local", version: 1 },
    });
    state.resolve.mockResolvedValue({
      status: "resolved",
      choice: "use_saved",
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each(["displaced-preserved", "preservation-required"])(
    "checks the %s receipt before trusting an old tab's mis-stamped draft",
    async (result) => {
      const local = entry("old", "Local", "v1");
      state.entries = [
        {
          ...local,
          snapshot: {
            ...local.snapshot,
            baseContent: "Old body",
            saveAttemptId: "attempt",
          },
        },
      ];
      state.draft = {
        editorSessionId: "old",
        editGeneration: 1,
        version: 2,
        title: "Saved",
        content: "Local",
        baseDocumentUpdatedAt: page.updatedAt,
        baseContentHash: page.contentHash,
        deferredReason: null,
      };
      state.receipt.mockResolvedValue({
        found: true,
        ...(result === "displaced-preserved"
          ? { displacedPreserved: { checkpointId: "cp" } }
          : { preservationRequired: { checkpointId: "cp" } }),
      });
      await act(async () => render());
      expect(state.receipt).toHaveBeenCalledTimes(1);
      expect(state.receipt.mock.invocationCallOrder[0]).toBeLessThan(
        state.cleared.mock.invocationCallOrder[0] ?? 0,
      );
      expect(state.update).not.toHaveBeenCalled();
      expect(state.resolve).not.toHaveBeenCalled();
      expect(state.rebase).not.toHaveBeenCalled();
      expect(
        container.querySelector("[data-document-reconcile-conflict]"),
      ).not.toBeNull();
    },
  );

  it.each([null, "conflict"])(
    "offers a draft with reason %s on another device for review on every open",
    async (deferredReason) => {
      state.draft = {
        editorSessionId: "old",
        editGeneration: 1,
        version: 2,
        title: "Saved",
        content: "Local",
        baseDocumentUpdatedAt: page.updatedAt,
        baseContentHash: page.contentHash,
        deferredReason,
      };
      for (let open = 0; open < 3; open++) {
        await act(async () => render());
        expect(
          container.querySelector("[data-document-reconcile-conflict]"),
        ).not.toBeNull();
        expect(container.querySelector("textarea")).not.toBeNull();
        expect(state.update).not.toHaveBeenCalled();
        expect(state.resolve).not.toHaveBeenCalled();
        expect(state.upsert).not.toHaveBeenCalled();
        act(() => root.render(null));
      }
    },
  );

  it("does not file the same checkpoint again after a lost reply with no SQL draft", async () => {
    const local = entry("old", "Local", "v1");
    state.entries = [
      { ...local, snapshot: { ...local.snapshot, saveAttemptId: "lost" } },
    ];
    state.receipt.mockResolvedValue({
      found: true,
      displacedPreserved: { checkpointId: "cp" },
    });
    await act(async () => render());
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        draft: expect.objectContaining({
          content: "Local",
          deferredReason: "conflict",
          editorSessionId: "old",
          editGeneration: 1,
        }),
      }),
    );
  });

  describe("when a closed tab's save never got its answer", () => {
    const base = "Opening line.\nNeighbour line.";
    const typed = "Opening line. Typed\nNeighbour line.";
    const saved = (content: string, updatedAt = "v2") => ({
      ...page,
      content,
      updatedAt,
      revision: `body:${updatedAt}`,
    });
    const banner = () =>
      container.querySelector("[data-document-reconcile-conflict]");
    beforeEach(() => {
      state.upsert.mockImplementation(
        async (input: {
          operation: string;
          draft?: Record<string, unknown>;
        }) => {
          if (input.operation === "delete") {
            state.draft = null;
            return { status: "deleted" };
          }
          state.draft = { ...input.draft, version: 1 };
          return { status: "saved", draft: state.draft };
        },
      );
      state.resolve.mockImplementation(async () => {
        state.draft = null;
        return { status: "resolved", choice: "use_saved" };
      });
    });
    const closedTab = (content: string, typedOn = base) => {
      const local = entry("old", content, "v1");
      state.entries = [
        {
          ...local,
          snapshot: {
            ...local.snapshot,
            baseContent: typedOn,
            baseRevision: "body:v1",
            saveAttemptId: "lost",
          },
        },
      ];
    };
    const expectFiled = (content: string) => {
      expect(state.resolve).toHaveBeenCalledOnce();
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({
          choice: "automatic",
          expectedDraftContent: content,
        }),
      );
    };
    const expectNothingDeleted = () =>
      expect(state.upsert).not.toHaveBeenCalledWith(
        expect.objectContaining({ operation: "delete" }),
      );

    it("files typing the page has beside an agent's change without asking", async () => {
      closedTab(typed);
      await act(async () =>
        render(saved("Opening line. Typed\nNeighbour line. Agent")),
      );
      expectFiled(typed);
      expectNothingDeleted();
      expect(state.entries).toEqual([]);
      expect(banner()).toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("keeps that typing in the browser when History can't take it", async () => {
      closedTab(typed);
      state.resolve.mockRejectedValue(new Error("offline"));
      await act(async () =>
        render(saved("Opening line. Typed\nNeighbour line. Agent")),
      );
      expect(state.entries).toHaveLength(1);
      expect(state.draft).toMatchObject({ content: typed });
      expectNothingDeleted();
    });

    // A word the draft added can be on the page in another line: the draft's
    // own, or one an agent wrote.
    describe.each([
      [
        "approved",
        "Budget\nContract",
        "Budget approved today\nContract approved",
        "Budget today\nContract approved",
      ],
      [
        "Friday",
        "Draft\nFinal",
        "Draft due Friday\nFinal due Friday",
        "Draft due\nFinal due Friday",
      ],
      [
        "$20",
        "Apples\nOranges",
        "Apples cost $20\nOranges cost $20",
        "Apples cost\nOranges cost $20",
      ],
      [
        "Berlin",
        "Arrive\nDepart",
        "Arrive in Berlin\nDepart Berlin",
        "Arrive in\nDepart Berlin",
      ],
      [
        "an agent's word",
        "Budget\nContract",
        "Budget approved\nContract",
        "Budget\nContract approved",
      ],
      [
        "a word typed after one the page moved",
        "Plan a\nPlan",
        "Plan a Typed\nPlan",
        "Plan Typed\nPlan a",
      ],
      [
        "an agent's word in a new line",
        "Budget\nContract",
        "Budget approved\nContract",
        "Budget\nContract\napproved",
      ],
    ])("when %s is only in another line", (_word, typedOn, draft, content) => {
      const expectKept = () => {
        expectNothingDeleted();
        // Offered for review, or in History as it was typed.
        const offered = banner() !== null && state.draft?.content === draft;
        const filed = state.resolve.mock.calls.some(
          ([input]) => input.expectedDraftContent === draft,
        );
        expect(offered || filed).toBe(true);
      };

      it("keeps what the browser holds", async () => {
        closedTab(draft, typedOn);
        await act(async () => render(saved(content)));
        await act(async () => render(saved(content)));
        expectKept();
      });

      it("keeps the draft it offered", async () => {
        closedTab(draft, typedOn);
        const earlier = saved(`${typedOn}\nElsewhere`);
        await act(async () => render(earlier));
        await act(async () => render(earlier));
        expect(banner()).not.toBeNull();
        await act(async () => render(saved(content, "v3")));
        await act(async () => render(saved(content, "v3")));
        expectKept();
      });
    });

    it.each([
      ["added to", "Neighbour line. Agent"],
      ["rewrote", "An agent's own words."],
    ])(
      "stops offering the draft once the page has its typing, where an agent %s another line",
      async (_case, neighbour) => {
        closedTab(typed);
        await act(async () => render(saved(`Opening line.\n${neighbour}`)));
        await act(async () => render(saved(`Opening line.\n${neighbour}`)));
        expect(banner()).not.toBeNull();
        const editor = container.querySelector("textarea");
        await act(async () =>
          render(saved(`Opening line. Typedx\n${neighbour}`, "v3")),
        );
        expectFiled(typed);
        expectNothingDeleted();
        expect(banner()).toBeNull();
        expect(container.querySelector("textarea")).toBe(editor);
      },
    );

    it("keeps offering a draft the page has only a part of", async () => {
      closedTab("Opening line. Typed\nNeighbour line. Mine");
      const part = "Opening line. Typed\nNeighbour line. Agent";
      await act(async () => render(saved(part)));
      await act(async () => render(saved(`${part} again`, "v3")));
      expect(banner()).not.toBeNull();
      expect(state.draft).not.toBeNull();
      expect(state.upsert).toHaveBeenCalledOnce();
      expect(state.resolve).not.toHaveBeenCalled();
    });

    it("writes nothing over the page when Keep mine comes after its typing was saved", async () => {
      closedTab(typed);
      await act(async () => render(saved(base)));
      await act(async () => render(saved(base)));
      const press = async (label: string) => {
        const button = Array.from(
          document.body.querySelectorAll("button"),
        ).find((item) => item.textContent.includes(label));
        expect(button).toBeDefined();
        await act(async () => button?.click());
      };
      await press("editor.reconcileReview");
      const newer = saved("Opening line. Typedx\nNeighbour line. Agent", "v3");
      state.resolve.mockResolvedValue({
        status: "document_conflict",
        document: newer,
      });
      await press("editor.previewDraftKeepMine");
      // Asked once, for the page it was shown beside, and never for the newer.
      expect(state.resolve).toHaveBeenCalledOnce();
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({
          choice: "keep_mine",
          expectedDocumentUpdatedAt: "v2",
        }),
      );
      await act(async () => render(newer));
      expect(banner()).toBeNull();
      // Then only filed, as it was typed.
      expect(state.resolve).toHaveBeenCalledTimes(2);
      expect(state.resolve).toHaveBeenLastCalledWith(
        expect.objectContaining({
          choice: "automatic",
          expectedDraftContent: typed,
        }),
      );
      expectNothingDeleted();
      expect(state.update).not.toHaveBeenCalled();
    });

    it("keeps offering a draft whose deletion the page doesn't have", async () => {
      closedTab("Opening line.\nNeighbour.");
      const agents = `${base} Agent`;
      await act(async () => render(saved(agents)));
      await act(async () => render(saved(`${agents} again`, "v3")));
      expect(banner()).not.toBeNull();
      expect(state.upsert).toHaveBeenCalledOnce();
      expect(state.resolve).not.toHaveBeenCalled();
    });
  });

  it("drains every writer before mounting the editor", async () => {
    state.entries = [entry("first", "Saved body"), entry("second", "Local")];
    state.rebase.mockResolvedValue({
      status: "saved",
      document: { ...page, content: "Local" },
    });
    await act(async () => render());
    expect(state.entries).toEqual([]);
    expect(state.rebase).toHaveBeenCalledTimes(1);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("leaves an entry whose editor is open in another tab to that tab", async () => {
    state.entries = [entry("other-tab", "Typed in the other tab")];
    state.live.mockResolvedValue(new Set(["other-tab"]));

    await act(async () => render());

    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.upsert).not.toHaveBeenCalled();
    expect(state.entries).toHaveLength(1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("leaves a SQL draft whose editor is open in another tab to that tab", async () => {
    state.entries = [entry("other-tab", "Typed in the other tab")];
    state.live.mockResolvedValue(new Set(["other-tab"]));
    state.draft = {
      version: 1,
      title: "Saved",
      content: "Typed in the other tab",
      baseDocumentUpdatedAt: "v1",
      editorSessionId: "other-tab",
      editGeneration: 1,
    };

    await act(async () => render());

    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.entries).toHaveLength(1);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  // Its journal write can fail, or its entry be cleared, while the SQL draft
  // stays.
  it.each([
    [
      "leaves a SQL draft with no journal entry to its editor in another tab",
      new Set(["other-tab"]),
      false,
    ],
    [
      "offers a SQL draft without a journal for review once its editor has closed",
      new Set<string>(),
      true,
    ],
  ])("%s", async (_, live, settled) => {
    state.live.mockResolvedValue(live);
    state.draft = {
      version: 1,
      title: "Saved",
      content: "Typed in the other tab",
      baseDocumentUpdatedAt: "v1",
      editorSessionId: "other-tab",
      editGeneration: 1,
    };

    await act(async () => render());

    expect(state.live).toHaveBeenCalled();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).not.toBeNull();
    expect(
      Boolean(container.querySelector("[data-document-reconcile-conflict]")),
    ).toBe(settled);
  });

  it("holds a closed tab's entry behind a SQL draft whose editor is open in another tab", async () => {
    state.entries = [
      entry("other-tab", "Typed in the other tab"),
      entry("closed-tab", "Typed before closing"),
    ];
    state.live.mockResolvedValue(new Set(["other-tab"]));
    state.draft = {
      version: 1,
      title: "Saved",
      content: "Typed in the other tab",
      baseDocumentUpdatedAt: "v1",
      editorSessionId: "other-tab",
      editGeneration: 1,
    };

    await act(async () => render());

    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.upsert).not.toHaveBeenCalled();
    expect(state.entries).toHaveLength(2);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("replays a closed tab's entry past one whose editor is still open", async () => {
    state.entries = [
      entry("other-tab", "Typed in the other tab"),
      entry("closed-tab", "Typed before closing"),
    ];
    state.live.mockResolvedValue(new Set(["other-tab"]));
    state.rebase.mockResolvedValue({
      status: "saved",
      document: { ...page, content: "Typed before closing" },
    });

    await act(async () => render());

    expect(state.rebase).toHaveBeenCalledOnce();
    expect(state.rebase).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Typed before closing" }),
    );
    expect(state.entries.map((item) => item.scope.writerId)).toEqual([
      "other-tab",
    ]);
  });

  it("asks again which tabs are open before acting on an entry written since", async () => {
    state.entries = [entry("closed-tab", "Saved body")];
    await act(async () => render());
    expect(state.entries).toEqual([]);

    state.entries = [
      { ...entry("new-tab", "Typed in the new tab"), writtenAt: 2 },
    ];
    state.live.mockResolvedValue(new Set(["new-tab"]));
    state.draft = {
      version: 1,
      title: "Saved",
      content: "Typed in the new tab",
      baseDocumentUpdatedAt: "v2",
      editorSessionId: "new-tab",
      editGeneration: 1,
    };
    await act(async () => render());

    expect(state.cleared).not.toHaveBeenCalledWith("new-tab");
    expect(state.entries.map((item) => item.scope.writerId)).toEqual([
      "new-tab",
    ]);
  });

  it("shows a failure, not the editor, when open tabs cannot be read", async () => {
    state.entries = [entry("other-tab", "Typed in the other tab")];
    state.live.mockRejectedValue(new Error("lock manager unavailable"));

    await act(async () => render());

    expect(state.rebase).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).toBeNull();
    expect(
      container.querySelector('[data-testid="editor-skeleton"]'),
    ).toBeNull();
  });

  it("clears a journal generation superseded by Use saved without retaining or replaying it", async () => {
    state.entries = [entry("settled-writer", "Discarded local body")];
    state.rebase.mockResolvedValue({
      status: "superseded",
      document: page,
    });

    await act(async () => render());

    expect(state.rebase).toHaveBeenCalledTimes(1);
    expect(state.update).not.toHaveBeenCalled();
    expect(state.entries).toEqual([]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("editor.previewDraftConflict");
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("adopts a newer SQL title for the exact matching journal generation", async () => {
    const staleJournal = entry("first", "Local");
    staleJournal.snapshot = {
      ...staleJournal.snapshot,
      title: "Earlier title",
      baseTitle: "Earlier title",
    };
    state.entries = [staleJournal];
    state.draft = {
      documentId: "page",
      title: "Newer SQL title",
      content: "Local",
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      deferredReason: null,
      editorSessionId: "first",
      editGeneration: 1,
      version: 2,
      updatedAt: "2026-10-07T00:00:00.000Z",
    };
    state.update.mockResolvedValue({
      ...page,
      title: "Newer SQL title",
      content: "Local",
      updatedAt: "v3",
    });

    await act(async () => render({ ...page, revision: "body:v2" } as Document));

    expect(state.cleared).toHaveBeenCalledWith("first");
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Newer SQL title",
        content: "Local",
        editorSessionId: "first",
        editorEditGeneration: 2,
      }),
    );
    expect(state.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Earlier title" }),
    );
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.upsert).not.toHaveBeenCalled();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.draft).toMatchObject({
      title: "Newer SQL title",
      content: "Local",
      editorSessionId: "first",
      editGeneration: 1,
    });
  });

  it("clears the stored journal snapshot after promoting its SQL title", async () => {
    const staleJournal = entry("first", "Local");
    staleJournal.snapshot = {
      ...staleJournal.snapshot,
      title: "Earlier title",
      baseTitle: "Earlier title",
      baseUpdatedAt: "",
    };
    state.entries = [staleJournal];
    state.draft = {
      documentId: "page",
      title: "Newer SQL title",
      content: "Local",
      baseDocumentUpdatedAt: "stale-version",
      loadedContentWasEmpty: 0,
      deferredReason: "conflict",
      editorSessionId: "first",
      editGeneration: 1,
      version: 2,
      updatedAt: "2026-10-07T00:00:00.000Z",
    };

    await act(async () => render());

    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.cleared).toHaveBeenCalledWith("first");
    expect(state.entries).toEqual([]);
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("preserves a local journal title when a matching SQL draft has a peer title", async () => {
    const localRename = "Local rename";
    const staleJournal = entry("first", "Local");
    staleJournal.snapshot = {
      ...staleJournal.snapshot,
      title: localRename,
    };
    state.entries = [staleJournal];
    state.draft = {
      documentId: "page",
      title: "Peer rename",
      content: "Local",
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      deferredReason: "conflict",
      editorSessionId: "first",
      editGeneration: 1,
      version: 2,
      updatedAt: "2026-10-07T00:00:00.000Z",
    };
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: { title: localRename, content: "Local", version: 3 },
    });

    await act(async () =>
      render({ ...page, title: "Peer rename" } as Document),
    );

    expect(state.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedVersion: 2,
        draft: expect.objectContaining({
          title: localRename,
          content: "Local",
          deferredReason: "conflict",
        }),
      }),
    );
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({
        choice: "automatic",
        expectedDraftTitle: localRename,
        expectedDraftContent: "Local",
      }),
    );
    expect(state.update).not.toHaveBeenCalled();
    expect(state.cleared).toHaveBeenCalledWith("first");
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedToHistory",
    );
  });

  it.each([
    ["writer", { editorSessionId: "other-writer" }],
    ["generation", { editGeneration: 2 }],
    ["content", { content: "Different body" }],
  ])(
    "does not adopt a SQL title when the journal %s does not match",
    async (_mismatch, mismatch) => {
      const staleJournal = entry("first", "Local");
      staleJournal.snapshot = {
        ...staleJournal.snapshot,
        title: "Earlier title",
      };
      state.entries = [staleJournal];
      state.draft = {
        documentId: "page",
        title: "Newer SQL title",
        content: "Local",
        baseDocumentUpdatedAt: "v2",
        baseContentHash: "sha256:saved-body",
        loadedContentWasEmpty: 0,
        deferredReason: "conflict",
        editorSessionId: "first",
        editGeneration: 1,
        version: 2,
        updatedAt: "2026-10-07T00:00:00.000Z",
        ...mismatch,
      };

      await act(async () => render());

      expect(state.entries).toHaveLength(1);
      expect(state.update).not.toHaveBeenCalled();
      expect(state.rebase).not.toHaveBeenCalled();
      expect(state.upsert).not.toHaveBeenCalled();
      expect(state.resolve).not.toHaveBeenCalled();
      expect(
        container.querySelector("[data-document-reconcile-conflict]"),
      ).not.toBeNull();
      expect(state.draft).toMatchObject({ title: "Newer SQL title" });
    },
  );

  it("replays a stale same-passage journal with its authored revision and accepts the server merge", async () => {
    state.entries = [
      {
        ...entry("first", "Local", "v1"),
        snapshot: {
          ...entry("first", "Local", "v1").snapshot,
          baseRevision: "body:1:sha256:base",
          authoredBaseRevision: "body:1:sha256:base",
          authoredBaseContent: "Saved body",
          authoredCandidateContent: "Local",
        },
      },
    ];
    state.update.mockResolvedValue({
      ...page,
      content: "Merged canonical",
      bodyIntentOutcome: { status: "applied" },
    });
    state.rebase.mockImplementation(
      async (args: {
        base: { content: string; updatedAt: string; revision?: string };
        content: string;
        persist: (
          content: string,
          base: { content: string; updatedAt: string; revision?: string },
        ) => Promise<Document>;
      }) => ({
        status: "saved",
        document: await args.persist(args.content, args.base),
      }),
    );
    await act(async () => render());
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({
        baseRevision: "body:1:sha256:base",
        authoredBaseRevision: "body:1:sha256:base",
        browserSaveAttemptId: expect.any(String),
        editorSnapshotTitle: "Saved",
      }),
    );
    expect(state.update.mock.calls[0]?.[0]).not.toHaveProperty("title");
    expect(state.update.mock.calls[0]?.[0]).not.toHaveProperty("baseTitle");
    expect(state.entries).toEqual([]);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("promotes a journal draft instead of clearing it when its save attempt receipt was displaced-preserved", async () => {
    const baseEntry = entry("first", "Local displaced text", "v1");
    state.entries = [
      {
        ...baseEntry,
        snapshot: {
          ...baseEntry.snapshot,
          baseRevision: "body:0:sha256:base",
          saveAttemptId: "attempt-displaced",
        },
      },
    ];
    state.receipt.mockResolvedValue({
      found: true,
      displacedPreserved: {
        checkpointId: "cp-displaced-1",
        revision: "body:2:sha256:server",
        updatedAt: page.updatedAt,
      },
      browserSaveAttempt: {
        attemptId: "attempt-displaced",
        result: "displaced-preserved",
        revision: "body:2:sha256:server",
        updatedAt: page.updatedAt,
        displacedCheckpointId: "cp-displaced-1",
      },
    });
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: {
        title: "Saved",
        content: "Local displaced text",
        version: 1,
      },
    });
    await act(async () => render());
    expect(state.receipt).toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: page.id, browserSaveAttemptId: "attempt-displaced" },
      { method: "GET" },
    );
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "upsert",
        documentId: page.id,
        draft: expect.objectContaining({
          content: "Local displaced text",
        }),
      }),
    );
    expect(state.resolve).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedToHistory",
    );
    expect(state.entries).toEqual([]);
  });

  it("retains a peer-extended observation in History without confirming an unlineaged save", async () => {
    state.entries = [
      {
        ...entry("first", "Local Peer"),
        snapshot: {
          ...entry("first", "Local Peer").snapshot,
          baseRevision: "body:1:sha256:base",
          authoredBaseRevision: "body:1:sha256:base",
          authoredBaseContent: "Saved body",
          authoredCandidateContent: "Local",
        },
      },
    ];
    state.update.mockResolvedValue({
      preservationRequired: true,
      document: page,
      reason: "provenance",
      checkpointId: "observed-checkpoint",
    });
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: { title: "Saved", content: "Local Peer", version: 1 },
    });
    state.rebase.mockImplementation(
      async (args: {
        base: { content: string; updatedAt: string; revision?: string };
        content: string;
        persist: (
          content: string,
          base: { content: string; updatedAt: string; revision?: string },
        ) => Promise<{ checkpointId: string }>;
      }) => {
        const response = await args.persist(args.content, args.base);
        return {
          status: "preservation",
          localDraft: args.content,
          base: args.base,
          checkpointId: response.checkpointId,
        };
      },
    );

    await act(async () => render());
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Local Peer" }),
    );
    expect(state.update.mock.calls[0]?.[0]).not.toHaveProperty(
      "authoredCandidateContent",
    );
    expect(state.entries).toEqual([]);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedToHistory",
    );
  });

  it("does not clear a newer journal for an older attempt's receipt", async () => {
    state.entries = [
      {
        ...entry("first", "Newer local"),
        snapshot: {
          ...entry("first", "Newer local").snapshot,
          saveAttemptId: "new-attempt",
          priorSaveAttemptIds: ["old-attempt"],
        },
      },
    ];
    state.receipt.mockImplementation(
      async (
        _action: string,
        args: {
          browserSaveAttemptId: string;
        },
      ) => ({ found: args.browserSaveAttemptId === "old-attempt" }),
    );
    state.update.mockResolvedValue({ ...page, content: "Newer local" });
    state.rebase.mockImplementation(
      async (args: {
        base: { content: string; updatedAt: string; revision?: string };
        content: string;
        persist: (
          content: string,
          base: { content: string; updatedAt: string; revision?: string },
        ) => Promise<Document>;
      }) => ({
        status: "saved",
        document: await args.persist(args.content, args.base),
      }),
    );

    await act(async () => render());
    expect(state.receipt).toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: "page", browserSaveAttemptId: "new-attempt" },
      { method: "GET" },
    );
    expect(state.receipt).not.toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: "page", browserSaveAttemptId: "old-attempt" },
      { method: "GET" },
    );
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Newer local" }),
    );
  });

  it("clears a journal confirmed by an attempt that sent the same draft", async () => {
    // A hidden tab's keepalive copy can land while the flush that replaced its
    // attempt ID never sends. Replaying would reapply a rename that another
    // writer has since reverted.
    state.entries = [
      {
        ...entry("first", "Local"),
        snapshot: {
          ...entry("first", "Local").snapshot,
          saveAttemptId: "flush-attempt",
          equivalentSaveAttemptIds: ["keepalive-attempt"],
        },
      },
    ];
    state.receipt.mockImplementation(
      async (
        _action: string,
        args: {
          browserSaveAttemptId: string;
        },
      ) => ({ found: args.browserSaveAttemptId === "keepalive-attempt" }),
    );

    await act(async () => render());
    expect(state.receipt).toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: "page", browserSaveAttemptId: "flush-attempt" },
      { method: "GET" },
    );
    expect(state.receipt).toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: "page", browserSaveAttemptId: "keepalive-attempt" },
      { method: "GET" },
    );
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.entries).toEqual([]);
  });

  it("does not replay local drafts before the current session passes access", async () => {
    state.entries = [entry("first", "Local")];
    state.verify.mockRejectedValue(new Error("access denied"));
    await act(async () => render());
    // Read only to learn whether the editor may show before the draft check
    // (the scope alone, no live writers to skip): with an entry it may not.
    expect(state.read.mock.calls.every((args) => args.length === 1)).toBe(true);
    expect(state.rebase).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).toBeNull();
  });

  it("holds the editor until the session is known, then replays the journal", async () => {
    // The session cache expires, so a page opened later can mount before its
    // session read returns. The editor must not show the saved body over a
    // journal it has not replayed.
    state.session = null;
    state.entries = [entry("first", "Local")];
    state.rebase.mockResolvedValue({
      status: "saved",
      document: { ...page, content: "Local" },
    });
    await act(async () => render());
    expect(container.querySelector("textarea")).toBeNull();
    expect(state.read).not.toHaveBeenCalled();

    state.session = { email: "writer@example.test", orgId: "org" };
    await act(async () => render());
    expect(state.rebase).toHaveBeenCalledTimes(1);
    expect(state.entries).toEqual([]);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("checks a confirmed save receipt before replaying a pending attempt", async () => {
    state.entries = [
      {
        ...entry("first", "Local"),
        snapshot: {
          ...entry("first", "Local").snapshot,
          saveAttemptId: "attempt-1",
        },
      },
    ];
    state.receipt.mockResolvedValue({ found: true });
    await act(async () => render());
    expect(state.receipt).toHaveBeenCalledWith(
      "get-document-save-attempt",
      { id: "page", browserSaveAttemptId: "attempt-1" },
      { method: "GET" },
    );
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.entries).toEqual([]);
  });

  it("toasts once for a preservation receipt without replaying it or leaving a banner", async () => {
    state.entries = [
      {
        ...entry("first", "Local"),
        snapshot: {
          ...entry("first", "Local").snapshot,
          saveAttemptId: "attempt-preserved",
        },
      },
    ];
    state.receipt.mockResolvedValue({
      found: true,
      preservationRequired: {
        reason: "structure",
        checkpointId: "checkpoint-1",
      },
    });
    await act(async () => render());
    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.entries).toEqual([]);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedToHistory",
    );
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("keeps an ambiguous edit locally after preserving it in History", async () => {
    state.entries = [entry("first", "Local", "unknown")];
    state.rebase.mockResolvedValue({ status: "conflict" });
    await act(async () => render());
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ choice: "automatic", documentId: "page" }),
    );
    expect(state.cleared).toHaveBeenCalledWith("first");
    expect(state.entries).toEqual([]);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(container.querySelector("textarea")).not.toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  describe("a replayed save that fails", () => {
    const refused = Object.assign(
      new Error("The editor snapshot is invalid."),
      {
        status: 400,
        errorCode: "INVALID_EDITOR_SNAPSHOT",
      },
    );
    const unavailable = Object.assign(new Error("Service unavailable"), {
      status: 503,
    });
    // Each replay writes the entry again before its save, and the real
    // journal stamps every write, so a replay that runs again reads it as a
    // new attempt. Five stamps bound a regression's resend loop.
    const failSave = (error: Error) => {
      state.rebase.mockImplementation(
        ({
          content,
          base,
          persist,
        }: {
          content: string;
          base: unknown;
          persist: (content: string, base: unknown) => Promise<unknown>;
        }) => persist(content, base),
      );
      state.update.mockImplementation(async () => {
        if (state.update.mock.calls.length <= 5)
          for (const item of state.entries) item.writtenAt += 1;
        throw error;
      });
    };
    const retryButton = () =>
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "database.retry",
      );

    it("files a refused replay in History once and opens the page", async () => {
      state.entries = [entry("closed-tab", "Local")];
      failSave(refused);

      await act(async () => render());

      expect(state.update).toHaveBeenCalledTimes(1);
      expect(state.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: "upsert",
          draft: expect.objectContaining({ content: "Local" }),
        }),
      );
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({ choice: "automatic", documentId: "page" }),
      );
      expect(state.entries).toEqual([]);
      expect(toast.success).toHaveBeenCalledWith(
        "editor.previewDraftSavedToHistory",
      );
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("keeps a refused replay's text locally when History can't take it", async () => {
      state.entries = [entry("closed-tab", "Local")];
      failSave(refused);
      state.upsert.mockRejectedValue(new Error("offline"));

      await act(async () => render());

      expect(state.update).toHaveBeenCalledTimes(1);
      expect(state.upsert).toHaveBeenCalledTimes(1);
      expect(state.entries).toEqual([
        expect.objectContaining({
          snapshot: expect.objectContaining({ content: "Local" }),
        }),
      ]);
      expect(retryButton()).toBeDefined();
    });

    it("waits for Retry instead of sending the save again", async () => {
      state.entries = [entry("closed-tab", "Local")];
      failSave(unavailable);

      await act(async () => render());

      expect(state.update).toHaveBeenCalledTimes(1);
      expect(state.upsert).not.toHaveBeenCalled();
      expect(state.entries).toHaveLength(1);
      expect(container.querySelector("textarea")).toBeNull();

      await act(async () => retryButton()?.click());

      expect(state.update).toHaveBeenCalledTimes(2);
      expect(state.entries).toHaveLength(1);
      expect(retryButton()).toBeDefined();
    });
  });

  it("leaves the mounted editor's journal to its save queue when a save lands", async () => {
    let mounts = 0;
    const onMount = () => {
      mounts += 1;
    };
    const renderLive = (document: Document) =>
      root.render(
        <PageDraftRecovery document={document}>
          <LiveEditor onMount={onMount} />
        </PageDraftRecovery>,
      );
    await act(async () => renderLive(page));
    state.entries = [entry("live-writer", "Saved body\n\nPending")];

    await act(async () =>
      renderLive({ ...page, content: "Saved body\n\nSaved", updatedAt: "v3" }),
    );

    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.entries).toHaveLength(1);
    expect(mounts).toBe(1);
  });

  it("sweeps legacy History markers and never shows a History banner", async () => {
    let mounts = 0;
    const onMount = () => {
      mounts += 1;
    };

    await act(async () =>
      root.render(
        <PageDraftRecovery document={page}>
          <LiveEditor onMount={onMount} />
        </PageDraftRecovery>,
      ),
    );

    expect(state.sweep).toHaveBeenCalled();
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(mounts).toBe(1);
  });

  it("keeps the editor mounted over a recovery draft its own session wrote", async () => {
    let mounts = 0;
    const onMount = () => {
      mounts += 1;
    };
    const renderLive = () =>
      root.render(
        <PageDraftRecovery document={page}>
          <LiveEditor onMount={onMount} sessionId="live-session" />
        </PageDraftRecovery>,
      );
    await act(async () => renderLive());
    for (let version = 1; version <= 3; version++) {
      state.draft = {
        version,
        title: "Saved",
        content: `Saved body ${version}`,
        baseDocumentUpdatedAt: "v1",
        editorSessionId: "live-session",
        editGeneration: version,
      };
      await act(async () => renderLive());
      expect(
        container.querySelector('[data-testid="editor-skeleton"]'),
      ).toBeNull();
    }

    expect(mounts).toBe(1);
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
  });

  it("still recovers a draft another editor session wrote", async () => {
    let mounts = 0;
    const onMount = () => {
      mounts += 1;
    };
    const renderLive = () =>
      root.render(
        <PageDraftRecovery document={page}>
          <LiveEditor onMount={onMount} sessionId="live-session" />
        </PageDraftRecovery>,
      );
    await act(async () => renderLive());
    state.draft = {
      version: 1,
      title: "Saved",
      content: "Other tab body",
      baseDocumentUpdatedAt: "v1",
      editorSessionId: "other-session",
      editGeneration: 4,
    };
    await act(async () => renderLive());

    expect(state.resolve).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("files a switched page's unsent journal to History instead of replaying it", async () => {
    state.entries = [entry("closed-tab", "Local")];
    await act(async () => render({ ...page, writePath: "live_copy" }));

    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "upsert",
        draft: expect.objectContaining({ content: "Local" }),
      }),
    );
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ choice: "automatic" }),
    );
    expect(state.entries).toEqual([]);
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  describe("when the page is saved between the read and the replay", () => {
    const moved = (updatedAt: string, content = "Saved body, and more") => ({
      status: "document_conflict",
      document: { ...page, content, updatedAt },
    });
    const replay = async () => {
      // The person renamed the page, and so did someone else, so an older
      // version's draft can't go back in on its own.
      const kept = entry("closed-tab", "Local");
      kept.snapshot.title = "Mine";
      kept.snapshot.baseTitle = "Older";
      state.entries = [kept];
      state.upsert.mockImplementation(async (input) => {
        state.draft = { ...input.draft, version: 1 };
        return { status: "saved", draft: state.draft };
      });
      await act(async () => render());
    };

    it("files the older draft on the page as it is now and opens the editor", async () => {
      state.resolve
        .mockResolvedValueOnce(moved("v3"))
        .mockImplementationOnce(async () => {
          state.draft = null;
          return { status: "resolved", choice: "use_saved" };
        });
      await replay();
      expect(
        state.resolve.mock.calls.map(
          ([input]) => input.expectedDocumentUpdatedAt,
        ),
      ).toEqual(["v2", "v3"]);
      expect(state.entries).toEqual([]);
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("opens the editor and offers the draft when the page keeps moving", async () => {
      let version = 2;
      state.resolve.mockImplementation(async () => moved(`v${++version}`));
      await replay();
      expect(state.resolve).toHaveBeenCalledTimes(3);
      expect(state.draft).toMatchObject({ title: "Mine", content: "Local" });
      expect(state.update).not.toHaveBeenCalled();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(
        container.querySelector("[data-document-reconcile-conflict]"),
      ).not.toBeNull();
    });
  });

  it("files typing a saved copy displaced to History, never over the page", async () => {
    // Left by an editor that closed before it could file it: the typing went
    // into a block the server has deleted since.
    const typed = "Typed into a deleted block\n\nSaved body";
    const kept = journalDisplacedTyping({
      scope: {
        accountId: "writer@example.test",
        orgId: "org",
        documentId: "page",
      },
      editorSessionId: "closed-editor",
      title: "Saved",
      content: typed,
    });
    state.entries = [
      {
        scope: { ...kept.scope, orgId: "org" },
        snapshot: kept.snapshot,
        writtenAt: 1,
      },
    ];
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: { title: "Saved", content: typed, version: 1 },
    });
    await act(async () => render());

    expect(state.rebase).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        draft: expect.objectContaining({
          content: typed,
          baseDocumentUpdatedAt: null,
          baseContentHash: null,
        }),
      }),
    );
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ choice: "automatic" }),
    );
    expect(state.entries).toEqual([]);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it.each([
    ["preserved", "no replacement draft", null],
    [
      "preserved",
      "another draft present",
      {
        documentId: "page",
        title: "Other title",
        content: "Other writer draft",
        baseDocumentUpdatedAt: "v2",
        baseContentHash: "sha256:other",
        loadedContentWasEmpty: 0,
        deferredReason: "conflict" as const,
        editorSessionId: "second-browser",
        editGeneration: 2,
        version: 3,
        updatedAt: "2026-10-08T00:00:00.000Z",
      },
    ],
    ["review", "no replacement draft", null],
    [
      "review",
      "another draft present",
      {
        documentId: "page",
        title: "Other title",
        content: "Other writer draft",
        baseDocumentUpdatedAt: "v2",
        baseContentHash: "sha256:other",
        loadedContentWasEmpty: 0,
        deferredReason: "conflict" as const,
        editorSessionId: "second-browser",
        editGeneration: 2,
        version: 3,
        updatedAt: "2026-10-08T00:00:00.000Z",
      },
    ],
  ])(
    "clears a settled journal entry without error when promote(%s) is superseded with %s",
    async (disposition, _label, replacement) => {
      const baseEntry = entry("browser-a", "Stale local typing", "v1");
      state.entries = [
        {
          ...baseEntry,
          snapshot: {
            ...baseEntry.snapshot,
            baseContent: "Older canonical body",
            baseRevision: "body:0:sha256:older",
            saveAttemptId: "attempt-settled",
          },
        },
      ];
      state.receipt.mockResolvedValue(
        disposition === "preserved"
          ? {
              found: true,
              displacedPreserved: {
                checkpointId: "cp-1",
                revision: page.revision,
                updatedAt: page.updatedAt,
              },
            }
          : { found: false },
      );
      state.upsert.mockImplementation(async () => {
        state.draft = replacement;
        return {
          status: "superseded",
          draft: replacement,
        };
      });

      await act(async () => render());

      expect(state.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: "upsert",
          draft: expect.objectContaining({
            editorSessionId: "browser-a",
            editGeneration: 1,
          }),
        }),
      );
      expect(state.cleared).toHaveBeenCalledWith("browser-a");
      expect(state.entries).toEqual([]);
      expect(state.resolve).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain("empty.genericError");
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(
        Boolean(container.querySelector("[data-document-reconcile-conflict]")),
      ).toBe(replacement !== null);
    },
  );

  it("restores a verified draft without review when only the page title changed", async () => {
    const renamed = {
      ...page,
      title: "Peer title",
      updatedAt: "v3",
      revision: "body:0:hash-saved",
      contentHash: "hash-saved",
    };
    state.draft = {
      title: "Peer title",
      content: "Edited body",
      version: 2,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "hash-saved",
      loadedContentWasEmpty: 0,
      editorSessionId: "closed-editor",
      editGeneration: 4,
    };
    state.entries = [
      {
        scope: {
          accountId: "writer@example.test",
          orgId: "org",
          documentId: "page",
          writerId: "closed-editor",
        },
        snapshot: {
          title: "Saved",
          baseTitle: "Saved",
          content: "Edited body",
          baseContent: "Saved body",
          baseUpdatedAt: "v2",
          baseRevision: "body:0:hash-saved",
          authoredBaseContent: "Saved body",
          authoredBaseRevision: "body:0:hash-saved",
          editGeneration: 4,
        },
        writtenAt: 1,
      },
    ];
    state.update.mockImplementation(async () => {
      state.draft = null;
      return {
        ...renamed,
        content: "Edited body",
        revision: "body:1:hash-edited",
        updatedAt: "v4",
      };
    });

    await act(async () => render(renamed));

    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Peer title",
        content: "Edited body",
        baseRevision: "body:0:hash-saved",
      }),
    );
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).toBeNull();
    expect(state.resolve).not.toHaveBeenCalled();
  });

  it("still requires review when the body changed and reverted back to the same hash", async () => {
    const reverted = {
      ...page,
      title: "Peer title",
      updatedAt: "v4",
      revision: "body:2:hash-saved",
      contentHash: "hash-saved",
    };
    state.draft = {
      title: "Peer title",
      content: "Edited body",
      version: 2,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "hash-saved",
      loadedContentWasEmpty: 0,
      editorSessionId: "closed-editor",
      editGeneration: 4,
    };
    state.entries = [
      {
        scope: {
          accountId: "writer@example.test",
          orgId: "org",
          documentId: "page",
          writerId: "closed-editor",
        },
        snapshot: {
          title: "Saved",
          baseTitle: "Saved",
          content: "Edited body",
          baseContent: "Saved body",
          baseUpdatedAt: "v2",
          baseRevision: "body:0:hash-saved",
          authoredBaseContent: "Saved body",
          authoredBaseRevision: "body:0:hash-saved",
          editGeneration: 4,
        },
        writtenAt: 1,
      },
    ];

    await act(async () => render(reverted));

    expect(state.update).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("still requires review when a peer renamed the page and the draft keeps an older title", async () => {
    const renamed = {
      ...page,
      title: "Peer title",
      updatedAt: "v3",
      revision: "body:0:hash-saved",
      contentHash: "hash-saved",
    };
    state.draft = {
      title: "Local title",
      content: "Edited body",
      version: 2,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "hash-saved",
      loadedContentWasEmpty: 0,
      editorSessionId: "closed-editor",
      editGeneration: 4,
    };
    state.entries = [
      {
        scope: {
          accountId: "writer@example.test",
          orgId: "org",
          documentId: "page",
          writerId: "closed-editor",
        },
        snapshot: {
          title: "Local title",
          baseTitle: "Saved",
          content: "Edited body",
          baseContent: "Saved body",
          baseUpdatedAt: "v2",
          baseRevision: "body:0:hash-saved",
          authoredBaseContent: "Saved body",
          authoredBaseRevision: "body:0:hash-saved",
          editGeneration: 4,
        },
        writtenAt: 1,
      },
    ];

    await act(async () => render(renamed));

    expect(state.update).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("files a collaborator's displaced typing as a private page of their own", async () => {
    const typed = "Typed into a deleted block\n\nSaved body";
    const kept = journalDisplacedTyping({
      scope: {
        accountId: "writer@example.test",
        orgId: "org",
        documentId: "page",
      },
      editorSessionId: "closed-editor",
      title: "Saved",
      content: typed,
    });
    state.entries = [
      {
        scope: { ...kept.scope, orgId: "org" },
        snapshot: kept.snapshot,
        writtenAt: 1,
      },
    ];
    state.upsert.mockResolvedValue({
      status: "saved",
      draft: { title: "Saved", content: typed, version: 1 },
    });
    state.resolve.mockResolvedValue({
      status: "resolved",
      choice: "save_separately",
      urlPath: "/page/recovery-copy",
    });
    // The server decides who owns the page; the role read with it can be old.
    await act(async () => render({ ...page, accessRole: "owner" } as Document));

    expect(state.update).not.toHaveBeenCalled();
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ choice: "automatic" }),
    );
    expect(state.entries).toEqual([]);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedSeparately",
      {
        action: expect.objectContaining({
          label: "editor.previewDraftOpenSavedPage",
        }),
      },
    );
  });
});

function LiveEditor({
  onMount,
  sessionId = "live-writer",
}: {
  onMount: () => void;
  sessionId?: string;
}) {
  useRegisterLiveEditorSession(sessionId);
  useEffect(() => {
    onMount();
  }, [onMount]);
  return <textarea defaultValue="Live editor" />;
}

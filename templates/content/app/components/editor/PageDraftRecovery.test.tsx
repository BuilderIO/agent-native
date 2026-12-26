// @vitest-environment happy-dom
import type { Document } from "@shared/api";
import { act, useContext, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  draft: null as null | {
    title: string;
    content: string;
    version: number;
    baseDocumentUpdatedAt: string | null;
    baseContentHash?: string | null;
    loadedContentWasEmpty: number;
    editorSessionId: string | null;
    editGeneration: number | null;
  },
  update: vi.fn(),
  remove: vi.fn(),
  resolve: vi.fn(),
  refetch: vi.fn(),
  verify: vi.fn(),
  readJournal: vi.fn(),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: vi.fn().mockResolvedValue({ draft: null }),
  useSession: () => ({
    session: { email: "writer@example.test", orgId: "org" },
  }),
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
  useResolvePreviewDocumentDraft: () => ({ mutateAsync: state.resolve }),
  useUpdatePreviewDocumentDraft: () => ({ mutateAsync: state.remove }),
}));
vi.mock("./page-draft-journal", () => ({
  liveDraftWriterIds: async () => new Set<string>(),
  readPageDraftJournal: (...args: unknown[]) => state.readJournal(...args),
  listPageDraftJournal: () => [],
  sweepLegacyRetainedPageDraftMarkers: () => undefined,
  clearPageDraftJournal: () => {
    state.readJournal.mockReturnValue(null);
    return true;
  },
}));
vi.mock("./document-save-rebase", () => ({
  saveDocumentWithRebase: vi.fn(),
}));
vi.mock("./DocumentEditorSkeleton", () => ({
  DocumentEditorSkeleton: () => <div data-testid="editor-skeleton" />,
}));

import { LiveEditorSessionContext } from "./live-editor-session";
import { PageDraftRecovery } from "./PageDraftRecovery";

describe("Page draft recovery", () => {
  let root: Root;
  let container: HTMLDivElement;
  const page = {
    id: "page",
    title: "Saved",
    content: "Saved body",
    canEdit: true,
    accessRole: "owner",
    updatedAt: "v2",
    revision: "saved-body-revision",
    contentHash: "sha256:saved-body",
  } as Document;
  const render = (documentFresh = true, document = page) =>
    root.render(
      <PageDraftRecovery document={document} documentFresh={documentFresh}>
        <textarea defaultValue="Live editor" />
      </PageDraftRecovery>,
    );
  function corroborateDraft() {
    const draft = state.draft;
    if (!draft) throw new Error("Missing test draft");
    state.readJournal.mockReturnValue({
      scope: { writerId: draft.editorSessionId },
      snapshot: {
        title: draft.title,
        content: draft.content,
        editGeneration: draft.editGeneration,
        baseTitle: page.title,
        baseContent: page.content,
        baseUpdatedAt: page.updatedAt,
        baseRevision: page.revision,
      },
      writtenAt: 1,
    });
  }
  const otherSessionDraft = {
    title: "Draft",
    content: "Draft body",
    version: 3,
    baseDocumentUpdatedAt: "v1",
    loadedContentWasEmpty: 0,
    editorSessionId: "tab:page",
    editGeneration: 4,
  };
  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    state.draft = null;
    state.refetch.mockResolvedValue({ data: undefined });
    state.verify.mockResolvedValue(undefined);
    state.readJournal.mockReturnValue(null);
    state.update.mockResolvedValue({
      ...page,
      title: "Draft",
      content: "Draft body",
    });
    state.remove.mockResolvedValue({ status: "deleted" });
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

  it("mounts the editor when no draft remains", async () => {
    await act(async () => render());
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  function expectReview() {
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
  }

  it("shows a newly observed draft for review beside the released editor", async () => {
    await act(async () => render());
    expect(container.querySelector("textarea")).not.toBeNull();
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    await act(async () => render());
    expectReview();
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  describe("on a visited page", () => {
    // This open's draft read, held so the test decides when it returns.
    const holdDraftRead = () => {
      let finish = () => {};
      state.verify.mockReturnValue(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      );
      return () => act(async () => finish());
    };

    it("shows the editor before this open's draft read when nothing can need recovering", async () => {
      const finishDraftRead = holdDraftRead();
      await act(async () => render());
      expect(container.querySelector("textarea")).not.toBeNull();

      await finishDraftRead();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(state.resolve).not.toHaveBeenCalled();
    });

    it("waits for the draft read when the journal holds an entry", async () => {
      holdDraftRead();
      state.readJournal.mockReturnValue({
        scope: { writerId: "tab:other" },
        snapshot: { content: "Unsaved", editGeneration: 1 },
        writtenAt: 1,
      });
      await act(async () => render());
      expect(container.querySelector("textarea")).toBeNull();
      expect(
        container.querySelector('[data-testid="editor-skeleton"]'),
      ).not.toBeNull();
    });

    it("waits for the draft read when the journal cannot be read", async () => {
      holdDraftRead();
      state.readJournal.mockImplementation(() => {
        throw new Error("storage refused");
      });
      await act(async () => render());
      expect(container.querySelector("textarea")).toBeNull();
    });

    it("hands a draft this open's read finds to recovery", async () => {
      const finishDraftRead = holdDraftRead();
      await act(async () => render());
      expect(container.querySelector("textarea")).not.toBeNull();

      state.draft = otherSessionDraft;
      await finishDraftRead();
      await act(async () => render());
      expectReview();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("hands a late draft to recovery when its closed editor's journal entry holds it too", async () => {
      const finishDraftRead = holdDraftRead();
      await act(async () => render());
      expect(container.querySelector("textarea")).not.toBeNull();

      // Another tab wrote both, then closed, while this open's read ran.
      state.draft = otherSessionDraft;
      state.readJournal.mockReturnValue({
        scope: { writerId: "tab:page" },
        snapshot: {
          title: "Draft",
          content: "Draft body",
          baseTitle: "Older",
          baseContent: "Older body",
          baseUpdatedAt: null,
          editGeneration: 4,
        },
        writtenAt: 2,
      });
      await finishDraftRead();
      await act(async () => render());
      expectReview();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("leaves the shown editor's own journal entries to it", async () => {
      const finishDraftRead = holdDraftRead();
      const own = {
        scope: { writerId: "tab:live" },
        snapshot: {
          title: "Saved",
          content: "Typed here",
          baseTitle: "Saved",
          baseContent: "Saved body",
          baseUpdatedAt: "v2",
          editGeneration: 1,
        },
        writtenAt: 2,
      };
      const LiveEditor = () => {
        const register = useContext(LiveEditorSessionContext);
        useEffect(() => register?.("tab:live"), [register]);
        return <textarea defaultValue="Live editor" />;
      };
      await act(async () =>
        root.render(
          <PageDraftRecovery document={page}>
            <LiveEditor />
          </PageDraftRecovery>,
        ),
      );
      expect(container.querySelector("textarea")).not.toBeNull();

      // Its writer lock is not seen here (no other tab is open), only the
      // session it registered.
      state.readJournal.mockImplementation(
        (_scope: unknown, skip?: ReadonlySet<string>) =>
          skip?.has("tab:live") ? null : own,
      );
      await finishDraftRead();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(state.resolve).not.toHaveBeenCalled();
      expect(state.remove).not.toHaveBeenCalled();
    });

    it("settles no draft until this open's page read returns", async () => {
      state.draft = otherSessionDraft;
      await act(async () => render(false));
      expect(container.querySelector("textarea")).toBeNull();
      expect(state.resolve).not.toHaveBeenCalled();
      expect(state.update).not.toHaveBeenCalled();
      expect(state.remove).not.toHaveBeenCalled();

      await act(async () => render(true));
      expectReview();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("releases the editor only once this open's page read returns", async () => {
      await act(async () => render(false));
      // Shown from the cached reads, but not yet released over them.
      expect(container.querySelector("textarea")).not.toBeNull();
      state.draft = otherSessionDraft;
      await act(async () => render(false));
      expect(container.querySelector("textarea")).toBeNull();
      expect(state.resolve).not.toHaveBeenCalled();

      await act(async () => render(true));
      expectReview();
      expect(container.querySelector("textarea")).not.toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });
  });

  it("restores an identified draft against its matching canonical base", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    corroborateDraft();
    await act(async () => render());
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({
        baseUpdatedAt: "v2",
        editorSessionId: "tab:page",
        editorEditGeneration: 5,
        baseRevision: "saved-body-revision",
        authoredBaseRevision: "saved-body-revision",
        authoredBaseContent: "Saved body",
        authoredCandidateContent: "Draft body",
        browserSaveAttemptId: expect.any(String),
      }),
    );
    expect(state.resolve).not.toHaveBeenCalled();
  });

  it("offers an already preserved restore for review without a second History entry", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.update.mockResolvedValue({
      preservationRequired: true,
      document: page,
      reason: "structure",
      checkpointId: "checkpoint",
    });

    corroborateDraft();
    await act(async () => render());
    expect(state.update).toHaveBeenCalledOnce();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("requires review when the page moves during a verified restore", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.update.mockResolvedValue({
      conflict: true,
      document: { ...page, content: "Newer body", updatedAt: "v3" },
    });

    corroborateDraft();
    await act(async () => render());
    expect(state.update).toHaveBeenCalledOnce();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("keeps the proof and asks for review after an unconfirmed restore", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.update.mockRejectedValueOnce(new Error("Failed query: rollback"));

    corroborateDraft();
    await act(async () => render());
    expect(state.update).toHaveBeenCalledOnce();
    expect(state.resolve).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-document-reconcile-conflict]"),
    ).not.toBeNull();
  });

  it("files a draft again against a page that changed while it was being filed", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.resolve.mockResolvedValueOnce({
      status: "document_conflict",
      document: { ...page, description: "Touched", updatedAt: "v3" },
    });

    await act(async () => renderLive());

    expect(state.resolve).toHaveBeenCalledTimes(2);
    expect(state.resolve).toHaveBeenLastCalledWith(
      expect.objectContaining({
        choice: "automatic",
        expectedDraftVersion: 3,
        expectedDocumentUpdatedAt: "v3",
      }),
    );
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedToHistory",
    );
    expect(container.textContent).not.toContain("empty.genericError");
  });

  it("offers only a retry when the page keeps changing while a draft is filed", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    for (const updatedAt of ["v3", "v4", "v5"])
      state.resolve.mockResolvedValueOnce({
        status: "document_conflict",
        document: { ...page, updatedAt },
      });

    await act(async () => renderLive());

    expect(state.resolve).toHaveBeenCalledTimes(3);
    expect(container.textContent).toContain("empty.genericError");
    expect(container.querySelectorAll("button")).toHaveLength(1);
  });

  it("offers only a retry when filing a live page draft fails", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.resolve.mockRejectedValueOnce(new Error("offline"));

    await act(async () => renderLive());

    expect(state.remove).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).toBeNull();
    expect(container.textContent).toContain("empty.genericError");
    expect(container.querySelectorAll("button")).toHaveLength(1);

    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
    });
    expect(state.resolve).toHaveBeenCalledTimes(2);
  });

  it("does not reopen recovery when Use saved already superseded the draft generation", async () => {
    state.draft = {
      title: "Draft",
      content: "Discarded draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: "sha256:saved-body",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.update.mockResolvedValue({
      superseded: true,
      id: "page",
      document: page,
      editorSessionId: "tab:page",
      editGeneration: 4,
      discardedGeneration: 4,
    });

    corroborateDraft();
    await act(async () => render());

    expect(state.update).toHaveBeenCalledTimes(1);
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.refetch).toHaveBeenCalled();
    expect(container.textContent).not.toContain("empty.genericError");
  });

  // Unlinked drafts are filed automatically only on live pages.
  const renderLive = () => render(true, { ...page, writePath: "live_copy" });
  it("preserves an unrebased newer-base draft in History without showing a conflict", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    await act(async () => renderLive());
    expect(state.update).not.toHaveBeenCalled();
    expect(state.resolve).toHaveBeenCalledWith({
      choice: "automatic",
      documentId: "page",
      expectedDraftVersion: 3,
      expectedDraftTitle: "Draft",
      expectedDraftContent: "Draft body",
      expectedDocumentUpdatedAt: "v2",
    });
    expect(
      container.querySelector('[role="status"]')?.textContent ?? "",
    ).not.toContain("editor.previewDraftConflict");
  });

  it("frees the draft slot when the draft it just resolved was written again", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "other-browser:page",
      editGeneration: 0,
    };
    // Resolving finds the claim that already keeps it, so the row stays.
    state.refetch.mockImplementation(async () => ({
      data: { draft: state.draft },
    }));
    state.remove.mockImplementation(async () => {
      state.draft = null;
      return { status: "deleted" };
    });
    await act(async () => renderLive());
    expect(state.resolve).toHaveBeenCalledOnce();
    expect(state.remove).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "delete",
        documentId: "page",
        expectedVersion: 3,
        expectedContent: "Draft body",
        expectedEditorSessionId: "other-browser:page",
        expectedEditGeneration: 0,
      }),
    );
  });

  it("keeps a different draft another editor wrote after the one it resolved", async () => {
    state.draft = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "other-browser:page",
      editGeneration: 0,
    };
    state.refetch.mockResolvedValue({
      data: { draft: { ...state.draft, content: "Newer body" } },
    });
    await act(async () => renderLive());
    expect(state.resolve).toHaveBeenCalled();
    expect(state.remove).not.toHaveBeenCalled();
  });

  it.each([
    [
      "was written on another body at the page's timestamp",
      "sha256:other-body",
    ],
    ["cannot name the body it was written on", null],
  ])(
    "preserves a draft in History when it %s",
    async (_case, baseContentHash) => {
      state.draft = {
        title: "Draft",
        content: "Draft body",
        version: 3,
        baseDocumentUpdatedAt: "v2",
        baseContentHash,
        loadedContentWasEmpty: 0,
        editorSessionId: "tab:page",
        editGeneration: 4,
      };
      await act(async () => renderLive());
      expect(state.update).not.toHaveBeenCalled();
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({
          choice: "automatic",
          expectedDraftContent: "Draft body",
          expectedDocumentUpdatedAt: "v2",
        }),
      );
    },
  );

  it("discards a newer-base draft the saved page already holds", async () => {
    state.draft = {
      title: "Saved",
      content: "Saved body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    await act(async () => renderLive());
    expect(state.resolve).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.remove).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "delete",
        expectedVersion: 3,
        expectedContent: "Saved body",
        ifPageHoldsDraft: true,
      }),
    );
    expect(container.textContent).not.toContain("empty.genericError");
  });

  it("keeps a draft the page held when the stored page moves before the delete", async () => {
    state.draft = {
      title: "Saved",
      content: "Saved body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.remove.mockResolvedValue({ status: "conflict", draft: state.draft });
    await act(async () => renderLive());
    expect(state.remove).toHaveBeenCalledWith(
      expect.objectContaining({ ifPageHoldsDraft: true }),
    );
    expect(state.refetch).toHaveBeenCalled();
    expect(container.textContent).not.toContain("empty.genericError");
  });

  it("discards a draft instead of offering it beside a newer page that holds it", async () => {
    state.draft = {
      title: "Saved",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    state.resolve.mockResolvedValue({
      status: "document_conflict",
      document: { ...page, content: "Draft body", updatedAt: "v3" },
    });
    await act(async () => renderLive());
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ choice: "automatic" }),
    );
    expect(state.remove).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "delete",
        expectedVersion: 3,
        ifPageHoldsDraft: true,
      }),
    );
    expect(container.textContent).not.toContain("empty.genericError");
  });

  describe("a stored draft an editor left when its save got no answer", () => {
    const newer = {
      ...page,
      content: "Opening line. Typedx\nNeighbour line. Agent",
    };
    const left = (content: string) => {
      state.draft = {
        ...otherSessionDraft,
        title: "Saved",
        content,
        baseContentHash: null,
      };
    };

    it("goes to History beside the open editor when the page has all its text", async () => {
      left("Opening line. Typed\nNeighbour line.");
      await act(async () => render(true, newer));
      expect(state.resolve).toHaveBeenCalledOnce();
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({
          choice: "automatic",
          expectedDraftContent: "Opening line. Typed\nNeighbour line.",
        }),
      );
      expect(toast.success).toHaveBeenCalledWith(
        "editor.previewDraftSavedToHistory",
      );
      expect(
        container.querySelector("[data-document-reconcile-conflict]"),
      ).toBeNull();
      expect(container.querySelector("textarea")).not.toBeNull();
    });

    it("stays for review when the page lacks one of its words", async () => {
      left("Opening line. Typed more\nNeighbour line.");
      await act(async () => render(true, newer));
      expectReview();
    });

    it("leaves the editor open when History can't take it, and tries again after the next save", async () => {
      left("Opening line. Typed\nNeighbour line.");
      state.resolve.mockRejectedValueOnce(new Error("offline"));
      await act(async () => render(true, newer));
      const editor = container.querySelector("textarea");
      expect(editor).not.toBeNull();
      expect(state.resolve).toHaveBeenCalledOnce();
      await act(async () => render(true, { ...newer, updatedAt: "v3" }));
      expect(state.resolve).toHaveBeenCalledTimes(2);
      expect(container.querySelector("textarea")).toBe(editor);
    });
  });

  it("moves a legacy draft to History without blocking the editor", async () => {
    state.draft = {
      title: "Legacy draft",
      content: "Legacy body",
      version: 7,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: null,
      editGeneration: null,
    };
    await act(async () => renderLive());
    expect(state.resolve).toHaveBeenCalledWith({
      choice: "automatic",
      documentId: "page",
      expectedDraftVersion: 7,
      expectedDraftTitle: "Legacy draft",
      expectedDraftContent: "Legacy body",
      expectedDocumentUpdatedAt: "v2",
    });
    expect(container.querySelector("textarea")).not.toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("saves a collaborator's legacy draft as a page of their own, not in History", async () => {
    state.draft = {
      title: "Legacy draft",
      content: "Legacy body",
      version: 7,
      baseDocumentUpdatedAt: "v1",
      loadedContentWasEmpty: 0,
      editorSessionId: null,
      editGeneration: null,
    };
    state.resolve.mockResolvedValue({
      status: "resolved",
      choice: "save_separately",
      urlPath: "/page/recovery-copy",
    });
    await act(async () => renderLive());
    expect(state.resolve).toHaveBeenCalledWith(
      expect.objectContaining({
        choice: "automatic",
        documentId: "page",
      }),
    );
    expect(toast.success).toHaveBeenCalledWith(
      "editor.previewDraftSavedSeparately",
      {
        action: expect.objectContaining({
          label: "editor.previewDraftOpenSavedPage",
        }),
      },
    );
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  it("offers only a retry when filing a legacy draft fails", async () => {
    state.draft = {
      title: "Legacy draft",
      content: "Legacy body",
      version: 7,
      baseDocumentUpdatedAt: null,
      loadedContentWasEmpty: 0,
      editorSessionId: null,
      editGeneration: null,
    };
    state.resolve.mockRejectedValueOnce(new Error("offline"));
    await act(async () => renderLive());
    expect(state.remove).not.toHaveBeenCalled();
    expect(container.querySelector("textarea")).toBeNull();
    expect(container.textContent).toContain("empty.genericError");
    expect(container.querySelectorAll("button")).toHaveLength(1);
    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
    });
    expect(state.resolve).toHaveBeenCalledTimes(2);
    expect(state.resolve).toHaveBeenLastCalledWith(
      expect.objectContaining({ choice: "automatic" }),
    );
  });

  it("keeps the editor mounted and reports failure in the review bar when a choice fails", async () => {
    state.draft = otherSessionDraft;
    state.resolve.mockRejectedValueOnce(new Error("offline"));
    await act(async () => render());
    expectReview();
    expect(container.querySelector("textarea")).not.toBeNull();

    const reviewBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("editor.reconcileReview"),
    );
    expect(reviewBtn).toBeDefined();
    await act(async () => {
      reviewBtn?.click();
    });
    const useSavedBtn = Array.from(
      document.body.querySelectorAll("button"),
    ).find((btn) => btn.textContent.includes("editor.previewDraftUseSaved"));
    expect(useSavedBtn).toBeDefined();
    await act(async () => {
      useSavedBtn?.click();
    });

    // Editor stays mounted and the review bar reports the failure instead of
    // replacing the page with QueryErrorState.
    expect(container.querySelector("textarea")).not.toBeNull();
    expect(container.textContent).not.toContain("empty.genericError");
    const bar = container.querySelector("[data-document-reconcile-conflict]");
    expect(bar).not.toBeNull();
    expect(bar?.textContent).toContain("editor.reconcileSaveFailed");
    expect(toast.error).toHaveBeenCalledWith("editor.reconcileSaveFailed");

    // Retrying the choice succeeds without having unmounted the editor.
    await act(async () => {
      useSavedBtn?.click();
    });
    expect(state.resolve).toHaveBeenCalledTimes(2);
    expect(container.querySelector("textarea")).not.toBeNull();
  });

  describe("on a page whose body is written through its live copy", () => {
    const identified = {
      title: "Draft",
      content: "Draft body",
      version: 3,
      baseDocumentUpdatedAt: "v2",
      baseContentHash: page.contentHash,
      loadedContentWasEmpty: 0,
      editorSessionId: "tab:page",
      editGeneration: 4,
    };
    const renderPage = (writePath: NonNullable<Document["writePath"]>) =>
      root.render(
        <PageDraftRecovery document={{ ...page, writePath }}>
          <textarea defaultValue="Live editor" />
        </PageDraftRecovery>,
      );

    it("files a draft to History instead of saving it over the page", async () => {
      state.draft = identified;
      await act(async () => renderPage("live_copy"));
      expect(state.update).not.toHaveBeenCalled();
      expect(state.resolve).toHaveBeenCalledWith(
        expect.objectContaining({
          choice: "automatic",
          expectedDraftVersion: 3,
          expectedDraftContent: "Draft body",
        }),
      );
    });

    it("offers only a retry when filing the draft fails", async () => {
      state.draft = identified;
      state.resolve.mockRejectedValueOnce(new Error("offline"));
      await act(async () => renderPage("live_copy"));
      expect(container.textContent).toContain("empty.genericError");

      await act(async () => {
        container.querySelector<HTMLButtonElement>("button")?.click();
      });
      expect(state.resolve).toHaveBeenCalledTimes(2);
      expect(state.resolve).toHaveBeenLastCalledWith(
        expect.objectContaining({ choice: "automatic" }),
      );
      expect(state.update).not.toHaveBeenCalled();
    });

    it("retries Use saved version when page metadata changes while resolving", async () => {
      state.draft = {
        ...identified,
        baseContentHash: page.contentHash ?? null,
      };
      state.resolve
        .mockResolvedValueOnce({
          status: "document_conflict",
          document: { ...page, updatedAt: "v3" },
        })
        .mockResolvedValueOnce({
          status: "resolved",
          choice: "use_saved",
        });
      await act(async () => renderPage("legacy"));
      const reviewBtn = Array.from(
        container.querySelectorAll<HTMLButtonElement>("button"),
      ).find((btn) => btn.textContent.includes("editor.reconcileReview"));
      expect(reviewBtn).toBeDefined();
      await act(async () => {
        reviewBtn?.click();
      });
      const useSavedBtn = Array.from(
        document.body.querySelectorAll<HTMLButtonElement>("button"),
      ).find((btn) => btn.textContent.includes("editor.previewDraftUseSaved"));
      expect(useSavedBtn).toBeDefined();
      await act(async () => {
        useSavedBtn?.click();
      });
      expect(state.resolve).toHaveBeenCalledTimes(2);
      expect(state.resolve).toHaveBeenLastCalledWith(
        expect.objectContaining({
          choice: "use_saved",
          expectedDocumentUpdatedAt: "v3",
        }),
      );
    });

    it("still restores a draft over a page that writes the legacy way", async () => {
      state.draft = identified;
      corroborateDraft();
      await act(async () => renderPage("legacy"));
      expect(state.update).toHaveBeenCalledWith(
        expect.objectContaining({ content: "Draft body" }),
      );
      expect(state.resolve).not.toHaveBeenCalled();
    });
  });
});

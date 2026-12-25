import type { Document } from "@shared/api";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  PageDraftJournalEntry,
  PageDraftJournalSnapshot,
} from "../editor/page-draft-journal";
import {
  holdPageDraftWriter,
  readPageDraftJournal,
  writePageDraftJournal,
} from "../editor/page-draft-journal";
import {
  mergeCreatedDocumentWithDraft,
  notifyCreatedPageReplaySettled,
  prepareCreatedDraftReplay,
  readDocumentBeforeCreateDiscard,
  readReplayableDraft,
  replayCreatedPageDraft,
  resolveCreatedDraftReplayOutcome,
  retryCreateAfterDraftRead,
  retryCreateAfterIntentWrite,
} from "./DocumentSidebar";

function createdDocument(overrides: Partial<Document> = {}): Document {
  return {
    id: "page-1",
    parentId: null,
    title: "",
    content: "",
    icon: null,
    position: 0,
    isFavorite: false,
    hideFromSearch: false,
    createdAt: "2026-10-08T12:00:00.000Z",
    updatedAt: "2026-10-08T12:00:00.000Z",
    revision: "created-revision",
    ...overrides,
  };
}

function draftEntry(
  snapshot: Partial<PageDraftJournalSnapshot> = {},
): PageDraftJournalEntry {
  return {
    scope: {
      accountId: "writer@example.test",
      orgId: "org-1",
      documentId: "page-1",
      writerId: "tab-1",
    },
    snapshot: {
      title: "Recovered title",
      content: "Recovered body",
      baseTitle: "",
      baseContent: "",
      baseUpdatedAt: null,
      editGeneration: 4,
      ...snapshot,
    },
    writtenAt: 1,
  };
}

describe("document sidebar create recovery", () => {
  it("preserves committed pages when a failed create is discarded", async () => {
    const document = createdDocument({ id: "committed-page" });

    await expect(
      readDocumentBeforeCreateDiscard(async () => document),
    ).resolves.toEqual({ kind: "committed", document });
  });

  it("treats only a confirmed 404 as an uncommitted create", async () => {
    const notFound = Object.assign(new Error("not found"), { status: 404 });
    const unavailable = Object.assign(new Error("unavailable"), {
      status: 503,
    });

    await expect(
      readDocumentBeforeCreateDiscard(async () => {
        throw notFound;
      }),
    ).resolves.toEqual({ kind: "missing" });
    await expect(
      readDocumentBeforeCreateDiscard(async () => {
        throw unavailable;
      }),
    ).rejects.toBe(unavailable);
  });

  describe("retrying another tab's pending create", () => {
    const scope = { accountId: "writer@example.test", orgId: "org-1" };
    const intent = {
      id: "page-1",
      parentId: null,
      spaceId: null,
      createdAt: "2026-10-08T12:00:00.000Z",
      status: "pending" as const,
    };
    const noDraft = () => null;
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    function stubIntentStorage() {
      vi.stubGlobal("window", { localStorage: { setItem: vi.fn() } });
    }

    it("answers it with the page the server already has", async () => {
      stubIntentStorage();
      const committed = createdDocument({ content: "Saved by the other tab" });
      const create = vi.fn(async () => createdDocument());

      await expect(
        retryCreateAfterIntentWrite(
          scope,
          intent,
          noDraft,
          async () => committed,
          create,
        ),
      ).resolves.toEqual({ created: committed, draft: null });
      expect(create).not.toHaveBeenCalled();
    });

    it("sends it only after the server confirms the page is missing", async () => {
      stubIntentStorage();
      const created = createdDocument();
      const notFound = Object.assign(new Error("not found"), { status: 404 });
      const unavailable = Object.assign(new Error("unavailable"), {
        status: 503,
      });
      const create = vi.fn(async () => created);

      await expect(
        retryCreateAfterIntentWrite(
          scope,
          intent,
          noDraft,
          async () => {
            throw notFound;
          },
          create,
        ),
      ).resolves.toEqual({ created, draft: null });
      expect(create).toHaveBeenCalledOnce();

      await expect(
        retryCreateAfterIntentWrite(
          scope,
          intent,
          noDraft,
          async () => {
            throw unavailable;
          },
          create,
        ),
      ).rejects.toBe(unavailable);
      expect(create).toHaveBeenCalledOnce();
    });
  });

  it("overlays a restored draft onto the create response without losing server metadata", () => {
    const created = createdDocument();

    expect(mergeCreatedDocumentWithDraft(created, draftEntry())).toMatchObject({
      id: created.id,
      title: "Recovered title",
      content: "Recovered body",
      revision: created.revision,
      updatedAt: created.updatedAt,
    });
  });

  it("replays a draft against the actual blank create revision when its original base matches", () => {
    const created = createdDocument();
    const replay = prepareCreatedDraftReplay(created, draftEntry());

    expect(replay).not.toBeNull();
    expect(replay?.snapshot).toMatchObject({
      title: "Recovered title",
      content: "Recovered body",
      baseTitle: "",
      baseContent: "",
      baseUpdatedAt: created.updatedAt,
      baseRevision: created.revision,
      authoredBaseRevision: created.revision,
      authoredBaseContent: "",
      authoredCandidateContent: "Recovered body",
    });
    expect(replay?.request).toMatchObject({
      id: created.id,
      title: "Recovered title",
      content: "Recovered body",
      baseTitle: "",
      baseUpdatedAt: created.updatedAt,
      loadedUpdatedAt: created.updatedAt,
      baseRevision: created.revision,
      editorSessionId: "tab-1",
      editorEditGeneration: 4,
      authoredBaseRevision: created.revision,
      authoredBaseContent: "",
      authoredCandidateContent: "Recovered body",
    });
  });

  it("preserves the journal's original base when it differs from the create response", () => {
    const created = createdDocument();
    const originalBase = draftEntry({
      baseTitle: "Previously saved title",
      baseContent: "Previously saved body",
      baseUpdatedAt: "2026-10-07T12:00:00.000Z",
      baseRevision: "original-revision",
      authoredBaseRevision: "original-revision",
      authoredBaseContent: "Previously saved body",
      authoredCandidateContent: "Recovered body",
    });
    const replay = prepareCreatedDraftReplay(created, originalBase);

    expect(replay?.snapshot).toMatchObject({
      baseTitle: "Previously saved title",
      baseContent: "Previously saved body",
      baseUpdatedAt: "2026-10-07T12:00:00.000Z",
      baseRevision: "original-revision",
    });
    expect(replay?.request).toMatchObject({
      baseTitle: "Previously saved title",
      baseUpdatedAt: "2026-10-07T12:00:00.000Z",
      loadedUpdatedAt: "2026-10-07T12:00:00.000Z",
      baseRevision: "original-revision",
      authoredBaseRevision: "original-revision",
      authoredBaseContent: "Previously saved body",
    });
  });

  it("confirms a displaced-preserved replay answer so the created page opens with a History notice instead of looping Retry", () => {
    const serverDoc = {
      ...createdDocument({
        title: "Recovered title",
        content: "Agent version",
      }),
      urlPath: "/page/page-1",
      softDeletedDatabaseIds: [] as string[],
    };
    const displacedByOutcome = {
      ...serverDoc,
      bodyIntentOutcome: {
        status: "displaced-preserved" as const,
        displacedCheckpointId: "cp-1",
      },
    };
    const displacedByReceipt = {
      ...serverDoc,
      browserSaveAttempt: {
        attemptId: "attempt-1",
        result: "displaced-preserved" as const,
        revision: "body:2:sha256:server",
        updatedAt: serverDoc.updatedAt,
        displacedCheckpointId: "cp-1",
      },
    };
    const snapshot = {
      title: "Recovered title",
      content: "Recovered body",
    };

    expect(
      resolveCreatedDraftReplayOutcome(displacedByOutcome, snapshot),
    ).toEqual({
      kind: "confirmed",
      document: displacedByOutcome,
      displacedPreservedToHistory: true,
    });
    expect(
      resolveCreatedDraftReplayOutcome(displacedByReceipt, snapshot),
    ).toEqual({
      kind: "confirmed",
      document: displacedByReceipt,
      displacedPreservedToHistory: true,
    });

    // Normal applied merge confirms without the displaced History notice.
    const mergedDoc = {
      ...serverDoc,
      content: "Agent version + Recovered body",
      bodyIntentOutcome: { status: "applied" as const },
    };
    expect(resolveCreatedDraftReplayOutcome(mergedDoc, snapshot)).toEqual({
      kind: "confirmed",
      document: mergedDoc,
      displacedPreservedToHistory: false,
    });

    // Genuine conflicts or mismatched body without applied/displaced remain retryable.
    expect(
      resolveCreatedDraftReplayOutcome(
        { conflict: true, id: serverDoc.id, document: serverDoc },
        snapshot,
      ),
    ).toEqual({ kind: "retryable-failure" });
    expect(resolveCreatedDraftReplayOutcome(serverDoc, snapshot)).toEqual({
      kind: "retryable-failure",
    });
  });

  it("clears the journal on a displaced-preserved replay and offers Open page without stealing focus", async () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        get length() {
          return values.size;
        },
        getItem: (key: string) => values.get(key) ?? null,
        key: (index: number) => Array.from(values.keys())[index] ?? null,
        removeItem: (key: string) => values.delete(key),
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    try {
      const created = createdDocument();
      const draft = draftEntry();
      const written = writePageDraftJournal({
        scope: draft.scope,
        snapshot: draft.snapshot,
      });
      const serverDoc = {
        ...createdDocument({
          title: "Recovered title",
          content: "Agent version",
        }),
        urlPath: "/page/page-1",
        softDeletedDatabaseIds: [] as string[],
        bodyIntentOutcome: {
          status: "displaced-preserved" as const,
          displacedCheckpointId: "cp-1",
        },
      };
      const updateDocument = vi.fn(async () => serverDoc);

      const replayed = await replayCreatedPageDraft({
        created,
        draft: written,
        updateDocument,
        failureMessage: "Failed to save",
      });

      expect(updateDocument).toHaveBeenCalledOnce();
      expect(replayed).toEqual({
        document: serverDoc,
        displacedPreservedToHistory: true,
      });
      expect(readPageDraftJournal(draft.scope)).toBeNull();

      // When working on another page, dismiss the retry toast, stay put, and offer Open page.
      const dismissToast = vi.fn();
      const showSuccessToast = vi.fn();
      const openPage = vi.fn();
      notifyCreatedPageReplaySettled({
        retryToastId: "create-page-retry-page-1",
        documentId: created.id,
        currentPathname: "/page/other-page",
        displacedPreservedToHistory: true,
        savedToHistoryMessage: "Your edits were saved to Version History",
        openPageLabel: "Open page",
        openPage,
        dismissToast,
        showSuccessToast,
      });

      expect(dismissToast).toHaveBeenCalledWith("create-page-retry-page-1");
      expect(openPage).not.toHaveBeenCalled();
      expect(showSuccessToast).toHaveBeenCalledWith(
        "Your edits were saved to Version History",
        {
          action: expect.objectContaining({
            label: "Open page",
          }),
        },
      );
      const toastOptions = showSuccessToast.mock.calls[0]?.[1] as
        | { action?: { label: string; onClick: () => void } }
        | undefined;
      toastOptions?.action?.onClick();
      expect(openPage).toHaveBeenCalledWith(created.id);

      // When already on the created page, show the History notice without an Open page button.
      showSuccessToast.mockClear();
      openPage.mockClear();
      notifyCreatedPageReplaySettled({
        retryToastId: "create-page-retry-page-1",
        documentId: created.id,
        currentPathname: "/page/page-1",
        displacedPreservedToHistory: true,
        savedToHistoryMessage: "Your edits were saved to Version History",
        openPageLabel: "Open page",
        openPage,
        dismissToast,
        showSuccessToast,
      });

      expect(openPage).not.toHaveBeenCalled();
      expect(showSuccessToast).toHaveBeenCalledWith(
        "Your edits were saved to Version History",
        undefined,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not invoke create when the draft journal is unreadable", async () => {
    const journalError = new Error("journal unavailable");
    const read = vi.fn(() => {
      throw journalError;
    });
    const create = vi.fn(async () => createdDocument());

    await expect(retryCreateAfterDraftRead(read, create)).rejects.toBe(
      journalError,
    );
    expect(read).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
  });

  it("still retries creation when browser storage cannot refresh the intent", async () => {
    const storageError = new DOMException(
      "Storage is full.",
      "QuotaExceededError",
    );
    const storage = {
      setItem: vi.fn(() => {
        throw storageError;
      }),
    } as unknown as Storage;
    vi.stubGlobal("window", { localStorage: storage });
    const storageWarning = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const created = createdDocument();
    const read = vi.fn<() => PageDraftJournalEntry | null>(() => null);
    const create = vi.fn(async () => created);

    try {
      await expect(
        retryCreateAfterIntentWrite(
          { accountId: "writer@example.test", orgId: "org-1" },
          {
            id: created.id,
            parentId: null,
            spaceId: null,
            createdAt: "2026-10-08T12:00:00.000Z",
            status: "failed",
          },
          read,
          async () => {
            throw Object.assign(new Error("not found"), { status: 404 });
          },
          create,
        ),
      ).resolves.toEqual({ created, draft: null });
      expect(create).toHaveBeenCalledOnce();
      expect(storageWarning).toHaveBeenCalledWith(
        expect.stringContaining("attempting server creation anyway"),
        expect.any(Error),
      );
    } finally {
      vi.unstubAllGlobals();
      storageWarning.mockRestore();
    }
  });

  it("returns the journal snapshot read after create for replay", async () => {
    const initialDraft = draftEntry({ content: "Initial body" });
    const latestDraft = draftEntry({
      content: "Latest body",
      editGeneration: 5,
    });
    const read = vi
      .fn<() => PageDraftJournalEntry | null>()
      .mockReturnValueOnce(initialDraft)
      .mockReturnValueOnce(latestDraft);

    const result = await retryCreateAfterDraftRead(read, async () => "created");

    expect(result).toEqual({ created: "created", draft: latestDraft });
    expect(read).toHaveBeenCalledTimes(2);
  });

  describe("the draft it replays", () => {
    const held = new Set<string>();
    const values = new Map<string, string>();
    const scope = {
      accountId: "writer@example.test",
      orgId: null,
      documentId: "page-1",
    };
    afterEach(() => {
      vi.unstubAllGlobals();
      held.clear();
      values.clear();
    });

    function writeDrafts() {
      vi.stubGlobal("window", {
        localStorage: {
          get length() {
            return values.size;
          },
          getItem: (key: string) => values.get(key) ?? null,
          key: (index: number) => Array.from(values.keys())[index] ?? null,
          removeItem: (key: string) => values.delete(key),
          setItem: (key: string, value: string) => values.set(key, value),
        },
      });
      vi.stubGlobal("navigator", {
        locks: {
          request: async (name: string, callback: () => Promise<void>) => {
            held.add(name);
            await callback();
          },
          query: async () => ({ held: [...held].map((name) => ({ name })) }),
        },
      });
      const snapshot = {
        title: "",
        content: "",
        baseTitle: "",
        baseContent: "",
        baseUpdatedAt: null,
        editGeneration: 1,
      };
      // The open tab's draft is the older one, so it is read first unless skipped.
      const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
      writePageDraftJournal({
        scope: { ...scope, writerId: "open-tab" },
        snapshot: { ...snapshot, content: "Open editor's draft" },
      });
      now.mockReturnValue(2_000);
      writePageDraftJournal({
        scope: { ...scope, writerId: "closed-tab" },
        snapshot: { ...snapshot, content: "Orphaned draft" },
      });
      now.mockRestore();
    }

    it("skips a draft whose editor is open in another tab", async () => {
      writeDrafts();
      holdPageDraftWriter("open-tab");
      await new Promise((resolve) => setTimeout(resolve, 0));

      const read = readReplayableDraft(scope);
      expect((await read())?.snapshot.content).toBe("Orphaned draft");
    });

    it("asks again which editors are open on each read", async () => {
      writeDrafts();
      const read = readReplayableDraft(scope);
      expect((await read())?.snapshot.content).toBe("Open editor's draft");

      // The editor opens while the page is being created.
      holdPageDraftWriter("open-tab");
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect((await read())?.snapshot.content).toBe("Orphaned draft");
    });

    it("skips a draft whose editor opened between the lock query and the read", async () => {
      writeDrafts();
      const query = navigator.locks.query.bind(navigator.locks);
      vi.spyOn(navigator.locks, "query").mockImplementationOnce(async () => {
        const answer = await query();
        holdPageDraftWriter("open-tab");
        return answer;
      });

      const read = readReplayableDraft(scope);
      expect((await read())?.snapshot.content).toBe("Orphaned draft");
    });
  });
});

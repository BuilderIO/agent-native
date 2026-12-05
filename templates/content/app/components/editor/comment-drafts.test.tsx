// @vitest-environment happy-dom

import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CommentDraftProvider,
  CommentHistoryScrollContainer,
  commentDraftStorageKey,
  useCommentDraft,
  useCommentDraftContext,
  useCommentPanelSession,
  type CommentDraft,
} from "./comment-drafts";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("comment drafts", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  let currentDraft: ReturnType<typeof useCommentDraft> | null = null;
  let currentPanel: ReturnType<typeof useCommentPanelSession> | null = null;
  let currentContext: ReturnType<typeof useCommentDraftContext> | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    currentDraft = null;
    currentPanel = null;
    currentContext = null;
    window.localStorage.clear();
  });

  function Probe({
    draftKey,
    initial,
  }: {
    draftKey: string;
    initial?: CommentDraft;
  }) {
    currentDraft = useCommentDraft(draftKey, initial);
    currentContext = useCommentDraftContext();
    currentPanel = useCommentPanelSession();
    return <div>{currentDraft.draft.text}</div>;
  }

  function render(args: {
    documentId?: string;
    email?: string;
    orgId?: string;
    draftKey?: string;
    initial?: CommentDraft;
    showProbe?: boolean;
  }) {
    container ??= document.createElement("div");
    if (!container.isConnected) document.body.appendChild(container);
    root ??= createRoot(container);
    act(() => {
      root!.render(
        <CommentDraftProvider
          documentId={args.documentId ?? "document-a"}
          currentUserEmail={args.email ?? "person@example.com"}
          currentUserOrgId={args.orgId ?? "org-a"}
        >
          {args.showProbe === false ? null : (
            <Probe
              draftKey={args.draftKey ?? "reply:thread-a"}
              initial={args.initial}
            />
          )}
        </CommentDraftProvider>,
      );
    });
  }

  it("preserves drafts and filter context while presentation children remount", () => {
    render({});
    act(() => {
      currentDraft!.setText((text) => `${text}kept reply`);
      currentDraft!.setMentions((mentions) => [
        ...mentions,
        { email: "reviewer@example.com", name: "Reviewer" },
      ]);
      currentPanel!.setHistoryStatus("resolved");
      currentPanel!.setHistoryAuthor("reviewer@example.com");
      currentDraft!.setAiDraft({
        selection: {
          model: "openai/gpt-5.6-sol",
          engine: "openai",
          provider: "openai",
        },
        mode: "apply-resolve",
      });
    });

    render({ showProbe: false });
    render({});

    expect(currentDraft!.draft).toMatchObject({
      text: "kept reply",
      mentions: [{ email: "reviewer@example.com", name: "Reviewer" }],
      aiDraft: {
        selection: {
          model: "openai/gpt-5.6-sol",
          engine: "openai",
          provider: "openai",
        },
        mode: "apply-resolve",
      },
    });
    expect(currentPanel).toMatchObject({
      historyStatus: "resolved",
      historyAuthor: "reviewer@example.com",
    });
  });

  describe("Discussion scroll", () => {
    let renders = 0;
    function RenderCounter() {
      useCommentDraftContext();
      renders += 1;
      return null;
    }

    function renderDiscussion(showPanel = true, showThreads = true) {
      const host = (container ??= document.createElement("div"));
      if (!host.isConnected) document.body.appendChild(host);
      const reactRoot = (root ??= createRoot(host));
      act(() => {
        reactRoot.render(
          <CommentDraftProvider
            documentId="document-a"
            currentUserEmail="person@example.com"
            currentUserOrgId="org-a"
          >
            <RenderCounter />
            {showPanel ? (
              <CommentHistoryScrollContainer data-testid="discussion">
                {showThreads ? <div style={{ height: 4000 }} /> : null}
              </CommentHistoryScrollContainer>
            ) : null}
          </CommentDraftProvider>,
        );
      });
      return host.querySelector<HTMLElement>('[data-testid="discussion"]');
    }

    function openDiscussion() {
      const panel = renderDiscussion();
      if (!panel) throw new Error("The Discussion scroller didn't render");
      return panel;
    }

    function scrollTo(panel: HTMLElement, top: number) {
      panel.scrollTop = top;
      panel.dispatchEvent(new Event("scroll"));
    }

    it("keeps moving with the reader when a render runs behind the scroll", () => {
      const panel = openDiscussion();
      act(() => {
        scrollTo(panel, 100);
        // A trackpad or wheel scroll keeps going before React renders.
        panel.scrollTop = 160;
      });
      expect(panel.scrollTop).toBe(160);
    });

    it("doesn't re-render comments while the reader scrolls", () => {
      const panel = openDiscussion();
      renders = 0;
      act(() => {
        for (const top of [40, 80, 120, 160]) scrollTo(panel, top);
      });
      expect(renders).toBe(0);
    });

    it("reopens where the reader left it", () => {
      const panel = openDiscussion();
      act(() => scrollTo(panel, 184));
      renderDiscussion(false);
      expect(openDiscussion().scrollTop).toBe(184);
    });

    it("reopens where the reader left it when only the threads unmount", () => {
      const panel = openDiscussion();
      act(() => scrollTo(panel, 184));
      // The page's Discussion rail keeps its scroller and drops the threads
      // while closed, which pulls the emptied scroller back to the top.
      renderDiscussion(true, false);
      act(() => scrollTo(panel, 0));
      renderDiscussion();
      expect(panel.scrollTop).toBe(184);
    });
  });

  it("clears a submitted AI draft before a second draft starts", () => {
    render({});
    act(() => {
      currentDraft!.setText("Apply the first change");
      currentDraft!.setAiDraft({
        selection: {
          model: "openai/gpt-5.6-sol",
          engine: "openai",
          provider: "openai",
        },
        mode: "apply-resolve",
      });
    });
    const submitted = currentDraft!.markSubmitted("operation-a");
    act(() => currentDraft!.clearIfUnchanged(submitted));

    expect(currentDraft!.draft).toMatchObject({
      text: "",
      mentions: [],
      aiDraft: null,
    });

    act(() => currentDraft!.setText("Start a second draft"));
    expect(currentDraft!.draft.aiDraft).toBeNull();
  });

  it("clears only the submitted revision when a delayed request settles", () => {
    render({});
    act(() => currentDraft!.setText("submitted text"));
    const submitted = currentDraft!.draft;
    act(() => currentDraft!.setText("newer text"));
    act(() => currentDraft!.clearIfUnchanged(submitted));
    expect(currentDraft!.draft.text).toBe("newer text");

    const newer = currentDraft!.draft;
    act(() => currentDraft!.clearIfUnchanged(newer));
    expect(currentDraft!.draft).toMatchObject({ text: "", mentions: [] });
  });

  it("preserves a new revision that returns to the submitted text", () => {
    render({});
    act(() => currentDraft!.setText("A"));
    const submitted = currentDraft!.markSubmitted("operation-a");
    act(() => currentDraft!.setText("B"));
    act(() => currentDraft!.setText("A"));
    expect(currentDraft!.draft.revision).toBeGreaterThan(submitted.revision);
    act(() => currentDraft!.clearIfUnchanged(submitted));
    expect(currentDraft!.draft.text).toBe("A");
  });

  it("clears a submitted draft immediately and restores it only when no newer draft exists", () => {
    render({});
    act(() => currentDraft!.setText("submitted reply"));
    void act(() => currentDraft!.beginSubmission("operation-a"));
    expect(currentDraft!.draft.text).toBe("");

    void act(() => currentDraft!.restoreSubmittedDraft("operation-a"));
    expect(currentDraft!.draft).toMatchObject({ text: "submitted reply" });
    act(() => currentDraft!.finishSubmission("operation-a"));

    act(() => currentDraft!.setText("another submitted reply"));
    void act(() => currentDraft!.beginSubmission("operation-b"));
    act(() => currentDraft!.setText("newer typing"));
    void act(() => currentDraft!.restoreSubmittedDraft("operation-b"));
    expect(currentDraft!.draft.text).toBe("newer typing");
    act(() => currentDraft!.finishSubmission("operation-b"));
  });

  it("keeps a submission that may have saved with its draft through a reload, until one that didn't", async () => {
    const retry = { payload: '{"content":"Clip note"}', operationId: "op-a" };
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    const failOnce = async (outcome?: typeof retry) => {
      await act(async () => draft().beginSubmission("op-a"));
      await act(async () => draft().restoreSubmittedDraft("op-a", outcome));
      await act(async () => draft().finishSubmission("op-a"));
    };
    render({});
    await act(async () => draft().setText("Clip note"));
    await failOnce(retry);
    expect(draft().draft).toMatchObject({ text: "Clip note", retry });

    await act(async () => root?.unmount());
    root = null;
    render({});
    expect(draft().draft).toMatchObject({ text: "Clip note", retry });

    await failOnce();
    expect(draft().draft.text).toBe("Clip note");
    expect(draft().draft).not.toHaveProperty("retry");
  });

  it("keeps the key of a stored draft posted without an edit through a reload", async () => {
    const retry = { payload: '{"content":"Clip note"}', operationId: "op-a" };
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    const reload = async () => {
      await act(async () => root?.unmount());
      root = null;
      render({});
    };
    render({});
    await act(async () => draft().setText("Clip note"));
    await reload();

    await act(async () => draft().beginSubmission("op-a"));
    await act(async () => draft().restoreSubmittedDraft("op-a", retry));
    await act(async () => draft().finishSubmission("op-a"));
    await reload();
    expect(draft().draft).toMatchObject({ text: "Clip note", retry });
  });

  it("keeps a stored draft and its key through a reload during its send", async () => {
    const retry = { payload: '{"content":"Clip note"}', operationId: "op-a" };
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    const reload = async () => {
      await act(async () => root?.unmount());
      root = null;
      render({});
    };
    render({});
    await act(async () => draft().setText("Clip note"));
    await act(async () => draft().beginSubmission("op-a"));
    await act(async () => draft().restoreSubmittedDraft("op-a", retry));
    await act(async () => draft().finishSubmission("op-a"));
    await reload();

    await act(async () => draft().beginSubmission("op-a"));
    expect(draft().draft.text).toBe("");
    await reload();
    expect(draft().draft).toMatchObject({ text: "Clip note", retry });
  });

  it("forgets a stored draft posted without an edit once it saves", async () => {
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    const reload = async () => {
      await act(async () => root?.unmount());
      root = null;
      render({});
    };
    render({});
    await act(async () => draft().setText("Clip note"));
    await reload();
    expect(draft().draft.text).toBe("Clip note");

    await act(async () => draft().beginSubmission("op-a"));
    await act(async () => draft().finishSubmission("op-a"));
    await reload();
    expect(draft().draft.text).toBe("");
  });

  it("gives a newer draft the key of a submission that may have saved", async () => {
    const retry = { payload: '{"content":"Clip note"}', operationId: "op-a" };
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    render({});
    await act(async () => draft().setText("Clip note"));
    await act(async () => draft().beginSubmission("op-a"));
    await act(async () => draft().setText("Clip"));
    await act(async () => draft().restoreSubmittedDraft("op-a", retry));
    await act(async () => draft().finishSubmission("op-a"));
    expect(draft().draft).toMatchObject({ text: "Clip", retry });

    await act(async () => root?.unmount());
    root = null;
    render({});
    expect(draft().draft).toMatchObject({ text: "Clip", retry });
  });

  it("gives a newer draft the latest uncertain key when two posts were in flight", async () => {
    const first = { payload: '{"content":"one"}', operationId: "op-a" };
    const second = { payload: '{"content":"two"}', operationId: "op-b" };
    const draft = () => {
      if (!currentDraft) throw new Error("No draft rendered");
      return currentDraft;
    };
    render({});
    await act(async () => draft().setText("one"));
    await act(async () => draft().beginSubmission("op-a"));
    await act(async () => draft().setText("two"));
    await act(async () => draft().beginSubmission("op-b"));
    await act(async () => draft().setText("three"));

    await act(async () => draft().restoreSubmittedDraft("op-a", first));
    await act(async () => draft().finishSubmission("op-a"));
    expect(draft().draft).toMatchObject({ text: "three", retry: first });
    await act(async () => draft().restoreSubmittedDraft("op-b", second));
    await act(async () => draft().finishSubmission("op-b"));
    expect(draft().draft).toMatchObject({ text: "three", retry: second });
  });

  it("retains the submitted mentions across remount and replaces them on resubmit", () => {
    render({});
    act(() => currentDraft!.setText("Hello @Reviewer"));
    const submitted = currentDraft!.markSubmitted("operation-a");
    act(() =>
      currentDraft!.setMentions([
        { email: "reviewer@example.com", name: "Reviewer" },
      ]),
    );
    render({ showProbe: false });
    render({});
    expect(currentDraft!.getSubmittedDraft("operation-a")).toBe(submitted);
    expect(submitted.mentions).toEqual([]);
    act(() =>
      currentDraft!.clearIfUnchanged(
        currentDraft!.getSubmittedDraft("operation-a")!,
      ),
    );
    expect(currentDraft!.draft.mentions).toHaveLength(1);
    const resubmitted = currentDraft!.markSubmitted("operation-b");
    render({});
    expect(currentDraft!.getSubmittedDraft("operation-b")).toBe(resubmitted);
    act(() => currentDraft!.clearIfUnchanged(resubmitted));
    expect(currentDraft!.draft.text).toBe("");
  });

  it("keeps operation A associated with its own revision after operation B submits", () => {
    render({});
    act(() => currentDraft!.setText("operation A"));
    const first = currentDraft!.markSubmitted("operation-a");
    act(() => currentDraft!.setText("operation B"));
    currentDraft!.markSubmitted("operation-b");
    expect(currentDraft!.getSubmittedDraft("operation-a")).toBe(first);
    act(() =>
      currentDraft!.clearIfUnchanged(
        currentDraft!.getSubmittedDraft("operation-a")!,
      ),
    );
    expect(currentDraft!.draft.text).toBe("operation B");
  });

  it.each([
    ["pending", "confirmed"],
    ["reply:thread-a", "confirmed"],
    ["edit:comment-a", "confirmed"],
    ["pending", "newer"],
    ["reply:thread-a", "newer"],
    ["edit:comment-a", "newer"],
    ["pending", "rejected"],
    ["reply:thread-a", "rejected"],
    ["edit:comment-a", "rejected"],
  ])(
    "settles %s drafts after the mutation observer unmounts (%s)",
    async (draftKey, outcome) => {
      const client = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
      });
      let resolve!: () => void;
      let reject!: (error: Error) => void;
      const request = new Promise<void>((onResolve, onReject) => {
        resolve = onResolve;
        reject = onReject;
      });
      const perCallSuccess = vi.fn();
      let submit!: () => Promise<void>;
      function MutationProbe() {
        const draft = useCommentDraft(draftKey);
        const mutation = useMutation({ mutationFn: () => request });
        submit = () =>
          draft.clearOnSuccess(
            draft.markSubmitted("operation-a"),
            mutation.mutateAsync(undefined, { onSuccess: perCallSuccess }),
          );
        return null;
      }
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      const show = (mounted: boolean) =>
        act(() =>
          root!.render(
            <QueryClientProvider client={client}>
              <CommentDraftProvider documentId="document-a">
                <Probe draftKey={draftKey} />
                {mounted && <MutationProbe />}
              </CommentDraftProvider>
            </QueryClientProvider>,
          ),
        );
      show(true);
      act(() => currentDraft!.setText("submitted"));
      let completion!: Promise<{ error?: unknown }>;
      await act(async () => {
        completion = submit().then(
          () => ({}),
          (error: unknown) => ({ error }),
        );
      });
      expect(client.getMutationCache().getAll()[0].state.status).toBe(
        "pending",
      );
      show(false);
      if (outcome === "newer") {
        act(() => currentDraft!.setText("newer draft"));
      }
      const failure = new Error("save failed");
      let result: { error?: unknown } = {};
      await act(async () => {
        if (outcome === "rejected") reject(failure);
        else resolve();
        result = await completion;
      });
      expect(perCallSuccess).not.toHaveBeenCalled();
      expect(result.error).toBe(outcome === "rejected" ? failure : undefined);
      expect(currentDraft!.draft.text).toBe(
        outcome === "confirmed"
          ? ""
          : outcome === "newer"
            ? "newer draft"
            : "submitted",
      );
      show(true);
      expect(currentDraft!.draft.text).toBe(
        outcome === "confirmed"
          ? ""
          : outcome === "newer"
            ? "newer draft"
            : "submitted",
      );
      client.clear();
    },
  );

  it("clears document-session state across document or account changes", () => {
    render({});
    act(() => {
      currentDraft!.setText("private draft");
      currentPanel!.setHistoryStatus("open");
    });

    render({ documentId: "document-b" });
    expect(currentDraft!.draft.text).toBe("");
    expect(currentPanel!.historyStatus).toBe("open");

    act(() => currentDraft!.setText("second private draft"));
    render({ documentId: "document-b", email: "other@example.com" });
    expect(currentDraft!.draft.text).toBe("");
  });

  it("restores drafts after a provider remount and isolates accounts", () => {
    render({});
    expect(currentPanel).toMatchObject({
      historyStatus: "open",
      historyAuthor: null,
    });
    act(() => {
      currentPanel!.setHistoryStatus("all");
      currentDraft!.setText("temporary");
    });
    act(() => root!.unmount());
    root = null;
    render({});
    expect(currentPanel!.historyStatus).toBe("all");
    expect(currentDraft!.draft.text).toBe("temporary");
    render({ documentId: "document-b" });
    expect(currentPanel!.historyStatus).toBe("all");
    expect(currentDraft!.draft.text).toBe("");
    render({ email: "other@example.com" });
    expect(currentPanel!.historyStatus).toBe("open");
    expect(currentDraft!.draft.text).toBe("");
    render({ email: " PERSON@example.com " });
    expect(currentPanel!.historyStatus).toBe("all");
  });

  it("restores text, mentions including the AI chip, and the structured AI recipient after reload", () => {
    const recipient = {
      kind: "agent" as const,
      model: "openai/gpt-5.6-sol",
      engine: "openai",
      provider: "openai",
      name: "GPT-5.6 Sol",
    };
    render({});
    act(() => {
      currentDraft!.setText("Persist this AI request");
      currentDraft!.setMentions([
        recipient,
        { email: "reviewer@example.com", name: "Reviewer" },
      ]);
      currentDraft!.setAiDraft({
        selection: {
          model: "openai/gpt-5.6-sol",
          engine: "openai",
          provider: "openai",
        },
        mode: "suggest",
      });
    });
    act(() => root!.unmount());
    root = null;
    render({});

    expect(currentDraft!.draft).toMatchObject({
      text: "Persist this AI request",
      mentions: [
        recipient,
        { email: "reviewer@example.com", name: "Reviewer" },
      ],
      aiDraft: {
        selection: {
          model: "openai/gpt-5.6-sol",
          engine: "openai",
          provider: "openai",
        },
        mode: "suggest",
      },
    });
  });

  it("scopes persisted drafts by organization and clears acknowledged drafts", () => {
    render({ orgId: "org-a" });
    act(() => currentDraft!.setText("organization A"));

    render({ orgId: "org-b" });
    expect(currentDraft!.draft.text).toBe("");
    act(() => currentDraft!.setText("organization B"));

    render({ orgId: "org-a" });
    expect(currentDraft!.draft.text).toBe("organization A");
    const submitted = currentDraft!.draft;
    act(() => currentDraft!.clearIfUnchanged(submitted));
    act(() => root!.unmount());
    root = null;
    render({ orgId: "org-a" });
    expect(currentDraft!.draft.text).toBe("");
    render({ orgId: "org-b" });
    expect(currentDraft!.draft.text).toBe("organization B");
  });

  it("reports unreadable persisted data without treating it as a saved draft", () => {
    const key = commentDraftStorageKey(
      "document-a",
      "person@example.com",
      "org-a",
    );
    localStorage.setItem(key!, "{not-json");
    render({});
    expect(currentDraft!.draft.text).toBe("");
    expect(currentDraft!.draft.aiDraft).toBeNull();
    expect(currentContext!.persistenceState).toBe("unreadable");
  });

  it("keeps independent drafts for thread and edit keys", () => {
    function SwitchingProbe() {
      const [key, setKey] = useState("reply:thread-a");
      currentDraft = useCommentDraft(key);
      return <button onClick={() => setKey("edit:comment-b")}>{key}</button>;
    }

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(
        <CommentDraftProvider documentId="document-a">
          <SwitchingProbe />
        </CommentDraftProvider>,
      );
    });
    act(() => currentDraft!.setText("reply draft"));
    act(() =>
      (container!.querySelector("button") as HTMLButtonElement).click(),
    );
    act(() => currentDraft!.setText("edit draft"));
    expect(currentDraft!.draft.text).toBe("edit draft");
    act(() => currentDraft!.discard());
    expect(currentDraft!.draft.text).toBe("");
  });

  it("uses the latest server value after an edit draft is cleared", () => {
    render({
      draftKey: "edit:comment-a",
      initial: { text: "original", mentions: [], aiDraft: null },
    });
    act(() => currentDraft!.setText("saved edit"));
    const submitted = currentDraft!.draft;
    act(() => currentDraft!.clearIfUnchanged(submitted));

    render({
      draftKey: "edit:comment-a",
      initial: { text: "new server value", mentions: [], aiDraft: null },
    });
    expect(currentDraft!.draft.text).toBe("new server value");
  });
});

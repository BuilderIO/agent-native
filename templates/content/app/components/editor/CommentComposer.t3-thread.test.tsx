// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  T3AgentRequestsContext,
  type T3AgentRequest,
} from "@/hooks/use-t3-agents";
import { messagesByLocale } from "@/i18n-data";

import { typeRichEditorText } from "./comment-composer-test-utils";
import type { MentionEntry } from "./comment-drafts";
import { TestCommentComposer } from "./CommentComposer.fixture";

vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [], isError: false, refetch: vi.fn() }),
}));
vi.mock("./comment-images", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./comment-images")>()),
  useCommentImageStorage: () => true,
}));
vi.mock("@/hooks/use-t3-agents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-t3-agents")>()),
  useT3Threads: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { threads: [] },
  }),
}));

function t3Request(
  overrides: Partial<T3AgentRequest> & Pick<T3AgentRequest, "id">,
): T3AgentRequest {
  return {
    documentId: "document-1",
    threadId: "discussion-1",
    commentId: `comment-${overrides.id}`,
    agent: "claude-code",
    status: "working",
    t3ThreadId: `t3-${overrides.id}`,
    t3ThreadTitle: `Thread ${overrides.id}`,
    t3ThreadLink: null,
    replyCommentId: null,
    error: null,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const pageAnswer = t3Request({
  id: "page",
  threadId: "discussion-2",
  status: "answered",
  t3ThreadTitle: "Fix the sidebar",
});

describe("CommentComposer tagging a T3 Code agent", () => {
  let container: HTMLDivElement;
  let root: Root;
  let saved: MentionEntry[] = [];

  function Owner({
    requests,
    discussion,
    tagOnly = false,
  }: {
    requests: T3AgentRequest[];
    discussion?: string;
    tagOnly?: boolean;
  }) {
    const [value, setValue] = useState("");
    const [mentions, setMentions] = useState<MentionEntry[]>([]);
    saved = mentions;
    return (
      <AgentNativeI18nProvider
        initialLocale="en-US"
        persistPreference={false}
        catalog={{ sourceLocale: "en-US", messages: messagesByLocale["en-US"] }}
      >
        <T3AgentRequestsContext.Provider
          value={{
            agents: [
              { kind: "claude-code", name: "Claude Code" },
              { kind: "codex", name: "Codex" },
            ],
            requests,
            unreachable: false,
          }}
        >
          <TestCommentComposer
            t3TagOnly={tagOnly}
            value={value}
            onChange={setValue}
            mentions={mentions}
            onMentionsChange={setMentions}
            onSubmit={vi.fn()}
            {...(discussion ? { t3Discussion: discussion } : {})}
          />
        </T3AgentRequestsContext.Provider>
      </AgentNativeI18nProvider>
    );
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    saved = [];
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  const editor = () => {
    const element = container.querySelector<HTMLElement>(".ProseMirror");
    if (!element) throw new Error("The comment editor didn't render.");
    return element;
  };
  const settle = () =>
    act(async () => new Promise((resolve) => setTimeout(resolve, 20)));

  async function tag(
    agent: "Claude Code" | "Codex",
    props: {
      requests: T3AgentRequest[];
      discussion?: string;
      tagOnly?: boolean;
    },
  ) {
    await act(async () => root.render(<Owner {...props} />));
    await settle();
    await typeRichEditorText(editor(), "@");
    await settle();
    const rows = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    const option = rows.find((row) => row.textContent.includes(agent));
    if (!option)
      throw new Error(
        `No ${agent} in the mention menu: ${JSON.stringify(
          rows.map((row) => row.textContent),
        )}`,
      );
    await act(async () => option.click());
    await settle();
    const tagged = saved.find((entry) => entry.kind === "agent");
    return {
      thread: tagged && "thread" in tagged ? (tagged.thread ?? null) : null,
      picker:
        container.querySelector("[data-t3-thread-picker]")?.textContent ?? "",
    };
  }

  it("labels a suggestion tag without borrowing a private thread", async () => {
    const tagged = await tag("Claude Code", {
      requests: [pageAnswer],
      tagOnly: true,
    });
    expect(saved).toContainEqual(
      expect.objectContaining({ kind: "agent", model: "claude-code" }),
    );
    expect(tagged.thread).toBeNull();
    expect(tagged.picker).toBe("");
    expect(container.textContent).toContain(
      "This tag won’t start an agent run.",
    );
  });

  it("R1: a reply defaults to the thread still answering its discussion", async () => {
    const tagged = await tag("Claude Code", {
      discussion: "discussion-1",
      requests: [
        t3Request({ id: "discussion", t3ThreadTitle: "Answer the reviewer" }),
        pageAnswer,
      ],
    });

    expect(tagged.thread).toBe("t3-discussion");
    expect(tagged.picker).toContain("Answer the reviewer");
  });

  it("R2: a reply defaults to the thread that already answered its discussion", async () => {
    const tagged = await tag("Claude Code", {
      discussion: "discussion-1",
      requests: [
        t3Request({
          id: "discussion",
          status: "answered",
          t3ThreadTitle: "Answer the reviewer",
        }),
        t3Request({
          ...pageAnswer,
          updatedAt: "2026-12-07T13:00:00.000Z",
        }),
      ],
    });

    expect(tagged.thread).toBe("t3-discussion");
    expect(tagged.picker).toContain("Answer the reviewer");
  });

  it("R4: a new discussion keeps the page's last answered thread", async () => {
    const tagged = await tag("Claude Code", {
      requests: [t3Request({ id: "discussion" }), pageAnswer],
    });

    expect(tagged.thread).toBe("t3-page");
    expect(tagged.picker).toContain("Fix the sidebar");
  });

  it("R4: a reply whose discussion's tags failed keeps the page's default", async () => {
    const tagged = await tag("Claude Code", {
      discussion: "discussion-1",
      requests: [t3Request({ id: "discussion", status: "failed" })],
    });

    expect(tagged.thread).toBeNull();
    expect(tagged.picker).toContain("New thread");
  });

  it("R5: a discussion Codex is answering doesn't move Claude Code's default", async () => {
    const tagged = await tag("Claude Code", {
      discussion: "discussion-1",
      requests: [t3Request({ id: "codex", agent: "codex" }), pageAnswer],
    });

    expect(tagged.thread).toBe("t3-page");
  });

  it("R5: Codex's own tag in that discussion goes to Codex's thread", async () => {
    const tagged = await tag("Codex", {
      discussion: "discussion-1",
      requests: [t3Request({ id: "codex", agent: "codex" }), pageAnswer],
    });

    expect(tagged.thread).toBe("t3-codex");
  });
});

// @vitest-environment happy-dom

import { T3_CODE_MENTION_ENGINE } from "@shared/comment-mentions";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { T3AgentRequest } from "@/hooks/use-t3-agents";

import { T3AgentRequestLine } from "./T3AgentRequestLine";
import { T3ThreadPicker } from "./T3ThreadPicker";

const threads = vi.hoisted(() => ({
  calls: [] as unknown[][],
  result: {
    isPending: true,
    isError: false,
    isSuccess: false,
    data: undefined as
      | { threads: { threadId: string; title: string }[] }
      | undefined,
  },
}));
const requests = vi.hoisted(() => ({ current: [] as T3AgentRequest[] }));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(" ")}` : key,
}));
vi.mock("@/hooks/use-t3-agents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-t3-agents")>()),
  useT3AgentRequestsContext: () => ({
    agents: [],
    requests: requests.current,
    unreachable: false,
  }),
  useT3Threads: (...args: unknown[]) => {
    threads.calls.push(args);
    return threads.result;
  },
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const claudeCode = {
  kind: "agent",
  model: "claude-code",
  engine: T3_CODE_MENTION_ENGINE,
  provider: "T3 Code",
  name: "Claude Code",
} as const;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  threads.calls = [];
  threads.result = {
    isPending: true,
    isError: false,
    isSuccess: false,
    data: undefined,
  };
  requests.current = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

function renderPicker({
  thread,
  discussionId,
  onChange = () => {},
}: {
  thread?: string;
  discussionId?: string;
  onChange?: (choice: {
    threadId: string | null;
    title: string | null;
  }) => void;
} = {}) {
  act(() =>
    root.render(
      <T3ThreadPicker
        mention={thread ? { ...claudeCode, thread } : claudeCode}
        discussionId={discussionId}
        threadTitle={null}
        onChange={onChange}
        onClose={() => {}}
      />,
    ),
  );
}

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
    t3ThreadTitle: null,
    t3ThreadLink: null,
    replyCommentId: null,
    error: null,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

function pickerRows() {
  return [...document.querySelectorAll<HTMLElement>('[role="option"]')];
}

function pickRow(text: string) {
  const row = pickerRows().find((option) => option.textContent === text);
  if (!row) throw new Error(`No "${text}" in the thread picker`);
  act(() => row.click());
}

function openPicker() {
  const trigger = host.querySelector<HTMLButtonElement>(
    "[data-t3-thread-picker]",
  );
  if (!trigger) throw new Error("No thread picker");
  act(() => trigger.click());
}

describe("T3ThreadPicker", () => {
  it("loads recent threads before it is opened", () => {
    renderPicker();

    expect(threads.calls).toContainEqual(["claude-code", "", true]);
  });

  it("holds the list's room while recent threads load", () => {
    renderPicker();
    openPicker();

    const loading = document.querySelector("[data-t3-threads-loading]");
    expect(loading?.children).toHaveLength(8);
    expect(document.body.textContent).toContain("comments.t3OtherThreads");
  });

  it("swaps the placeholder rows for the threads once they arrive", () => {
    threads.result = {
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { threads: [{ threadId: "thread-1", title: "Fix the sidebar" }] },
    };
    renderPicker();
    openPicker();

    expect(document.querySelector("[data-t3-threads-loading]")).toBeNull();
    expect(document.body.textContent).toContain("Fix the sidebar");
  });

  describe("in a reply", () => {
    beforeEach(() => {
      requests.current = [
        t3Request({
          id: "discussion",
          threadId: "discussion-1",
          status: "working",
          t3ThreadTitle: "Answer the reviewer",
        }),
        t3Request({
          id: "page",
          threadId: "discussion-2",
          status: "answered",
          t3ThreadTitle: "Fix the sidebar",
          updatedAt: "2026-12-07T12:30:00.000Z",
        }),
      ];
      threads.result = {
        isPending: false,
        isError: false,
        isSuccess: true,
        data: {
          threads: [
            { threadId: "t3-discussion", title: "Answer the reviewer" },
            { threadId: "t3-page", title: "Fix the sidebar" },
            { threadId: "t3-other", title: "Other work" },
          ],
        },
      };
    });

    it("R1/R3: shows the discussion's thread, listed first as answering it, before the page's last answered thread and New thread", () => {
      renderPicker({ thread: "t3-discussion", discussionId: "discussion-1" });

      expect(
        host.querySelector("[data-t3-thread-picker]")?.textContent,
      ).toContain("Answer the reviewer");
      openPicker();
      expect(pickerRows().map((row) => row.textContent)).toEqual([
        "Answer the reviewercomments.t3AnsweringThisDiscussion",
        "Fix the sidebarcomments.t3LastAnsweredHere",
        "comments.t3NewThread",
        "Other work",
      ]);
    });

    it("R3: still lets the reply start a new thread or go to another one", () => {
      const picks: unknown[] = [];
      renderPicker({
        thread: "t3-discussion",
        discussionId: "discussion-1",
        onChange: (choice) => picks.push(choice),
      });

      openPicker();
      pickRow("comments.t3NewThread");
      openPicker();
      pickRow("Other work");

      expect(picks).toEqual([
        { threadId: null, title: null },
        { threadId: "t3-other", title: "Other work" },
      ]);
    });

    it("R4: lists only the page's last answered thread outside a discussion", () => {
      renderPicker({ thread: "t3-page" });

      openPicker();
      expect(pickerRows().map((row) => row.textContent)).toEqual([
        "Fix the sidebarcomments.t3LastAnsweredHere",
        "comments.t3NewThread",
        "Answer the reviewer",
        "Other work",
      ]);
    });
  });
});

describe("T3AgentRequestLine", () => {
  it("keeps a working request to one line, with the full status on hover and the link below", () => {
    requests.current = [
      {
        id: "request-1",
        documentId: "document-1",
        threadId: "discussion-1",
        commentId: "comment-1",
        agent: "claude-code",
        status: "working",
        t3ThreadId: "thread-1",
        t3ThreadTitle:
          "Tighten the comment sidebar's spacing on narrow screens",
        t3ThreadLink: "t3code://thread/1",
        replyCommentId: null,
        error: null,
        createdAt: "2026-11-27T12:00:00.000Z",
        updatedAt: "2026-11-27T12:00:00.000Z",
      },
    ];
    act(() => root.render(<T3AgentRequestLine commentId="comment-1" />));

    const line = host.querySelector('[data-t3-agent-request="working"]');
    const status = line?.querySelector<HTMLElement>("[title]");
    expect(status?.className).toContain("truncate");
    expect(status?.title).toBe(status?.textContent);
    expect(status?.title).toContain("Tighten the comment sidebar's spacing");
    const link = line?.querySelector("a");
    expect(link?.getAttribute("href")).toBe("t3code://thread/1");
    expect(link?.parentElement).toBe(status?.parentElement);
  });
});

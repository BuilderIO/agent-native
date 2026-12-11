import { describe, expect, it } from "vitest";

import { discussionThread, type T3AgentRequest } from "./use-t3-agents";

function request(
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

describe("discussionThread", () => {
  it("R1: names the thread still answering the discussion", () => {
    expect(
      discussionThread(
        [request({ id: "a", status: "working" })],
        "claude-code",
        "discussion-1",
      ),
    ).toEqual({ threadId: "t3-a", title: "Thread a" });
  });

  it("R2: names the thread that already answered it, and one waiting on you", () => {
    expect(
      discussionThread(
        [request({ id: "a", status: "answered" })],
        "claude-code",
        "discussion-1",
      ),
    ).toEqual({ threadId: "t3-a", title: "Thread a" });
    expect(
      discussionThread(
        [request({ id: "a", status: "needs-you" })],
        "claude-code",
        "discussion-1",
      )?.threadId,
    ).toBe("t3-a");
  });

  it("takes the discussion's newest tag when its tags went to different threads", () => {
    expect(
      discussionThread(
        [
          request({
            id: "new",
            status: "working",
            createdAt: "2026-12-07T12:05:00.000Z",
          }),
          request({
            id: "old",
            status: "answered",
            createdAt: "2026-12-07T12:00:00.000Z",
            updatedAt: "2026-12-07T12:10:00.000Z",
          }),
        ],
        "claude-code",
        "discussion-1",
      )?.threadId,
    ).toBe("t3-new");
  });

  it("R4: finds nothing for a new discussion, another discussion, failed tags or a thread still launching", () => {
    const requests = [
      request({ id: "other", threadId: "discussion-2" }),
      request({ id: "failed", status: "failed" }),
      request({ id: "launching", status: "sending", t3ThreadId: null }),
    ];
    expect(discussionThread(requests, "claude-code", undefined)).toBeNull();
    expect(
      discussionThread(requests, "claude-code", "discussion-1"),
    ).toBeNull();
  });

  it("R5: keeps Claude Code and Codex apart", () => {
    const requests = [request({ id: "codex", agent: "codex" })];
    expect(
      discussionThread(requests, "claude-code", "discussion-1"),
    ).toBeNull();
    expect(discussionThread(requests, "codex", "discussion-1")?.threadId).toBe(
      "t3-codex",
    );
  });
});

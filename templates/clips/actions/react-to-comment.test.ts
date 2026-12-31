import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  role: "viewer" as "owner" | "editor" | "viewer",
  visibility: "public" as "private" | "org" | "public",
  reactors: {} as Record<string, Record<string, string[]>>,
}));

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: vi.fn(async () => undefined),
}));

vi.mock("@agent-native/core/review", () => ({
  listReviewCommentReactors: vi.fn(async () => state.reactors),
  shouldRedactReviewIdentity: (
    _ctx: { userEmail?: string | null },
    access: { role: string; visibility?: string },
  ) => access.visibility === "public" && access.role === "viewer",
}));

vi.mock("@agent-native/core/review/actions/react-to-review-comment", () => ({
  default: {
    run: vi.fn(async () => ({ active: false })),
  },
}));

vi.mock("../server/lib/activity-notifications.js", () => ({
  notifyRecordingReaction: vi.fn(async () => null),
}));

vi.mock("../server/lib/comment-access.js", () => ({
  assertCommentAccess: vi.fn(async () => ({
    role: state.role,
    resource: { visibility: state.visibility },
  })),
}));

vi.mock("../server/lib/recording-comments.js", () => ({
  RECORDING_REVIEW_RESOURCE: "recording",
  commentVideoTimestampMs: () => 0,
  findRecordingComment: vi.fn(async () => ({
    id: "c-1",
    resourceId: "rec-1",
    authorEmail: "author@example.com",
    anchor: {},
  })),
  recordingReviewContext: (ctx?: { userEmail?: string | null }) => ({
    userEmail: ctx?.userEmail ?? null,
  }),
}));

import action from "./react-to-comment.js";

describe("react-to-comment public identity redaction", () => {
  beforeEach(() => {
    state.role = "viewer";
    state.visibility = "public";
    state.reactors = {
      "c-1": {
        "👍": ["viewer@example.com", "alice@example.com", "bob@example.com"],
      },
    };
  });

  it("redacts other reactor emails for a public viewer while preserving counts and self", async () => {
    const result = await action.run({ commentId: "c-1", emoji: "👍" }, {
      userEmail: "viewer@example.com",
    } as never);
    expect(result.reactions["👍"]).toHaveLength(3);
    expect(result.reactions["👍"]).toContain("viewer@example.com");
    expect(result.reactions["👍"]).not.toContain("alice@example.com");
    expect(result.reactions["👍"]).not.toContain("bob@example.com");
  });

  it("keeps full reactor emails for the recording owner", async () => {
    state.role = "owner";
    const result = await action.run({ commentId: "c-1", emoji: "👍" }, {
      userEmail: "owner@example.com",
    } as never);
    expect(result.reactions["👍"]).toEqual([
      "viewer@example.com",
      "alice@example.com",
      "bob@example.com",
    ]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockReactors = vi.hoisted(() => vi.fn());
const mockGetUserProfiles = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/review", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/review")>()),
  listReviewCommentReactors: (...args: unknown[]) => mockReactors(...args),
}));

vi.mock("@agent-native/core/user-profile/server", () => ({
  getUserProfiles: (...args: unknown[]) => mockGetUserProfiles(...args),
}));

import { toRecordingCommentRows } from "./recording-comments";

const comments = [
  {
    id: "comment-1",
    resourceType: "recording",
    resourceId: "rec-1",
    threadId: "comment-1",
    parentCommentId: null,
    targetId: null,
    kind: "comment",
    status: "open",
    anchor: { videoTimestampMs: 1000 },
    body: "A comment",
    authorEmail: "pat.lee@example.com",
    authorName: "Pat Lee",
    createdBy: "human",
    resolutionTarget: null,
    mentions: [{ label: "mention@example.com", email: "mention@example.com" }],
    ownerEmail: "pat.lee@example.com",
    orgId: null,
    visibility: "public",
    resolvedBy: null,
    resolvedAt: null,
    consumedAt: null,
    deletedBy: null,
    deletedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    metadata: null,
  },
] as const;

describe("toRecordingCommentRows public identity redaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReactors.mockResolvedValue({
      "comment-1": { "👍": ["reactor@example.com"] },
    });
    mockGetUserProfiles.mockResolvedValue(new Map());
  });

  it("preserves a safe profile display name while still redacting authorEmail", async () => {
    mockGetUserProfiles.mockResolvedValue(
      new Map([
        [
          "pat.lee@example.com",
          { email: "pat.lee@example.com", name: "Patricia Lee" },
        ],
      ]),
    );
    const rows = await toRecordingCommentRows(comments as never, {
      role: "viewer",
      visibility: "public",
      userEmail: null,
    });
    expect(mockGetUserProfiles).toHaveBeenCalledWith(["pat.lee@example.com"]);
    expect(rows[0]).toMatchObject({
      authorEmail: null,
      authorName: "Patricia Lee",
    });
  });

  it("hides public commenter and reactor identities from a signed-out reader", async () => {
    const rows = await toRecordingCommentRows(comments as never, {
      role: "viewer",
      visibility: "public",
      userEmail: null,
    });
    expect(rows).toHaveLength(1);
    const row = rows.find((candidate) => candidate.id === "comment-1");
    if (!row) throw new Error("missing comment row");
    expect(row).toMatchObject({
      authorEmail: null,
      authorName: null,
      mentions: [{ email: "mention@example.com", name: "Mentioned user" }],
    });
    expect(row.emojiReactionsJson).not.toContain("reactor@example.com");
    expect(JSON.parse(row.emojiReactionsJson)["👍"]).toHaveLength(1);
  });

  it("keeps the identities for an owner", async () => {
    const rows = await toRecordingCommentRows(comments as never, {
      role: "owner",
      visibility: "public",
      userEmail: "pat.lee@example.com",
    });
    expect(rows).toHaveLength(1);
    const row = rows.find((candidate) => candidate.id === "comment-1");
    if (!row) throw new Error("missing comment row");
    expect(row).toMatchObject({
      authorEmail: "pat.lee@example.com",
      authorName: "Pat Lee",
      mentions: [{ email: "mention@example.com", name: "mention@example.com" }],
    });
    expect(row.emojiReactionsJson).toContain("reactor@example.com");
  });
});

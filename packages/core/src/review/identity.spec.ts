import { describe, expect, it } from "vitest";

import {
  redactPublicReviewCommentIdentity,
  reviewActorKindFromContext,
  reviewReactionActor,
} from "./identity.js";
import type { ReviewComment } from "./types.js";

const EMAIL = "person@example.com";

describe("redactPublicReviewCommentIdentity", () => {
  it("hides every filename on a public copy while keeping the original images intact", () => {
    const images = [
      {
        url: "https://cdn.builder.io/first",
        name: `Notes for ${EMAIL}.png`,
        contentType: "image/png",
        provider: "builder",
      },
      {
        url: "https://cdn.builder.io/second",
        name: "Private project.jpg",
        contentType: "image/jpeg",
        provider: "builder",
      },
    ];
    const comment: ReviewComment = {
      id: "comment",
      resourceType: "recording",
      resourceId: "clip",
      threadId: "discussion",
      parentCommentId: null,
      targetId: null,
      kind: "comment",
      status: "open",
      anchor: null,
      body: "Compare these frames",
      authorEmail: EMAIL,
      authorName: "Reviewer",
      createdBy: "human",
      resolutionTarget: null,
      mentions: [],
      ownerEmail: EMAIL,
      orgId: null,
      visibility: "public",
      resolvedBy: null,
      resolvedAt: null,
      consumedAt: null,
      deletedBy: null,
      deletedAt: null,
      createdAt: "2026-12-15T00:00:00Z",
      updatedAt: "2026-12-15T00:00:00Z",
      metadata: { attachments: structuredClone(images), position: 12 },
    };

    const copy = redactPublicReviewCommentIdentity(comment);

    expect(copy.metadata).toEqual({
      attachments: images.map((image) => ({ ...image, name: "image" })),
      position: 12,
    });
    expect(comment.metadata?.attachments).toEqual(images);
  });
});

describe("reviewActorKindFromContext", () => {
  it("counts the agent and its tools as the agent", () => {
    expect(
      reviewActorKindFromContext({ caller: "agent", userEmail: EMAIL }),
    ).toBe("agent");
    expect(reviewActorKindFromContext({ caller: "tool" })).toBe("agent");
    expect(
      reviewActorKindFromContext({ caller: "mcp", userEmail: EMAIL }),
    ).toBe("agent");
    expect(
      reviewActorKindFromContext({ caller: "webmcp", userEmail: EMAIL }),
    ).toBe("agent");
    expect(
      reviewActorKindFromContext({ caller: "a2a", userEmail: EMAIL }),
    ).toBe("agent");
  });

  it("counts any other signed-in caller as a person", () => {
    expect(
      reviewActorKindFromContext({ caller: "frontend", userEmail: EMAIL }),
    ).toBe("human");
    expect(reviewActorKindFromContext({ userEmail: EMAIL })).toBe("human");
    expect(
      reviewActorKindFromContext({ caller: 7 as never, userEmail: EMAIL }),
    ).toBe("human");
  });

  it("counts a caller with no one signed in as the system", () => {
    expect(reviewActorKindFromContext({ caller: "frontend" })).toBe("system");
    expect(reviewActorKindFromContext({ userEmail: "" })).toBe("system");
    expect(reviewActorKindFromContext(undefined)).toBe("system");
  });
});

describe("reviewReactionActor", () => {
  it("is the person's email, trimmed and in lower case", () => {
    expect(
      reviewReactionActor({
        caller: "frontend",
        userEmail: " Person@Example.COM ",
      }),
    ).toBe(EMAIL);
    expect(reviewReactionActor({ userEmail: EMAIL })).toBe(EMAIL);
  });

  it("keeps the agent's reactions apart from the person it works for", () => {
    expect(
      reviewReactionActor({ caller: "tool", userEmail: "Person@Example.com" }),
    ).toBe(`agent:${EMAIL}`);
    expect(reviewReactionActor({ caller: "agent", userEmail: EMAIL })).toBe(
      `agent:${EMAIL}`,
    );
    expect(reviewReactionActor({ caller: "mcp", userEmail: EMAIL })).toBe(
      `agent:${EMAIL}`,
    );
    expect(reviewReactionActor({ caller: "a2a", userEmail: EMAIL })).toBe(
      `agent:${EMAIL}`,
    );
  });

  it("is no one without a signed-in email", () => {
    expect(reviewReactionActor({ caller: "frontend" })).toBeNull();
    expect(
      reviewReactionActor({ caller: "tool", userEmail: "   " }),
    ).toBeNull();
    expect(reviewReactionActor({ userEmail: null })).toBeNull();
    expect(reviewReactionActor(undefined)).toBeNull();
  });
});

import {
  assertReviewableResourceAccess,
  reviewCommentPolicy,
  registerReviewableResource,
  type ReviewResourceRole,
} from "@agent-native/core/review";
import { describe, expect, it } from "vitest";

import { DESIGN_REVIEW_COMMENT_POLICY } from "./review-comment-policy.js";

let role: ReviewResourceRole = "commenter";
registerReviewableResource({
  type: "design-policy-test",
  displayName: "Design",
  comments: DESIGN_REVIEW_COMMENT_POLICY,
  resolveAccess: (resourceId) => ({
    role,
    resourceId,
    visibility: "private",
    resource: {},
  }),
});

const resolveRole = () => reviewCommentPolicy("design-policy-test").resolveRole;
const ctx = { userEmail: "someone@example.com", orgId: null };

describe("design comment rules", () => {
  it("lets an Editor resolve a thread", async () => {
    role = "editor";
    await expect(
      assertReviewableResourceAccess(
        "design-policy-test",
        "d1",
        ctx,
        resolveRole(),
      ),
    ).resolves.toBeTruthy();
  });

  it.each(["commenter", "viewer"] as const)(
    "refuses a %s resolving a thread",
    async (heldRole) => {
      role = heldRole;
      await expect(
        assertReviewableResourceAccess(
          "design-policy-test",
          "d1",
          ctx,
          resolveRole(),
        ),
      ).rejects.toThrow();
    },
  );
});

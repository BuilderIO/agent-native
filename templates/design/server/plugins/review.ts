import { registerReviewableResource } from "@agent-native/core/review";
import { defineNitroPlugin } from "@agent-native/core/server";

import { DESIGN_REVIEW_COMMENT_POLICY } from "../lib/review-comment-policy.js";

export default defineNitroPlugin(() => {
  registerReviewableResource({
    type: "design",
    displayName: "Design",
    comments: DESIGN_REVIEW_COMMENT_POLICY,
  });
});

import {
  defineNitroPlugin,
  registerRecurringSweepHandler,
} from "@agent-native/core/server";

import {
  DOCUMENT_COMMENT_COPY_SWEEP_ID,
  nextDocumentCommentCopyDueAt,
  runDocumentCommentCopySweep,
} from "../lib/document-comment-copy.js";

export function registerDocumentCommentCopySweep() {
  return registerRecurringSweepHandler(
    DOCUMENT_COMMENT_COPY_SWEEP_ID,
    async ({ deadlineAt, signal }) => {
      await runDocumentCommentCopySweep({ deadlineAt, signal });
    },
    { nextDueAt: nextDocumentCommentCopyDueAt },
  );
}

export default defineNitroPlugin(() => {
  registerDocumentCommentCopySweep();
});

import { mutateSetting } from "@agent-native/core/settings";

export const DOCUMENT_COMMENT_COPY_STATE_KEY =
  "content-document-comment-copy-v2";

export async function stopDocumentCommentCopy(): Promise<void> {
  await mutateSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, (current) => ({
    ...current,
    stage: "done",
    run: null,
  }));
}

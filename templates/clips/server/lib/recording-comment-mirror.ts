import {
  deleteMirroredReviewComments,
  ensureReviewTables,
  lockMirroredReviewThreads,
} from "@agent-native/core/review";

import { RECORDING_REVIEW_RESOURCE } from "./recording-comments.js";

export function prepareRecordingCommentMirror(): Promise<void> {
  return ensureReviewTables();
}

export async function deleteMirroredRecordingComments(
  recordingId: string,
  ids: readonly string[] | "all",
  deletedBy?: string | null,
): Promise<void> {
  await deleteMirroredReviewComments(
    { resourceType: RECORDING_REVIEW_RESOURCE, resourceId: recordingId },
    ids,
    deletedBy,
  );
}

export async function lockRecordingCommentThreads(
  recordingId: string,
): Promise<void> {
  await lockMirroredReviewThreads({
    resourceType: RECORDING_REVIEW_RESOURCE,
    resourceId: recordingId,
  });
}

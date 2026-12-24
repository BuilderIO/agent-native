import { currentAccess, resolveAccess } from "@agent-native/core/sharing";

import { canViewWhileRedacting } from "./pending-redactions.js";
import { canReceiveRecordingActivity } from "./recording-page-access.js";
import { viewerCuts } from "./viewer-cuts.js";

export async function canReadRecordingState(
  sessionId: string,
  key: string,
  value: unknown,
): Promise<boolean> {
  const prefix = [
    "clips-workflow-",
    "clips-ai-request-status-",
    "clips-ai-request-",
  ].find((candidate) => key.startsWith(candidate));
  if (!prefix) return true;
  const id = key.slice(prefix.length);
  if (
    !id ||
    !sessionId ||
    !value ||
    typeof value !== "object" ||
    ("recordingId" in value && value.recordingId !== id)
  )
    return false;
  try {
    const context = currentAccess();
    if (
      context.userEmail &&
      context.userEmail.toLowerCase() !== sessionId.toLowerCase()
    )
      return false;
    const access = await resolveAccess("recording", id, {
      ...context,
      userEmail: sessionId,
    });
    if (!access) return false;
    const recording = access.resource;
    if (
      recording.id !== id ||
      !recording.ownerEmail ||
      !canReceiveRecordingActivity({
        ownerEmail: recording.ownerEmail,
        recipientEmail: sessionId,
        visibility: recording.visibility,
        hasPassword: Boolean(recording.password),
        expiresAt: recording.expiresAt,
        trashedAt: recording.trashedAt,
      })
    )
      return false;
    return (
      canViewWhileRedacting(access.role) ||
      viewerCuts(recording.editsJson, recording.ownerEmail) === "original"
    );
  } catch {
    // coercion-ok: An access lookup failure denies the read, just like a missing entry.
    return false;
  }
}

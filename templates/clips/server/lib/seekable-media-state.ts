import {
  appStateDelete,
  appStateGet,
  appStatePut,
  appStateSessionIdForUser,
} from "@agent-native/core/application-state";

export const SEEKABLE_REPAIR_STATE_PREFIX = "recording-seekable-repair-";
export const SEEKABLE_REPAIR_PENDING_TTL_MS = 10 * 60 * 1000;

export type SeekableRepairMarker = {
  recordingId: string;
  status: "pending";
  videoUrl: string;
  startedAt: string;
  expiresAt: string;
};

export function seekableRepairStateKey(recordingId: string): string {
  return `${SEEKABLE_REPAIR_STATE_PREFIX}${recordingId}`;
}

export function parseSeekableRepairMarker(
  value: unknown,
): SeekableRepairMarker | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Record<string, unknown>;
  if (
    typeof state.recordingId !== "string" ||
    !state.recordingId ||
    state.status !== "pending" ||
    typeof state.videoUrl !== "string" ||
    !state.videoUrl ||
    typeof state.startedAt !== "string" ||
    !Number.isFinite(Date.parse(state.startedAt)) ||
    typeof state.expiresAt !== "string" ||
    !Number.isFinite(Date.parse(state.expiresAt))
  ) {
    return null;
  }
  return state as SeekableRepairMarker;
}

// Markers live in the recording's persisted org, never the ambient one, so a
// caller acting in org A cannot see or clear org B's marker for the same owner.
export async function markSeekableRepairPending(params: {
  ownerEmail: string;
  orgId: string | null | undefined;
  recordingId: string;
  videoUrl: string;
}): Promise<void> {
  const startedAt = Date.now();
  await appStatePut(
    appStateSessionIdForUser(params.ownerEmail, params.orgId),
    seekableRepairStateKey(params.recordingId),
    {
      recordingId: params.recordingId,
      status: "pending",
      videoUrl: params.videoUrl,
      startedAt: new Date(startedAt).toISOString(),
      expiresAt: new Date(
        startedAt + SEEKABLE_REPAIR_PENDING_TTL_MS,
      ).toISOString(),
    },
    { requestSource: "agent" },
  );
}

export async function clearSeekableRepairPending(params: {
  ownerEmail: string;
  orgId: string | null | undefined;
  recordingId: string;
}): Promise<void> {
  await appStateDelete(
    appStateSessionIdForUser(params.ownerEmail, params.orgId),
    seekableRepairStateKey(params.recordingId),
    { requestSource: "agent" },
  );
}

export async function isSeekableRepairPending(args: {
  ownerEmail: string;
  orgId: string | null | undefined;
  recordingId: string;
  recordingStatus: string;
  videoUrl?: string | null;
}): Promise<boolean> {
  if (args.recordingStatus !== "ready") return false;

  const value = await appStateGet(
    appStateSessionIdForUser(args.ownerEmail, args.orgId),
    seekableRepairStateKey(args.recordingId),
  );
  if (value === null) return false;
  const marker = parseSeekableRepairMarker(value);
  if (!marker) {
    throw new Error(
      `Malformed seekable repair marker for recording ${args.recordingId}`,
    );
  }
  if (marker.recordingId !== args.recordingId) return false;
  if (args.videoUrl !== undefined && marker.videoUrl !== args.videoUrl) {
    return false;
  }

  return Date.parse(marker.expiresAt) > Date.now();
}

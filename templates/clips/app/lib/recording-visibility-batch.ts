import {
  type RecordingBatchItem,
  sendRecordingBatches,
} from "@shared/recording-batch";

export type RecordingVisibility = "private" | "org" | "public";

interface VisibilityResponse {
  results: { resourceId: string; status: "changed" | "unchanged" }[];
}

function isBatchRefusal(error: unknown) {
  if (!(error instanceof Error)) return false;
  const { status, errorCode } = error as Error & {
    status?: number;
    errorCode?: string;
  };
  return status === 403 && errorCode === undefined;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function sendRecordingVisibility(
  recordings: { id: string; pendingRedactions?: number }[],
  visibility: RecordingVisibility,
  send: (resourceIds: string[]) => Promise<VisibilityResponse>,
) {
  const opens = visibility !== "private";
  const heldIds = recordings
    .filter(({ pendingRedactions }) => opens && (pendingRedactions ?? 0) > 0)
    .map(({ id }) => id);
  const held = new Set(heldIds);
  const ids = recordings.map(({ id }) => id).filter((id) => !held.has(id));

  const sendChunk = async (chunk: string[]) => {
    const response = await send(chunk);
    return response.results.map(
      (result): RecordingBatchItem => ({
        id: result.resourceId,
        status: result.status,
      }),
    );
  };

  const outcome = await sendRecordingBatches(ids, async (chunk) => {
    try {
      return { results: await sendChunk(chunk) };
    } catch (error) {
      if (chunk.length === 1 || !isBatchRefusal(error)) throw error;
    }
    const results: RecordingBatchItem[] = [];
    for (const id of chunk) {
      try {
        results.push(...(await sendChunk([id])));
      } catch (error) {
        results.push({ id, status: "skipped", reason: errorMessage(error) });
      }
    }
    return { results };
  });

  return { ...outcome, heldForRedactions: heldIds.length };
}

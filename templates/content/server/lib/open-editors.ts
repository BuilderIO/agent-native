import {
  AGENT_CLIENT_ID,
  loadAwarenessRowsStrict,
  loadYDocUpdatedAt,
} from "@agent-native/core/collab";

// An open editor renews its presence every 12 s at the latest. One that crashed
// stays listed for longer than that.
const PRESENCE_RENEWED_WITHIN_MS = 15_000;
// A presence on its way to the server can be older than it looks by this much.
const PRESENCE_SENT_WITHIN_MS = 2_000;

/** What the editor that wrote `state` said of itself; null when unreadable. */
function editorState(
  state: string,
): { canFlushDocument?: unknown; holdsUnsaved?: unknown } | null {
  try {
    return JSON.parse(state);
  } catch {
    // coercion-ok: an editor whose state can't be read may hold typing
    return null;
  }
}

async function editedMsAgo(documentId: string): Promise<number> {
  const times = await loadYDocUpdatedAt(documentId);
  if (!times?.updatedAt || !times.dbNow) return 0;
  const age = Date.parse(times.dbNow) - Date.parse(times.updatedAt);
  return Number.isFinite(age) ? age : 0;
}

/**
 * When an editor other than `ownClientId` that may hold unsaved changes last
 * showed that it has the page open, or null when none has. One that said it
 * holds none since the live copy last changed has nothing that could stand
 * against the saved page. A later answer that names a later time comes from an
 * editor that is really there.
 */
export async function otherEditorSeenAt(
  documentId: string,
  ownClientId?: number,
): Promise<number | null> {
  const now = Date.now();
  const [rows, editedAgo] = await Promise.all([
    loadAwarenessRowsStrict(documentId, now),
    editedMsAgo(documentId),
  ]);
  const seen = rows
    .filter((row) => {
      const seenAgo = now - row.lastSeen;
      if (
        row.cleared ||
        row.clientId === AGENT_CLIENT_ID ||
        row.clientId === ownClientId ||
        seenAgo >= PRESENCE_RENEWED_WITHIN_MS
      )
        return false;
      const state = editorState(row.state);
      if (state?.canFlushDocument === false) return false;
      return !(
        state?.holdsUnsaved === false &&
        seenAgo + PRESENCE_SENT_WITHIN_MS < editedAgo
      );
    })
    .map((row) => row.lastSeen);
  return seen.length ? Math.max(...seen) : null;
}

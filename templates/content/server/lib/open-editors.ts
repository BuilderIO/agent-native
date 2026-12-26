import {
  AGENT_CLIENT_ID,
  loadAwarenessRowsStrict,
} from "@agent-native/core/collab";

// An open editor renews its presence every 12 s at the latest. One that crashed
// stays listed for longer than that.
const PRESENCE_RENEWED_WITHIN_MS = 15_000;

function canEdit(state: string): boolean {
  try {
    return JSON.parse(state)?.canFlushDocument !== false;
  } catch {
    // coercion-ok: an editor whose state can't be read may still be typing
    return true;
  }
}

/**
 * When an editor other than `ownClientId` last showed that it has the page
 * open, or null when none has. A later answer that names a later time comes
 * from an editor that is really there.
 */
export async function otherEditorSeenAt(
  documentId: string,
  ownClientId?: number,
): Promise<number | null> {
  const now = Date.now();
  const seen = (await loadAwarenessRowsStrict(documentId, now))
    .filter(
      (row) =>
        !row.cleared &&
        row.clientId !== AGENT_CLIENT_ID &&
        row.clientId !== ownClientId &&
        now - row.lastSeen < PRESENCE_RENEWED_WITHIN_MS &&
        canEdit(row.state),
    )
    .map((row) => row.lastSeen);
  return seen.length ? Math.max(...seen) : null;
}

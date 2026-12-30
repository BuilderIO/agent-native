import { getDbExec, type DbExec } from "../db/client.js";
import {
  ensureColumnExists,
  ensureIndexExists,
  ensureTableExists,
} from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import {
  registerRecurringSweepHandler,
  type RecurringSweepContext,
} from "../jobs/sweep-hooks.js";
import {
  MAX_AWARENESS_CLIENT_SEQUENCE,
  MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE,
  MAX_LEGACY_AWARENESS_CLOCK_SKEW_MS,
} from "./awareness-sequence.js";
import type { AwarenessRow } from "./awareness.js";
import { scopeCollabDocId } from "./doc-scope.js";

const ROW_TTL_MS = 30_000;

const ACTOR_RESERVATION_TTL_MS = ROW_TTL_MS * 2;

const WRITE_THROTTLE_MS = 2_000;

const PURGE_INTERVAL_MS = 30_000;

const PURGE_BATCH_SIZE = 100;

const PURGE_SWEEP_FINALIZATION_MS = 1_000;
export const collabAwarenessStore = defineStore({
  id: "collab_awareness",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const createSql = `
        CREATE TABLE IF NOT EXISTS _collab_awareness (
          doc_id TEXT NOT NULL,
          client_id BIGINT NOT NULL,
          state TEXT NOT NULL,
          last_seen BIGINT NOT NULL,
          PRIMARY KEY (doc_id, client_id)
        )
      `;
        await ensureTableExists("_collab_awareness", createSql);
      },
    },
    {
      name: "client-sequence",
      run: async () => {
        await ensureColumnExists(
          "_collab_awareness",
          "client_sequence",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS client_sequence BIGINT NOT NULL DEFAULT 0",
        );
        await ensureColumnExists(
          "_collab_awareness",
          "cleared",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS cleared BOOLEAN NOT NULL DEFAULT FALSE",
        );
      },
    },
    {
      name: "client-sequence-raw",
      run: async () => {
        await ensureColumnExists(
          "_collab_awareness",
          "client_sequence_raw",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS client_sequence_raw BIGINT NOT NULL DEFAULT 0",
        );
      },
    },
    {
      name: "actor-email",
      run: async () => {
        await ensureColumnExists(
          "_collab_awareness",
          "actor_email",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS actor_email TEXT",
        );
      },
    },
    {
      name: "clear-token-hash",
      run: async () => {
        await ensureColumnExists(
          "_collab_awareness",
          "clear_token_hash",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS clear_token_hash TEXT",
        );
      },
    },
    {
      name: "actor-reservation-expiry",
      run: async () => {
        await ensureColumnExists(
          "_collab_awareness",
          "actor_email_expires_at",
          "ALTER TABLE _collab_awareness ADD COLUMN IF NOT EXISTS actor_email_expires_at BIGINT",
        );
      },
    },
    {
      name: "expiry-indexes",
      run: async (exec) => {
        await ensureIndexExists(
          "_collab_awareness_active_actor_expiry_idx",
          `CREATE INDEX IF NOT EXISTS _collab_awareness_active_actor_expiry_idx
           ON _collab_awareness (last_seen, doc_id, client_id)
           WHERE actor_email IS NOT NULL AND state <> ''`,
          { injectedClient: exec },
        );
        await ensureIndexExists(
          "_collab_awareness_actor_reservation_expiry_idx",
          `CREATE INDEX IF NOT EXISTS _collab_awareness_actor_reservation_expiry_idx
           ON _collab_awareness
             ((COALESCE(actor_email_expires_at, last_seen + ${ACTOR_RESERVATION_TTL_MS})), doc_id, client_id)
           WHERE actor_email IS NOT NULL`,
          { injectedClient: exec },
        );
        await ensureIndexExists(
          "_collab_awareness_anonymous_expiry_idx",
          `CREATE INDEX IF NOT EXISTS _collab_awareness_anonymous_expiry_idx
           ON _collab_awareness (last_seen, doc_id, client_id)
           WHERE actor_email IS NULL`,
          { injectedClient: exec },
        );
      },
    },
  ],
});

export function ensureTable(): Promise<void> {
  return collabAwarenessStore.ready();
}

const _lastWrites = new Map<string, { state: string; writtenAt: number }>();
let _lastPurgeAttemptAt = 0;
let _purgeInFlight: Promise<void> | undefined;

function writeKey(docId: string, clientId: number): string {
  return `${scopeCollabDocId(docId)}\0${clientId}`;
}

export async function upsertAwarenessRow(
  docId: string,
  clientId: number,
  state: string,
  lastSeen: number,
): Promise<void> {
  const key = writeKey(docId, clientId);
  const prev = _lastWrites.get(key);
  if (
    prev &&
    prev.state === state &&
    lastSeen - prev.writtenAt < WRITE_THROTTLE_MS
  ) {
    return;
  }

  const applied = await writeAwarenessRow(
    docId,
    clientId,
    state,
    lastSeen,
    0,
    false,
  );
  if (applied) _lastWrites.set(key, { state, writtenAt: lastSeen });
}

export async function writeAwarenessRow(
  docId: string,
  clientId: number,
  state: string,
  lastSeen: number,
  clientSequence: number,
  cleared: boolean,
  actorEmail?: string | null,
  clearTokenHash?: string | null,
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const scopedDocId = scopeCollabDocId(docId);
  const normalizedActorEmail = actorEmail?.trim().toLowerCase() || null;
  const normalizedClearTokenHash = clearTokenHash?.trim() || null;
  const isLegacyClockSequence = clientSequence > MAX_AWARENESS_CLIENT_SEQUENCE;
  if (
    isLegacyClockSequence &&
    clientSequence > (lastSeen + MAX_LEGACY_AWARENESS_CLOCK_SKEW_MS) * 1_000
  ) {
    return false;
  }
  const requiresExistingRow =
    !isLegacyClockSequence &&
    clientSequence > MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE;
  const storedSequence = isLegacyClockSequence ? 1 : clientSequence;
  if (cleared) {
    // Keep ownership, sequence validation, and clearing in one conflict update.
    const sequencePredicate = isLegacyClockSequence
      ? `(_collab_awareness.client_sequence_raw > 0
           AND ? > _collab_awareness.client_sequence_raw)
         OR (_collab_awareness.client_sequence_raw = 0
             AND _collab_awareness.client_sequence > ${MAX_AWARENESS_CLIENT_SEQUENCE}
             AND ? > _collab_awareness.client_sequence)
         OR (_collab_awareness.client_sequence_raw = 0
             AND _collab_awareness.client_sequence = 0)`
      : clientSequence > 0
        ? `((_collab_awareness.client_sequence_raw > 0
             OR _collab_awareness.client_sequence > ${MAX_AWARENESS_CLIENT_SEQUENCE})
            AND ? <= ${MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE})
           OR (_collab_awareness.client_sequence_raw = 0
               AND _collab_awareness.client_sequence <= ${MAX_AWARENESS_CLIENT_SEQUENCE}
               AND ? > _collab_awareness.client_sequence
               AND ? <= _collab_awareness.client_sequence + ${MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE})`
        : `(_collab_awareness.client_sequence_raw = 0
            AND _collab_awareness.client_sequence = 0)`;
    const nextClientSequence = isLegacyClockSequence
      ? `CASE
          WHEN _collab_awareness.client_sequence >= ${MAX_AWARENESS_CLIENT_SEQUENCE}
            THEN 1
          ELSE _collab_awareness.client_sequence + 1
        END`
      : "EXCLUDED.client_sequence";
    const nextRawSequence = isLegacyClockSequence ? "?" : "0";
    const sequenceArguments = isLegacyClockSequence
      ? [clientSequence, clientSequence]
      : clientSequence > 0
        ? [clientSequence, clientSequence, clientSequence]
        : [];
    const insertSource = requiresExistingRow
      ? `SELECT ?, ?, '', ?, ?, TRUE, ?, ?, NULL, ?
           WHERE EXISTS (
             SELECT 1 FROM _collab_awareness
             WHERE doc_id = ? AND client_id = ?
           )`
      : `VALUES (?, ?, '', ?, ?, TRUE, ?, ?, NULL, ?)`;
    // A token clear comes from the tab that owns the row even when its actor
    // changed, and the tab's counter is shared across actors. Recording that
    // clear's sequence fences off the owner's writes still in flight, which
    // the resume-after-clear arm below would otherwise accept.
    // raw-sql-ok: interpolates only numeric module constants and fixed SQL fragments; values are bound.
    const { rows } = await client.execute({
      sql: `INSERT INTO _collab_awareness
              (doc_id, client_id, state, last_seen, client_sequence, cleared,
               client_sequence_raw, actor_email, clear_token_hash,
               actor_email_expires_at)
            ${insertSource}
            ON CONFLICT (doc_id, client_id)
            DO UPDATE SET
              state = '',
              last_seen = GREATEST(
                _collab_awareness.last_seen,
                EXCLUDED.last_seen
              ),
              client_sequence = CASE
                WHEN _collab_awareness.actor_email IS NOT DISTINCT FROM EXCLUDED.actor_email
                  THEN ${nextClientSequence}
                WHEN _collab_awareness.client_sequence_raw = 0
                     AND EXCLUDED.client_sequence_raw = 0
                     AND EXCLUDED.client_sequence > _collab_awareness.client_sequence
                  THEN EXCLUDED.client_sequence
                ELSE _collab_awareness.client_sequence
              END,
              client_sequence_raw = CASE
                WHEN _collab_awareness.actor_email IS NOT DISTINCT FROM EXCLUDED.actor_email
                  THEN ${nextRawSequence}
                ELSE _collab_awareness.client_sequence_raw
              END,
              cleared = TRUE,
              clear_token_hash = NULL,
              actor_email_expires_at = CASE
                WHEN _collab_awareness.actor_email IS NOT NULL
                  THEN GREATEST(
                    _collab_awareness.last_seen,
                    EXCLUDED.last_seen
                  ) + ${ACTOR_RESERVATION_TTL_MS}
                ELSE NULL
              END
            WHERE _collab_awareness.cleared = FALSE
              AND (
                _collab_awareness.actor_email IS NOT DISTINCT FROM EXCLUDED.actor_email
                OR (? <> '' AND ? <> ''
                    AND _collab_awareness.actor_email IS NOT NULL
                    AND _collab_awareness.clear_token_hash = ?
                    AND _collab_awareness.last_seen >= EXCLUDED.last_seen - ${ROW_TTL_MS * 2})
              )
              AND (
                _collab_awareness.actor_email IS DISTINCT FROM EXCLUDED.actor_email
                OR (${sequencePredicate})
              )
            RETURNING client_id`,
      args: [
        scopedDocId,
        clientId,
        lastSeen,
        storedSequence,
        isLegacyClockSequence ? clientSequence : 0,
        normalizedActorEmail,
        normalizedActorEmail ? lastSeen + ACTOR_RESERVATION_TTL_MS : null,
        ...(requiresExistingRow ? [scopedDocId, clientId] : []),
        ...(isLegacyClockSequence ? [clientSequence] : []),
        normalizedActorEmail,
        normalizedClearTokenHash,
        normalizedClearTokenHash,
        ...sequenceArguments,
      ],
    });
    const applied = rows.length > 0;
    if (applied) {
      _lastWrites.delete(writeKey(docId, clientId));
    }
    return applied;
  }
  const insertSource = requiresExistingRow
    ? `SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE EXISTS (
           SELECT 1 FROM _collab_awareness
           WHERE doc_id = ? AND client_id = ?
         )`
    : `VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  // A counter write that advances past a clear is newer than the clear: a page
  // restored from the back/forward cache resumes the same client id after its
  // own pagehide clear. Refusing it leaves that tab retrying until the row is
  // purged, which a host without the recurring sweep never does.
  // raw-sql-ok: interpolates only numeric module constants and the insertSource literal; values are bound.
  const { rows } = await client.execute({
    sql: `INSERT INTO _collab_awareness
            (doc_id, client_id, state, last_seen, client_sequence, cleared,
             client_sequence_raw, actor_email, clear_token_hash,
             actor_email_expires_at)
          ${insertSource}
          ON CONFLICT (doc_id, client_id)
          DO UPDATE SET
            state = EXCLUDED.state,
            last_seen = EXCLUDED.last_seen,
            client_sequence = CASE
              WHEN _collab_awareness.actor_email
                   IS DISTINCT FROM EXCLUDED.actor_email
                THEN EXCLUDED.client_sequence
              WHEN EXCLUDED.client_sequence_raw > 0 THEN
                CASE
                  WHEN _collab_awareness.client_sequence >= ${MAX_AWARENESS_CLIENT_SEQUENCE}
                    THEN 1
                  ELSE _collab_awareness.client_sequence + 1
                END
              ELSE EXCLUDED.client_sequence
            END,
            client_sequence_raw = EXCLUDED.client_sequence_raw,
            cleared = EXCLUDED.cleared,
            actor_email = EXCLUDED.actor_email,
            clear_token_hash = EXCLUDED.clear_token_hash,
            actor_email_expires_at = EXCLUDED.actor_email_expires_at
            WHERE (
                 _collab_awareness.actor_email IS NOT DISTINCT FROM EXCLUDED.actor_email
                 OR (_collab_awareness.actor_email IS NULL
                   AND _collab_awareness.last_seen <
                   EXCLUDED.last_seen - CASE
                     WHEN _collab_awareness.cleared THEN ${ROW_TTL_MS * 2}
                     ELSE ${ROW_TTL_MS}
                   END)
                 OR (_collab_awareness.actor_email IS NOT NULL
                   AND COALESCE(
                     _collab_awareness.actor_email_expires_at,
                     _collab_awareness.last_seen + ${ACTOR_RESERVATION_TTL_MS}
                   ) <= EXCLUDED.last_seen)
               )
            AND (
              (_collab_awareness.actor_email IS NOT NULL
               AND _collab_awareness.actor_email IS DISTINCT FROM EXCLUDED.actor_email
               AND COALESCE(
                 _collab_awareness.actor_email_expires_at,
                 _collab_awareness.last_seen + ${ACTOR_RESERVATION_TTL_MS}
               ) <= EXCLUDED.last_seen)
             OR ((EXCLUDED.client_sequence_raw > 0
                 AND (( _collab_awareness.client_sequence_raw > 0
                        AND EXCLUDED.client_sequence_raw > _collab_awareness.client_sequence_raw)
                   OR (_collab_awareness.client_sequence_raw = 0
                       AND _collab_awareness.client_sequence > ${MAX_AWARENESS_CLIENT_SEQUENCE}
                       AND EXCLUDED.client_sequence_raw > _collab_awareness.client_sequence)
                   OR (_collab_awareness.client_sequence_raw = 0
                       AND _collab_awareness.client_sequence = 0
                       AND _collab_awareness.cleared = FALSE)))
             OR (EXCLUDED.client_sequence_raw = 0
                 AND EXCLUDED.client_sequence > 0
                 AND ((_collab_awareness.cleared = FALSE
                       AND (_collab_awareness.client_sequence_raw > 0
                         OR _collab_awareness.client_sequence > ${MAX_AWARENESS_CLIENT_SEQUENCE})
                       AND EXCLUDED.client_sequence <= ${MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE})
                   OR (_collab_awareness.client_sequence_raw = 0
                       AND _collab_awareness.client_sequence <= ${MAX_AWARENESS_CLIENT_SEQUENCE}
                       AND EXCLUDED.client_sequence > _collab_awareness.client_sequence
                       AND EXCLUDED.client_sequence <= _collab_awareness.client_sequence + ${MAX_AWARENESS_CLIENT_SEQUENCE_ADVANCE})))
             OR (EXCLUDED.client_sequence_raw = 0
                 AND EXCLUDED.client_sequence = 0
                 AND _collab_awareness.client_sequence = 0
                 AND _collab_awareness.cleared = FALSE)))
          RETURNING client_id`,
    args: [
      scopedDocId,
      clientId,
      state,
      lastSeen,
      storedSequence,
      cleared,
      isLegacyClockSequence ? clientSequence : 0,
      normalizedActorEmail,
      normalizedClearTokenHash,
      normalizedActorEmail ? lastSeen + ACTOR_RESERVATION_TTL_MS : null,
      ...(requiresExistingRow ? [scopedDocId, clientId] : []),
    ],
  });
  const applied = rows.length > 0;
  if (applied) {
    _lastWrites.delete(writeKey(docId, clientId));
  }
  return applied;
}

export async function deleteAwarenessRow(
  docId: string,
  clientId: number,
  maxLastSeen?: number,
): Promise<void> {
  await ensureTable();
  const client = getDbExec();
  const scopedDocId = scopeCollabDocId(docId);
  if (maxLastSeen == null) {
    await client.execute({
      sql: `DELETE FROM _collab_awareness WHERE doc_id = ? AND client_id = ?`,
      args: [scopedDocId, clientId],
    });
  } else {
    await client.execute({
      sql: `DELETE FROM _collab_awareness
            WHERE doc_id = ? AND client_id = ? AND last_seen <= ?`,
      args: [scopedDocId, clientId, maxLastSeen],
    });
  }
  _lastWrites.delete(writeKey(docId, clientId));
}

export async function loadAwarenessRows(
  docId: string,
  now: number = Date.now(),
): Promise<AwarenessRow[]> {
  return loadAwarenessRowsStrict(docId, now);
}

export async function loadAwarenessRowsStrict(
  docId: string,
  now: number = Date.now(),
): Promise<AwarenessRow[]> {
  await ensureTable();
  return loadAwarenessRowsWith(getDbExec(), docId, now);
}

/**
 * Reads presence through `client`, such as an open transaction. A serverless
 * pool has one connection, so a read through `getDbExec()` while a transaction
 * holds it waits on that transaction. This doesn't create the table: read
 * presence once outside the transaction first.
 */
export async function loadAwarenessRowsWith(
  client: DbExec,
  docId: string,
  now: number = Date.now(),
): Promise<AwarenessRow[]> {
  const { rows } = await client.execute({
    sql: `SELECT client_id, state, last_seen, client_sequence,
                 client_sequence_raw, actor_email, clear_token_hash, cleared
          FROM _collab_awareness
          WHERE doc_id = ?
            AND ((cleared = FALSE AND last_seen >= ?)
              OR (cleared = TRUE AND last_seen >= ?))`,
    args: [scopeCollabDocId(docId), now - ROW_TTL_MS, now - ROW_TTL_MS * 2],
  });
  return rows.map((row: any) => ({
    clientId: Number(row.client_id),
    state: String(row.state),
    lastSeen: Number(row.last_seen),
    clientSequence: Number(row.client_sequence ?? 0),
    clientSequenceRaw: Number(row.client_sequence_raw ?? 0),
    actorEmail:
      typeof row.actor_email === "string"
        ? row.actor_email.trim().toLowerCase()
        : null,
    clearTokenHash:
      typeof row.clear_token_hash === "string" ? row.clear_token_hash : null,
    cleared: row.cleared === true,
  }));
}

export async function loadAwarenessClientSequence(
  docId: string,
  clientId: number,
): Promise<
  | {
      clientSequence: number;
      clientSequenceRaw: number;
      cleared: boolean;
      actorEmail: string | null;
      lastSeen: number;
      clearTokenHash: string | null;
    }
  | undefined
> {
  await ensureTable();
  const { rows } = await getDbExec().execute({
    sql: `SELECT client_sequence, client_sequence_raw, cleared, actor_email,
                 last_seen, clear_token_hash
          FROM _collab_awareness
          WHERE doc_id = ? AND client_id = ?`,
    args: [scopeCollabDocId(docId), clientId],
  });
  const row = rows[0] as
    | {
        client_sequence?: unknown;
        client_sequence_raw?: unknown;
        cleared?: unknown;
        actor_email?: unknown;
        last_seen?: unknown;
        clear_token_hash?: unknown;
      }
    | undefined;
  if (!row) return undefined;
  return {
    clientSequence: Number(row.client_sequence ?? 0),
    clientSequenceRaw: Number(row.client_sequence_raw ?? 0),
    cleared: row.cleared === true,
    actorEmail:
      typeof row.actor_email === "string"
        ? row.actor_email.trim().toLowerCase()
        : null,
    lastSeen: Number(row.last_seen ?? 0),
    clearTokenHash:
      typeof row.clear_token_hash === "string" ? row.clear_token_hash : null,
  };
}

async function purgeExpiredRows(
  now: number,
  context: RecurringSweepContext,
): Promise<void> {
  if (now - _lastPurgeAttemptAt < PURGE_INTERVAL_MS) return;
  if (_purgeInFlight) return _purgeInFlight;
  _lastPurgeAttemptAt = now;
  const client = getDbExec();
  // Keep actor-bound IDs reserved after their transient presence state expires.
  const batchesAt = (purgeAt: number) => [
    {
      sql: `WITH batch AS MATERIALIZED (
              SELECT doc_id, client_id
              FROM _collab_awareness
              WHERE actor_email IS NOT NULL
                AND state <> ''
                AND last_seen < ?
              ORDER BY last_seen, doc_id, client_id
              LIMIT ${PURGE_BATCH_SIZE}
              FOR UPDATE SKIP LOCKED
            )
            UPDATE _collab_awareness AS awareness
            SET state = '', clear_token_hash = NULL
            FROM batch
            WHERE awareness.doc_id = batch.doc_id
              AND awareness.client_id = batch.client_id`,
      args: [purgeAt - ROW_TTL_MS],
    },
    {
      sql: `WITH batch AS MATERIALIZED (
                SELECT doc_id, client_id
                FROM _collab_awareness
                WHERE actor_email IS NOT NULL
                  AND COALESCE(
                    actor_email_expires_at,
                    last_seen + ${ACTOR_RESERVATION_TTL_MS}
                  ) <= ?
                ORDER BY COALESCE(
                  actor_email_expires_at,
                  last_seen + ${ACTOR_RESERVATION_TTL_MS}
                ), doc_id, client_id
                LIMIT ${PURGE_BATCH_SIZE}
                FOR UPDATE SKIP LOCKED
              )
              DELETE FROM _collab_awareness AS awareness
              USING batch
              WHERE awareness.doc_id = batch.doc_id
                AND awareness.client_id = batch.client_id`,
      args: [purgeAt],
    },
    {
      sql: `WITH batch AS MATERIALIZED (
                SELECT doc_id, client_id
                FROM _collab_awareness
                WHERE actor_email IS NULL AND last_seen < ?
                ORDER BY last_seen, doc_id, client_id
                LIMIT ${PURGE_BATCH_SIZE}
                FOR UPDATE SKIP LOCKED
              )
              DELETE FROM _collab_awareness AS awareness
              USING batch
              WHERE awareness.doc_id = batch.doc_id
                AND awareness.client_id = batch.client_id`,
      args: [purgeAt - ROW_TTL_MS * 2],
    },
  ];
  const purge = (async () => {
    while (
      !context.signal?.aborted &&
      Date.now() < context.deadlineAt - PURGE_SWEEP_FINALIZATION_MS
    ) {
      let hasFullBatch = false;
      for (const batch of batchesAt(Date.now())) {
        if (
          context.signal?.aborted ||
          Date.now() >= context.deadlineAt - PURGE_SWEEP_FINALIZATION_MS
        ) {
          return;
        }
        const { rowsAffected } = await client.execute(batch);
        hasFullBatch ||= rowsAffected >= PURGE_BATCH_SIZE;
      }
      if (!hasFullBatch) return;
    }
  })();
  _purgeInFlight = purge;
  void purge.then(
    () => {
      if (_purgeInFlight === purge) _purgeInFlight = undefined;
    },
    () => {
      if (_purgeInFlight === purge) _purgeInFlight = undefined;
    },
  );
  await purge;
}

registerRecurringSweepHandler(
  "collaboration-awareness-expiry",
  async (context) => {
    await ensureTable();
    await purgeExpiredRows(Date.now(), context);
  },
);

export function _resetAwarenessStoreForTests(): void {
  _lastWrites.clear();
  _lastPurgeAttemptAt = 0;
  _purgeInFlight = undefined;
  collabAwarenessStore.reset();
}

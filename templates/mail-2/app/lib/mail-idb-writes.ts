import type { Table } from "dexie";

const BULK_DELETE_CHUNK = 500;

const TRANSIENT_IDB_NAMES = new Set([
  "ModifyError",
  "UnknownError",
  "TransactionInactiveError",
  "AbortError",
]);

function chunked<T>(values: readonly T[]): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += BULK_DELETE_CHUNK)
    chunks.push(values.slice(index, index + BULK_DELETE_CHUNK));
  return chunks;
}

export function isTransientIdbWriteError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; inner?: unknown };
  if (typeof record.name === "string" && TRANSIENT_IDB_NAMES.has(record.name))
    return true;
  return record.inner !== undefined && isTransientIdbWriteError(record.inner);
}

export async function retryTransientIdbWrite<T>(
  write: () => Promise<T>,
): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (!isTransientIdbWriteError(error)) throw error;
    return await write();
  }
}

type CacheKey = string | [string, string];

function keyToken(key: CacheKey) {
  return JSON.stringify(key);
}

// Only clear a store if every persisted key belongs to this write. A sibling
// tab may have added a different row since we read the in-memory snapshot.
async function deleteCoveredStore<K extends CacheKey>(
  table: Table<unknown, K>,
  keys: readonly K[],
): Promise<boolean> {
  const count = await table.count();
  if (count === 0) return true;
  if (count > keys.length) return false;

  const wanted = new Set(keys.map(keyToken));
  let page = await table.toCollection().limit(BULK_DELETE_CHUNK).primaryKeys();
  if (count <= BULK_DELETE_CHUNK) {
    // Body and fence stores are usually sparse even in a huge inbox.
    const found = page.filter((key) => wanted.has(keyToken(key)));
    if (found.length) await table.bulkDelete(found);
    return true;
  }

  let checked = 0;
  while (page.length) {
    if (page.some((key) => !wanted.has(keyToken(key)))) return false;
    checked += page.length;
    if (checked === count) {
      await table.clear();
      return true;
    }
    const last = page[page.length - 1];
    if (last === undefined) return false;
    page = await table
      .where(":id")
      .above(last)
      .limit(BULK_DELETE_CHUNK)
      .primaryKeys();
  }
  return false;
}

export async function bulkDeleteByKeys<K extends CacheKey>(
  table: Table<unknown, K>,
  keys: readonly K[],
): Promise<void> {
  if (keys.length <= BULK_DELETE_CHUNK) {
    if (keys.length) await table.bulkDelete([...keys]);
    return;
  }

  await table.db.transaction("rw", table, async () => {
    if (await deleteCoveredStore(table, keys)) return;
    for (const chunk of chunked(keys)) await table.bulkDelete(chunk);
  });
}

export async function deleteMessagesByThreadIds(
  messages: Table<unknown, string>,
  threadIds: readonly string[],
): Promise<void> {
  const keys: string[] = [];
  for (const chunk of chunked(threadIds)) {
    const found = await messages.where("threadId").anyOf(chunk).primaryKeys();
    for (const id of found) keys.push(id);
  }
  await bulkDeleteByKeys(messages, keys);
}

export async function deleteMetaByPrefix(
  meta: Table<unknown, string>,
  prefix: string,
): Promise<void> {
  const keys = await meta.where("key").startsWith(prefix).primaryKeys();
  await bulkDeleteByKeys(meta, keys);
}

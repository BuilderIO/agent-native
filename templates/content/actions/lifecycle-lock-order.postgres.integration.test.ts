import { createHash } from "node:crypto";

import { runWithRequestContext } from "@agent-native/core/server";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./_document-flush.js", () => ({
  flushOpenDocumentEditorToSql: vi.fn(async () => ({
    status: "no_open_editor",
  })),
  saveOpenEditorTitles: vi.fn(async () => undefined),
}));
vi.mock("@agent-native/core/application-state", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/application-state")
  >()),
  writeAppState: vi.fn(async () => {}),
}));
vi.mock("@agent-native/core/tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/tracking")>()),
  countOutcome: vi.fn(),
  track: vi.fn(),
}));
vi.mock("@agent-native/core/collab", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/collab")>()),
  agentTouchDocument: vi.fn(),
}));
vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

vi.mock("../server/lib/private-icon-authority.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/private-icon-authority.js")
  >()),
  assertPrivateIconOwner: vi.fn(async () => undefined),
}));
// A webhook URL is checked without a network: names resolve as public.
vi.mock("@agent-native/core/extensions/url-safety", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/extensions/url-safety")
    >();
  return {
    ...actual,
    isBlockedExtensionUrlWithDns: vi.fn(async (url: string) =>
      actual.isBlockedExtensionUrl(url),
    ),
  };
});
const builderRead = vi.hoisted(() => ({ entries: [] as unknown[] }));
vi.mock("./_builder-cms-read-client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./_builder-cms-read-client.js")>()),
  readBuilderCmsContentEntries: vi.fn(async () => ({
    state: "live",
    entries: builderRead.entries,
    fetchedAt: "2026-01-01T00:00:00.000Z",
    message: null,
    progress: {
      requestedLimit: 10_000,
      pageSize: 100,
      startOffset: 0,
      nextOffset: builderRead.entries.length,
      fetchedEntryCount: builderRead.entries.length,
      hasMore: false,
      partial: false,
      readMode: "builder-api",
    },
  })),
}));

const POSTGRES_ENV = process.env.CONTENT_ROW_MUTATION_POSTGRES_URL
  ? "CONTENT_ROW_MUTATION_POSTGRES_URL"
  : "CONTENT_MIGRATION_POSTGRES_URL";
const POSTGRES_URL = process.env[POSTGRES_ENV];
const OWNER = "synthetic-lock-order-owner@example.test";
const SPACE_ID = "synthetic_lock_order_space";
const STAMP = "2026-01-01T00:00:00.000Z";
const CYCLE_RUNS = 50;

type Db = ReturnType<typeof import("../server/db/index.js").getDb>;
let getDb: () => Db;
let schema: typeof import("../server/db/schema.js");
let compareRowIds: typeof import("./_row-lock-order.js").compareRowIds;
let lockDocumentRows: typeof import("./_row-lock-order.js").lockDocumentRows;
let lockOwnerPageTree: typeof import("./_row-lock-order.js").lockOwnerPageTree;
let lockContentDatabaseMutation: typeof import("./_content-database-mutation-lock.js").lockContentDatabaseMutation;
let lockPrimaryBlocksFields: typeof import("./_blocks-field-identity.js").lockPrimaryBlocksFields;
let lockDatabaseMemberships: typeof import("./_database-membership-lock.js").lockDatabaseMemberships;
let lockDocumentForSave: typeof import("./_document-save-locks.js").lockDocumentForSave;
let configurationRevision: typeof import("./_database-setup-mutation.js").configurationRevision;
let documentRevisionToken: typeof import("./_document-edit-mutation.js").documentRevisionToken;
let importedStateFingerprint: typeof import("../server/lib/content-import.js").importedStateFingerprint;
let favoritesSystemIds: typeof import("./_content-favorites.js").favoritesSystemIds;
let favoriteMembershipId: typeof import("./_content-favorites.js").favoriteMembershipId;
let deleteDocument: typeof import("./delete-document.js").default;
let restoreDocument: typeof import("./restore-document.js").default;
let deleteContentDatabase: typeof import("./delete-content-database.js").default;
let restoreContentDatabase: typeof import("./restore-content-database.js").default;
let moveDocument: typeof import("./move-document.js").default;
let undoContentImport: typeof import("./undo-content-import.js").default;
let importContentSource: typeof import("./import-content-source.js").default;
let rollbackSlashDocument: typeof import("./rollback-created-slash-document.js").default;
let planContentTrashPurge: typeof import("./plan-content-trash-purge.js").default;
let permanentlyDeleteDocument: typeof import("./permanently-delete-document.js").default;
let editDocument: typeof import("./edit-document.js").default;
let updateDocument: typeof import("./update-document.js").default;
let restoreDocumentVersion: typeof import("./restore-document-version.js").default;
let removeDatabaseItems: typeof import("./remove-database-items.js").default;
let createDocument: typeof import("./create-document.js").default;
let createContentDatabase: typeof import("./create-content-database.js").default;
let processContentTrashPurge: typeof import("../server/lib/content-trash-purge.js").processContentTrashPurge;
let rowMutation: typeof import("./_database-row-mutation.js");
let deleteDocumentProperty: typeof import("./delete-document-property.js").default;
let replaceHistoricalIconIfUnchanged: typeof import("../scripts/historical-icon-apply.js").replaceHistoricalIconIfUnchanged;
let syncLocalFolder: typeof import("./sync-local-folder-source.js").default;
let disconnectLocalFolder: typeof import("./disconnect-local-folder-source.js").default;
let resolveLocalFolderConflict: typeof import("./resolve-local-folder-conflict.js").default;
let contentFilesItemId: typeof import("./_content-files.js").contentFilesItemId;
let processBuilderBodyHydrationQueue: typeof import("./_database-source-utils.js").processBuilderBodyHydrationQueue;
let configureDocumentProperty: typeof import("./configure-document-property.js").default;
let createContentWebhook: typeof import("./create-content-webhook.js").default;

beforeAll(async () => {
  if (!POSTGRES_URL) return;
  const target = new URL(POSTGRES_URL);
  const databaseName = target.pathname.slice(1);
  console.info(
    `Lock-order harness target: host ${target.host}, database ${databaseName}, from ${POSTGRES_ENV}`,
  );
  if (!databaseName.toLowerCase().includes("test")) {
    throw new Error(`${POSTGRES_ENV} must name an isolated test database.`);
  }
  process.env.DATABASE_URL = POSTGRES_URL;
  process.env.SECRETS_ENCRYPTION_KEY ??= "lock-order-test-key";
  const database = await import("../server/db/index.js");
  getDb = database.getDb;
  schema = database.schema;
  ({ compareRowIds, lockDocumentRows, lockOwnerPageTree } =
    await import("./_row-lock-order.js"));
  ({ lockContentDatabaseMutation } =
    await import("./_content-database-mutation-lock.js"));
  ({ lockPrimaryBlocksFields } = await import("./_blocks-field-identity.js"));
  ({ lockDatabaseMemberships } =
    await import("./_database-membership-lock.js"));
  ({ lockDocumentForSave } = await import("./_document-save-locks.js"));
  ({ configurationRevision } = await import("./_database-setup-mutation.js"));
  ({ documentRevisionToken } = await import("./_document-edit-mutation.js"));
  ({ favoritesSystemIds, favoriteMembershipId } =
    await import("./_content-favorites.js"));
  ({ importedStateFingerprint } =
    await import("../server/lib/content-import.js"));
  deleteDocument = (await import("./delete-document.js")).default;
  restoreDocument = (await import("./restore-document.js")).default;
  deleteContentDatabase = (await import("./delete-content-database.js"))
    .default;
  restoreContentDatabase = (await import("./restore-content-database.js"))
    .default;
  moveDocument = (await import("./move-document.js")).default;
  undoContentImport = (await import("./undo-content-import.js")).default;
  importContentSource = (await import("./import-content-source.js")).default;
  rollbackSlashDocument = (await import("./rollback-created-slash-document.js"))
    .default;
  planContentTrashPurge = (await import("./plan-content-trash-purge.js"))
    .default;
  permanentlyDeleteDocument = (await import("./permanently-delete-document.js"))
    .default;
  editDocument = (await import("./edit-document.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  restoreDocumentVersion = (await import("./restore-document-version.js"))
    .default;
  removeDatabaseItems = (await import("./remove-database-items.js")).default;
  createDocument = (await import("./create-document.js")).default;
  createContentDatabase = (await import("./create-content-database.js"))
    .default;
  ({ processContentTrashPurge } =
    await import("../server/lib/content-trash-purge.js"));
  rowMutation = await import("./_database-row-mutation.js");
  deleteDocumentProperty = (await import("./delete-document-property.js"))
    .default;
  ({ replaceHistoricalIconIfUnchanged } =
    await import("../scripts/historical-icon-apply.js"));
  syncLocalFolder = (await import("./sync-local-folder-source.js")).default;
  disconnectLocalFolder = (await import("./disconnect-local-folder-source.js"))
    .default;
  resolveLocalFolderConflict = (
    await import("./resolve-local-folder-conflict.js")
  ).default;
  ({ contentFilesItemId } = await import("./_content-files.js"));
  ({ processBuilderBodyHydrationQueue } =
    await import("./_database-source-utils.js"));
  configureDocumentProperty = (await import("./configure-document-property.js"))
    .default;
  createContentWebhook = (await import("./create-content-webhook.js")).default;
  await (await import("../server/plugins/db.js")).default(undefined as any);
  // Content's migrations don't create core's organization tables.
  await getDb().execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at BIGINT NOT NULL,
      identity_authority TEXT, identity_id TEXT
    )`),
  );
  await getDb().execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS org_members (
      id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at BIGINT NOT NULL,
      federation_removal_pending_at BIGINT
    )`),
  );
  await getDb()
    .insert(schema.contentSpaces)
    .values({
      id: SPACE_ID,
      name: "Synthetic lock-order space",
      kind: "personal",
      ownerEmail: OWNER,
      orgId: null,
      filesDatabaseId: `${SPACE_ID}_files`,
      createdBy: OWNER,
      createdAt: STAMP,
      updatedAt: STAMP,
    })
    .onConflictDoNothing();
}, 60_000);

afterAll(() => {
  delete process.env.DATABASE_URL;
});

const asOwner = async <T>(run: () => T | Promise<T>): Promise<T> =>
  runWithRequestContext({ userEmail: OWNER }, run);
const agent = { caller: "mcp" as const, userEmail: OWNER };

function observeQueries(
  db: Db,
  observed: (kind: string, value: unknown) => Promise<void>,
): Db {
  const wrap = (value: unknown, kind: string): unknown => {
    if (typeof value !== "object" || value === null) return value;
    return new Proxy(value, {
      get(target, key) {
        const member: unknown = Reflect.get(target, key, target);
        if (key === "then" && typeof member === "function")
          return (
            resolve: (value: unknown) => unknown,
            reject: (error: unknown) => unknown,
          ) =>
            Promise.resolve(target)
              .then(async (result) => {
                await observed(kind, result);
                return result;
              })
              .then(resolve, reject);
        if (typeof member === "function")
          return (...args: unknown[]) =>
            wrap(Reflect.apply(member, target, args), kind);
        return member;
      },
    });
  };
  return new Proxy(db, {
    get(target, key) {
      const member: unknown = Reflect.get(target, key, target);
      if (typeof member === "function")
        return (...args: unknown[]) =>
          wrap(Reflect.apply(member, target, args), String(key));
      return member;
    },
  });
}

type LockKind = "collection" | "membership" | "page";
type LockedRow = { label: string; kind: LockKind; id: string };

const TABLE: Record<LockKind, string> = {
  collection: "content_databases",
  membership: "content_database_items",
  page: "documents",
};
const KIND_RANK: Record<LockKind, number> = {
  collection: 0,
  membership: 1,
  page: 2,
};

function compareLockedRows(left: LockedRow, right: LockedRow) {
  return (
    KIND_RANK[left.kind] - KIND_RANK[right.kind] ||
    compareRowIds(left.id, right.id)
  );
}

function rowsOf(result: unknown): any[] {
  if (Array.isArray(result)) return result;
  return (result as { rows?: any[] }).rows ?? [];
}

function postgresCode(error: unknown): string | undefined {
  let current = error as { code?: unknown; cause?: unknown } | undefined;
  for (let depth = 0; current && depth < 5; depth += 1) {
    if (typeof current.code === "string") return current.code;
    current = current.cause as typeof current;
  }
  return undefined;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function backendPid(tx: Db): Promise<number> {
  return Number(
    rowsOf(await tx.execute(sql`SELECT pg_backend_pid() AS pid`))[0].pid,
  );
}

/** Resolves true once a session waits on `holderPid`, false if `settled()` first. */
async function waitUntilBlockedBy(holderPid: number, settled: () => boolean) {
  for (;;) {
    if (settled()) return false;
    const waiting = rowsOf(
      await getDb().execute(
        sql`SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND ${holderPid} = ANY(pg_blocking_pids(pid))`,
      ),
    );
    if (waiting.length > 0) return true;
    await sleep(5);
  }
}

async function isRowLocked(row: LockedRow) {
  try {
    await getDb().execute(
      sql`SELECT id FROM ${sql.identifier(TABLE[row.kind])} WHERE id = ${row.id} FOR UPDATE NOWAIT`,
    );
    return false;
  } catch (error) {
    if (postgresCode(error) === "55P03") return true;
    throw error;
  }
}

async function holdRow(row: LockedRow) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held!: (pid: number) => void;
  const pid = new Promise<number>((resolve) => {
    held = resolve;
  });
  const done = getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as Db;
    const holderPid = await backendPid(tx);
    const locked = rowsOf(
      await tx.execute(
        sql`SELECT id FROM ${sql.identifier(TABLE[row.kind])} WHERE id = ${row.id} FOR UPDATE`,
      ),
    );
    if (locked.length !== 1)
      throw new Error(`Fixture row ${row.label} is missing.`);
    held(holderPid);
    await released;
  });
  return {
    pid: await Promise.race([
      pid,
      done.then(() => {
        throw new Error("The holder ended before it held its row.");
      }),
    ]),
    release,
    done,
  };
}

type ProbeCase = { rows: LockedRow[]; run: () => Promise<unknown> };

/**
 * Holds each fixture row in turn while the real action runs. When the action
 * waits on the held row, every row it already holds must sort before it in
 * the global order. Each row gets a fresh fixture.
 */
async function probeLockOrder(prepare: () => Promise<ProbeCase>) {
  const first = await prepare();
  const labels = first.rows.map((row) => row.label);
  const waitedOn: string[] = [];
  const violations: string[] = [];
  for (let index = 0; index < labels.length; index += 1) {
    const probe = index === 0 ? first : await prepare();
    expect(probe.rows.map((row) => row.label)).toEqual(labels);
    const target = probe.rows[index]!;
    const holder = await holdRow(target);
    let settled = false;
    const outcome = probe.run().then(
      () => ({ error: undefined as unknown }),
      (error: unknown) => ({ error }),
    );
    void outcome.then(() => {
      settled = true;
    });
    try {
      if (await waitUntilBlockedBy(holder.pid, () => settled)) {
        waitedOn.push(target.label);
        for (const row of probe.rows) {
          if (compareLockedRows(row, target) <= 0) continue;
          if (await isRowLocked(row)) {
            violations.push(`${row.label} before ${target.label}`);
          }
        }
      }
    } finally {
      holder.release();
      await holder.done;
    }
    const { error } = await outcome;
    if (error) throw error;
  }
  return { waitedOn, violations };
}

/**
 * Runs `hold` in a second transaction, starts the action once it holds its
 * rows, and commits `hold` once the action waits on it.
 */
async function raceAgainst(
  hold: (tx: Db) => Promise<unknown>,
  run: () => Promise<unknown>,
) {
  let proceed!: () => void;
  const actionWaiting = new Promise<void>((resolve) => {
    proceed = resolve;
  });
  let holding!: (pid: number) => void;
  const holderPid = new Promise<number>((resolve) => {
    holding = resolve;
  });
  const holder = getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as Db;
    const pid = await backendPid(tx);
    await hold(tx);
    holding(pid);
    await actionWaiting;
  });
  let action: Promise<unknown> | undefined;
  let settled = false;
  try {
    const pid = await Promise.race([
      holderPid,
      holder.then(() => {
        throw new Error("The holder ended before it held its rows.");
      }),
    ]);
    action = run();
    void action.then(
      () => (settled = true),
      () => (settled = true),
    );
    expect(await waitUntilBlockedBy(pid, () => settled)).toBe(true);
  } finally {
    proceed();
  }
  await holder;
  return { action: action! };
}

/**
 * Replays the opposing operation's two lock steps in a holder transaction:
 * the first before the action starts, the second once the action waits on
 * it. In the opposite order the two deadlock and Postgres aborts one with
 * 40P01.
 */
async function runCycle(
  prepare: () => Promise<{
    first: (tx: Db) => Promise<unknown>;
    second: (tx: Db) => Promise<unknown>;
    run: () => Promise<unknown>;
  }>,
) {
  for (let run = 0; run < CYCLE_RUNS; run += 1) {
    const cycle = await prepare();
    let proceed!: () => void;
    const actionWaiting = new Promise<void>((resolve) => {
      proceed = resolve;
    });
    let firstHeld!: (pid: number) => void;
    const holderPid = new Promise<number>((resolve) => {
      firstHeld = resolve;
    });
    const holder = getDb().transaction(async (transaction) => {
      const tx = transaction as unknown as Db;
      const pid = await backendPid(tx);
      await cycle.first(tx);
      firstHeld(pid);
      await actionWaiting;
      await cycle.second(tx);
    });
    let settled = false;
    let action: Promise<unknown> | undefined;
    try {
      const pid = await Promise.race([
        holderPid,
        holder.then(() => {
          throw new Error("The holder ended before its first lock.");
        }),
      ]);
      action = cycle.run();
      void action.then(
        () => (settled = true),
        () => (settled = true),
      );
      expect(await waitUntilBlockedBy(pid, () => settled)).toBe(true);
    } finally {
      proceed();
    }
    const [holderResult, actionResult] = await Promise.allSettled([
      holder,
      action!,
    ]);
    const failures = [holderResult, actionResult]
      .filter((result) => result.status === "rejected")
      .map((result) => (result as PromiseRejectedResult).reason);
    expect(
      failures.map((error) => postgresCode(error) ?? String(error)),
      `run ${run + 1}`,
    ).toEqual([]);
  }
}

async function waitUntilWaiting(pid: number) {
  for (let attempt = 0; attempt < 2_000; attempt += 1) {
    const [row] = rowsOf(
      await getDb().execute(
        sql`SELECT cardinality(pg_blocking_pids(${pid}::int)) AS blockers`,
      ),
    );
    if (Number(row.blockers) > 0) return;
    await sleep(5);
  }
  throw new Error("The save never waited.");
}

/**
 * For a writer whose transaction can't be held at its first lock: holds the
 * page, starts the writer, and once it waits on the page starts a save that
 * locks the memberships, then the page. Released, the page goes to the
 * writer first, so a writer that then waits for a membership deadlocks
 * with the save. `beforeSave` runs first in the save's transaction.
 */
async function raceSaveThroughPage<T>(args: {
  page: string;
  memberships: string[];
  run: () => Promise<T>;
  beforeSave?: (tx: Db) => Promise<unknown>;
  whileWaiting?: () => Promise<void>;
}) {
  const gate = await holdRow({ label: "page", kind: "page", id: args.page });
  let writerSettled = false;
  const writer = args.run().then(
    (value) => ({ value, error: undefined as unknown }),
    (error: unknown) => ({ value: undefined, error }),
  );
  void writer.then(() => {
    writerSettled = true;
  });
  let save: Promise<unknown> | undefined;
  try {
    expect(await waitUntilBlockedBy(gate.pid, () => writerSettled)).toBe(true);
    let saving!: (pid: number) => void;
    const savePid = new Promise<number>((resolve) => {
      saving = resolve;
    });
    save = getDb().transaction(async (transaction) => {
      const tx = transaction as unknown as Db;
      saving(await backendPid(tx));
      await args.beforeSave?.(tx);
      await lockDatabaseMemberships(tx, args.memberships);
      await touchPage(tx, args.page);
    });
    await waitUntilWaiting(await savePid);
    await args.whileWaiting?.();
  } finally {
    gate.release();
    await gate.done;
  }
  const [saveError, written] = await Promise.all([
    save!.then(
      () => undefined,
      (error: unknown) => error,
    ),
    writer,
  ]);
  return {
    value: written.value,
    failures: [saveError, written.error]
      .filter((error) => error !== undefined)
      .map((error) => postgresCode(error) ?? String(error)),
  };
}

/**
 * Runs an agent's edit against a browser save of the same page that has
 * locked its membership but not committed. The edit starts from the body the
 * save is about to replace, as an agent's read just before the save would.
 */
async function raceEditAgainstSave(args: {
  body: string;
  saved: string;
  find: string;
  replace: string;
}) {
  const seed = await seedCollection();
  const id = seed.ids.row;
  await getDb()
    .update(schema.documents)
    .set({ content: args.body })
    .where(eq(schema.documents.id, id));
  const baseRevision = documentRevisionToken(0, args.body);
  const gate = await holdRow({ label: "row page", kind: "page", id });
  const settled = { save: false, edit: false };
  const runs: Promise<unknown>[] = [];
  const start = <T>(name: keyof typeof settled, run: () => Promise<T>) => {
    const outcome = asOwner(run).then(
      (value) => ({ value, error: undefined as unknown }),
      (error: unknown) => ({ value: undefined, error }),
    );
    void outcome.then(() => {
      settled[name] = true;
    });
    runs.push(outcome);
    return outcome;
  };
  try {
    const save = start("save", () =>
      updateDocument.run(
        {
          id,
          content: args.saved,
          baseUpdatedAt: STAMP,
          baseRevision,
          authoredBaseRevision: baseRevision,
          authoredBaseContent: args.body,
          authoredCandidateContent: args.saved,
          editorSessionId: `${seed.key}-tab`,
          editorEditGeneration: 1,
          editorSnapshotTitle: "Row",
          editorSnapshotContent: args.saved,
          browserSaveAttemptId: `${seed.key}-save`,
          historySessionId: `${seed.key}-history`,
        },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(await waitUntilBlockedBy(gate.pid, () => settled.save)).toBe(true);
    const [saving] = rowsOf(
      await getDb().execute(
        sql`SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND ${gate.pid} = ANY(pg_blocking_pids(pid))`,
      ),
    );
    const edit = start("edit", () =>
      editDocument.run(
        {
          id,
          baseRevision,
          idempotencyKey: `${seed.key}-edit`,
          find: args.find,
          replace: args.replace,
        },
        agent,
      ),
    );
    expect(
      await waitUntilBlockedBy(Number(saving.pid), () => settled.edit),
    ).toBe(true);
    gate.release();
    await gate.done;
    const [saved, edited] = await Promise.all([save, edit]);
    return { saved, edited, page: await readPage(id) };
  } finally {
    gate.release();
    await gate.done;
    await Promise.all(runs);
  }
}

let fixtureSequence = 0;
function fixtureKey() {
  fixtureSequence += 1;
  return `lock_${process.pid}_${Date.now().toString(36)}_${fixtureSequence}`;
}

function pageValues(
  id: string,
  parentId: string | null,
  title: string,
  extra: Partial<typeof schema.documents.$inferInsert> = {},
): typeof schema.documents.$inferInsert {
  return {
    id,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    parentId,
    title,
    content: "",
    visibility: "private",
    createdBy: OWNER,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...extra,
  };
}

function itemValues(
  id: string,
  databaseId: string,
  documentId: string,
  position: number,
): typeof schema.contentDatabaseItems.$inferInsert {
  return {
    id,
    ownerEmail: OWNER,
    databaseId,
    documentId,
    position,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

/**
 * A collection with three rows. Ids are inserted out of id order, so a lock
 * taken in scan order differs from one taken in id order.
 */
async function seedCollection() {
  const key = fixtureKey();
  const ids = {
    collection: `${key}_c`,
    collectionPage: `${key}_p0`,
    row: `${key}_p2`,
    later: `${key}_p3`,
    earlier: `${key}_p1`,
    rowItem: `${key}_m3`,
    laterItem: `${key}_m1`,
    earlierItem: `${key}_m2`,
    otherParent: `${key}_p4`,
  };
  const db = getDb();
  await db.insert(schema.documents).values([
    pageValues(ids.collectionPage, null, "Lock-order collection"),
    pageValues(ids.row, ids.collectionPage, "Row", {
      content: "Row body",
      position: 0,
    }),
    pageValues(ids.later, ids.collectionPage, "Later", { position: 1 }),
    pageValues(ids.earlier, ids.collectionPage, "Earlier", { position: 2 }),
    pageValues(ids.otherParent, null, "Other parent"),
  ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId: ids.collectionPage,
    title: "Lock-order collection",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.rowItem, ids.collection, ids.row, 0),
      itemValues(ids.laterItem, ids.collection, ids.later, 1),
      itemValues(ids.earlierItem, ids.collection, ids.earlier, 2),
    ]);
  const rows: LockedRow[] = [
    { label: "collection", kind: "collection", id: ids.collection },
    { label: "row membership", kind: "membership", id: ids.rowItem },
    { label: "later membership", kind: "membership", id: ids.laterItem },
    { label: "earlier membership", kind: "membership", id: ids.earlierItem },
    { label: "collection page", kind: "page", id: ids.collectionPage },
    { label: "row page", kind: "page", id: ids.row },
    { label: "later page", kind: "page", id: ids.later },
    { label: "earlier page", kind: "page", id: ids.earlier },
    { label: "other parent page", kind: "page", id: ids.otherParent },
  ];
  return { key, ids, rows };
}

/** A page with three children, and a second parent with one child. */
async function seedPageTree() {
  const key = fixtureKey();
  const ids = {
    parent: `${key}_p0`,
    moved: `${key}_p2`,
    later: `${key}_p3`,
    earlier: `${key}_p1`,
    otherParent: `${key}_p5`,
    otherChild: `${key}_p4`,
  };
  await getDb()
    .insert(schema.documents)
    .values([
      pageValues(ids.parent, null, "Parent"),
      pageValues(ids.moved, ids.parent, "Moved", { position: 0 }),
      pageValues(ids.later, ids.parent, "Later", { position: 1 }),
      pageValues(ids.earlier, ids.parent, "Earlier", { position: 2 }),
      pageValues(ids.otherParent, null, "Other parent"),
      pageValues(ids.otherChild, ids.otherParent, "Other child", {
        position: 0,
      }),
    ]);
  const rows: LockedRow[] = Object.entries(ids).map(([label, id]) => ({
    label: `${label} page`,
    kind: "page",
    id,
  }));
  return { ids, rows };
}

/**
 * A page with a child in one space, both in that space's Files collection, and
 * a page in a second space to move them under.
 */
async function seedSpaceMove() {
  const key = fixtureKey();
  const ids = {
    fromSpace: `${key}_sa`,
    toSpace: `${key}_sb`,
    fromFiles: `${key}_fa`,
    toFiles: `${key}_fb`,
    moved: `${key}_p1`,
    child: `${key}_p3`,
    parent: `${key}_p2`,
    movedItem: `${key}_m2`,
    childItem: `${key}_m1`,
    parentItem: `${key}_m3`,
  };
  const db = getDb();
  for (const [spaceId, filesId] of [
    [ids.fromSpace, ids.fromFiles],
    [ids.toSpace, ids.toFiles],
  ] as const) {
    await db.insert(schema.contentSpaces).values({
      id: spaceId,
      name: `Synthetic ${spaceId}`,
      kind: "user",
      ownerEmail: OWNER,
      orgId: null,
      filesDatabaseId: filesId,
      createdBy: OWNER,
      createdAt: STAMP,
      updatedAt: STAMP,
    });
    await db.insert(schema.contentDatabases).values({
      id: filesId,
      ownerEmail: OWNER,
      spaceId,
      documentId: `${filesId}_page`,
      title: "Files",
      systemRole: "files",
      createdAt: STAMP,
      updatedAt: STAMP,
    });
  }
  await db.insert(schema.documents).values([
    pageValues(ids.moved, null, "Moved", { spaceId: ids.fromSpace }),
    pageValues(ids.child, ids.moved, "Child", {
      spaceId: ids.fromSpace,
      position: 0,
    }),
    pageValues(ids.parent, null, "New parent", { spaceId: ids.toSpace }),
  ]);
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.movedItem, ids.fromFiles, ids.moved, 0),
      itemValues(ids.childItem, ids.fromFiles, ids.child, 1),
      itemValues(ids.parentItem, ids.toFiles, ids.parent, 0),
    ]);
  const rows: LockedRow[] = [
    { label: "child membership", kind: "membership", id: ids.childItem },
    { label: "moved membership", kind: "membership", id: ids.movedItem },
    { label: "moved page", kind: "page", id: ids.moved },
    { label: "new parent page", kind: "page", id: ids.parent },
    { label: "child page", kind: "page", id: ids.child },
  ];
  return { key, ids, rows };
}

function moveToOtherSpace(seed: Awaited<ReturnType<typeof seedSpaceMove>>) {
  return asOwner(() =>
    moveDocument.run({
      id: seed.ids.moved,
      spaceId: seed.ids.toSpace,
      parentId: seed.ids.parent,
    }),
  );
}

/** A collection page with one row, in Files, to move to another space. */
async function seedCollectionSpaceMove() {
  const key = fixtureKey();
  const ids = {
    fromSpace: `${key}_sa`,
    toSpace: `${key}_sb`,
    fromFiles: `${key}_fa`,
    toFiles: `${key}_fb`,
    collection: `${key}_c`,
    collectionPage: `${key}_p2`,
    row: `${key}_p1`,
    rowItem: `${key}_m2`,
    rowFilesItem: `${key}_m3`,
    pageFilesItem: `${key}_m1`,
  };
  const db = getDb();
  for (const [spaceId, filesId] of [
    [ids.fromSpace, ids.fromFiles],
    [ids.toSpace, ids.toFiles],
  ] as const) {
    await db.insert(schema.contentSpaces).values({
      id: spaceId,
      name: `Synthetic ${spaceId}`,
      kind: "user",
      ownerEmail: OWNER,
      orgId: null,
      filesDatabaseId: filesId,
      createdBy: OWNER,
      createdAt: STAMP,
      updatedAt: STAMP,
    });
    await db.insert(schema.contentDatabases).values({
      id: filesId,
      ownerEmail: OWNER,
      spaceId,
      documentId: `${filesId}_page`,
      title: "Files",
      systemRole: "files",
      createdAt: STAMP,
      updatedAt: STAMP,
    });
  }
  await db.insert(schema.documents).values([
    pageValues(ids.collectionPage, null, "Collection", {
      spaceId: ids.fromSpace,
    }),
    pageValues(ids.row, ids.collectionPage, "Row", {
      spaceId: ids.fromSpace,
      position: 0,
    }),
  ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: ids.fromSpace,
    documentId: ids.collectionPage,
    title: "Collection",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.rowItem, ids.collection, ids.row, 0),
      itemValues(ids.pageFilesItem, ids.fromFiles, ids.collectionPage, 0),
      itemValues(ids.rowFilesItem, ids.fromFiles, ids.row, 1),
    ]);
  const rows: LockedRow[] = [
    { label: "collection", kind: "collection", id: ids.collection },
    {
      label: "page Files membership",
      kind: "membership",
      id: ids.pageFilesItem,
    },
    { label: "row membership", kind: "membership", id: ids.rowItem },
    { label: "row Files membership", kind: "membership", id: ids.rowFilesItem },
    { label: "row page", kind: "page", id: ids.row },
    { label: "collection page", kind: "page", id: ids.collectionPage },
  ];
  return { key, ids, rows };
}

function moveCollectionToOtherSpace(
  seed: Awaited<ReturnType<typeof seedCollectionSpaceMove>>,
) {
  return asOwner(() =>
    moveDocument.run({
      id: seed.ids.collectionPage,
      spaceId: seed.ids.toSpace,
    }),
  );
}

/** An empty page fresh from the slash menu, filed in a collection with its parent. */
async function seedSlashPage() {
  const key = fixtureKey();
  const now = new Date().toISOString();
  const ids = {
    collection: `${key}_c`,
    collectionPage: `${key}_p0`,
    parent: `${key}_p3`,
    child: `${key}_p1`,
    childItem: `${key}_m2`,
    parentItem: `${key}_m1`,
  };
  const db = getDb();
  await db
    .insert(schema.documents)
    .values([
      pageValues(ids.collectionPage, null, "Files"),
      pageValues(ids.parent, null, "Parent", { content: "Parent body" }),
      pageValues(ids.child, ids.parent, "", { createdAt: now, updatedAt: now }),
    ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId: ids.collectionPage,
    title: "Files",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.childItem, ids.collection, ids.child, 1),
      itemValues(ids.parentItem, ids.collection, ids.parent, 0),
    ]);
  const rows: LockedRow[] = [
    { label: "collection", kind: "collection", id: ids.collection },
    { label: "child membership", kind: "membership", id: ids.childItem },
    { label: "parent membership", kind: "membership", id: ids.parentItem },
    { label: "collection page", kind: "page", id: ids.collectionPage },
    { label: "parent page", kind: "page", id: ids.parent },
    { label: "child page", kind: "page", id: ids.child },
  ];
  return { ids, rows };
}

/**
 * A Favorites collection, in a space of its own (one per space), holding a
 * page in Trash and a page about to be removed.
 */
async function seedFavorites() {
  const key = fixtureKey();
  const ids = {
    space: `${key}_space`,
    collection: `${key}_c`,
    collectionPage: `${key}_p0`,
    kept: `${key}_p1`,
    removed: `${key}_p2`,
    keptItem: `${key}_m1`,
    removedItem: `${key}_m2`,
  };
  const db = getDb();
  await db.insert(schema.contentSpaces).values({
    id: ids.space,
    name: "Synthetic Favorites space",
    kind: "personal",
    ownerEmail: OWNER,
    orgId: null,
    filesDatabaseId: `${ids.space}_files`,
    createdBy: OWNER,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  const inSpace = { spaceId: ids.space };
  await db.insert(schema.documents).values([
    pageValues(ids.collectionPage, null, "Favorites", inSpace),
    pageValues(ids.kept, null, "Kept", {
      ...inSpace,
      trashedAt: STAMP,
      trashRootId: ids.kept,
    }),
    pageValues(ids.removed, null, "Removed", inSpace),
  ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: ids.space,
    documentId: ids.collectionPage,
    systemRole: "favorites",
    title: "Favorites",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.removedItem, ids.collection, ids.removed, 1),
      itemValues(ids.keptItem, ids.collection, ids.kept, 0),
    ]);
  const rows: LockedRow[] = [
    { label: "favorites collection", kind: "collection", id: ids.collection },
    { label: "kept membership", kind: "membership", id: ids.keptItem },
    { label: "removed membership", kind: "membership", id: ids.removedItem },
    { label: "favorites page", kind: "page", id: ids.collectionPage },
    { label: "kept page", kind: "page", id: ids.kept },
    { label: "removed page", kind: "page", id: ids.removed },
  ];
  return { key, ids, rows };
}

/** No collection lock covers Favorites, so one can be added mid-restore. */
async function addFavorite(
  seed: Awaited<ReturnType<typeof seedFavorites>>,
  suffix: string,
) {
  const page = `${seed.key}_p${suffix}`;
  const membership = `${seed.key}_m${suffix}`;
  await getDb()
    .insert(schema.documents)
    .values(
      pageValues(page, null, "Late favorite", { spaceId: seed.ids.space }),
    );
  await getDb()
    .insert(schema.contentDatabaseItems)
    .values(itemValues(membership, seed.ids.collection, page, 9));
  return { page, membership };
}

/** A page that owns an inline collection its body no longer embeds. */
async function seedInlineCollection() {
  const key = fixtureKey();
  const ids = {
    collection: `${key}_c`,
    owner: `${key}_p2`,
    collectionPage: `${key}_p1`,
  };
  const db = getDb();
  await db
    .insert(schema.documents)
    .values([
      pageValues(ids.owner, null, "Owner", { content: "Owner body" }),
      pageValues(ids.collectionPage, ids.owner, "Inline collection"),
    ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId: ids.collectionPage,
    ownerDocumentId: ids.owner,
    ownerBlockId: `${key}_block`,
    title: "Inline collection",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  const rows: LockedRow[] = [
    { label: "inline collection", kind: "collection", id: ids.collection },
    { label: "owner page", kind: "page", id: ids.owner },
    { label: "inline collection page", kind: "page", id: ids.collectionPage },
  ];
  return { key, ids, rows };
}

/**
 * A page that backs a collection, owns an inline collection with a lower id,
 * and is a row in a third collection.
 */
async function seedSavedPage() {
  const key = fixtureKey();
  const ids = {
    inline: `${key}_c1`,
    backed: `${key}_c2`,
    outer: `${key}_c3`,
    item: `${key}_m1`,
    outerPage: `${key}_p0`,
    inlinePage: `${key}_p1`,
    page: `${key}_p3`,
  };
  const db = getDb();
  await db
    .insert(schema.documents)
    .values([
      pageValues(ids.outerPage, null, "Outer collection"),
      pageValues(ids.page, ids.outerPage, "Page", { content: "Page body" }),
      pageValues(ids.inlinePage, ids.page, "Inline collection"),
    ]);
  const collection = (id: string, documentId: string, title: string) => ({
    id,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId,
    title,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabases).values([
    {
      ...collection(ids.inline, ids.inlinePage, "Inline collection"),
      ownerDocumentId: ids.page,
      ownerBlockId: `${key}_block`,
    },
    collection(ids.backed, ids.page, "Page"),
    collection(ids.outer, ids.outerPage, "Outer collection"),
  ]);
  await db
    .insert(schema.contentDatabaseItems)
    .values(itemValues(ids.item, ids.outer, ids.page, 0));
  const rows: LockedRow[] = [
    { label: "inline collection", kind: "collection", id: ids.inline },
    { label: "backed collection", kind: "collection", id: ids.backed },
    { label: "outer collection", kind: "collection", id: ids.outer },
    { label: "membership", kind: "membership", id: ids.item },
    { label: "outer collection page", kind: "page", id: ids.outerPage },
    { label: "inline collection page", kind: "page", id: ids.inlinePage },
    { label: "page", kind: "page", id: ids.page },
  ];
  return { ids, rows };
}

async function recordVersion(
  key: string,
  documentId: string,
  content = "Earlier body",
) {
  const versionId = `${key}_version`;
  await getDb()
    .insert(schema.documentVersions)
    .values({
      id: versionId,
      ownerEmail: OWNER,
      documentId,
      title: (await readPage(documentId)).title,
      content,
      bodyRevision: 0,
      createdAt: STAMP,
    });
  return versionId;
}

const saveBody = (id: string) =>
  asOwner(() => updateDocument.run({ id, content: "Saved body" }));

const restoreVersion = (documentId: string, versionId: string) =>
  asOwner(() =>
    restoreDocumentVersion.run({
      documentId,
      versionId,
      expectedUpdatedAt: STAMP,
    }),
  );

/** Locks a page the way an UPDATE of it does, without changing it. */
const touchPage = (tx: Db, id: string) =>
  tx
    .update(schema.documents)
    .set({ updatedAt: sql`${schema.documents.updatedAt}` })
    .where(eq(schema.documents.id, id));

/**
 * Two rows in Trash, each its own Trash unit, in two collections. The row in
 * the collection with the higher id has the higher page id.
 */
/**
 * A root page in its space's Files, and in OWNER's Favorites unless
 * `favorite` is false.
 */
async function seedImportedFavorite(favorite = true) {
  const key = fixtureKey();
  const ids = {
    space: `${key}_s`,
    files: `${key}_f`,
    page: `${key}_p`,
    filesItem: `${key}_m1`,
    membership: `${key}_m2`,
  };
  const db = getDb();
  await db.insert(schema.contentSpaces).values({
    id: ids.space,
    name: "Synthetic Favorites import space",
    kind: "user",
    ownerEmail: OWNER,
    orgId: null,
    filesDatabaseId: ids.files,
    createdBy: OWNER,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabases).values({
    id: ids.files,
    ownerEmail: OWNER,
    spaceId: ids.space,
    documentId: `${ids.files}_page`,
    title: "Files",
    systemRole: "files",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.documents)
    .values(pageValues(ids.page, null, "Favorite", { spaceId: ids.space }));
  await db
    .insert(schema.contentDatabaseItems)
    .values(itemValues(ids.filesItem, ids.files, ids.page, 0));
  if (favorite) {
    await db
      .insert(schema.contentDatabaseItems)
      .values(
        itemValues(
          ids.membership,
          favoritesSystemIds(OWNER).databaseId,
          ids.page,
          0,
        ),
      );
  }
  const rows: LockedRow[] = [
    { label: "favorite membership", kind: "membership", id: ids.membership },
    { label: "favorite page", kind: "page", id: ids.page },
  ];
  const importUnfavorited = () =>
    asOwner(() =>
      importContentSource.run({
        files: {
          "favorite.md": `---
id: "${ids.page}"
title: "Favorite"
isFavorite: false
---
`,
        },
      }),
    );
  return { ids, rows, importUnfavorited };
}

async function seedPurgeUnits() {
  const key = fixtureKey();
  const ids = {
    lowCollection: `${key}_c1`,
    highCollection: `${key}_c2`,
    lowItem: `${key}_m1`,
    highItem: `${key}_m2`,
    lowCollectionPage: `${key}_p0`,
    highCollectionPage: `${key}_p1`,
    lowRow: `${key}_p2`,
    highRow: `${key}_p3`,
  };
  const db = getDb();
  await db
    .insert(schema.documents)
    .values([
      pageValues(ids.lowCollectionPage, null, "Low collection"),
      pageValues(ids.highCollectionPage, null, "High collection"),
      pageValues(ids.lowRow, ids.lowCollectionPage, "Low row"),
      pageValues(ids.highRow, ids.highCollectionPage, "High row"),
    ]);
  const collection = (id: string, documentId: string, title: string) => ({
    id,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId,
    title,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db
    .insert(schema.contentDatabases)
    .values([
      collection(ids.lowCollection, ids.lowCollectionPage, "Low collection"),
      collection(ids.highCollection, ids.highCollectionPage, "High collection"),
    ]);
  await db
    .insert(schema.contentDatabaseItems)
    .values([
      itemValues(ids.lowItem, ids.lowCollection, ids.lowRow, 0),
      itemValues(ids.highItem, ids.highCollection, ids.highRow, 0),
    ]);
  await asOwner(() => deleteDocument.run({ id: ids.lowRow }));
  await asOwner(() => deleteDocument.run({ id: ids.highRow }));
  const plan = await asOwner(() =>
    planContentTrashPurge.run({
      mode: "selection",
      documentIds: [ids.lowRow, ids.highRow],
    }),
  );
  const operationId = `${key}_purge`;
  await db.insert(schema.contentTrashPurgeOperations).values({
    id: operationId,
    planId: plan.planId,
    actorEmail: OWNER,
    idempotencyKey: operationId,
    status: "queued",
    eligibleCount: plan.eligibleCount,
  });
  const rows: LockedRow[] = [
    { label: "low collection", kind: "collection", id: ids.lowCollection },
    { label: "high collection", kind: "collection", id: ids.highCollection },
    { label: "low membership", kind: "membership", id: ids.lowItem },
    { label: "high membership", kind: "membership", id: ids.highItem },
    { label: "low collection page", kind: "page", id: ids.lowCollectionPage },
    { label: "high collection page", kind: "page", id: ids.highCollectionPage },
    { label: "low row page", kind: "page", id: ids.lowRow },
    { label: "high row page", kind: "page", id: ids.highRow },
  ];
  return { ids, rows, operationId };
}

/** Trashed pages a sharer owns, each shared to OWNER as an admin. */
async function seedSharedOrgTrash(
  key: string,
  pages: Array<{ id: string; parentId?: string; trashRootId: string }>,
) {
  const sharer = "synthetic-lock-order-sharer@example.test";
  const orgId = `${key}_org`;
  const spaceId = `${key}_space`;
  // Purging someone else's pages needs an organization space.
  await getDb().execute(
    sql`INSERT INTO organizations (id, name, created_by, created_at) VALUES (${orgId}, 'Lock order', ${sharer}, ${Date.now()})`,
  );
  await getDb().execute(
    sql`INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (${`${orgId}_member`}, ${orgId}, ${OWNER}, 'admin', ${Date.now()})`,
  );
  await getDb()
    .insert(schema.contentSpaces)
    .values({
      id: spaceId,
      name: "Lock order org",
      kind: "organization",
      ownerEmail: sharer,
      orgId,
      filesDatabaseId: `${key}_files`,
      createdBy: sharer,
      createdAt: STAMP,
      updatedAt: STAMP,
    });
  await getDb()
    .insert(schema.documents)
    .values(
      pages.map(({ id, parentId, trashRootId }) =>
        pageValues(id, parentId ?? null, id, {
          ownerEmail: sharer,
          createdBy: sharer,
          orgId,
          spaceId,
          trashedAt: STAMP,
          trashRootId,
        }),
      ),
    );
  await getDb()
    .insert(schema.documentShares)
    .values(
      pages.map(({ id }) => ({
        id: `${id}_share`,
        resourceId: id,
        principalType: "user",
        principalId: OWNER,
        role: "admin",
        createdBy: sharer,
      })),
    );
  const asMember = <T>(run: () => Promise<T>) =>
    runWithRequestContext({ userEmail: OWNER, orgId }, run);
  return { sharer, orgId, spaceId, asMember };
}

async function queuePurge(key: string, orgId: string, documentIds: string[]) {
  const plan = await runWithRequestContext({ userEmail: OWNER, orgId }, () =>
    planContentTrashPurge.run({ mode: "selection", documentIds }),
  );
  expect(plan.blockedCount).toBe(0);
  const operationId = `${key}_purge`;
  await getDb().insert(schema.contentTrashPurgeOperations).values({
    id: operationId,
    planId: plan.planId,
    actorEmail: OWNER,
    orgId,
    idempotencyKey: operationId,
    status: "queued",
    eligibleCount: plan.eligibleCount,
  });
  return { planId: plan.planId, operationId };
}

async function readPurgeOperation(operationId: string) {
  const [operation] = await getDb()
    .select({
      status: schema.contentTrashPurgeOperations.status,
      deletedCount: schema.contentTrashPurgeOperations.deletedCount,
      blockedCount: schema.contentTrashPurgeOperations.blockedCount,
    })
    .from(schema.contentTrashPurgeOperations)
    .where(eq(schema.contentTrashPurgeOperations.id, operationId));
  return operation;
}

async function readPage(id: string) {
  const [page] = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, id));
  if (!page) throw new Error(`Fixture page ${id} is missing.`);
  return page;
}

async function readCollection(id: string) {
  const [collection] = await getDb()
    .select()
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, id));
  if (!collection) throw new Error(`Fixture collection ${id} is missing.`);
  return collection;
}

async function trashRow(seed: Awaited<ReturnType<typeof seedCollection>>) {
  await asOwner(() => deleteDocument.run({ id: seed.ids.row }));
  return (await readPage(seed.ids.row)).trashedAt!;
}

async function trashCollection(
  seed: Awaited<ReturnType<typeof seedCollection>>,
) {
  await asOwner(() =>
    deleteContentDatabase.run({ databaseId: seed.ids.collection }),
  );
}

function collectionTarget(seed: Awaited<ReturnType<typeof seedCollection>>) {
  return {
    spaceId: SPACE_ID,
    databaseId: seed.ids.collection,
    databaseDocumentId: seed.ids.collectionPage,
  };
}

/** update-database-item and patch-database-items, as an agent calls them. */
async function rowWriters(seed: Awaited<ReturnType<typeof seedCollection>>) {
  const target = {
    ...collectionTarget(seed),
    authorityScope: { kind: "personal" as const, id: OWNER },
  };
  const context = await asOwner(() =>
    rowMutation.loadContext(target, "editor"),
  );
  const revision = async (itemId: string, documentId: string) =>
    (await rowMutation.rowSnapshot(
      getDb(),
      seed.ids.collection,
      itemId,
      documentId,
      new Set(),
    ))!.revision;
  const rowRevision = await revision(seed.ids.rowItem, seed.ids.row);
  const laterRevision = await revision(seed.ids.laterItem, seed.ids.later);
  return {
    update: () =>
      asOwner(() =>
        rowMutation.updateDatabaseRow({
          target,
          expectedSchemaRevision: context.schemaRevision,
          idempotencyKey: `${seed.key}-row-update`,
          itemId: seed.ids.rowItem,
          documentId: seed.ids.row,
          expectedRowRevision: rowRevision,
          title: "Row updated",
          propertyValues: {},
        }),
      ),
    patch: () =>
      asOwner(() =>
        rowMutation.patchDatabaseRows({
          target,
          expectedSchemaRevision: context.schemaRevision,
          idempotencyKey: `${seed.key}-row-patch`,
          rows: [
            {
              itemId: seed.ids.laterItem,
              documentId: seed.ids.later,
              expectedRowRevision: laterRevision,
              title: "Later patched",
            },
            {
              itemId: seed.ids.rowItem,
              documentId: seed.ids.row,
              expectedRowRevision: rowRevision,
              title: "Row patched",
            },
          ],
        }),
      ),
  };
}

/** A primary Blocks property on the collection; deleting it clears the rows' bodies. */
async function addPrimaryBlocksProperty(
  seed: Awaited<ReturnType<typeof seedCollection>>,
  ctx?: typeof agent,
) {
  const propertyId = `${seed.key}_body`;
  await getDb()
    .insert(schema.documentPropertyDefinitions)
    .values({
      id: propertyId,
      ownerEmail: OWNER,
      databaseId: seed.ids.collection,
      name: "Body",
      type: "blocks",
      optionsJson: JSON.stringify({ blocks: { primary: true } }),
      createdAt: STAMP,
      updatedAt: STAMP,
    });
  await getDb()
    .update(schema.contentDatabases)
    .set({ primaryBlocksPropertyId: propertyId })
    .where(eq(schema.contentDatabases.id, seed.ids.collection));
  return () =>
    asOwner(() =>
      deleteDocumentProperty.run(
        {
          documentId: seed.ids.collectionPage,
          databaseId: seed.ids.collection,
          propertyId,
        },
        ctx,
      ),
    );
}

const PRIVATE_ICON = JSON.stringify({
  version: 1,
  kind: "image",
  authority: "private-icon",
  assetId: "00000000-0000-4000-8000-000000000001",
});
const URL_ICON = JSON.stringify({
  version: 1,
  kind: "image",
  authority: "url",
  assetId: "https://cdn.builder.io/api/v1/image/example",
});

/** The historical-icon script's callout migration of the row's body. */
async function addHistoricalCallout(
  seed: Awaited<ReturnType<typeof seedCollection>>,
) {
  const content = `<callout icon="${URL_ICON.replace(/"/g, "&quot;")}">
	Original
</callout>`;
  await getDb()
    .update(schema.documents)
    .set({ content })
    .where(eq(schema.documents.id, seed.ids.row));
  return async () => {
    const replaced = await replaceHistoricalIconIfUnchanged(
      {
        table: "documents",
        rowId: seed.ids.row,
        path: "content.callouts[0].icon",
        raw: URL_ICON,
        ownerEmail: OWNER,
        orgId: null,
        contentRaw: content,
        calloutIndex: 0,
      },
      PRIVATE_ICON,
    );
    if (!replaced) throw new Error("The callout icon was not replaced.");
  };
}

/** A page in its space's Files, linked to a local folder that never synced it. */
async function seedLocalFolderPage() {
  const key = fixtureKey();
  const ids = {
    space: `${key}_s`,
    files: `${key}_f`,
    page: `${key}_p`,
    filesItem: `${key}_m1`,
    source: `${key}_source`,
  };
  const db = getDb();
  await db.insert(schema.contentSpaces).values({
    id: ids.space,
    name: "Synthetic local-folder space",
    kind: "user",
    ownerEmail: OWNER,
    orgId: null,
    filesDatabaseId: ids.files,
    createdBy: OWNER,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabases).values({
    id: ids.files,
    ownerEmail: OWNER,
    spaceId: ids.space,
    documentId: `${ids.files}_page`,
    title: "Files",
    systemRole: "files",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.documents).values(
    pageValues(ids.page, null, "Folder page", {
      spaceId: ids.space,
      content: "Old body",
    }),
  );
  await db
    .insert(schema.contentDatabaseItems)
    .values(itemValues(ids.filesItem, ids.files, ids.page, 0));
  await db.insert(schema.contentDatabaseSources).values({
    id: ids.source,
    ownerEmail: OWNER,
    databaseId: ids.files,
    sourceType: "local-folder",
    sourceName: "Synthetic folder",
    sourceTable: `${key}_folder`,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  const rows: LockedRow[] = [
    { label: "files membership", kind: "membership", id: ids.filesItem },
    { label: "folder page", kind: "page", id: ids.page },
  ];
  const sync = () =>
    asOwner(() =>
      syncLocalFolder.run({
        sourceId: ids.source,
        files: {
          "page.md": `---
id: "${ids.page}"
title: "Folder page"
---
New body.
`,
        },
      }),
    );
  return { ids, rows, sync };
}

function setFolderTruthPolicy(db: Db, sourceId: string, truthPolicy: string) {
  return db
    .update(schema.contentDatabaseSources)
    .set({ metadataJson: JSON.stringify({ truthPolicy }) })
    .where(eq(schema.contentDatabaseSources.id, sourceId));
}

/**
 * Two folders in one space. Disconnecting the first clears the later page,
 * which only it links, and relinks the earlier page to the second folder.
 */
async function seedFolderDisconnect() {
  const key = fixtureKey();
  const ids = {
    space: `${key}_s`,
    files: `${key}_f`,
    relinked: `${key}_p1`,
    cleared: `${key}_p2`,
    disconnected: `${key}_source_a`,
    remaining: `${key}_source_b`,
  };
  const db = getDb();
  await db.insert(schema.contentSpaces).values({
    id: ids.space,
    name: "Synthetic two-folder space",
    kind: "user",
    ownerEmail: OWNER,
    orgId: null,
    filesDatabaseId: ids.files,
    createdBy: OWNER,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabases).values({
    id: ids.files,
    ownerEmail: OWNER,
    spaceId: ids.space,
    documentId: `${ids.files}_page`,
    title: "Files",
    systemRole: "files",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  const linked = {
    spaceId: ids.space,
    sourceMode: "local-files",
    sourceKind: "file",
    sourceRootPath: `${key}_folder_a`,
  };
  await db.insert(schema.documents).values([
    pageValues(ids.relinked, null, "Relinked page", {
      ...linked,
      sourcePath: "relinked.md",
    }),
    pageValues(ids.cleared, null, "Cleared page", {
      ...linked,
      sourcePath: "cleared.md",
    }),
  ]);
  await db.insert(schema.contentDatabaseSources).values(
    [ids.disconnected, ids.remaining].map((id, index) => ({
      id,
      ownerEmail: OWNER,
      databaseId: ids.files,
      sourceType: "local-folder",
      sourceName: `Synthetic folder ${index + 1}`,
      sourceTable: `${key}_folder_${index === 0 ? "a" : "b"}`,
      createdAt: STAMP,
      updatedAt: STAMP,
    })),
  );
  await db.insert(schema.contentDatabaseSourceRows).values(
    (
      [
        [ids.disconnected, ids.relinked, "relinked.md"],
        [ids.disconnected, ids.cleared, "cleared.md"],
        [ids.remaining, ids.relinked, "from-b.md"],
      ] as const
    ).map(([sourceId, documentId, relativePath]) => ({
      id: `${sourceId}_${documentId}`,
      ownerEmail: OWNER,
      sourceId,
      databaseItemId: `${documentId}_item`,
      documentId,
      sourceRowId: relativePath,
      sourceQualifiedId: `${sourceId}:${relativePath}`,
      sourceDisplayKey: relativePath,
      sourceValuesJson: JSON.stringify({ relativePath }),
      createdAt: STAMP,
      updatedAt: STAMP,
    })),
  );
  const rows: LockedRow[] = [
    { label: "relinked page", kind: "page", id: ids.relinked },
    { label: "cleared page", kind: "page", id: ids.cleared },
  ];
  const disconnect = () =>
    asOwner(() => disconnectLocalFolder.run({ sourceId: ids.disconnected }));
  return { ids, key, rows, disconnect };
}

/**
 * A Builder collection whose rows wait for their first body hydration.
 * Twenty rows or more take the bulk path, which reads the bodies from
 * Builder; fewer convert the queued entry's.
 */
async function seedBuilderHydration(count: number) {
  const key = fixtureKey();
  const model = `${key}-model`;
  const bulk = count >= 20;
  const ids = {
    collection: `${key}_c`,
    collectionPage: `${key}_p0`,
    source: `${key}_source`,
  };
  const rows = Array.from({ length: count }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      number,
      page: `${key}_p${number}`,
      item: `${key}_m${number}`,
      entry: `${key}-entry-${number}`,
      title: `Builder row ${number}`,
    };
  });
  const entries = rows.map((row) => ({
    id: row.entry,
    model,
    title: row.title,
    urlPath: `/${row.entry}`,
    updatedAt: STAMP,
    sourceValues: { "data.title": row.title, lastUpdated: STAMP },
    rawEntry: {
      id: row.entry,
      model,
      name: row.title,
      lastUpdated: STAMP,
      data: {
        title: row.title,
        blocks: [
          {
            "@type": "@builder.io/sdk:Element",
            "@version": 2,
            id: `${row.entry}-text`,
            component: {
              name: "Text",
              options: { text: `<p>Builder body ${row.number}</p>` },
            },
          },
        ],
      },
    },
  }));
  const db = getDb();
  await db.insert(schema.documents).values([
    pageValues(ids.collectionPage, null, "Builder collection"),
    ...rows.map((row, index) =>
      pageValues(row.page, ids.collectionPage, row.title, {
        position: index,
      }),
    ),
  ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.collection,
    ownerEmail: OWNER,
    spaceId: SPACE_ID,
    documentId: ids.collectionPage,
    title: "Builder collection",
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: ids.source,
    ownerEmail: OWNER,
    databaseId: ids.collection,
    sourceType: "builder-cms",
    sourceName: model,
    sourceTable: model,
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  await db.insert(schema.contentDatabaseItems).values(
    rows.map((row, index) => ({
      ...itemValues(row.item, ids.collection, row.page, index),
      bodyHydrationStatus: "pending",
    })),
  );
  await db.insert(schema.contentDatabaseSourceRows).values(
    rows.map((row) => ({
      id: `${row.item}_row`,
      ownerEmail: OWNER,
      sourceId: ids.source,
      databaseItemId: row.item,
      documentId: row.page,
      sourceRowId: row.entry,
      sourceQualifiedId: `builder-cms://${model}/${row.entry}`,
      sourceDisplayKey: row.title,
      sourceValuesJson: JSON.stringify({
        "data.title": row.title,
        lastUpdated: STAMP,
      }),
      provenance: "Builder CMS read adapter",
      createdAt: STAMP,
      updatedAt: STAMP,
    })),
  );
  await db.insert(schema.contentDatabaseBodyHydrationQueue).values(
    rows.map((row, index) => ({
      id: `${row.item}_queue`,
      ownerEmail: OWNER,
      sourceId: ids.source,
      databaseItemId: row.item,
      documentId: row.page,
      sourceRowId: row.entry,
      sourceTable: model,
      sourceEntryJson: JSON.stringify(
        bulk ? { ...entries[index], rawEntry: undefined } : entries[index],
      ),
      priority: 0,
      attempts: 0,
      createdAt: STAMP,
      updatedAt: STAMP,
    })),
  );
  const hydrate = () => {
    builderRead.entries = entries;
    return processBuilderBodyHydrationQueue({
      sourceId: ids.source,
      limit: count,
      ...(bulk ? { preloadBodies: true } : {}),
    });
  };
  return { ids, rows, hydrate };
}

async function readHydration(itemIds: string[]) {
  return getDb()
    .select({
      id: schema.contentDatabaseItems.id,
      status: schema.contentDatabaseItems.bodyHydrationStatus,
      content: schema.documents.content,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseItems.documentId),
    )
    .where(inArray(schema.contentDatabaseItems.id, itemIds))
    .orderBy(asc(schema.contentDatabaseItems.id));
}

async function recordImport(importId: string, pageIds: string[]) {
  for (const pageId of pageIds) {
    const page = await readPage(pageId);
    await getDb()
      .insert(schema.documentImports)
      .values({
        documentId: pageId,
        ownerEmail: OWNER,
        importId,
        requestSha256: "synthetic",
        sourceName: `${pageId}.md`,
        sourceFormat: "markdown",
        sourceBytes: page.content.length,
        sourceSha256: "synthetic",
        originalBlob: "synthetic",
        importedTitle: page.title,
        importedStateSha256: importedStateFingerprint(page),
        reportJson: "{}",
      });
  }
}

const COLLECTION_ROWS = [
  "collection",
  "row membership",
  "later membership",
  "earlier membership",
  "row page",
  "later page",
  "earlier page",
];

describe.skipIf(!POSTGRES_URL)(
  POSTGRES_URL
    ? "Content row-lock order on PostgreSQL"
    : "Content row-lock order on PostgreSQL (skipped: set CONTENT_ROW_MUTATION_POSTGRES_URL or CONTENT_MIGRATION_POSTGRES_URL to a test database)",
  () => {
    it(
      "rolls back a Files remapping inside the caller's transaction after an injected delete failure",
      async () =>
        asOwner(async () => {
          const seed = await seedSpaceMove();
          const db = getDb();
          await db
            .update(schema.documents)
            .set({ spaceId: seed.ids.toSpace })
            .where(eq(schema.documents.id, seed.ids.moved));
          await db.insert(schema.contentDatabaseBodyHydrationQueue).values({
            id: `${seed.key}-queue`,
            ownerEmail: OWNER,
            sourceId: `${seed.key}-source`,
            databaseItemId: seed.ids.movedItem,
            documentId: seed.ids.moved,
            sourceRowId: `${seed.key}-row`,
            sourceTable: "diagnostic",
          });
          const before = await db
            .select()
            .from(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.documentId, seed.ids.moved));
          let deleted = false;
          const reconcile = async (target: Db) => {
            const observed = observeQueries(target, async (kind) => {
              if (kind === "delete") {
                deleted = true;
                throw new Error("TEST_AFTER_WRONG_SPACE_DELETE");
              }
            });
            return (
              await import("./_content-files.js")
            ).ensureDocumentsFilesMembership(
              observed,
              [seed.ids.moved, seed.ids.child],
              STAMP,
              OWNER,
            );
          };
          const result = await Promise.allSettled([
            db.transaction((tx) => reconcile(tx as unknown as Db)),
          ]);
          const after = await db
            .select()
            .from(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.documentId, seed.ids.moved));
          const queue = await db
            .select()
            .from(schema.contentDatabaseBodyHydrationQueue)
            .where(
              eq(
                schema.contentDatabaseBodyHydrationQueue.id,
                `${seed.key}-queue`,
              ),
            );
          expect(deleted).toBe(true);
          expect(result[0].status).toBe("rejected");
          expect(
            after,
            "Root repair must not publish the removal without its replacement.",
          ).toEqual(before);
          expect(queue[0]?.databaseItemId).toBe(seed.ids.movedItem);
        }),
      120000,
    );

    describe("lifecycle actions lock collections, then memberships, then pages, each by id", () => {
      it("guarded Trash", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                deleteDocument.run(
                  {
                    id: seed.ids.row,
                    expectedUpdatedAt: STAMP,
                    idempotencyKey: `${seed.key}-trash`,
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["collection", "row page"]);
      });

      it("legacy Trash", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () => asOwner(() => deleteDocument.run({ id: seed.ids.row })),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["collection", "row page"]);
      });

      it("guarded restore", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const trashedAt = await trashRow(seed);
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                restoreDocument.run(
                  {
                    id: seed.ids.row,
                    expectedTrashedAt: trashedAt,
                    idempotencyKey: `${seed.key}-restore`,
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(COLLECTION_ROWS);
      });

      it("legacy restore", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          await trashRow(seed);
          return {
            rows: seed.rows,
            run: () => asOwner(() => restoreDocument.run({ id: seed.ids.row })),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(COLLECTION_ROWS);
      });

      it("restore locks every membership's page, wherever it lives", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const otherItem = `${seed.key}_m4`;
          await getDb()
            .insert(schema.contentDatabaseItems)
            .values(
              itemValues(
                otherItem,
                seed.ids.collection,
                seed.ids.otherParent,
                3,
              ),
            );
          const trashedAt = await trashRow(seed);
          return {
            rows: [
              ...seed.rows,
              {
                label: "other parent membership",
                kind: "membership",
                id: otherItem,
              },
            ],
            run: () =>
              asOwner(() =>
                restoreDocument.run(
                  {
                    id: seed.ids.row,
                    expectedTrashedAt: trashedAt,
                    idempotencyKey: `${seed.key}-restore`,
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          ...COLLECTION_ROWS,
          "other parent page",
          "other parent membership",
        ]);
      });

      it("guarded collection Trash", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const collection = await readCollection(seed.ids.collection);
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                deleteContentDatabase.run(
                  {
                    target: collectionTarget(seed),
                    expectedConfigurationRevision:
                      configurationRevision(collection),
                    idempotencyKey: `${seed.key}-collection-trash`,
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "collection page",
          "row page",
          "later page",
          "earlier page",
        ]);
      });

      it("legacy collection Trash", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                deleteContentDatabase.run({ databaseId: seed.ids.collection }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "collection page",
          "row page",
          "later page",
          "earlier page",
        ]);
      });

      it("guarded collection restore", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          await trashCollection(seed);
          const collection = await readCollection(seed.ids.collection);
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                restoreContentDatabase.run(
                  {
                    target: collectionTarget(seed),
                    expectedConfigurationRevision:
                      configurationRevision(collection),
                    idempotencyKey: `${seed.key}-collection-restore`,
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "later membership",
          "earlier membership",
          "collection page",
          "row page",
          "later page",
          "earlier page",
        ]);
      });

      it("legacy collection restore", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          await trashCollection(seed);
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                restoreContentDatabase.run({ databaseId: seed.ids.collection }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "later membership",
          "earlier membership",
          "collection page",
          "row page",
          "later page",
          "earlier page",
        ]);
      });

      it("permanent delete", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          await trashRow(seed);
          const plan = await asOwner(() =>
            planContentTrashPurge.run({
              mode: "selection",
              documentIds: [seed.ids.row],
            }),
          );
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                permanentlyDeleteDocument.run({
                  id: seed.ids.row,
                  planId: plan.planId,
                  scopeToken: plan.scopeToken,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "later membership",
          "earlier membership",
          "row page",
        ]);
      });

      it("permanent delete of a page whose child is its own Trash item", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedPageTree();
          await asOwner(() => deleteDocument.run({ id: seed.ids.otherChild }));
          await asOwner(() => deleteDocument.run({ id: seed.ids.otherParent }));
          const plan = await asOwner(() =>
            planContentTrashPurge.run({
              mode: "selection",
              documentIds: [seed.ids.otherParent],
            }),
          );
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                permanentlyDeleteDocument.run({
                  id: seed.ids.otherParent,
                  planId: plan.planId,
                  scopeToken: plan.scopeToken,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "otherParent page",
          "otherChild page",
        ]);
      });

      it("a Trash purge of two units in two collections", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedPurgeUnits();
          return {
            rows: seed.rows,
            run: async () => {
              await asOwner(() => processContentTrashPurge(seed.operationId));
              const [operation] = await getDb()
                .select({
                  status: schema.contentTrashPurgeOperations.status,
                  lastError: schema.contentTrashPurgeOperations.lastError,
                })
                .from(schema.contentTrashPurgeOperations)
                .where(
                  eq(schema.contentTrashPurgeOperations.id, seed.operationId),
                );
              if (operation?.status !== "succeeded") {
                throw new Error(
                  `Purge ended ${operation?.status}: ${operation?.lastError}`,
                );
              }
            },
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "low collection",
          "high collection",
          "low membership",
          "high membership",
          "low row page",
          "high row page",
        ]);
      });

      it("removing a Favorite", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedFavorites();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                removeDatabaseItems.run({
                  databaseId: seed.ids.collection,
                  itemIds: [seed.ids.removedItem],
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "favorites collection",
          "kept membership",
          "removed membership",
        ]);
      });

      it("removing a collection row", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                removeDatabaseItems.run({
                  databaseId: seed.ids.collection,
                  itemIds: [seed.ids.rowItem],
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "later membership",
          "earlier membership",
          "later page",
          "earlier page",
        ]);
      });

      it("move to a new position among siblings", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedPageTree();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                moveDocument.run({ id: seed.ids.moved, position: 2 }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "moved page",
          "later page",
          "earlier page",
        ]);
      });

      it("move under a new parent at a position", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedPageTree();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                moveDocument.run({
                  id: seed.ids.moved,
                  parentId: seed.ids.otherParent,
                  position: 0,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "moved page",
          "otherParent page",
          "otherChild page",
        ]);
      });

      it("move a collection's page", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                moveDocument.run({
                  id: seed.ids.collectionPage,
                  parentId: seed.ids.otherParent,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "collection page",
          "other parent page",
        ]);
      });

      it("move an inline collection's page out of its owner page", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedInlineCollection();
          return {
            rows: seed.rows,
            run: async () => {
              await asOwner(() =>
                moveDocument.run({
                  id: seed.ids.collectionPage,
                  parentId: null,
                }),
              );
              const [collection] = await getDb()
                .select({
                  ownerDocumentId: schema.contentDatabases.ownerDocumentId,
                })
                .from(schema.contentDatabases)
                .where(eq(schema.contentDatabases.id, seed.ids.collection));
              if (collection?.ownerDocumentId !== null) {
                throw new Error("The move kept the collection's owner page.");
              }
            },
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "inline collection",
          "inline collection page",
        ]);
      });

      it("move to another space", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedSpaceMove();
          return { rows: seed.rows, run: () => moveToOtherSpace(seed) };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "child membership",
          "moved membership",
          "moved page",
          "new parent page",
          "child page",
        ]);
      });

      it("move a collection to another space", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollectionSpaceMove();
          return {
            rows: seed.rows,
            run: () => moveCollectionToOtherSpace(seed),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "page Files membership",
          "row membership",
          "row Files membership",
          "row page",
          "collection page",
        ]);
      });

      it("undo import", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const importId = `${seed.key}-import`;
          await recordImport(importId, [seed.ids.row, seed.ids.later]);
          return {
            rows: seed.rows,
            run: () => asOwner(() => undoContentImport.run({ importId })),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row page",
          "later page",
        ]);
      });

      it("slash-menu rollback", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedSlashPage();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                rollbackSlashDocument.run({
                  id: seed.ids.child,
                  parentId: seed.ids.parent,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "parent page",
          "child page",
        ]);
      });

      it("local-folder disconnect", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedFolderDisconnect();
          return { rows: seed.rows, run: seed.disconnect };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["relinked page", "cleared page"]);
        const seed = await seedFolderDisconnect();
        await seed.disconnect();
        expect(await readPage(seed.ids.relinked)).toMatchObject({
          sourceMode: "local-files",
          sourcePath: "from-b.md",
          sourceRootPath: `${seed.key}_folder_b`,
        });
        expect(await readPage(seed.ids.cleared)).toMatchObject({
          sourceMode: "database",
          sourcePath: null,
          sourceRootPath: null,
        });
      });
    });

    describe("saves lock memberships before the page", () => {
      it("guarded edit", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                editDocument.run(
                  {
                    id: seed.ids.row,
                    baseRevision: documentRevisionToken(0, "Row body"),
                    idempotencyKey: `${seed.key}-edit`,
                    find: "Row body",
                    replace: "Edited body",
                  },
                  agent,
                ),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("legacy edit", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                editDocument.run({
                  id: seed.ids.row,
                  find: "Row body",
                  replace: "Edited body",
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("import that removes a favorite", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedImportedFavorite();
          return { rows: seed.rows, run: seed.importUnfavorited };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "favorite membership",
          "favorite page",
        ]);
      });

      it("update-document", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () => saveBody(seed.ids.row),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("restore-document-version", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const versionId = await recordVersion(seed.key, seed.ids.row);
          return {
            rows: seed.rows,
            run: () => restoreVersion(seed.ids.row, versionId),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });
    });

    describe("an agent's edit that waits for a browser save", () => {
      const body = "Alpha one. Alpha two.\nBravo paragraph";

      it.each([
        {
          change: "typed in another paragraph",
          saved: "Alpha one. Alpha two.\nBravo paragraph typed on",
          content: "Alpha agent. Alpha two.\nBravo paragraph typed on",
        },
        {
          change: "deleted a sentence in another paragraph",
          body: "Alpha one. Alpha two.\nBravo one. Bravo two.",
          saved: "Alpha one. Alpha two.\nBravo one.",
          content: "Alpha agent. Alpha two.\nBravo one.",
        },
        {
          change: "only formatted another paragraph",
          saved: "Alpha one. Alpha two.\n**Bravo** paragraph",
          content: "Alpha agent. Alpha two.\n**Bravo** paragraph",
        },
      ])("lands beside a save that $change", async (row) => {
        const { saved, edited, page } = await raceEditAgainstSave({
          body: row.body ?? body,
          saved: row.saved,
          find: "Alpha one",
          replace: "Alpha agent",
        });
        expect(saved.error).toBeUndefined();
        expect(edited.error).toBeUndefined();
        expect(edited.value).toMatchObject({
          applied: 1,
          receipt: {
            outcome: "applied",
            bodyRevision: { before: 1, after: 2 },
          },
        });
        expect(page.content).toBe(row.content);
      });

      it.each([
        {
          change: "changed the same words",
          saved: "Alpha person. Alpha two.\nBravo paragraph",
        },
        {
          change: "deleted the sentence it edits",
          saved: "Alpha two.\nBravo paragraph",
        },
        {
          change: "deleted the paragraph it edits",
          saved: "Bravo paragraph",
        },
        {
          change: "moved the paragraph it edits",
          saved: "Bravo paragraph\nAlpha one. Alpha two.",
        },
      ])("is refused by a save that $change", async (row) => {
        const { saved, edited, page } = await raceEditAgainstSave({
          body,
          saved: row.saved,
          find: "Alpha one",
          replace: "Alpha agent",
        });
        expect(saved.error).toBeUndefined();
        expect(edited.error).toMatchObject({
          errorCode: "STALE_BASE_REVISION",
        });
        expect(page.content).toBe(row.saved);
      });
    });

    describe("writers of a page's body or collection row lock its memberships before the page", () => {
      it("update-document with the body unchanged", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                // Alone, an unchanged body skips the transaction.
                updateDocument.run({
                  id: seed.ids.row,
                  content: "Row body",
                  description: "Described",
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("restore-document-version to the current body", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          const versionId = await recordVersion(
            seed.key,
            seed.ids.row,
            "Row body",
          );
          return {
            rows: seed.rows,
            run: () => restoreVersion(seed.ids.row, versionId),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("update-document with metadata only", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: () =>
              asOwner(() =>
                updateDocument.run({
                  id: seed.ids.row,
                  description: "Described",
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row page"]);
      });

      it("update-database-item", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return { rows: seed.rows, run: (await rowWriters(seed)).update };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "row page",
        ]);
      });

      it("patch-database-items", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return { rows: seed.rows, run: (await rowWriters(seed)).patch };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "collection",
          "row membership",
          "later membership",
          "row page",
          "later page",
        ]);
      });

      it("deleting a primary Blocks property", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return { rows: seed.rows, run: await addPrimaryBlocksProperty(seed) };
        });
        expect(report.violations).toEqual([]);
        // The pages' UPDATE scans their primary key, which the test databases
        // sort as COLLATE "C" does, so this can't tell whether the page lock
        // that sorts them is there.
        expect(report.waitedOn).toEqual(COLLECTION_ROWS);
      });

      it("an agent deleting a primary Blocks property", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return {
            rows: seed.rows,
            run: await addPrimaryBlocksProperty(seed, agent),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(COLLECTION_ROWS);
      });

      it("the historical-icon script's callout migration", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedCollection();
          return { rows: seed.rows, run: await addHistoricalCallout(seed) };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["row membership", "row page"]);
      });

      it("local-folder sync", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedLocalFolderPage();
          return { rows: seed.rows, run: seed.sync };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["files membership", "folder page"]);
        const seed = await seedLocalFolderPage();
        await seed.sync();
        expect((await readPage(seed.ids.page)).content).toContain("New body.");
      });
    });

    describe("saves that drop an inline collection lock it before the owner page", () => {
      it("update-document", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedInlineCollection();
          return {
            rows: seed.rows,
            run: () => saveBody(seed.ids.owner),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["inline collection", "owner page"]);
        const seed = await seedInlineCollection();
        await saveBody(seed.ids.owner);
        expect(
          (await readCollection(seed.ids.collection)).deletedAt,
        ).toBeTruthy();
      });

      it("restore-document-version", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedInlineCollection();
          const versionId = await recordVersion(seed.key, seed.ids.owner);
          return {
            rows: seed.rows,
            run: () => restoreVersion(seed.ids.owner, versionId),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual(["inline collection", "owner page"]);
      });

      it("lockDocumentForSave takes a page's own and inline collections in one pass", async () => {
        const report = await probeLockOrder(async () => {
          const seed = await seedSavedPage();
          return {
            rows: seed.rows,
            run: () =>
              getDb().transaction((tx) =>
                lockDocumentForSave(tx as unknown as Db, {
                  documentId: seed.ids.page,
                  ownerEmail: OWNER,
                  body: true,
                }),
              ),
          };
        });
        expect(report.violations).toEqual([]);
        expect(report.waitedOn).toEqual([
          "inline collection",
          "backed collection",
          "membership",
          "page",
        ]);
      });
    });

    describe(`known cycles run ${CYCLE_RUNS} times without a deadlock`, () => {
      it("importing a favorite's removal against an edit of the page", async () => {
        await runCycle(async () => {
          const seed = await seedImportedFavorite();
          return {
            // edit-document: the page's memberships, then the page.
            first: (tx) =>
              lockDatabaseMemberships(tx, [
                seed.ids.filesItem,
                seed.ids.membership,
              ]),
            second: (tx) => lockDocumentRows(tx, [seed.ids.page]),
            run: seed.importUnfavorited,
          };
        });
      });

      it("restoring a collection row against an edit of it (cycle #1)", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const trashedAt = await trashRow(seed);
          return {
            // edit-document: the page's memberships, then the page.
            first: (tx) => lockPrimaryBlocksFields(tx, seed.ids.row),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: () =>
              asOwner(() =>
                restoreDocument.run(
                  {
                    id: seed.ids.row,
                    expectedTrashedAt: trashedAt,
                    idempotencyKey: `${seed.key}-restore`,
                  },
                  agent,
                ),
              ),
          };
        });
      }, 120_000);

      it("undoing an import against a Trash of its page", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const importId = `${seed.key}-import`;
          await recordImport(importId, [seed.ids.row]);
          return {
            // Trash: the page's collection, then the page.
            first: (tx) => lockContentDatabaseMutation(tx, seed.ids.collection),
            second: (tx) => lockDocumentRows(tx, [seed.ids.row]),
            run: () => asOwner(() => undoContentImport.run({ importId })),
          };
        });
      }, 120_000);

      it("saving a collection row against an edit of it (cycle A)", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          return {
            first: (tx) => lockPrimaryBlocksFields(tx, seed.ids.row),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: () => saveBody(seed.ids.row),
          };
        });
      }, 120_000);

      it("restoring a version of a collection row against an edit of it (cycle B)", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const versionId = await recordVersion(seed.key, seed.ids.row);
          return {
            first: (tx) => lockPrimaryBlocksFields(tx, seed.ids.row),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: () => restoreVersion(seed.ids.row, versionId),
          };
        });
      }, 120_000);

      it("saving a page that drops its inline collection against a Trash of the page (cycle C)", async () => {
        await runCycle(async () => {
          const seed = await seedInlineCollection();
          return {
            // Trash: the subtree's collections, then its pages.
            first: (tx) => lockContentDatabaseMutation(tx, seed.ids.collection),
            second: (tx) => lockDocumentRows(tx, [seed.ids.owner]),
            run: () => saveBody(seed.ids.owner),
          };
        });
      }, 120_000);

      it("rolling back a slash-menu page against a Trash of it", async () => {
        await runCycle(async () => {
          const seed = await seedSlashPage();
          return {
            first: (tx) => lockContentDatabaseMutation(tx, seed.ids.collection),
            second: (tx) => lockDocumentRows(tx, [seed.ids.child]),
            run: () =>
              asOwner(() =>
                rollbackSlashDocument.run({
                  id: seed.ids.child,
                  parentId: seed.ids.parent,
                }),
              ),
          };
        });
      }, 120_000);

      it("moving a page to another space against an edit of it", async () => {
        await runCycle(async () => {
          const seed = await seedSpaceMove();
          return {
            // edit-document: the page's memberships, then the page.
            first: (tx) => lockPrimaryBlocksFields(tx, seed.ids.moved),
            second: (tx) =>
              tx
                .update(schema.documents)
                .set({ updatedAt: sql`${schema.documents.updatedAt}` })
                .where(eq(schema.documents.id, seed.ids.moved)),
            run: () => moveToOtherSpace(seed),
          };
        });
      }, 120_000);

      it("removing a collection row against a Blocks-field lock on its siblings", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          return {
            // Deleting another collection's primary Blocks property locks
            // its pages' memberships here, in id order.
            first: (tx) => lockDatabaseMemberships(tx, [seed.ids.laterItem]),
            second: (tx) => lockDatabaseMemberships(tx, [seed.ids.rowItem]),
            run: () =>
              asOwner(() =>
                removeDatabaseItems.run({
                  databaseId: seed.ids.collection,
                  itemIds: [seed.ids.rowItem],
                }),
              ),
          };
        });
      }, 120_000);

      it("updating a collection row against a save of it", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const writers = await rowWriters(seed);
          return {
            first: (tx) => lockDatabaseMemberships(tx, [seed.ids.rowItem]),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: writers.update,
          };
        });
      }, 120_000);

      it("patching collection rows against a save of one", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const writers = await rowWriters(seed);
          return {
            first: (tx) => lockDatabaseMemberships(tx, [seed.ids.rowItem]),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: writers.patch,
          };
        });
      }, 120_000);

      it("migrating a historical callout icon against a save of the page", async () => {
        await runCycle(async () => {
          const seed = await seedCollection();
          const migrate = await addHistoricalCallout(seed);
          return {
            first: (tx) => lockDatabaseMemberships(tx, [seed.ids.rowItem]),
            second: (tx) => touchPage(tx, seed.ids.row),
            run: migrate,
          };
        });
      }, 120_000);

      it("syncing a local folder against a save of its page", async () => {
        await runCycle(async () => {
          const seed = await seedLocalFolderPage();
          return {
            first: (tx) => lockDatabaseMemberships(tx, [seed.ids.filesItem]),
            second: (tx) => touchPage(tx, seed.ids.page),
            run: seed.sync,
          };
        });
      }, 120_000);

      it("disconnecting a folder against a sync of it that adds a page", async () => {
        await runCycle(async () => {
          const seed = await seedFolderDisconnect();
          const added = `${seed.key}_p3`;
          const folder = seed.ids.disconnected;
          return {
            // sync-local-folder-source: the folder's source, then its pages,
            // a new file's page, and each file's source row.
            first: (tx) =>
              tx
                .update(schema.contentDatabaseSources)
                .set({ updatedAt: STAMP })
                .where(eq(schema.contentDatabaseSources.id, folder)),
            second: async (tx) => {
              await lockDocumentRows(tx, [seed.ids.relinked, seed.ids.cleared]);
              await tx.insert(schema.documents).values(
                pageValues(added, null, "Added page", {
                  spaceId: seed.ids.space,
                  sourceMode: "local-files",
                  sourceKind: "file",
                  sourcePath: "added.md",
                  sourceRootPath: `${seed.key}_folder_a`,
                }),
              );
              await tx
                .update(schema.contentDatabaseSourceRows)
                .set({ updatedAt: STAMP })
                .where(
                  eq(
                    schema.contentDatabaseSourceRows.id,
                    `${folder}_${seed.ids.relinked}`,
                  ),
                );
              await tx.insert(schema.contentDatabaseSourceRows).values({
                id: `${folder}_${added}`,
                ownerEmail: OWNER,
                sourceId: folder,
                databaseItemId: `${added}_item`,
                documentId: added,
                sourceRowId: "added.md",
                sourceQualifiedId: `${folder}:added.md`,
                sourceDisplayKey: "added.md",
                sourceValuesJson: JSON.stringify({ relativePath: "added.md" }),
                createdAt: STAMP,
                updatedAt: STAMP,
              });
            },
            run: async () => {
              await seed.disconnect();
              expect(await readPage(added)).toMatchObject({
                sourceMode: "database",
                sourcePath: null,
                sourceRootPath: null,
              });
              expect(
                await getDb()
                  .select({ id: schema.contentDatabaseSourceRows.id })
                  .from(schema.contentDatabaseSourceRows)
                  .where(eq(schema.contentDatabaseSourceRows.sourceId, folder)),
              ).toEqual([]);
            },
          };
        });
      }, 120_000);

      it("resolving a folder conflict against a disconnect of the folder", async () => {
        await runCycle(async () => {
          const seed = await seedFolderDisconnect();
          const folder = seed.ids.disconnected;
          const changeSetId = `${seed.key}_conflict`;
          await getDb()
            .insert(schema.contentDatabaseSourceChangeSets)
            .values({
              id: changeSetId,
              ownerEmail: OWNER,
              sourceId: folder,
              documentId: seed.ids.cleared,
              summary: "Folder edit",
              bodyChangeJson: JSON.stringify({ proposedHash: "folder-edit" }),
              createdAt: STAMP,
              updatedAt: STAMP,
            });
          return {
            // disconnect-local-folder-source: the folder's source, then its
            // change sets, source rows and the source itself.
            first: (tx) =>
              tx.execute(
                sql`SELECT id FROM content_database_sources WHERE id = ${folder} FOR UPDATE`,
              ),
            second: async (tx) => {
              await tx
                .delete(schema.contentDatabaseSourceChangeSets)
                .where(
                  eq(schema.contentDatabaseSourceChangeSets.sourceId, folder),
                );
              await tx
                .delete(schema.contentDatabaseSourceRows)
                .where(eq(schema.contentDatabaseSourceRows.sourceId, folder));
              await tx
                .delete(schema.contentDatabaseSources)
                .where(eq(schema.contentDatabaseSources.id, folder));
            },
            run: () =>
              expect(
                asOwner(() =>
                  resolveLocalFolderConflict.run({
                    changeSetId,
                    decision: "keep_content",
                  }),
                ),
              ).rejects.toMatchObject({
                errorCode: "LOCAL_FOLDER_SOURCE_DISCONNECTED",
              }),
          };
        });
      }, 120_000);
    });

    describe("Builder body hydration doesn't deadlock with a save that waits behind it", () => {
      it("one row", async () => {
        const seed = await seedBuilderHydration(1);
        const [row] = seed.rows;
        const result = await raceSaveThroughPage({
          page: row!.page,
          memberships: [row!.item],
          run: seed.hydrate,
        });
        expect(result.failures).toEqual([]);
        expect(result.value).toMatchObject({
          processed: 1,
          succeeded: 1,
          failed: 0,
        });
        expect(await readHydration([row!.item])).toEqual([
          {
            id: row!.item,
            status: "hydrated",
            content: expect.stringContaining("Builder body 01"),
          },
        ]);
      });

      it("twenty rows in bulk", async () => {
        const seed = await seedBuilderHydration(20);
        const [first, second] = seed.rows;
        let heldSecondMembership: boolean | undefined;
        const result = await raceSaveThroughPage({
          page: first!.page,
          memberships: [first!.item],
          run: seed.hydrate,
          whileWaiting: async () => {
            heldSecondMembership = await isRowLocked({
              label: "second membership",
              kind: "membership",
              id: second!.item,
            });
          },
        });
        expect(result.failures).toEqual([]);
        // Only the bulk transaction holds every row's membership while it
        // waits on the first page.
        expect(heldSecondMembership).toBe(true);
        expect(result.value).toMatchObject({
          processed: 20,
          succeeded: 20,
          failed: 0,
        });
        const hydrated = await readHydration(seed.rows.map((row) => row.item));
        expect(hydrated).toHaveLength(20);
        for (const [index, row] of hydrated.entries()) {
          expect(row.status).toBe("hydrated");
          expect(row.content).toContain(
            `Builder body ${String(index + 1).padStart(2, "0")}`,
          );
        }
      });
    });

    it("local-folder sync doesn't deadlock with a save that adds the page's Files membership first", async () => {
      const seed = await seedLocalFolderPage();
      await getDb()
        .delete(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.id, seed.ids.filesItem));
      const membership = contentFilesItemId(seed.ids.files, seed.ids.page);
      const result = await raceSaveThroughPage({
        page: seed.ids.page,
        memberships: [membership],
        run: seed.sync,
        // Files reconciliation's insert, which sync would otherwise find
        // only after it holds the page.
        beforeSave: (tx) =>
          tx
            .insert(schema.contentDatabaseItems)
            .values(itemValues(membership, seed.ids.files, seed.ids.page, 0))
            .onConflictDoNothing(),
      });
      expect(result.failures).toEqual([]);
      expect((await readPage(seed.ids.page)).content).toContain("New body.");
      expect(
        await getDb()
          .select({ id: schema.contentDatabaseItems.id })
          .from(schema.contentDatabaseItems)
          .where(eq(schema.contentDatabaseItems.documentId, seed.ids.page)),
      ).toEqual([{ id: membership }]);
    });

    it("repairs a missing Files membership while syncing a removed file and permanently deleting another page", async () => {
      const seed = await seedLocalFolderPage();
      const db = getDb();
      const missing = `${seed.ids.page}_missing`;
      const removed = `${seed.ids.page}_removed`;
      const trashed = `${seed.ids.page}_trashed`;
      const removedMembership = seed.ids.filesItem.replace(/_m1$/, "_m0");
      expect(compareRowIds(removedMembership, seed.ids.filesItem)).toBeLessThan(
        0,
      );
      await db
        .insert(schema.documents)
        .values(
          [missing, removed, trashed].map((id) =>
            pageValues(id, null, "Folder race", { spaceId: seed.ids.space }),
          ),
        );
      await db
        .insert(schema.contentDatabaseItems)
        .values([
          itemValues(`${seed.ids.page}_m2`, seed.ids.files, missing, 1),
          itemValues(removedMembership, seed.ids.files, removed, 2),
          itemValues(`${seed.ids.page}_m9`, seed.ids.files, trashed, 3),
        ]);
      const file = (id: string) => `---\nid: "${id}"\n---\nFolder body.\n`;
      const currentFiles = {
        "page.md": file(seed.ids.page),
        "missing.md": file(missing),
      };
      await asOwner(() =>
        syncLocalFolder.run({
          sourceId: seed.ids.source,
          files: { ...currentFiles, "removed.md": file(removed) },
        }),
      );
      await asOwner(() => deleteDocument.run({ id: trashed }));
      const plan = await asOwner(() =>
        planContentTrashPurge.run({
          mode: "selection",
          documentIds: [trashed],
        }),
      );
      await db
        .delete(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.documentId, missing));
      const holder = await holdRow({
        label: "page with missing Files membership",
        kind: "page",
        id: missing,
      });
      const outcomes: Promise<unknown>[] = [];
      let syncSettled = false;
      let deleteSettled = false;
      try {
        const sync = asOwner(() =>
          syncLocalFolder.run({
            sourceId: seed.ids.source,
            files: currentFiles,
          }),
        );
        outcomes.push(sync);
        void sync.then(
          () => (syncSettled = true),
          () => (syncSettled = true),
        );
        expect(await waitUntilBlockedBy(holder.pid, () => syncSettled)).toBe(
          true,
        );
        const waiting = rowsOf(
          await db.execute(
            sql`SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND ${holder.pid} = ANY(pg_blocking_pids(pid))`,
          ),
        );
        expect(waiting).toHaveLength(1);
        for (const session of waiting) {
          const deletion = asOwner(() =>
            permanentlyDeleteDocument.run({
              id: trashed,
              planId: plan.planId,
              scopeToken: plan.scopeToken,
            }),
          );
          outcomes.push(deletion);
          void deletion.then(
            () => (deleteSettled = true),
            () => (deleteSettled = true),
          );
          expect(
            await waitUntilBlockedBy(Number(session.pid), () => deleteSettled),
          ).toBe(true);
          expect(
            await isRowLocked({
              label: "removed file membership",
              kind: "membership",
              id: removedMembership,
            }),
          ).toBe(true);
        }
      } finally {
        holder.release();
        await holder.done;
        const results = await Promise.allSettled(outcomes);
        expect(results[0]?.status).toBe("fulfilled");
        const rejections = results
          .slice(1)
          .flatMap((result) =>
            result.status === "rejected" ? [result.reason] : [],
          );
        for (const reason of rejections)
          expect(reason).toMatchObject({
            errorCode: "scope_changed",
            statusCode: 409,
          });
      }
      const remainingTrash = await db
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(eq(schema.documents.id, trashed));
      if (remainingTrash.length > 0) {
        const refreshedPlan = await asOwner(() =>
          planContentTrashPurge.run({
            mode: "selection",
            documentIds: [trashed],
          }),
        );
        await asOwner(() =>
          permanentlyDeleteDocument.run({
            id: trashed,
            planId: refreshedPlan.planId,
            scopeToken: refreshedPlan.scopeToken,
          }),
        );
      }
      expect(await readPage(missing)).toMatchObject({
        content: "Folder body.\n",
      });
      expect(
        await db
          .select({ id: schema.contentDatabaseItems.id })
          .from(schema.contentDatabaseItems)
          .where(eq(schema.contentDatabaseItems.documentId, missing)),
      ).toEqual([{ id: contentFilesItemId(seed.ids.files, missing) }]);
      expect(
        await db
          .select({ id: schema.documents.id })
          .from(schema.documents)
          .where(eq(schema.documents.id, trashed)),
      ).toEqual([]);
    });

    it("keeps the link another folder's sync makes while an accepted file deletion waits for the page", async () => {
      const seed = await seedFolderDisconnect();
      const page = seed.ids.cleared;
      const linking = seed.ids.remaining;
      const changeSetId = `${seed.key}_deletion`;
      await getDb()
        .insert(schema.contentDatabaseSourceChangeSets)
        .values({
          id: changeSetId,
          ownerEmail: OWNER,
          sourceId: seed.ids.disconnected,
          documentId: page,
          summary: "Folder file deleted",
          bodyChangeJson: JSON.stringify({ operation: "source_delete" }),
          createdAt: STAMP,
          updatedAt: STAMP,
        });
      const { action } = await raceAgainst(
        // sync-local-folder-source of the other folder: the page, then the
        // row that names it, then the link.
        async (tx) => {
          await lockDocumentRows(tx, [page]);
          await tx.insert(schema.contentDatabaseSourceRows).values({
            id: `${linking}_${page}`,
            ownerEmail: OWNER,
            sourceId: linking,
            databaseItemId: `${page}_item`,
            documentId: page,
            sourceRowId: "moved.md",
            sourceQualifiedId: `${linking}:moved.md`,
            sourceDisplayKey: "moved.md",
            sourceValuesJson: JSON.stringify({ relativePath: "moved.md" }),
            createdAt: STAMP,
            updatedAt: STAMP,
          });
          await tx
            .update(schema.documents)
            .set({
              sourcePath: "moved.md",
              sourceRootPath: `${seed.key}_folder_b`,
            })
            .where(eq(schema.documents.id, page));
        },
        () =>
          asOwner(() =>
            resolveLocalFolderConflict.run({
              changeSetId,
              decision: "accept_source",
            }),
          ),
      );
      await action;
      expect(await readPage(page)).toMatchObject({
        sourceMode: "local-files",
        sourcePath: "moved.md",
        sourceRootPath: `${seed.key}_folder_b`,
      });
    });

    it("plans a folder sync again from its pages as locked, so a save that lands while it waits is a conflict", async () => {
      const seed = await seedLocalFolderPage();
      // A folder edit applies unless the page changed too.
      await setFolderTruthPolicy(
        getDb(),
        seed.ids.source,
        "reviewed_bidirectional",
      );
      await seed.sync();
      const page = seed.ids.page;
      const saved = "Saved while the sync waited for the page.";
      const { action } = await raceAgainst(
        // A save: the page, then its body.
        async (tx) => {
          await lockDocumentRows(tx, [page]);
          await tx
            .update(schema.documents)
            .set({ content: saved, updatedAt: new Date().toISOString() })
            .where(eq(schema.documents.id, page));
        },
        () =>
          asOwner(() =>
            syncLocalFolder.run({
              sourceId: seed.ids.source,
              files: {
                "page.md": `---
id: "${page}"
title: "Folder page"
---
Folder edit.
`,
              },
            }),
          ),
      );
      await expect(action).resolves.toMatchObject({
        conflicts: [expect.objectContaining({ id: page })],
      });
      expect((await readPage(page)).content).toBe(saved);
    });

    it("proposes a folder conflict from its page as locked, so a save that lands while the sync waits is the Content side", async () => {
      const seed = await seedLocalFolderPage();
      const page = seed.ids.page;
      const unchanged = `${page}_unchanged`;
      const sync = (body: string) =>
        asOwner(() =>
          syncLocalFolder.run({
            sourceId: seed.ids.source,
            files: {
              "page.md": `---
id: "${page}"
title: "Folder page"
---
${body}
`,
              "unchanged.md": `---
id: "${unchanged}"
title: "Unchanged page"
---
Unchanged body.
`,
            },
          }),
        );
      // Under the seed's database_primary policy, a folder edit to a linked
      // page is a conflict.
      await sync("New body.");
      const saved = "Saved while the sync waited for the page.";
      const { action } = await raceAgainst(
        // A save to the conflict page. Holding the unchanged page as well
        // keeps a sync that locks only the pages it writes waiting too.
        async (tx) => {
          await lockDocumentRows(tx, [page, unchanged]);
          await tx
            .update(schema.documents)
            .set({ content: saved, updatedAt: new Date().toISOString() })
            .where(eq(schema.documents.id, page));
        },
        () => sync("Folder edit."),
      );
      await expect(action).resolves.toMatchObject({
        conflicts: [expect.objectContaining({ id: page })],
      });
      // The same folder again: a proposal built before the save would be
      // joined by one built after it.
      await sync("Folder edit.");
      const proposals = await getDb()
        .select()
        .from(schema.contentDatabaseSourceChangeSets)
        .where(eq(schema.contentDatabaseSourceChangeSets.documentId, page));
      expect(proposals).toEqual([
        expect.objectContaining({ direction: "incoming", state: "proposed" }),
      ]);
      expect(JSON.parse(proposals[0]!.bodyChangeJson)).toMatchObject({
        currentHash: createHash("sha256").update(saved).digest("hex"),
      });
      expect((await readPage(page)).content).toBe(saved);
    });

    it("syncs under the truth policy a reconnect sets while the sync waits for its folder", async () => {
      const seed = await seedLocalFolderPage();
      await setFolderTruthPolicy(getDb(), seed.ids.source, "source_primary");
      await seed.sync();
      const { action } = await raceAgainst(
        // connect-local-folder-source run again, which rewrites the policy in
        // place.
        (tx) => setFolderTruthPolicy(tx, seed.ids.source, "database_primary"),
        () =>
          asOwner(() =>
            syncLocalFolder.run({ sourceId: seed.ids.source, files: {} }),
          ),
      );
      await expect(action).resolves.toMatchObject({
        truthPolicy: "database_primary",
      });
      // A file gone from the folder: database_primary proposes unlinking its
      // page, where source_primary unlinks it.
      expect(
        await getDb()
          .select({ id: schema.contentDatabaseSourceRows.id })
          .from(schema.contentDatabaseSourceRows)
          .where(
            eq(schema.contentDatabaseSourceRows.sourceId, seed.ids.source),
          ),
      ).toHaveLength(1);
      expect(
        await getDb()
          .select({ state: schema.contentDatabaseSourceChangeSets.state })
          .from(schema.contentDatabaseSourceChangeSets)
          .where(
            eq(
              schema.contentDatabaseSourceChangeSets.sourceId,
              seed.ids.source,
            ),
          ),
      ).toEqual([{ state: "proposed" }]);
    });

    it.each([
      {
        path: "revisioned",
        edit: (seed: Awaited<ReturnType<typeof seedCollection>>) =>
          editDocument.run(
            {
              id: seed.ids.row,
              baseRevision: documentRevisionToken(0, "Row body"),
              idempotencyKey: `${seed.key}-edit`,
              find: "Row body",
              replace: "Edited body",
            },
            agent,
          ),
      },
      {
        path: "unrevisioned",
        edit: (seed: Awaited<ReturnType<typeof seedCollection>>) =>
          editDocument.run({
            id: seed.ids.row,
            find: "Row body",
            replace: "Edited body",
          }),
      },
      {
        path: "browser save",
        edit: (seed: Awaited<ReturnType<typeof seedCollection>>) =>
          updateDocument.run({ id: seed.ids.row, content: "Saved body" }),
      },
      {
        path: "version restore",
        edit: async (seed: Awaited<ReturnType<typeof seedCollection>>) =>
          restoreDocumentVersion.run({
            documentId: seed.ids.row,
            versionId: await recordVersion(seed.key, seed.ids.row),
            expectedUpdatedAt: STAMP,
          }),
      },
    ])(
      "refuses an edit ($path) whose page moves to Trash while it commits",
      async ({ edit: runEdit }) => {
        const seed = await seedCollection();
        let proceed!: () => void;
        const editWaiting = new Promise<void>((resolve) => {
          proceed = resolve;
        });
        let trashing!: (pid: number) => void;
        const holderPid = new Promise<number>((resolve) => {
          trashing = resolve;
        });
        const trashedAt = new Date().toISOString();
        const trash = getDb().transaction(async (transaction) => {
          const tx = transaction as unknown as Db;
          const pid = await backendPid(tx);
          await lockContentDatabaseMutation(tx, seed.ids.collection);
          await lockDocumentRows(tx, [seed.ids.row]);
          await tx
            .update(schema.documents)
            .set({ trashedAt, trashRootId: seed.ids.row, updatedAt: trashedAt })
            .where(eq(schema.documents.id, seed.ids.row));
          trashing(pid);
          await editWaiting;
        });
        let edit: Promise<unknown> | undefined;
        let settled = false;
        try {
          const pid = await holderPid;
          edit = asOwner(() => runEdit(seed));
          void edit.then(
            () => (settled = true),
            () => (settled = true),
          );
          expect(await waitUntilBlockedBy(pid, () => settled)).toBe(true);
        } finally {
          proceed();
        }
        await trash;
        await expect(edit).rejects.toMatchObject({
          errorCode: "DOCUMENT_NOT_FOUND",
          statusCode: 404,
        });
        expect(await readPage(seed.ids.row)).toMatchObject({
          content: "Row body",
          bodyRevision: 0,
          trashedAt,
        });
      },
    );

    const saves = [
      {
        path: "browser save",
        prepare: async (_key: string, pageId: string) => () => saveBody(pageId),
      },
      {
        path: "version restore",
        prepare: async (key: string, pageId: string) => {
          const versionId = await recordVersion(key, pageId);
          return () => restoreVersion(pageId, versionId);
        },
      },
    ];
    // Each row is added after the save took its locks, so the save holds the
    // page but not the row an edit, restore or Trash of the page locks first.
    const scopeChanges = [
      {
        change: "an inline collection it would drop is created",
        add: async (tx: Db, key: string, pageId: string) => {
          await tx
            .insert(schema.documents)
            .values(pageValues(`${key}_p1`, pageId, "Inline"));
          await tx.insert(schema.contentDatabases).values({
            id: `${key}_c`,
            ownerEmail: OWNER,
            spaceId: SPACE_ID,
            documentId: `${key}_p1`,
            ownerDocumentId: pageId,
            ownerBlockId: `${key}_block`,
            title: "Inline",
            createdAt: STAMP,
            updatedAt: STAMP,
          });
        },
        unchanged: async (key: string) => {
          const [collection] = await getDb()
            .select({ deletedAt: schema.contentDatabases.deletedAt })
            .from(schema.contentDatabases)
            .where(eq(schema.contentDatabases.id, `${key}_c`));
          expect(collection).toEqual({ deletedAt: null });
        },
      },
      {
        change: "the page is added to a collection",
        add: async (tx: Db, key: string, pageId: string) => {
          await tx
            .insert(schema.documents)
            .values(pageValues(`${key}_p1`, null, "Collection"));
          await tx.insert(schema.contentDatabases).values({
            id: `${key}_c`,
            ownerEmail: OWNER,
            spaceId: SPACE_ID,
            documentId: `${key}_p1`,
            title: "Collection",
            createdAt: STAMP,
            updatedAt: STAMP,
          });
          await tx
            .insert(schema.contentDatabaseItems)
            .values(itemValues(`${key}_m`, `${key}_c`, pageId, 0));
        },
        unchanged: async () => {},
      },
    ];

    it.each(
      saves.flatMap((save) =>
        scopeChanges.map((scopeChange) => ({ ...save, ...scopeChange })),
      ),
    )(
      "refuses a $path when $change while it waits",
      async ({ prepare, add, unchanged }) => {
        const key = fixtureKey();
        const pageId = `${key}_p2`;
        await getDb()
          .insert(schema.documents)
          .values(pageValues(pageId, null, "Owner", { content: "Owner body" }));
        const save = await prepare(key, pageId);
        const { action } = await raceAgainst(async (tx) => {
          await lockDocumentRows(tx, [pageId]);
          await add(tx, key, pageId);
        }, save);
        await expect(action).rejects.toMatchObject({
          errorCode: "DOCUMENT_METADATA_SCOPE_CHANGED",
          statusCode: 409,
        });
        await unchanged(key);
        expect(await readPage(pageId)).toMatchObject({
          content: "Owner body",
          bodyRevision: 0,
        });
      },
    );

    it.each(saves)(
      "refuses a $path when one of its memberships is removed while it waits",
      async ({ prepare }) => {
        const seed = await seedCollection();
        const save = await prepare(seed.key, seed.ids.row);
        const { action } = await raceAgainst(
          (tx) =>
            tx
              .delete(schema.contentDatabaseItems)
              .where(eq(schema.contentDatabaseItems.id, seed.ids.rowItem)),
          save,
        );
        await expect(action).rejects.toMatchObject({
          errorCode: "DATABASE_MEMBERSHIPS_CHANGED",
          statusCode: 409,
        });
        expect(await readPage(seed.ids.row)).toMatchObject({
          content: "Row body",
          bodyRevision: 0,
        });
      },
    );

    it("refuses with a typed conflict when a membership is deleted while it waits to lock it", async () => {
      const seed = await seedCollection();
      const { action: lock } = await raceAgainst(
        (tx) =>
          tx
            .delete(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.id, seed.ids.rowItem)),
        () =>
          getDb().transaction((tx) =>
            lockDatabaseMemberships(tx, [seed.ids.rowItem, seed.ids.laterItem]),
          ),
      );
      await expect(lock).rejects.toMatchObject({
        errorCode: "DATABASE_MEMBERSHIPS_CHANGED",
        statusCode: 409,
      });
    });

    // oracle-change: Accept no longer takes a table lock on memberships, so no membership writer can meet one.
    it("restarts a restore that meets a favorite added while it waited, and locks it before any page", async () => {
      const seed = await seedFavorites();
      const pages = [seed.ids.collectionPage, seed.ids.kept, seed.ids.removed];
      const first = await holdRow(seed.rows[2]!);
      let settled = false;
      const restoring = asOwner(() =>
        restoreDocument.run({ id: seed.ids.kept }),
      );
      void restoring.then(
        () => (settled = true),
        () => (settled = true),
      );
      let late: Awaited<ReturnType<typeof addFavorite>> | undefined;
      const lockedPages: string[] = [];
      try {
        expect(await waitUntilBlockedBy(first.pid, () => settled)).toBe(true);
        late = await addFavorite(seed, "00");
        const second = await holdRow({
          label: "late membership",
          kind: "membership",
          id: late.membership,
        });
        try {
          first.release();
          await first.done;
          expect(await waitUntilBlockedBy(second.pid, () => settled)).toBe(
            true,
          );
          for (const id of [...pages, late.page]) {
            if (await isRowLocked({ label: id, kind: "page", id }))
              lockedPages.push(id);
          }
        } finally {
          second.release();
          await second.done;
        }
      } finally {
        first.release();
        await first.done;
      }
      await restoring;
      expect(lockedPages).toEqual([]);
      expect((await readPage(seed.ids.kept)).trashedAt).toBeNull();
      const positions = await getDb()
        .select({
          id: schema.contentDatabaseItems.id,
          position: schema.contentDatabaseItems.position,
        })
        .from(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.databaseId, seed.ids.collection))
        .orderBy(asc(schema.contentDatabaseItems.position));
      expect(positions).toEqual([
        { id: seed.ids.keptItem, position: 0 },
        { id: seed.ids.removedItem, position: 1 },
        { id: late!.membership, position: 2 },
      ]);
    });

    it("refuses a restore with a typed, retryable conflict once favorites change on every attempt", async () => {
      const seed = await seedFavorites();
      let holder = await holdRow(seed.rows[2]!);
      let settled = false;
      const restoring = asOwner(() =>
        restoreDocument.run({ id: seed.ids.kept }),
      ).then(
        () => undefined,
        (error: unknown) => error,
      );
      void restoring.then(() => (settled = true));
      try {
        expect(await waitUntilBlockedBy(holder.pid, () => settled)).toBe(true);
        for (const attempt of ["a", "b", "c"]) {
          const late = await addFavorite(seed, `0${attempt}`);
          // The third attempt only has to read a favorite it didn't lock.
          const next =
            attempt === "c"
              ? undefined
              : await holdRow({
                  label: "late membership",
                  kind: "membership",
                  id: late.membership,
                });
          holder.release();
          await holder.done;
          if (!next) break;
          holder = next;
          expect(await waitUntilBlockedBy(holder.pid, () => settled)).toBe(
            true,
          );
        }
      } finally {
        holder.release();
        await holder.done;
      }
      expect(await restoring).toMatchObject({
        errorCode: "DATABASE_MEMBERSHIPS_CHANGED",
        statusCode: 409,
        details: { retryable: true, attempts: 3 },
      });
      expect((await readPage(seed.ids.kept)).trashedAt).toBe(STAMP);
    });

    it("refuses a move that would close a cycle with a concurrent move of other pages", async () => {
      const seed = await seedPageTree();
      // The concurrent move puts parent under otherChild, locking neither page
      // this move locks. Afterwards otherParent's subtree holds moved.
      const { action: move } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.parent, seed.ids.otherChild]);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.otherChild })
            .where(eq(schema.documents.id, seed.ids.parent));
        },
        () =>
          asOwner(() =>
            moveDocument.run({
              id: seed.ids.otherParent,
              parentId: seed.ids.moved,
            }),
          ),
      );
      await expect(move).rejects.toMatchObject({
        errorCode: "DOCUMENT_MOVE_UNDER_DESCENDANT",
        statusCode: 400,
        message: "A document cannot be moved under one of its children",
      });
      expect(await readPage(seed.ids.otherParent)).toMatchObject({
        parentId: null,
      });
    });

    it("refuses a reorder whose sibling moves to another parent while it waits", async () => {
      const seed = await seedPageTree();
      const { action: move } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.later, seed.ids.otherParent]);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.otherParent })
            .where(eq(schema.documents.id, seed.ids.later));
        },
        () =>
          asOwner(() => moveDocument.run({ id: seed.ids.moved, position: 2 })),
      );
      await expect(move).rejects.toMatchObject({
        errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.later)).toMatchObject({
        parentId: seed.ids.otherParent,
        position: 1,
      });
    });

    it("refuses a move to another space that would close a cycle with a concurrent move back", async () => {
      const seed = await seedSpaceMove();
      // The concurrent move takes the new parent into the first space, under
      // child. This move waits on nothing else that move holds.
      const { action: move } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.parent]);
          await tx
            .update(schema.documents)
            .set({ spaceId: seed.ids.fromSpace, parentId: seed.ids.child })
            .where(eq(schema.documents.id, seed.ids.parent));
        },
        () => moveToOtherSpace(seed),
      );
      await expect(move).rejects.toMatchObject({
        errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        spaceId: seed.ids.fromSpace,
        parentId: null,
      });
    });

    it("refuses a move to another space whose new parent moves to Trash while it waits", async () => {
      const seed = await seedSpaceMove();
      const trashedAt = new Date().toISOString();
      const { action: move } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.parent]);
          await tx
            .update(schema.documents)
            .set({
              trashedAt,
              trashRootId: seed.ids.parent,
              updatedAt: trashedAt,
            })
            .where(eq(schema.documents.id, seed.ids.parent));
        },
        () => moveToOtherSpace(seed),
      );
      await expect(move).rejects.toMatchObject({
        errorCode: "PARENT_TRASHED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        spaceId: seed.ids.fromSpace,
        parentId: null,
      });
    });

    it("skips an imported reparent that would close a cycle with a concurrent move", async () => {
      // The first space has a Files collection, which the import files into.
      const seed = await seedSpaceMove();
      const other = `${seed.key}_p0`;
      const otherChild = `${seed.key}_p4`;
      await getDb()
        .insert(schema.documents)
        .values([
          pageValues(other, null, "Other", { spaceId: seed.ids.fromSpace }),
          pageValues(otherChild, other, "Other child", {
            spaceId: seed.ids.fromSpace,
          }),
        ]);
      // The move puts moved under otherChild while the import puts other
      // under child, which is under moved. They lock no row in common.
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.moved, otherChild]);
          await tx
            .update(schema.documents)
            .set({ parentId: otherChild })
            .where(eq(schema.documents.id, seed.ids.moved));
        },
        () =>
          asOwner(() =>
            importContentSource.run({
              files: {
                "other.md": `---
id: "${other}"
title: "Other"
parentId: "${seed.ids.child}"
---
`,
              },
            }),
          ),
      );
      await expect(imported).resolves.toMatchObject({
        skipped: [
          { path: "other.md", reason: "Skipped parent update: cycle." },
        ],
      });
      expect(await readPage(other)).toMatchObject({ parentId: null });
    });

    it("skips an imported reparent to an unchanged parent that a concurrent move put under the page", async () => {
      const seed = await seedSpaceMove();
      const file = (position: number) => ({
        "child.md": `---
id: "${seed.ids.child}"
title: "Child"
parentId: "${seed.ids.moved}"
position: ${position}
---
`,
      });
      // The first import records the source, so the second writes nothing
      // before its reparent and doesn't wait on the child's row there.
      await asOwner(() => importContentSource.run({ files: file(0) }));
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.child, seed.ids.moved]);
          await tx
            .update(schema.documents)
            .set({ parentId: null })
            .where(eq(schema.documents.id, seed.ids.child));
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.child })
            .where(eq(schema.documents.id, seed.ids.moved));
        },
        () => asOwner(() => importContentSource.run({ files: file(8) })),
      );
      await expect(imported).resolves.toMatchObject({
        skipped: [
          {
            path: "child.md",
            reason:
              "Skipped layout update: the page moved while it was being imported.",
          },
        ],
      });
      expect(await readPage(seed.ids.child)).toMatchObject({ parentId: null });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        parentId: seed.ids.child,
      });
    });

    it("skips an imported reparent whose parent moves to Trash while it waits", async () => {
      const seed = await seedSpaceMove();
      const other = `${seed.key}_p0`;
      await getDb()
        .insert(schema.documents)
        .values(
          pageValues(other, null, "Other", { spaceId: seed.ids.fromSpace }),
        );
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.moved]);
          await tx
            .update(schema.documents)
            .set({ trashedAt: STAMP, trashRootId: seed.ids.moved })
            .where(eq(schema.documents.id, seed.ids.moved));
        },
        () =>
          asOwner(() =>
            importContentSource.run({
              files: {
                "other.md": `---
id: "${other}"
title: "Other"
parentId: "${seed.ids.moved}"
---
`,
              },
            }),
          ),
      );
      await expect(imported).resolves.toMatchObject({
        skipped: [
          {
            path: "other.md",
            reason: `Skipped parent "${seed.ids.moved}" because it is in Trash.`,
          },
        ],
      });
      expect(await readPage(other)).toMatchObject({ parentId: null });
    });

    it("refuses a move to another space when a page under it moves out while it waits", async () => {
      const seed = await seedSpaceMove();
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.child]);
          await tx
            .update(schema.documents)
            .set({ parentId: null })
            .where(eq(schema.documents.id, seed.ids.child));
        },
        () => moveToOtherSpace(seed),
      );
      await expect(moved).rejects.toMatchObject({
        errorCode: "PAGE_SUBTREE_CHANGED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.child)).toMatchObject({
        parentId: null,
        spaceId: seed.ids.fromSpace,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        spaceId: seed.ids.fromSpace,
      });
    });

    it("gives a page moved to another space the access its new parent has once the move holds it", async () => {
      const seed = await seedSpaceMove();
      await getDb()
        .update(schema.documents)
        .set({ visibility: "public" })
        .where(eq(schema.documents.id, seed.ids.parent));
      await getDb()
        .insert(schema.documentShares)
        .values({
          id: `${seed.key}_share`,
          resourceId: seed.ids.parent,
          principalType: "user",
          principalId: "viewer@example.test",
          role: "viewer",
          createdBy: OWNER,
          createdAt: STAMP,
        });
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.parent]);
          await tx
            .update(schema.documents)
            .set({ visibility: "private" })
            .where(eq(schema.documents.id, seed.ids.parent));
          await tx
            .delete(schema.documentShares)
            .where(eq(schema.documentShares.resourceId, seed.ids.parent));
        },
        () => moveToOtherSpace(seed),
      );
      await expect(moved).resolves.toMatchObject({ id: seed.ids.moved });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        spaceId: seed.ids.toSpace,
        visibility: "private",
      });
      expect(
        await getDb()
          .select({ id: schema.documentShares.id })
          .from(schema.documentShares)
          .where(eq(schema.documentShares.resourceId, seed.ids.moved)),
      ).toEqual([]);
    });

    it("refuses a move to another space whose mover loses access to the page while it waits", async () => {
      const seed = await seedSpaceMove();
      const mover = "synthetic-lock-order-mover@example.test";
      await getDb()
        .update(schema.contentSpaces)
        .set({ ownerEmail: mover, createdBy: mover })
        .where(eq(schema.contentSpaces.id, seed.ids.toSpace));
      await getDb()
        .update(schema.contentDatabases)
        .set({ ownerEmail: mover })
        .where(eq(schema.contentDatabases.id, seed.ids.toFiles));
      const shareOf = (page: string) => `${page}_mover_share`;
      await getDb()
        .insert(schema.documentShares)
        .values(
          [seed.ids.moved, seed.ids.child].map((page) => ({
            id: shareOf(page),
            resourceId: page,
            principalType: "user",
            principalId: mover,
            role: "editor",
            createdBy: OWNER,
            createdAt: STAMP,
          })),
        );
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.moved]);
          await tx
            .delete(schema.documentShares)
            .where(eq(schema.documentShares.id, shareOf(seed.ids.moved)));
        },
        () =>
          runWithRequestContext({ userEmail: mover }, () =>
            moveDocument.run({ id: seed.ids.moved, spaceId: seed.ids.toSpace }),
          ),
      );
      await expect(moved).rejects.toMatchObject({ statusCode: 403 });
      for (const page of [seed.ids.moved, seed.ids.child]) {
        expect(await readPage(page)).toMatchObject({
          ownerEmail: OWNER,
          spaceId: seed.ids.fromSpace,
        });
      }
    });

    it("refuses a move to another space of a page turned into a collection while it waits", async () => {
      const seed = await seedSpaceMove();
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.child]);
          await tx.insert(schema.contentDatabases).values({
            id: `${seed.key}_c1`,
            ownerEmail: OWNER,
            spaceId: seed.ids.fromSpace,
            documentId: seed.ids.child,
            title: "Converted",
            createdAt: STAMP,
            updatedAt: STAMP,
          });
        },
        () =>
          asOwner(() =>
            moveDocument.run({ id: seed.ids.moved, spaceId: seed.ids.toSpace }),
          ),
      );
      await expect(moved).rejects.toMatchObject({
        errorCode: "PAGE_CONTAINS_COLLECTION",
        statusCode: 409,
      });
      for (const page of [seed.ids.moved, seed.ids.child]) {
        expect(await readPage(page)).toMatchObject({
          spaceId: seed.ids.fromSpace,
        });
      }
    });

    it("refuses a move to another space of a collection that gained a row while it waited", async () => {
      const seed = await seedCollectionSpaceMove();
      const added = `${seed.key}_p3`;
      const { action: moved } = await raceAgainst(
        async (tx) => {
          // add-database-item: the collection, then the new row.
          await tx
            .update(schema.contentDatabases)
            .set({ updatedAt: sql`${schema.contentDatabases.updatedAt}` })
            .where(eq(schema.contentDatabases.id, seed.ids.collection));
          await tx.insert(schema.documents).values(
            pageValues(added, seed.ids.collectionPage, "Added", {
              spaceId: seed.ids.fromSpace,
              position: 1,
            }),
          );
          await tx
            .insert(schema.contentDatabaseItems)
            .values(
              itemValues(`${seed.key}_m4`, seed.ids.collection, added, 1),
            );
        },
        () => moveCollectionToOtherSpace(seed),
      );
      await expect(moved).rejects.toMatchObject({
        errorCode: "PAGE_SUBTREE_CHANGED",
        statusCode: 409,
      });
      for (const page of [seed.ids.collectionPage, seed.ids.row, added]) {
        expect(await readPage(page)).toMatchObject({
          spaceId: seed.ids.fromSpace,
        });
      }
      const [collection] = await getDb()
        .select({ spaceId: schema.contentDatabases.spaceId })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, seed.ids.collection));
      expect(collection).toEqual({ spaceId: seed.ids.fromSpace });
    });

    it("refuses a relation to a collection that moved to another space while it waited", async () => {
      const seed = await seedCollectionSpaceMove();
      const linker = `${seed.key}_c2`;
      const linkerPage = `${seed.key}_p5`;
      await getDb()
        .insert(schema.documents)
        .values(
          pageValues(linkerPage, null, "Linker", {
            spaceId: seed.ids.fromSpace,
          }),
        );
      await getDb().insert(schema.contentDatabases).values({
        id: linker,
        ownerEmail: OWNER,
        spaceId: seed.ids.fromSpace,
        documentId: linkerPage,
        title: "Linker",
        createdAt: STAMP,
        updatedAt: STAMP,
      });
      const { action: related } = await raceAgainst(
        async (tx) => {
          // The move: lock the collection, then give it to the other space.
          await tx
            .update(schema.contentDatabases)
            .set({ spaceId: seed.ids.toSpace })
            .where(eq(schema.contentDatabases.id, seed.ids.collection));
        },
        () =>
          asOwner(() =>
            configureDocumentProperty.run({
              documentId: linkerPage,
              databaseId: linker,
              name: "Linked",
              type: "relation",
              options: { relation: { databaseId: seed.ids.collection } },
            } as Parameters<typeof configureDocumentProperty.run>[0]),
          ),
      );
      await expect(related).rejects.toMatchObject({
        errorCode: "RELATION_TARGET_OTHER_SPACE",
      });
      expect(
        await getDb()
          .select({ id: schema.documentPropertyDefinitions.id })
          .from(schema.documentPropertyDefinitions)
          .where(eq(schema.documentPropertyDefinitions.databaseId, linker)),
      ).toEqual([]);
    });

    it("refuses a webhook on a collection that moved to another owner while it waited", async () => {
      const seed = await seedCollectionSpaceMove();
      const { action: created } = await raceAgainst(
        async (tx) => {
          // The move: lock the collection, then give it to its new owner.
          await tx
            .update(schema.contentDatabases)
            .set({
              spaceId: seed.ids.toSpace,
              ownerEmail: "synthetic-lock-order-mover@example.test",
            })
            .where(eq(schema.contentDatabases.id, seed.ids.collection));
        },
        () =>
          asOwner(() =>
            createContentWebhook.run({
              databaseId: seed.ids.collection,
              url: "https://hooks.example.com/content",
              events: ["property.changed"],
            } as Parameters<typeof createContentWebhook.run>[0]),
          ),
      );
      await expect(created).rejects.toMatchObject({
        errorCode: "WEBHOOK_SCOPE_MOVED",
        statusCode: 409,
      });
      expect(
        await getDb()
          .select({ id: schema.contentWebhooks.id })
          .from(schema.contentWebhooks)
          .where(eq(schema.contentWebhooks.scopeId, seed.ids.collection)),
      ).toEqual([]);
    });

    it("refuses a webhook on a page that moved to another owner while it waited", async () => {
      const seed = await seedCollectionSpaceMove();
      const { action: created } = await raceAgainst(
        async (tx) => {
          // The move: lock the row page, then give it to its new owner.
          await tx
            .update(schema.documents)
            .set({
              spaceId: seed.ids.toSpace,
              ownerEmail: "synthetic-lock-order-mover@example.test",
            })
            .where(eq(schema.documents.id, seed.ids.row));
        },
        () =>
          asOwner(() =>
            createContentWebhook.run({
              documentId: seed.ids.row,
              url: "https://hooks.example.com/content",
              events: ["property.changed"],
            } as Parameters<typeof createContentWebhook.run>[0]),
          ),
      );
      await expect(created).rejects.toMatchObject({
        errorCode: "WEBHOOK_SCOPE_MOVED",
        statusCode: 409,
      });
      expect(
        await getDb()
          .select({ id: schema.contentWebhooks.id })
          .from(schema.contentWebhooks)
          .where(eq(schema.contentWebhooks.scopeId, seed.ids.row)),
      ).toEqual([]);
    });

    it("refuses a webhook on a page its owner moved to another of their workspaces while it waited", async () => {
      const seed = await seedCollectionSpaceMove();
      const { action: created } = await raceAgainst(
        async (tx) => {
          // The owner's own move keeps the owner and organization; only the
          // workspace, and with it the page's sharing, changes.
          await tx
            .update(schema.documents)
            .set({ spaceId: seed.ids.toSpace })
            .where(eq(schema.documents.id, seed.ids.row));
        },
        () =>
          asOwner(() =>
            createContentWebhook.run({
              documentId: seed.ids.row,
              url: "https://hooks.example.com/content",
              events: ["property.changed"],
            } as Parameters<typeof createContentWebhook.run>[0]),
          ),
      );
      await expect(created).rejects.toMatchObject({
        errorCode: "WEBHOOK_SCOPE_MOVED",
        statusCode: 409,
      });
      expect(
        await getDb()
          .select({ id: schema.contentWebhooks.id })
          .from(schema.contentWebhooks)
          .where(eq(schema.contentWebhooks.scopeId, seed.ids.row)),
      ).toEqual([]);
    });

    it("appends a page moved to another space after a page another move appended while it waited", async () => {
      const seed = await seedSpaceMove();
      const sibling = `${seed.key}_p4`;
      await getDb()
        .insert(schema.documents)
        .values(
          pageValues(sibling, null, "Sibling", { spaceId: seed.ids.toSpace }),
        );
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.parent, position: 0 })
            .where(eq(schema.documents.id, sibling));
        },
        () => moveToOtherSpace(seed),
      );
      await expect(moved).resolves.toMatchObject({ id: seed.ids.moved });
      expect(await readPage(sibling)).toMatchObject({
        parentId: seed.ids.parent,
        position: 0,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        parentId: seed.ids.parent,
        position: 1,
      });
    });

    it("skips an imported update of a page already in Trash", async () => {
      const seed = await seedSpaceMove();
      await getDb()
        .update(schema.documents)
        .set({ trashedAt: STAMP, trashRootId: seed.ids.child })
        .where(eq(schema.documents.id, seed.ids.child));
      const imported = await asOwner(() =>
        importContentSource.run({
          files: {
            "child.md": `---
id: "${seed.ids.child}"
title: "Renamed"
parentId: "${seed.ids.moved}"
position: 8
---
`,
          },
        }),
      );
      expect(imported).toMatchObject({
        updated: [],
        skipped: [
          {
            path: "child.md",
            reason:
              "Skipped update: the page is in Trash. Restore it, then import again.",
          },
        ],
      });
      expect(await readPage(seed.ids.child)).toMatchObject({
        title: "Child",
        position: 0,
      });
    });

    it("skips an imported update of a page that moves to Trash while it waits", async () => {
      const seed = await seedSpaceMove();
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.child]);
          await tx
            .update(schema.documents)
            .set({ trashedAt: STAMP, trashRootId: seed.ids.child })
            .where(eq(schema.documents.id, seed.ids.child));
        },
        () =>
          asOwner(() =>
            importContentSource.run({
              files: {
                "child.md": `---
id: "${seed.ids.child}"
title: "Renamed"
---
`,
              },
            }),
          ),
      );
      await expect(imported).resolves.toMatchObject({
        updated: [],
        skipped: [
          {
            path: "child.md",
            reason:
              "Skipped update: the page is in Trash. Restore it, then import again.",
          },
        ],
      });
      expect((await readPage(seed.ids.child)).title).toBe("Child");
    });

    it("skips an imported layout update for a page that moves to Trash while it waits", async () => {
      const seed = await seedSpaceMove();
      const file = (position: number) => ({
        "child.md": `---
id: "${seed.ids.child}"
title: "Child"
parentId: "${seed.ids.moved}"
position: ${position}
---
`,
      });
      await asOwner(() => importContentSource.run({ files: file(0) }));
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.child]);
          await tx
            .update(schema.documents)
            .set({ trashedAt: STAMP, trashRootId: seed.ids.child })
            .where(eq(schema.documents.id, seed.ids.child));
        },
        () => asOwner(() => importContentSource.run({ files: file(8) })),
      );
      await expect(imported).resolves.toMatchObject({
        skipped: [
          {
            path: "child.md",
            reason:
              "Skipped layout update: the page was deleted or moved to Trash.",
          },
        ],
      });
      expect((await readPage(seed.ids.child)).position).not.toBe(8);
    });

    it("skips an imported layout update for a page that moves to another parent while it waits", async () => {
      const seed = await seedSpaceMove();
      const other = `${seed.key}_p4`;
      await getDb()
        .insert(schema.documents)
        .values(
          pageValues(other, null, "Other", { spaceId: seed.ids.fromSpace }),
        );
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.moved, other]);
          await tx
            .update(schema.documents)
            .set({ parentId: other, position: 3 })
            .where(eq(schema.documents.id, seed.ids.moved));
        },
        () =>
          asOwner(() =>
            importContentSource.run({
              files: {
                "moved.md": `---
id: "${seed.ids.moved}"
title: "Moved"
position: 7
---
`,
              },
            }),
          ),
      );
      await expect(imported).resolves.toMatchObject({
        skipped: [
          {
            path: "moved.md",
            reason:
              "Skipped layout update: the page moved while it was being imported.",
          },
        ],
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        parentId: other,
        position: 3,
      });
    });

    it("refuses a reorder whose siblings are reordered while it waits", async () => {
      const seed = await seedPageTree();
      const { action: reordered } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.later, seed.ids.earlier]);
          await tx
            .update(schema.documents)
            .set({ position: 2 })
            .where(eq(schema.documents.id, seed.ids.later));
          await tx
            .update(schema.documents)
            .set({ position: 1 })
            .where(eq(schema.documents.id, seed.ids.earlier));
        },
        () =>
          asOwner(() => moveDocument.run({ id: seed.ids.moved, position: 2 })),
      );
      await expect(reordered).rejects.toMatchObject({
        errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.earlier)).toMatchObject({ position: 1 });
      expect(await readPage(seed.ids.later)).toMatchObject({ position: 2 });
    });

    it("refuses a reorder whose page moves to another parent while it waits", async () => {
      const seed = await seedPageTree();
      const { action: reordered } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await lockDocumentRows(tx, [seed.ids.moved, seed.ids.otherParent]);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.otherParent, position: 1 })
            .where(eq(schema.documents.id, seed.ids.moved));
        },
        () =>
          asOwner(() => moveDocument.run({ id: seed.ids.moved, position: 2 })),
      );
      await expect(reordered).rejects.toMatchObject({
        errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        parentId: seed.ids.otherParent,
        position: 1,
      });
    });

    it.each([
      { kind: "reorder", move: () => ({ position: 2 }) },
      {
        kind: "reparent",
        move: (ids: { otherParent: string }) => ({ parentId: ids.otherParent }),
      },
    ])(
      "refuses a $kind of a page that moves to Trash while it waits",
      async ({ move }) => {
        const seed = await seedPageTree();
        const { action: moving } = await raceAgainst(
          async (tx) => {
            await lockOwnerPageTree(tx, OWNER);
            await lockDocumentRows(tx, [seed.ids.moved]);
            await tx
              .update(schema.documents)
              .set({ trashedAt: STAMP, trashRootId: seed.ids.moved })
              .where(eq(schema.documents.id, seed.ids.moved));
          },
          () =>
            asOwner(() =>
              moveDocument.run({ id: seed.ids.moved, ...move(seed.ids) }),
            ),
        );
        await expect(moving).rejects.toMatchObject({
          errorCode: "DOCUMENT_NOT_FOUND",
          statusCode: 404,
        });
        expect(await readPage(seed.ids.moved)).toMatchObject({
          parentId: seed.ids.parent,
          position: 0,
        });
      },
    );

    for (const [created, create] of [
      [
        "page",
        (parentId: string) =>
          createDocument.run({ title: "Late child", parentId }),
      ],
      [
        "collection",
        (parentId: string) =>
          createContentDatabase.run({ title: "Late collection", parentId }),
      ],
    ] as const)
      for (const [change, update, errorCode] of [
        ["moves to another space", "space", "PARENT_SCOPE_CHANGED"],
        ["moves to Trash", "trash", "PARENT_TRASHED"],
      ] as const) {
        it(`refuses a ${created} created under a parent that ${change} while it waits`, async () => {
          const seed = await seedSpaceMove();
          const { action: creating } = await raceAgainst(
            async (tx) => {
              await lockDocumentRows(tx, [seed.ids.moved]);
              await tx
                .update(schema.documents)
                .set(
                  update === "space"
                    ? { spaceId: seed.ids.toSpace }
                    : { trashedAt: STAMP, trashRootId: seed.ids.moved },
                )
                .where(eq(schema.documents.id, seed.ids.moved));
            },
            () => asOwner(() => create(seed.ids.moved)),
          );
          await expect(creating).rejects.toMatchObject({
            errorCode,
            statusCode: 409,
          });
          expect(
            await getDb()
              .select({ id: schema.documents.id })
              .from(schema.documents)
              .where(eq(schema.documents.parentId, seed.ids.moved)),
          ).toEqual([{ id: seed.ids.child }]);
        });
      }

    it("fails only the imported file whose favorite removal races a new favorite", async () => {
      const seed = await seedImportedFavorite(false);
      const other = `${seed.ids.page}_other`;
      await getDb()
        .insert(schema.documents)
        .values(pageValues(other, null, "Other", { spaceId: seed.ids.space }));
      await getDb()
        .insert(schema.contentDatabaseItems)
        .values(itemValues(`${other}_item`, seed.ids.files, other, 1));
      const { action: imported } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.page]);
          await tx
            .insert(schema.contentDatabaseItems)
            .values(
              itemValues(
                seed.ids.membership,
                favoritesSystemIds(OWNER).databaseId,
                seed.ids.page,
                0,
              ),
            );
        },
        () =>
          asOwner(() =>
            importContentSource.run({
              files: {
                "favorite.md": `---
id: "${seed.ids.page}"
title: "Favorite"
isFavorite: false
---
`,
                "other.md": `---
id: "${other}"
title: "Other renamed"
---
`,
              },
            }),
          ),
      );
      await expect(imported).resolves.toMatchObject({
        errors: [
          {
            path: "favorite.md",
            reason:
              "The page's Favorites membership changed while it was being imported. Import it again.",
          },
        ],
        updated: [{ id: other, path: "other.md" }],
      });
      expect((await readPage(other)).title).toBe("Other renamed");
      const memberships = await getDb()
        .select({ id: schema.contentDatabaseItems.id })
        .from(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.documentId, seed.ids.page));
      expect(memberships.map((row) => row.id).sort(compareRowIds)).toEqual(
        [seed.ids.filesItem, seed.ids.membership].sort(compareRowIds),
      );
    });

    it("refuses a favorite added while a permanent delete removes the page", async () => {
      const seed = await seedImportedFavorite(false);
      const { action: favorited } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.page]);
          await tx
            .delete(schema.contentDatabaseItems)
            .where(eq(schema.contentDatabaseItems.documentId, seed.ids.page));
          await tx
            .delete(schema.documents)
            .where(eq(schema.documents.id, seed.ids.page));
        },
        () =>
          asOwner(() =>
            updateDocument.run({ id: seed.ids.page, isFavorite: true }),
          ),
      );
      await expect(favorited).rejects.toMatchObject({
        errorCode: "DOCUMENT_NOT_FOUND",
      });
      expect(
        await getDb()
          .select({ id: schema.contentDatabaseItems.id })
          .from(schema.contentDatabaseItems)
          .where(eq(schema.contentDatabaseItems.documentId, seed.ids.page)),
      ).toEqual([]);
    });

    it("holds a new imported favorite's page until its membership is inserted", async () => {
      const pageId = `${fixtureKey()}_p`;
      // A pending insert of the same membership stalls the favorite at its
      // insert. A Trash or delete that takes the page meanwhile would miss it.
      let release!: () => void;
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      let holding!: (pid: number) => void;
      const holderPid = new Promise<number>((resolve) => {
        holding = resolve;
      });
      const holder = getDb().transaction(async (transaction) => {
        const tx = transaction as unknown as Db;
        await tx
          .insert(schema.contentDatabaseItems)
          .values(
            itemValues(
              favoriteMembershipId(OWNER, pageId),
              favoritesSystemIds(OWNER).databaseId,
              pageId,
              0,
            ),
          );
        holding(await backendPid(tx));
        await released;
      });
      const pid = await Promise.race([
        holderPid,
        holder.then(() => {
          throw new Error("The holder ended before it held its row.");
        }),
      ]);
      let settled = false;
      const imported = asOwner(() =>
        importContentSource.run({
          files: {
            "new.md": `---
id: "${pageId}"
title: "New favorite"
isFavorite: true
---
`,
          },
        }),
      );
      void imported.then(
        () => (settled = true),
        () => (settled = true),
      );
      let pageHeld: boolean;
      try {
        expect(await waitUntilBlockedBy(pid, () => settled)).toBe(true);
        pageHeld = await isRowLocked({
          label: "new page",
          kind: "page",
          id: pageId,
        });
      } finally {
        release();
      }
      await holder;
      await expect(imported).resolves.toMatchObject({
        created: [expect.objectContaining({ id: pageId })],
      });
      expect(pageHeld).toBe(true);
    });

    it("refuses a permanent delete whose page a move takes out of its Trash group while it waits", async () => {
      const seed = await seedPageTree();
      await asOwner(() => deleteDocument.run({ id: seed.ids.otherParent }));
      const plan = await asOwner(() =>
        planContentTrashPurge.run({
          mode: "selection",
          documentIds: [seed.ids.otherParent],
        }),
      );
      const { action: purge } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.otherChild]);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.parent })
            .where(eq(schema.documents.id, seed.ids.otherChild));
        },
        () =>
          asOwner(() =>
            permanentlyDeleteDocument.run({
              id: seed.ids.otherParent,
              planId: plan.planId,
              scopeToken: plan.scopeToken,
            }),
          ),
      );
      await expect(purge).rejects.toMatchObject({
        errorCode: "scope_changed",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.otherChild)).toMatchObject({
        parentId: seed.ids.parent,
      });
      await readPage(seed.ids.otherParent);
    });

    it("refuses a permanent delete whose page is restored while it waits", async () => {
      const seed = await seedPageTree();
      await asOwner(() => deleteDocument.run({ id: seed.ids.otherChild }));
      const plan = await asOwner(() =>
        planContentTrashPurge.run({
          mode: "selection",
          documentIds: [seed.ids.otherChild],
        }),
      );
      const { action: purge } = await raceAgainst(
        async (tx) => {
          await lockDocumentRows(tx, [seed.ids.otherChild]);
          await tx
            .update(schema.documents)
            .set({ trashedAt: null, trashRootId: null })
            .where(eq(schema.documents.id, seed.ids.otherChild));
        },
        () =>
          asOwner(() =>
            permanentlyDeleteDocument.run({
              id: seed.ids.otherChild,
              planId: plan.planId,
              scopeToken: plan.scopeToken,
            }),
          ),
      );
      await expect(purge).rejects.toMatchObject({
        errorCode: "scope_changed",
        statusCode: 409,
      });
      expect(await readPage(seed.ids.otherChild)).toMatchObject({
        trashedAt: null,
      });
    });

    it("checks access to each purge unit in that unit's transaction", async () => {
      const key = fixtureKey();
      const pages = [`${key}_p1`, `${key}_p2`];
      const { orgId, asMember } = await seedSharedOrgTrash(
        key,
        pages.map((id) => ({ id, trashRootId: id })),
      );
      const { planId, operationId } = await queuePurge(key, orgId, pages);
      // The sharer revokes both shares as the first unit's deletion commits.
      const revoke = `${key}_revoke`;
      await getDb().execute(
        sql.raw(
          `CREATE FUNCTION ${revoke}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN DELETE FROM document_shares WHERE id IN ('${pages[0]}_share', '${pages[1]}_share'); RETURN NEW; END $$`,
        ),
      );
      await getDb().execute(
        sql.raw(
          `CREATE TRIGGER ${revoke} AFTER UPDATE OF outcome ON content_trash_purge_plan_items FOR EACH ROW WHEN (NEW.outcome = 'deleted' AND NEW.plan_id = '${planId}') EXECUTE FUNCTION ${revoke}()`,
        ),
      );
      try {
        await asMember(() => processContentTrashPurge(operationId));
      } finally {
        await getDb().execute(
          sql.raw(`DROP TRIGGER ${revoke} ON content_trash_purge_plan_items`),
        );
        await getDb().execute(sql.raw(`DROP FUNCTION ${revoke}()`));
      }
      expect(await readPurgeOperation(operationId)).toEqual({
        status: "partially_completed",
        deletedCount: 1,
        blockedCount: 1,
      });
      const remaining = await getDb()
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(inArray(schema.documents.id, pages));
      expect(remaining).toHaveLength(1);
    });

    it("decides each purge unit by the access its own transaction reads", async () => {
      const key = fixtureKey();
      const pages = [`${key}_p1`, `${key}_p2`];
      const { orgId, asMember } = await seedSharedOrgTrash(
        key,
        pages.map((id) => ({ id, trashRootId: id })),
      );
      const { planId, operationId } = await queuePurge(key, orgId, pages);
      // The second unit loses access before the purge starts, and gets it
      // back as the first unit's deletion commits.
      await getDb()
        .update(schema.documentShares)
        .set({ principalId: `${key}_other@example.test` })
        .where(eq(schema.documentShares.id, `${pages[1]}_share`));
      const regrant = `${key}_regrant`;
      await getDb().execute(
        sql.raw(
          `CREATE FUNCTION ${regrant}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN UPDATE document_shares SET principal_id = '${OWNER}' WHERE id = '${pages[1]}_share'; RETURN NEW; END $$`,
        ),
      );
      await getDb().execute(
        sql.raw(
          `CREATE TRIGGER ${regrant} AFTER UPDATE OF outcome ON content_trash_purge_plan_items FOR EACH ROW WHEN (NEW.outcome = 'deleted' AND NEW.plan_id = '${planId}') EXECUTE FUNCTION ${regrant}()`,
        ),
      );
      try {
        await asMember(() => processContentTrashPurge(operationId));
      } finally {
        await getDb().execute(
          sql.raw(`DROP TRIGGER ${regrant} ON content_trash_purge_plan_items`),
        );
        await getDb().execute(sql.raw(`DROP FUNCTION ${regrant}()`));
      }
      expect(await readPurgeOperation(operationId)).toEqual({
        status: "succeeded",
        deletedCount: 2,
        blockedCount: 0,
      });
      const remaining = await getDb()
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(inArray(schema.documents.id, pages));
      expect(remaining).toHaveLength(0);
    });

    it("commits each purge unit before the next unit takes its locks", async () => {
      const key = fixtureKey();
      const pages = [`${key}_p1`, `${key}_p2`];
      const { orgId, asMember } = await seedSharedOrgTrash(
        key,
        pages.map((id) => ({ id, trashRootId: id })),
      );
      const { planId, operationId } = await queuePurge(key, orgId, pages);
      // Units run in unit id order, and a selected page is its own unit.
      const holder = await holdRow({
        label: "second unit page",
        kind: "page",
        id: pages[1]!,
      });
      let settled = false;
      const purge = asMember(() => processContentTrashPurge(operationId));
      void purge.then(
        () => (settled = true),
        () => (settled = true),
      );
      let whileWaiting: {
        pages: string[];
        outcomes: Array<{ documentId: string; outcome: string }>;
        operation: Awaited<ReturnType<typeof readPurgeOperation>>;
      };
      try {
        expect(await waitUntilBlockedBy(holder.pid, () => settled)).toBe(true);
        whileWaiting = {
          pages: (
            await getDb()
              .select({ id: schema.documents.id })
              .from(schema.documents)
              .where(inArray(schema.documents.id, pages))
          ).map(({ id }) => id),
          outcomes: await getDb()
            .select({
              documentId: schema.contentTrashPurgePlanItems.documentId,
              outcome: schema.contentTrashPurgePlanItems.outcome,
            })
            .from(schema.contentTrashPurgePlanItems)
            .where(eq(schema.contentTrashPurgePlanItems.planId, planId))
            .orderBy(asc(schema.contentTrashPurgePlanItems.documentId)),
          operation: await readPurgeOperation(operationId),
        };
      } finally {
        holder.release();
        await holder.done;
      }
      await purge;
      expect(whileWaiting).toEqual({
        pages: [pages[1]],
        outcomes: [
          { documentId: pages[0], outcome: "deleted" },
          { documentId: pages[1], outcome: "pending" },
        ],
        operation: { status: "running", deletedCount: 1, blockedCount: 0 },
      });
      expect(await readPurgeOperation(operationId)).toEqual({
        status: "succeeded",
        deletedCount: 2,
        blockedCount: 0,
      });
    });

    it("blocks the collection owner of a page in a purge unit that loses access", async () => {
      const key = fixtureKey();
      const ids = {
        root: `${key}_p1`,
        member: `${key}_p2`,
        owner: `${key}_p3`,
        collection: `${key}_c1`,
        membership: `${key}_m1`,
      };
      const { sharer, orgId, spaceId, asMember } = await seedSharedOrgTrash(
        key,
        [
          { id: ids.root, trashRootId: ids.root },
          { id: ids.member, parentId: ids.root, trashRootId: ids.root },
          { id: ids.owner, trashRootId: ids.owner },
        ],
      );
      await getDb().insert(schema.contentDatabases).values({
        id: ids.collection,
        ownerEmail: sharer,
        spaceId,
        documentId: ids.owner,
        title: "Owner collection",
        createdAt: STAMP,
        updatedAt: STAMP,
      });
      await getDb()
        .insert(schema.contentDatabaseItems)
        .values({
          ...itemValues(ids.membership, ids.collection, ids.member, 0),
          ownerEmail: sharer,
        });
      const { operationId } = await queuePurge(key, orgId, [
        ids.root,
        ids.owner,
      ]);
      // The member keeps its own share, so only the root page loses access.
      await getDb()
        .delete(schema.documentShares)
        .where(eq(schema.documentShares.id, `${ids.root}_share`));
      await asMember(() => processContentTrashPurge(operationId));
      expect(await readPurgeOperation(operationId)).toMatchObject({
        deletedCount: 0,
        blockedCount: 3,
      });
      const remaining = await getDb()
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(inArray(schema.documents.id, [ids.root, ids.member, ids.owner]));
      expect(remaining).toHaveLength(3);
      expect(await readCollection(ids.collection)).toBeDefined();
    });

    it("appends a moved page after a page another move appended while it waited", async () => {
      const seed = await seedPageTree();
      const { action: moved } = await raceAgainst(
        async (tx) => {
          await lockOwnerPageTree(tx, OWNER);
          await tx
            .update(schema.documents)
            .set({ parentId: seed.ids.otherParent, position: 1 })
            .where(eq(schema.documents.id, seed.ids.later));
        },
        () =>
          asOwner(() =>
            moveDocument.run({
              id: seed.ids.moved,
              parentId: seed.ids.otherParent,
            }),
          ),
      );
      await moved;
      expect(await readPage(seed.ids.later)).toMatchObject({
        parentId: seed.ids.otherParent,
        position: 1,
      });
      expect(await readPage(seed.ids.moved)).toMatchObject({
        parentId: seed.ids.otherParent,
        position: 2,
      });
    });

    it.each([
      {
        change: "moves to Trash",
        update: (ids: { otherParent: string; moved: string }) => ({
          trashedAt: new Date().toISOString(),
          trashRootId: ids.otherParent,
        }),
        refusal: { errorCode: "DOCUMENT_NOT_FOUND", statusCode: 404 },
      },
      {
        change: "moves to another section",
        update: () => ({ orgId: "another-org" }),
        refusal: { errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED", statusCode: 409 },
      },
      {
        change: "moves under the page",
        update: (ids: { otherParent: string; moved: string }) => ({
          parentId: ids.moved,
        }),
        refusal: {
          errorCode: "DOCUMENT_MOVE_UNDER_DESCENDANT",
          statusCode: 400,
          message: "A document cannot be moved under one of its children",
        },
      },
    ])(
      "refuses a move under a parent that $change while the move commits",
      async ({ update, refusal }) => {
        const seed = await seedPageTree();
        const { action: move } = await raceAgainst(
          async (tx) => {
            await lockDocumentRows(tx, [seed.ids.otherParent]);
            await tx
              .update(schema.documents)
              .set(update(seed.ids))
              .where(eq(schema.documents.id, seed.ids.otherParent));
          },
          () =>
            asOwner(() =>
              moveDocument.run({
                id: seed.ids.moved,
                parentId: seed.ids.otherParent,
              }),
            ),
        );
        await expect(move).rejects.toMatchObject(refusal);
        expect(await readPage(seed.ids.moved)).toMatchObject({
          parentId: seed.ids.parent,
        });
      },
    );

    describe("Deleting a comment thread", () => {
      /** Holds one row's lock in its own transaction until released. */
      async function holdRowIn(table: string, id: string) {
        let release!: () => void;
        const released = new Promise<void>((resolve) => {
          release = resolve;
        });
        let held!: (pid: number) => void;
        const pid = new Promise<number>((resolve) => {
          held = resolve;
        });
        const done = getDb().transaction(async (transaction) => {
          const tx = transaction as unknown as Db;
          const holderPid = await backendPid(tx);
          await tx.execute(
            sql`SELECT id FROM ${sql.identifier(table)} WHERE id = ${id} FOR UPDATE`,
          );
          held(holderPid);
          await released;
        });
        return {
          pid: await Promise.race([
            pid,
            done.then(() => {
              throw new Error("The holder ended before it held its row.");
            }),
          ]),
          release,
          done,
        };
      }

      async function commentLocked(id: string) {
        try {
          await getDb().execute(
            sql`SELECT id FROM agent_review_comments WHERE id = ${id} FOR UPDATE NOWAIT`,
          );
          return false;
        } catch (error) {
          if (postgresCode(error) === "55P03") return true;
          throw error;
        }
      }

      /** A page with a thread of a root and a reply, and an Ask AI request on it. */
      async function seedThread(
        request: Partial<typeof schema.commentAiRequests.$inferInsert>,
      ) {
        const key = fixtureKey();
        const ids = {
          page: `${key}_page`,
          root: `${key}_root`,
          reply: `${key}_reply`,
          request: `${key}_request`,
        };
        await getDb()
          .insert(schema.documents)
          .values(pageValues(ids.page, null, "Comment thread"));
        const comment = (id: string, parentId: string | null) => ({
          id,
          ownerEmail: OWNER,
          documentId: ids.page,
          threadId: ids.root,
          parentId,
          content: "A comment",
          authorEmail: OWNER,
        });
        const { seedDocumentComments } =
          await import("../server/lib/document-comment-mirror.test-fixture.js");
        await seedDocumentComments(
          comment(ids.root, null),
          comment(ids.reply, ids.root),
        );
        await getDb()
          .insert(schema.commentAiRequests)
          .values({
            id: ids.request,
            ownerEmail: OWNER,
            requesterEmail: OWNER,
            documentId: ids.page,
            threadId: ids.root,
            rootCommentId: ids.root,
            fieldId: "body",
            intent: "suggest",
            status: "needs-review",
            threadDigest: "digest",
            snapshotJson: "[]",
            baseRevision: "base",
            suggestionRevision: "suggestion",
            ...request,
          });
        return { ids };
      }

      async function deleteThread(ids: { page: string; root: string }) {
        (await import("../server/plugins/suggested-edits.js")).default();
        const deleteComment = (await import("./delete-comment.js")).default;
        return asOwner(() =>
          deleteComment.run({ id: ids.root, documentId: ids.page }, agent),
        );
      }

      it("refuses at once, rather than waiting, while the AI holds one of its requests", async () => {
        const { ids } = await seedThread({});

        // Saving a suggestion locks its request and then the thread's
        // comments, so a delete that waited here while holding the thread
        // could deadlock.
        const holder = await holdRowIn("comment_ai_requests", ids.request);
        try {
          const outcome = await Promise.race([
            deleteThread(ids).then(
              () => "deleted",
              (error: unknown) => error,
            ),
            sleep(5_000).then(() => "waited"),
          ]);
          expect(outcome).toMatchObject({
            errorCode: "comment_ai_already_active",
          });
        } finally {
          holder.release();
          await holder.done;
        }

        await deleteThread(ids);
        expect(
          await getDb()
            .select({ id: schema.commentAiRequests.id })
            .from(schema.commentAiRequests)
            .where(eq(schema.commentAiRequests.id, ids.request)),
        ).toEqual([]);
      });

      it("refuses at once, rather than waiting, while another write holds one of its replies", async () => {
        const { ids } = await seedThread({});

        // Some writers lock a thread's comments in one statement that can
        // reach a reply before the root, so a delete that waited on the reply
        // while holding the root could deadlock with them.
        const holder = await holdRowIn("agent_review_comments", ids.reply);
        try {
          const outcome = await Promise.race([
            deleteThread(ids).then(
              () => "deleted",
              (error: unknown) => error,
            ),
            sleep(5_000).then(() => "waited"),
          ]);
          expect(outcome).toMatchObject({ errorCode: "comment_thread_busy" });
          // The refused delete let go of the root.
          expect(await commentLocked(ids.root)).toBe(false);
        } finally {
          holder.release();
          await holder.done;
        }

        await deleteThread(ids);
        const { storedComments } =
          await import("../server/lib/document-comment-mirror.test-fixture.js");
        expect(
          await storedComments((comment) => comment.threadId === ids.root),
        ).toEqual([]);
      });
    });
  },
);

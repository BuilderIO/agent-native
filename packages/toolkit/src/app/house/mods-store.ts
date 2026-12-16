import { createHash, randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  max,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import { modsPinnedOff } from "./experience-mods.js";
import {
  canInstallMod,
  modReview,
  readModStoreViewer,
  type modStorePermissions,
  type ModStoreViewer as Viewer,
} from "./mod-store-server.js";
import type {
  ModStoreCatalog as ModCatalog,
  ModStoreLayout as ModLayout,
  ModStoreSummary as ModSummary,
} from "./mod-store.js";
import { MOD_SLOT_CAPACITY } from "./mods-contract.js";
import {
  modInstallEvents,
  modInstalls,
  mods,
  modVerifications,
  modVersions,
} from "./mods-schema.js";
import { readMods } from "./mods-server.js";

const RETENTION_MS = 30 * 24 * 60 * 60_000;
const REVIEW_LEASE_MS = 60_000;
const PAGE_SIZE = 50;
const MOD_RECORD_LIMIT = 200;

type ManifestBase = {
  mount: { slot: string };
  permissions: readonly string[];
};

type ReviewSubmission = {
  title: string;
  description: string;
  intent: string;
  manifest: unknown;
};

type ModReviewer = (submission: ReviewSubmission) => Promise<unknown>;
type ReviewResult = {
  decision: "pass" | "reject" | "unavailable";
  reasons: string[];
};
type CheckResult<Manifest> =
  | { ok: true; manifest: Manifest }
  | { ok: false; reasons: string[] };
export function createModStore<
  Manifest extends ManifestBase,
  Schema extends Record<string, unknown>,
>({
  app,
  appName,
  build,
  recordPermission,
  getDb,
  permissionsFor,
  checkModManifest,
  checkModSubmission,
  parseManifest,
  reviewMod,
}: {
  app: string;
  appName: string;
  build: string;
  recordPermission?: string;
  getDb: () => PgDatabase<PgQueryResultHKT, Schema>;
  permissionsFor: (email: string) => ReturnType<typeof modStorePermissions>;
  checkModManifest: (input: unknown) => CheckResult<Manifest>;
  checkModSubmission: (input: ReviewSubmission) => CheckResult<Manifest>;
  parseManifest: (input: unknown) => Manifest;
  reviewMod: (
    submission: ReviewSubmission,
    reviewer?: ModReviewer,
  ) => Promise<ReviewResult>;
}) {
  type Transaction = Parameters<
    Parameters<ReturnType<typeof getDb>["transaction"]>[0]
  >[0];
  type Db = ReturnType<typeof getDb> | Transaction;
  type Version = Pick<
    typeof modVersions.$inferSelect,
    "id" | "status" | "manifest" | "intent"
  >;
  type Verification = Pick<
    typeof modVerifications.$inferSelect,
    "automatic" | "build" | "reasons" | "reviewerEmail"
  >;
  type Listing = Pick<
    typeof mods.$inferSelect,
    "id" | "title" | "description" | "authorEmail" | "workspaceId"
  >;
  type StoreRow = {
    mod: Listing;
    version: Version;
    verification: Verification | null;
  };
  type Install = typeof modInstalls.$inferSelect;

  function modStoreAvailable() {
    const viewer = readModStoreViewer();
    return {
      available: viewer !== undefined && permissionsFor(viewer.email).available,
    };
  }

  function requireSignedInViewer(): Viewer {
    const viewer = readModStoreViewer();
    if (!viewer) {
      fail(`Sign in to use ${appName} mods.`, {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return viewer;
  }

  function modViewer(): Viewer {
    const viewer = requireSignedInViewer();
    if (!permissionsFor(viewer.email).available) missing();
    return viewer;
  }

  async function activeModViewer(): Promise<Viewer> {
    const viewer = requireSignedInViewer();
    if (!modsPinnedOff() && !permissionsFor(viewer.email).available) missing();
    if (!(await readMods(app, viewer.email))) {
      fail("Mods are off. Turn them on to apply or use a mod.", {
        errorCode: "mods_off",
        statusCode: 409,
      });
    }
    return viewer;
  }

  function ownedBy(viewer: Viewer) {
    return and(
      eq(mods.authorEmail, viewer.email),
      eq(mods.workspaceId, viewer.workspaceId),
    );
  }

  function installedBy(viewer: Viewer) {
    return and(
      eq(modInstalls.installerEmail, viewer.email),
      eq(modInstalls.workspaceId, viewer.workspaceId),
    );
  }

  function missing(): never {
    fail("This mod is unavailable.", {
      errorCode: "mod_unavailable",
      statusCode: 404,
    });
  }

  function conflict(message: string): never {
    fail(message, { errorCode: "mod_conflict", statusCode: 409 });
  }

  const summaryFields = {
    mod: {
      id: mods.id,
      title: mods.title,
      description: mods.description,
      authorEmail: mods.authorEmail,
      workspaceId: mods.workspaceId,
    },
    version: {
      id: modVersions.id,
      status: modVersions.status,
      manifest: modVersions.manifest,
      intent: modVersions.intent,
    },
    verification: {
      automatic: modVerifications.automatic,
      build: modVerifications.build,
      reasons: modVerifications.reasons,
      reviewerEmail: modVerifications.reviewerEmail,
    },
  };

  function passedSecurityReview(
    verification: Pick<Verification, "automatic" | "build"> | null | undefined,
  ) {
    return verification?.build === build && verification.automatic === "pass";
  }

  function summarize(
    { mod, version, verification }: StoreRow,
    viewer: Viewer,
    reviewDetails = false,
  ): ModSummary<Manifest> {
    const status = modReview.parseState(version.status);
    return {
      id: mod.id,
      title: mod.title,
      description: mod.description,
      versionId: version.id,
      status,
      manifest: parseManifest(version.manifest),
      ...(reviewDetails || locallyOwned(viewer, mod)
        ? { reviewIntent: version.intent }
        : {}),
      ...(reviewDetails
        ? {
            reviewVerdict:
              verification?.build === build
                ? verification.automatic
                : ("unavailable" as const),
          }
        : {}),
      reasons: verification?.reasons ?? [],
      awaitingModerator:
        status === "reviewing" && passedSecurityReview(verification),
      owned: locallyOwned(viewer, mod),
      humanRejected:
        status === "rejected" && Boolean(verification?.reviewerEmail),
    };
  }

  function listings(db: Db, filter: SQL | undefined) {
    return db
      .select(summaryFields)
      .from(mods)
      .innerJoin(modVersions, eq(modVersions.modId, mods.id))
      .leftJoin(
        modVerifications,
        eq(modVerifications.versionId, modVersions.id),
      )
      .where(and(eq(mods.app, app), filter));
  }

  function catalogPage(
    db: Db,
    filter: SQL | undefined,
    cursor: string | undefined,
  ) {
    const anchor = cursor
      ? db
          .select({ createdAt: mods.createdAt, id: mods.id })
          .from(mods)
          .where(and(eq(mods.app, app), eq(mods.id, cursor)))
          .limit(1)
      : undefined;
    return listings(
      db,
      and(
        filter,
        anchor ? sql`(${mods.createdAt}, ${mods.id}) < (${anchor})` : undefined,
      ),
    )
      .orderBy(desc(mods.createdAt), desc(mods.id))
      .limit(PAGE_SIZE + 1);
  }

  async function listMods(
    viewer: Viewer,
    {
      mineCursor,
      storeCursor,
      draftId,
    }: {
      mineCursor?: string | undefined;
      storeCursor?: string | undefined;
      draftId?: string | undefined;
    } = {},
  ): Promise<ModCatalog<Manifest>> {
    const db = getDb();
    const { canPublish, canReview } = permissionsFor(viewer.email);
    const [mine, store, review, [draft]] = await Promise.all([
      catalogPage(db, ownedBy(viewer), mineCursor),
      catalogPage(
        db,
        and(eq(mods.visibility, "store"), eq(modVersions.status, "approved")),
        storeCursor,
      ),
      canReview
        ? listings(
            db,
            and(
              ne(mods.authorEmail, viewer.email),
              or(
                eq(modVersions.status, "reviewing"),
                and(
                  eq(modVersions.status, "rejected"),
                  eq(modVerifications.automatic, "reject"),
                  isNull(modVerifications.reviewerEmail),
                ),
              ),
            ),
          )
            .orderBy(asc(modVersions.createdAt), asc(modVersions.id))
            .limit(PAGE_SIZE)
        : [],
      draftId
        ? listings(db, and(ownedBy(viewer), eq(mods.id, draftId))).limit(1)
        : [],
    ]);
    const storePage = store.slice(0, PAGE_SIZE);
    const counts = storePage.length
      ? await db
          .select({ id: modInstalls.modId, total: count() })
          .from(modInstalls)
          .where(
            inArray(
              modInstalls.modId,
              storePage.map(({ mod }) => mod.id),
            ),
          )
          .groupBy(modInstalls.modId)
          .limit(storePage.length)
      : [];
    const countById = new Map(counts.map(({ id, total }) => [id, total]));
    return {
      mine: mine.slice(0, PAGE_SIZE).map((row) => summarize(row, viewer)),
      store: storePage.map((row) => ({
        ...summarize(row, viewer),
        installCount: countById.get(row.mod.id) ?? 0,
      })),
      nextMineCursor:
        mine.length > PAGE_SIZE
          ? (mine.at(PAGE_SIZE - 1)?.mod.id ?? null)
          : null,
      nextStoreCursor:
        store.length > PAGE_SIZE
          ? (store.at(PAGE_SIZE - 1)?.mod.id ?? null)
          : null,
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      draft: draft ? summarize(draft, viewer) : null,
      review: review.map((row) => summarize(row, viewer, true)),
      canPublish,
      canReview,
    };
  }

  async function readModLayout(
    viewer: Viewer,
    db: Db = getDb(),
  ): Promise<ModLayout<Manifest>> {
    const rows = await db
      .select({
        ...summaryFields,
        position: modInstalls.position,
        removedAt: modInstalls.removedAt,
      })
      .from(modInstalls)
      .innerJoin(modVersions, eq(modVersions.id, modInstalls.versionId))
      .innerJoin(mods, eq(mods.id, modInstalls.modId))
      .leftJoin(
        modVerifications,
        eq(modVerifications.versionId, modVersions.id),
      )
      .where(
        and(
          eq(mods.app, app),
          installedBy(viewer),
          or(
            isNull(modInstalls.removedAt),
            sql`${modInstalls.removedAt} > ${new Date(Date.now() - RETENTION_MS).toISOString()}::timestamptz`,
          ),
        ),
      )
      .orderBy(
        sql`(${modInstalls.removedAt} is not null or ${modVersions.status} = 'revoked')`,
        sql`(${modInstalls.removedAt} is not null)`,
        asc(modInstalls.position),
        asc(modInstalls.modId),
      )
      .limit(PAGE_SIZE);
    return {
      installs: rows.map((row) => ({
        ...summarize(row, viewer),
        position: row.position,
        installed: row.removedAt === null,
      })),
    };
  }

  async function createModDraft(
    viewer: Viewer,
    input: {
      title: string;
      description: string;
      intent: string;
      manifest: unknown;
    },
  ): Promise<ModSummary<Manifest>> {
    const check = checkModSubmission(input);
    if (!check.ok) {
      fail(check.reasons.join(" "), {
        errorCode: "invalid_manifest",
        statusCode: 422,
      });
    }
    const { manifest } = check;
    const id = randomUUID();
    const versionId = randomUUID();
    await getDb().transaction(async (tx) => {
      await tx.insert(mods).values({
        id,
        app: app,
        workspaceId: viewer.workspaceId,
        authorEmail: viewer.email,
        title: input.title,
        description: input.description,
      });
      await tx.insert(modVersions).values({
        id: versionId,
        modId: id,
        build: build,
        slot: manifest.mount.slot,
        intent: input.intent,
        manifest,
        contentHash: createHash("sha256")
          .update(JSON.stringify(manifest))
          .digest("hex"),
      });
    });
    return {
      id,
      versionId,
      title: input.title,
      description: input.description,
      manifest,
      status: "draft",
      reasons: [],
      awaitingModerator: false,
      owned: true,
      humanRejected: false,
    };
  }

  async function lockViewer(tx: Transaction, viewer: Viewer) {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${JSON.stringify([app, viewer.workspaceId, viewer.email])}, 0))`,
    );
  }

  async function lockVersion(tx: Transaction, versionId: string) {
    const [version] = await tx
      .select()
      .from(modVersions)
      .where(eq(modVersions.id, versionId))
      .for("update")
      .limit(1);
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
    if (!version) missing();
    const [mod] = await tx
      .select()
      .from(mods)
      .where(and(eq(mods.id, version.modId), eq(mods.app, app)))
      .limit(1);
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
    if (!mod) missing();
    return { mod, version };
  }

  function locallyOwned(viewer: Viewer, mod: Listing) {
    return (
      mod.authorEmail === viewer.email && mod.workspaceId === viewer.workspaceId
    );
  }

  function allowedToRun(
    viewer: Viewer,
    mod: typeof mods.$inferSelect,
    version: typeof modVersions.$inferSelect,
  ) {
    return canInstallMod(
      modReview.parseState(version.status),
      mod.visibility,
      locallyOwned(viewer, mod),
    );
  }

  function appInstalls(db: Db, id?: string) {
    return inArray(
      modInstalls.modId,
      db
        .select({ id: mods.id })
        .from(mods)
        .where(and(eq(mods.app, app), id ? eq(mods.id, id) : undefined)),
    );
  }

  function installScope(db: Db, viewer: Viewer, id: string) {
    return and(installedBy(viewer), appInstalls(db, id));
  }

  async function recordEvent(
    tx: Transaction,
    install: Pick<
      Install,
      "workspaceId" | "installerEmail" | "modId" | "versionId" | "position"
    >,
    kind: typeof modInstallEvents.$inferInsert.kind,
  ) {
    const { workspaceId, installerEmail, modId, versionId, position } = install;
    await tx.insert(modInstallEvents).values({
      id: randomUUID(),
      workspaceId,
      installerEmail,
      modId,
      versionId,
      position,
      kind,
    });
  }

  async function installMod(
    viewer: Viewer,
    versionId: string,
  ): Promise<ModLayout<Manifest>> {
    return getDb().transaction(async (tx) => {
      await lockViewer(tx, viewer);
      const { mod, version } = await lockVersion(tx, versionId);
      if (!allowedToRun(viewer, mod, version)) missing();
      const check = checkModSubmission({
        title: mod.title,
        description: mod.description,
        intent: version.intent,
        manifest: version.manifest,
      });
      if (!check.ok) conflict(check.reasons.join(" "));
      const [existing] = await tx
        .select()
        .from(modInstalls)
        .where(installScope(tx, viewer, mod.id))
        .limit(1);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (existing?.versionId === versionId && existing.removedAt === null)
        return readModLayout(viewer, tx);
      const liveSlot = and(
        installedBy(viewer),
        ne(modInstalls.modId, mod.id),
        isNull(modInstalls.removedAt),
        eq(mods.app, app),
        eq(modVersions.slot, check.manifest.mount.slot),
        ne(modVersions.status, "revoked"),
      );
      const [slot] = await tx
        .select({ used: count(), lastPosition: max(modInstalls.position) })
        .from(modInstalls)
        .innerJoin(modVersions, eq(modVersions.id, modInstalls.versionId))
        .innerJoin(mods, eq(mods.id, modInstalls.modId))
        .where(liveSlot);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (!slot) conflict("Could not check this insertion point.");
      if (slot.used >= MOD_SLOT_CAPACITY) {
        conflict(
          "This insertion point is full. Remove a mod before installing another.",
        );
      }
      const nextPosition = (slot.lastPosition ?? 0) + 1;
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      const [removal] = existing?.removedAt
        ? await tx
            .select({ position: modInstallEvents.position })
            .from(modInstallEvents)
            .where(
              and(
                eq(modInstallEvents.workspaceId, viewer.workspaceId),
                eq(modInstallEvents.installerEmail, viewer.email),
                eq(modInstallEvents.modId, mod.id),
                eq(modInstallEvents.versionId, versionId),
                eq(modInstallEvents.kind, "remove"),
              ),
            )
            .orderBy(
              desc(modInstallEvents.createdAt),
              desc(modInstallEvents.id),
            )
            .limit(1)
        : [];
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      const position = removal?.position ?? nextPosition;
      if (position < nextPosition) {
        const shifted = tx
          .select({ id: modInstalls.modId })
          .from(modInstalls)
          .innerJoin(modVersions, eq(modVersions.id, modInstalls.versionId))
          .innerJoin(mods, eq(mods.id, modInstalls.modId))
          .where(and(liveSlot, gte(modInstalls.position, position)));
        await tx
          .update(modInstalls)
          .set({ position: sql`${modInstalls.position} + 1` })
          .where(and(installedBy(viewer), inArray(modInstalls.modId, shifted)));
      }
      const records =
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        existing?.versionId === versionId &&
        (!existing.removedAt ||
          Date.now() - existing.removedAt.getTime() < RETENTION_MS)
          ? existing.records
          : {};
      const install = {
        workspaceId: viewer.workspaceId,
        installerEmail: viewer.email,
        modId: mod.id,
        versionId,
        position,
        records,
        removedAt: null,
      };
      await tx
        .insert(modInstalls)
        .values(install)
        .onConflictDoUpdate({
          target: [
            modInstalls.workspaceId,
            modInstalls.installerEmail,
            modInstalls.modId,
          ],
          set: { versionId, position, records, removedAt: null },
        });
      await recordEvent(
        tx,
        install,
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        existing?.removedAt ? "restore" : "install",
      );
      return readModLayout(viewer, tx);
    });
  }

  async function purgeExpiredModRecords() {
    const db = getDb();
    await db
      .update(modInstalls)
      .set({ records: {} })
      .where(
        and(
          sql`${modInstalls.removedAt} <= ${new Date(Date.now() - RETENTION_MS).toISOString()}::timestamptz`,
          ne(modInstalls.records, {}),
          appInstalls(db),
        ),
      );
  }

  async function manageModInstall(
    viewer: Viewer,
    id: string,
    operation: "remove" | "delete-data" | "move-up" | "move-down",
  ): Promise<ModLayout<Manifest>> {
    return getDb().transaction(async (tx) => {
      await lockViewer(tx, viewer);
      const [install] = await tx
        .select()
        .from(modInstalls)
        .where(installScope(tx, viewer, id))
        .limit(1);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (!install) missing();
      if (operation === "remove") {
        if (!install.removedAt) {
          await tx
            .update(modInstalls)
            .set({ removedAt: new Date() })
            .where(installScope(tx, viewer, id));
          await recordEvent(tx, install, "remove");
        }
      } else if (operation === "delete-data") {
        await tx
          .update(modInstalls)
          .set({ records: {} })
          .where(installScope(tx, viewer, id));
        await recordEvent(tx, install, operation);
      } else {
        const { installs } = await readModLayout(viewer, tx);
        const entry = installs.find(
          (row) => row.id === id && row.installed && row.status !== "revoked",
        );
        if (!entry) missing();
        const peers = installs.filter(
          (row) =>
            row.installed &&
            row.status !== "revoked" &&
            row.manifest.mount.slot === entry.manifest.mount.slot,
        );
        const other =
          peers[peers.indexOf(entry) + (operation === "move-up" ? -1 : 1)];
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        if (other) {
          await tx
            .update(modInstalls)
            .set({ position: other.position })
            .where(installScope(tx, viewer, id));
          await tx
            .update(modInstalls)
            .set({ position: entry.position })
            .where(installScope(tx, viewer, other.id));
          await recordEvent(
            tx,
            { ...install, position: other.position },
            "move",
          );
          await recordEvent(
            tx,
            {
              ...install,
              modId: other.id,
              versionId: other.versionId,
              position: entry.position,
            },
            "move",
          );
        }
      }
      return readModLayout(viewer, tx);
    });
  }

  async function readModRecord(viewer: Viewer, record: string) {
    const id = recordKey(record);
    const rows = await getDb()
      .select({
        modId: modInstalls.modId,
        active: sql<boolean>`${modInstalls.records} ? ${id}`,
      })
      .from(modInstalls)
      .innerJoin(modVersions, eq(modVersions.id, modInstalls.versionId))
      .innerJoin(mods, eq(mods.id, modInstalls.modId))
      .where(
        and(
          eq(mods.app, app),
          installedBy(viewer),
          isNull(modInstalls.removedAt),
          ne(modVersions.status, "revoked"),
          or(
            ownedBy(viewer),
            and(
              eq(mods.visibility, "store"),
              eq(modVersions.status, "approved"),
            ),
          ),
        ),
      )
      .limit(MOD_SLOT_CAPACITY * 2);
    return { active: rows.filter((row) => row.active).map((row) => row.modId) };
  }

  function recordKey(record: string) {
    return createHash("sha256").update(record).digest("hex");
  }

  async function setModRecord(
    viewer: Viewer,
    input: { versionId: string; record: string; active: boolean },
  ) {
    return getDb().transaction(async (tx) => {
      await lockViewer(tx, viewer);
      const { mod, version } = await lockVersion(tx, input.versionId);
      if (!allowedToRun(viewer, mod, version)) missing();
      const check = checkModManifest(version.manifest);
      if (
        !check.ok ||
        !recordPermission ||
        !check.manifest.permissions.includes(recordPermission)
      )
        missing();
      const [install] = await tx
        .select()
        .from(modInstalls)
        .where(
          and(
            installScope(tx, viewer, mod.id),
            eq(modInstalls.versionId, input.versionId),
            isNull(modInstalls.removedAt),
          ),
        )
        .limit(1);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (!install) missing();
      const key = recordKey(input.record);
      const records = { ...install.records };
      if (input.active) {
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        if (!records[key] && Object.keys(records).length >= MOD_RECORD_LIMIT)
          conflict("This mod's record limit has been reached.");
        records[key] = true;
      } else {
        delete records[key];
      }
      await tx
        .update(modInstalls)
        .set({ records })
        .where(installScope(tx, viewer, mod.id));
      return { active: input.active };
    });
  }

  async function submitMod(
    viewer: Viewer,
    versionId: string,
    reviewer?: ModReviewer,
  ) {
    if (!permissionsFor(viewer.email).canPublish)
      fail("Publishing is invite-only.", {
        errorCode: "publisher_required",
        statusCode: 403,
      });
    return runSecurityReview(viewer, versionId, reviewer, false);
  }

  async function retryModReview(
    viewer: Viewer,
    versionId: string,
    reviewer?: ModReviewer,
  ) {
    if (!permissionsFor(viewer.email).canReview) missing();
    return runSecurityReview(viewer, versionId, reviewer, true);
  }

  async function runSecurityReview(
    viewer: Viewer,
    versionId: string,
    reviewer: ModReviewer | undefined,
    moderationRetry: boolean,
  ) {
    const attemptId = randomUUID();
    const submission = await getDb().transaction(async (tx) => {
      const { mod, version } = await lockVersion(tx, versionId);
      if (moderationRetry) {
        if (mod.authorEmail === viewer.email || version.status !== "reviewing")
          missing();
      } else if (!locallyOwned(viewer, mod)) {
        missing();
      }
      const [verification] = await tx
        .select()
        .from(modVerifications)
        .where(eq(modVerifications.versionId, versionId))
        .limit(1);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (version.status === "rejected" && verification?.reviewerEmail) {
        conflict("A moderator rejected this version. Create a revised draft.");
      }
      if (
        version.status === "reviewing" &&
        (passedSecurityReview(verification) ||
          // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
          (verification?.build === build &&
            verification.automatic === "pending" &&
            Date.now() - verification.startedAt.getTime() < REVIEW_LEASE_MS))
      )
        return null;
      if (version.status !== "reviewing") {
        const [claim] = await tx
          .update(modVersions)
          .set({ status: "reviewing" })
          .where(
            and(
              eq(modVersions.id, versionId),
              inArray(modVersions.status, [...modReview.fromStates("submit")]),
            ),
          )
          .returning({ id: modVersions.id });
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        if (!claim) conflict("This version cannot be submitted.");
      }
      const attempt = {
        attemptId,
        build: build,
        automatic: "pending" as const,
        startedAt: new Date(),
        reasons: [],
        reviewerEmail: null,
      };
      await tx
        .insert(modVerifications)
        .values({ versionId, ...attempt })
        .onConflictDoUpdate({
          target: modVerifications.versionId,
          set: attempt,
        });
      return {
        intent: version.intent,
        title: mod.title,
        description: mod.description,
        manifest: version.manifest,
      };
    });
    if (submission) {
      const result = await reviewMod(submission, reviewer);
      await getDb().transaction(async (tx) => {
        const { version } = await lockVersion(tx, versionId);
        if (version.status !== "reviewing") return;
        const [saved] = await tx
          .update(modVerifications)
          .set({ automatic: result.decision, reasons: result.reasons })
          .where(
            and(
              eq(modVerifications.versionId, versionId),
              eq(modVerifications.attemptId, attemptId),
            ),
          )
          .returning({ versionId: modVerifications.versionId });
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        if (saved && result.decision === "reject") {
          await tx
            .update(modVersions)
            .set({ status: "rejected" })
            .where(
              and(
                eq(modVersions.id, versionId),
                inArray(modVersions.status, [
                  ...modReview.fromStates("reject"),
                ]),
              ),
            );
        }
      });
    }
    const [row] = await listings(
      getDb(),
      and(
        eq(modVersions.id, versionId),
        moderationRetry ? undefined : ownedBy(viewer),
      ),
    ).limit(1);
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
    if (!row) missing();
    return summarize(row, viewer, moderationRetry);
  }

  async function moderateMod(
    viewer: Viewer,
    input: {
      versionId: string;
      decision: "approve" | "reject" | "revoke";
      reason: string;
    },
  ) {
    const reviewer = permissionsFor(viewer.email).canReview;
    await getDb().transaction(async (tx) => {
      const { mod, version } = await lockVersion(tx, input.versionId);
      const author = locallyOwned(viewer, mod);
      if (
        !(input.decision === "revoke" && author) &&
        (!reviewer || mod.authorEmail === viewer.email)
      )
        missing();
      if (input.decision !== "approve" && !input.reason)
        conflict("Enter the reason for this decision.");
      const [verification] = await tx
        .select()
        .from(modVerifications)
        .where(eq(modVerifications.versionId, version.id))
        .limit(1);
      if (input.decision === "approve" && !passedSecurityReview(verification))
        conflict("This version must pass automated review before approval.");
      const status = modReview.parseState(version.status);
      const decision =
        input.decision === "reject" &&
        status === "rejected" &&
        // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
        verification?.automatic === "reject" &&
        !verification.reviewerEmail
          ? "confirmRejection"
          : input.decision;
      if (!modReview.can(status, decision))
        conflict("This version’s review status changed.");
      const [saved] = await tx
        .update(modVersions)
        .set({ status: modReview.transition(status, decision) })
        .where(
          and(
            eq(modVersions.id, version.id),
            inArray(modVersions.status, [...modReview.fromStates(decision)]),
          ),
        )
        .returning({ id: modVersions.id });
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      if (!saved) conflict("This version's review status changed.");
      await tx
        .update(modVerifications)
        .set({
          reviewerEmail: viewer.email,
          reasons: input.reason ? [input.reason] : [],
        })
        .where(eq(modVerifications.versionId, version.id));
      await tx
        .update(mods)
        .set({ visibility: input.decision === "approve" ? "store" : "private" })
        .where(eq(mods.id, mod.id));
    });
    return { ok: true as const };
  }

  return {
    modStoreAvailable,
    modViewer,
    activeModViewer,
    listMods,
    readModLayout,
    createModDraft,
    installMod,
    purgeExpiredModRecords,
    manageModInstall,
    readModRecord,
    setModRecord,
    submitMod,
    retryModReview,
    moderateMod,
  };
}

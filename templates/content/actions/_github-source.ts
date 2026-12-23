import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";

import {
  ActionContractError,
  isAgentConnectionRequiredError,
} from "@agent-native/core/action";
import { LiveCopyError } from "@agent-native/core/collab";
import type { DbExec } from "@agent-native/core/db";
import { isPrivateBlobConfiguredForRequest } from "@agent-native/core/private-blob";
import {
  deletePrivateMedia,
  PrivateMediaStorageUnavailableError,
  PrivateMediaValidationError,
  putPrivateMedia,
} from "@agent-native/core/private-media";
import { recordChange, runWithRequestContext } from "@agent-native/core/server";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  announceContentRecordsCreated,
  type CreatedContentRecord,
} from "../server/lib/content-record-events.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  recordCreatedDocumentsHistory,
  recordDocumentHistoryTransition,
} from "../server/lib/document-history.js";
import { nextDocumentUpdatedAt } from "../server/lib/document-updated-at.js";
import { firstRow } from "../server/lib/first-row.js";
import {
  GitHubSourceDeadlineError,
  GitHubSourceError,
  readGitHubBlob,
  readGitHubBlobTexts,
  readGitHubBranchHead,
  readGitHubDefaultBranch,
  readGitHubFolderTree,
  readGitHubRenames,
  type GitHubRepositoryTarget,
  type GitHubTreeEntry,
} from "../server/lib/github-source-client.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { syncPageLinks, syncPageLinksMany } from "../server/lib/page-links.js";
import { CONTENT_LIVE_COPY_EDITS } from "../server/live-copy/binding.js";
import { drizzleOverExec } from "../server/live-copy/exec-db.js";
import type { ContentBodyWriteCause } from "../server/live-copy/write-cause.js";
import {
  editContentLiveCopy,
  isLiveCopyRefusal,
  liveCopyBaseChanged,
  liveCopyRebaseConflict,
  liveCopyWriteLeftPath,
} from "../server/live-copy/write.js";
import { tabsFrozenBy } from "../shared/column-rules.js";
import {
  classifyGitHubSourceFile,
  fitsGitHubFieldType,
  GITHUB_SOURCE_MAX_FILES,
  GITHUB_REVIEW_WRITE_MODE,
  GITHUB_SOURCE_MAX_IMAGE_BYTES,
  GITHUB_SOURCE_TYPE,
  githubBranchCandidates,
  githubFieldExamples,
  githubFieldPropertyInput,
  githubFolderLabel,
  githubFolderWebUrl,
  githubRepoPath,
  githubSourceTable,
  inferGitHubFieldType,
  normalizeGitHubFolderPath,
  parseGitHubFolderUrl,
  type GitHubFieldType,
  type GitHubFolderLocation,
  type GitHubFolderPreview,
  type GitHubSourceMode,
  type GitHubSourceProblemCode,
  type GitHubSourceSkipReason,
} from "../shared/github-source.js";
import { finalizeMarkdownImport } from "../shared/import/finalize.js";
import {
  newTablePaddingBudget,
  parseMarkdownImport,
  type MarkdownImportDraft,
} from "../shared/import/markdown.js";
import {
  dataUrlBytes,
  importImageMediaType,
  isImportImageMediaType,
  MAX_IMPORT_PAGE_CHARACTERS,
} from "../shared/import/plan.js";
import type {
  ImportAssetRequest,
  ImportAssetResolution,
} from "../shared/import/types.js";
import {
  privateMediaIdFromSrc,
  privateMediaPath,
} from "../shared/private-media.js";
import {
  defaultPropertyOptions,
  normalizePropertyValueWithOptions,
  parsePropertyOptions,
  serializePropertyOptions,
  serializePropertyValue,
  type DocumentPropertyOptionColor,
  type DocumentPropertyOptions,
} from "../shared/properties.js";
import { bulkChunkSizeForColumnCount, chunks } from "./_batch-utils.js";
import { columnRuleDefinitions } from "./_column-rules.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { ensureDocumentsFilesMembership } from "./_content-files.js";
import {
  enqueueRowCreatedWebhooks,
  enqueueSourceSyncedWebhooks,
  sendQueuedContentWebhooks,
  type ContentSourceSyncTrigger,
} from "./_content-webhooks.js";
import { mutateContentDatabaseSourceMetadata } from "./_database-source-utils.js";
import { mergeBody, mergeValue, sameBody } from "./_github-merge.js";
import {
  githubSourceCapabilities,
  githubSourceId,
  githubSourceMetadataRecord,
  readGitHubSourceState,
  rememberedSkips,
  type GitHubReadSkip,
  type GitHubSourceState,
} from "./_github-source-metadata.js";
import {
  createAppendPositionAllocator,
  databaseItemsPositionScope,
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import { nanoid } from "./_property-utils.js";
import { lockLifecycleGroup, trashDocumentSubtree } from "./delete-document.js";

type Db = ReturnType<typeof getDb>;
type DatabaseRow = typeof schema.contentDatabases.$inferSelect;
type DocumentRow = typeof schema.documents.$inferSelect;
export type SourceRow = typeof schema.contentDatabaseSourceRows.$inferSelect;

export const GITHUB_SYNC_OPERATION = "sync-github-source";
/** How long a running sync holds its lease; longer than any sync's budget. */
const SYNC_LEASE_MS = 2 * 60 * 1000;
/** Files previewed before linking, enough to see the frontmatter's shape. */
const PREVIEW_SAMPLE_FILES = 25;
const PREVIEW_READ_CONCURRENCY = 5;
/** Reserved key in a source row's values for the sync's own bookkeeping. */
export const ROW_STATE_KEY = "$github";

const OPTION_COLORS: DocumentPropertyOptionColor[] = [
  "blue",
  "green",
  "purple",
  "pink",
  "orange",
  "yellow",
  "red",
  "gray",
];

export function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function opaqueId(kind: string, value: string) {
  return `${kind}_${hash(value).slice(0, 32)}`;
}

/** Only sync writes these columns, so bad JSON is corruption and throws. */
function parseJsonObject(value: string | null | undefined) {
  if (!value) return {} as Record<string, unknown>;
  const parsed = JSON.parse(value) as unknown;
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

/**
 * Runs as the person who linked the folder, in the collection's workspace.
 * A collection in a Personal space has none, so it runs in the workspace the
 * folder was linked from: the linker's GitHub connection is saved there, and
 * that workspace's file storage keeps the collection's images, encrypted and
 * loadable only through the pages that show them. An image uploaded to a
 * Personal page is stored the same way, through the uploader's workspace.
 */
export async function asLinker<T>(
  state: Pick<GitHubSourceState, "linkedBy" | "linkedOrgId">,
  orgId: string | null,
  run: () => Promise<T>,
): Promise<T> {
  const workspace = orgId ?? state.linkedOrgId;
  return await runWithRequestContext(
    { userEmail: state.linkedBy, ...(workspace ? { orgId: workspace } : {}) },
    run,
  );
}

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await run(items[index]!);
      }
    }),
  );
  return results;
}

export function decodeText(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    // coercion-ok: null means not UTF-8, and the caller skips the file as "not-text".
  } catch {
    return null;
  }
}

/** Files read from GitHub in one request, at most this many and this many bytes. */
const TEXT_BATCH_FILES = 100;
const TEXT_BATCH_BYTES = 2 * 1024 * 1024;

/**
 * The first files that fit one request for texts. A file bigger than the
 * request's bytes on its own is sent alone, and so read on its own.
 */
function fitTextBatch<T>(files: T[], size: (file: T) => number | null): T[] {
  const batch: T[] = [];
  let bytes = 0;
  for (const file of files) {
    const fileBytes = size(file) ?? 0;
    if (batch.length >= TEXT_BATCH_FILES) break;
    if (batch.length > 0 && bytes + fileBytes > TEXT_BATCH_BYTES) break;
    bytes += fileBytes;
    batch.push(file);
  }
  return batch;
}

/**
 * Reads files' texts in one request, by blob SHA. A failure other than the
 * caller's time running out or GitHub's rate limit reads as no texts, so
 * each file is read on its own instead, as is any file the request leaves
 * out. A request of fewer than two files isn't worth sending.
 */
async function readTextsTogether(
  target: GitHubRepositoryTarget,
  shas: string[],
): Promise<Map<string, string>> {
  if (shas.length < 2) return new Map();
  try {
    return await readGitHubBlobTexts(target, shas);
  } catch (error) {
    if (error instanceof GitHubSourceDeadlineError) throw error;
    // GitHub asked for fewer requests, so the sync stops and says so, as it
    // does at a REST rate limit, rather than send a request a file.
    if (error instanceof GitHubSourceError && error.code === "rate_limited") {
      throw error;
    }
    // coercion-ok: each file is read on its own instead.
    console.warn(
      "[github-source] batched read failed:",
      error instanceof Error ? error.message : String(error),
    );
    return new Map();
  }
}

export interface GitHubFolderLinkInput {
  url?: string;
  owner?: string;
  repo?: string;
  branch?: string;
  path?: string;
  connectionId?: string | null;
}

export interface ResolvedGitHubFolder {
  location: GitHubFolderLocation;
  commitSha: string;
  etag: string | null;
}

function invalidInput(message: string): never {
  throw new ActionContractError(message, {
    errorCode: "INVALID_GITHUB_FOLDER",
    statusCode: 400,
  });
}

const PROBLEM_STATUS: Record<GitHubSourceProblemCode, number> = {
  connection: 401,
  forbidden: 403,
  repository_not_found: 404,
  branch_not_found: 404,
  folder_not_found: 404,
  rate_limited: 429,
  too_large: 413,
  unavailable: 502,
  sync_failed: 500,
  storage_unavailable: 503,
  storage_failed: 503,
};

/** Gives a GitHub read failure the error code and status agents act on. */
export function githubActionError(error: unknown): unknown {
  if (!(error instanceof GitHubSourceError)) return error;
  return new ActionContractError(error.message, {
    errorCode: `GITHUB_${error.code.toUpperCase()}`,
    statusCode: PROBLEM_STATUS[error.code],
  });
}

/**
 * Settles a pasted URL (or explicit parts) into one branch and folder, trying
 * the ways a `/tree/` path can split until GitHub knows the branch.
 */
export async function resolveGitHubFolder(
  input: GitHubFolderLinkInput,
): Promise<ResolvedGitHubFolder> {
  let owner = input.owner?.trim();
  let repo = input.repo?.trim();
  let candidates: Array<{ branch: string; path: string }> = [];
  if (input.url) {
    const parsed = parseGitHubFolderUrl(input.url);
    if (!parsed.ok) {
      invalidInput(
        parsed.reason === "file"
          ? "That's a link to a file. Paste the link to its folder instead."
          : parsed.reason === "not-github"
            ? "That isn't a github.com link."
            : "Paste a GitHub folder link like https://github.com/owner/repo/tree/main/docs.",
      );
    }
    owner = parsed.owner;
    repo = parsed.repo;
    candidates = githubBranchCandidates(parsed.refPath);
  }
  if (!owner || !repo)
    invalidInput("A GitHub owner and repository are required.");
  const target = { owner, repo, connectionId: input.connectionId };
  if (input.branch?.trim()) {
    candidates = [
      {
        branch: input.branch.trim(),
        path: input.path ?? candidates[0]?.path ?? "",
      },
    ];
  } else if (candidates.length === 0) {
    candidates = [
      { branch: await readGitHubDefaultBranch(target), path: input.path ?? "" },
    ];
  } else if (input.path !== undefined) {
    candidates = candidates.map((candidate) => ({
      ...candidate,
      path: input.path!,
    }));
  }

  let lastError: unknown = null;
  for (const candidate of candidates) {
    try {
      const head = await readGitHubBranchHead({
        ...target,
        branch: candidate.branch,
      });
      if (head.status !== "ok") continue;
      return {
        location: {
          owner,
          repo,
          branch: candidate.branch,
          path: normalizeGitHubFolderPath(candidate.path),
        },
        commitSha: head.sha,
        etag: head.etag,
      };
    } catch (error) {
      if (
        error instanceof GitHubSourceError &&
        error.code === "branch_not_found"
      ) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw (
    lastError ??
    new GitHubSourceError(
      "branch_not_found",
      `GitHub has no matching branch in ${owner}/${repo}.`,
    )
  );
}

interface FolderFiles {
  /** Markdown files that become rows, by folder-relative path. */
  markdown: GitHubTreeEntry[];
  skipped: Array<{ path: string; reason: GitHubSourceSkipReason }>;
  /** Every file, so pages can find the images they reference. */
  blobs: Map<string, GitHubTreeEntry>;
}

function classifyFolder(entries: GitHubTreeEntry[]): FolderFiles {
  const markdown: GitHubTreeEntry[] = [];
  const skipped: FolderFiles["skipped"] = [];
  const blobs = new Map<string, GitHubTreeEntry>();
  for (const entry of entries) {
    if (entry.type !== "blob") continue;
    blobs.set(entry.path, entry);
    const kind = classifyGitHubSourceFile(entry.path, entry.size);
    if (kind.kind === "markdown") markdown.push(entry);
    else if (kind.kind === "skipped") {
      skipped.push({ path: entry.path, reason: kind.reason });
    }
  }
  markdown.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  skipped.sort((a, b) => (a.path < b.path ? -1 : 1));
  return { markdown, skipped, blobs };
}

function tooManyFiles(count: number): GitHubSourceError {
  return new GitHubSourceError(
    "too_large",
    `This folder has ${count} Markdown files; a link can follow up to ${GITHUB_SOURCE_MAX_FILES}. Link a smaller folder.`,
  );
}

/** Frontmatter keys that become columns; title, description and icon are page fields. */
function frontmatterValues(
  draft: MarkdownImportDraft,
): Record<string, unknown> {
  return draft.frontmatter.unmapped ?? {};
}

/**
 * Reports what linking the folder would create without creating anything:
 * how many files become rows, which are skipped and why, and the columns the
 * frontmatter becomes, read from the first files.
 */
export async function previewGitHubFolder(
  resolved: ResolvedGitHubFolder,
  connectionId?: string | null,
): Promise<GitHubFolderPreview> {
  const { location } = resolved;
  const target = {
    owner: location.owner,
    repo: location.repo,
    connectionId,
  };
  const files = classifyFolder(
    await readGitHubFolderTree({
      ...target,
      commitSha: resolved.commitSha,
      path: location.path,
    }),
  );
  if (files.markdown.length > GITHUB_SOURCE_MAX_FILES) {
    throw tooManyFiles(files.markdown.length);
  }
  const sampleEntries = files.markdown.slice(0, PREVIEW_SAMPLE_FILES);
  const skipped = [...files.skipped];
  // In as few requests as the sync's caps on one allow.
  const texts = new Map<string, string>();
  for (let from = 0; from < sampleEntries.length; ) {
    const batch = fitTextBatch(
      sampleEntries.slice(from),
      (entry) => entry.size,
    );
    const read = await readTextsTogether(
      target,
      batch.map((entry) => entry.sha),
    );
    for (const [sha, text] of read) texts.set(sha, text);
    from += batch.length;
  }
  const drafts = await mapLimit(
    sampleEntries,
    PREVIEW_READ_CONCURRENCY,
    async (entry) => {
      const text =
        texts.get(entry.sha) ??
        decodeText(await readGitHubBlob({ ...target, sha: entry.sha }));
      if (text === null) {
        skipped.push({ path: entry.path, reason: "not-text" });
        return null;
      }
      return {
        path: entry.path,
        draft: parseMarkdownImport({
          sourcePath: entry.path,
          text,
          tablePadding: newTablePaddingBudget(),
        }),
      };
    },
  );
  const valuesByKey = new Map<string, unknown[]>();
  const sample: GitHubFolderPreview["sample"] = [];
  for (const parsed of drafts) {
    if (!parsed) continue;
    sample.push({ path: parsed.path, title: parsed.draft.title });
    for (const [key, value] of Object.entries(
      frontmatterValues(parsed.draft),
    )) {
      const values = valuesByKey.get(key) ?? [];
      values.push(value);
      valuesByKey.set(key, values);
    }
  }
  return {
    location,
    label: githubFolderLabel(location),
    folderUrl: githubFolderWebUrl(location),
    commitSha: resolved.commitSha,
    markdownFiles: files.markdown.length,
    skipped: skipped.sort((a, b) => (a.path < b.path ? -1 : 1)),
    fields: [...valuesByKey].map(([key, values]) => ({
      key,
      type: inferGitHubFieldType(key, values),
      examples: githubFieldExamples(values),
    })),
    sample,
    sampledFiles: sample.length,
    images: [...files.blobs.keys()].filter((path) => importImageMediaType(path))
      .length,
    storageReady: await isPrivateBlobConfiguredForRequest(),
  };
}

export interface GitHubColumn {
  fieldId: string;
  propertyId: string;
  key: string;
  type: GitHubFieldType;
  options: DocumentPropertyOptions;
}

function githubFieldRowId(sourceId: string, key: string) {
  return opaqueId("content_source_field", `${sourceId}:${key}`);
}

function isGitHubFieldType(value: string): value is GitHubFieldType {
  return [
    "text",
    "number",
    "checkbox",
    "date",
    "url",
    "select",
    "multi_select",
  ].includes(value);
}

export async function loadColumns(db: Db, sourceId: string) {
  const rows = await db
    .select({
      field: schema.contentDatabaseSourceFields,
      property: schema.documentPropertyDefinitions,
    })
    .from(schema.contentDatabaseSourceFields)
    .innerJoin(
      schema.documentPropertyDefinitions,
      eq(
        schema.documentPropertyDefinitions.id,
        schema.contentDatabaseSourceFields.propertyId,
      ),
    )
    .where(
      and(
        eq(schema.contentDatabaseSourceFields.sourceId, sourceId),
        eq(schema.contentDatabaseSourceFields.mappingType, "property"),
      ),
    );
  const columns = new Map<string, GitHubColumn>();
  for (const { field, property } of rows) {
    columns.set(field.sourceFieldKey, {
      fieldId: field.id,
      propertyId: property.id,
      key: field.sourceFieldKey,
      type: isGitHubFieldType(property.type) ? property.type : "text",
      options: parsePropertyOptions(property.optionsJson),
    });
  }
  // A key whose column someone removed stays unmapped rather than coming back.
  const removed = new Set(
    (
      await db
        .select({ key: schema.contentDatabaseSourceFields.sourceFieldKey })
        .from(schema.contentDatabaseSourceFields)
        .where(
          and(
            eq(schema.contentDatabaseSourceFields.sourceId, sourceId),
            eq(schema.contentDatabaseSourceFields.mappingType, "property"),
          ),
        )
    )
      .map((row) => row.key)
      .filter((key) => !columns.has(key)),
  );
  return { columns, removed };
}

function githubFieldWriteAccess(mode: GitHubSourceMode) {
  return mode === GITHUB_REVIEW_WRITE_MODE
    ? { writeOwner: "local", readOnly: 0 }
    : { writeOwner: "source", readOnly: 1 };
}

interface ColumnArgs {
  database: DatabaseRow;
  sourceId: string;
  key: string;
  type: GitHubFieldType;
  now: string;
  mode: GitHubSourceMode;
}

async function unusedColumnNamed(tx: Db, args: ColumnArgs) {
  const named = await tx
    .select({
      id: schema.documentPropertyDefinitions.id,
      type: schema.documentPropertyDefinitions.type,
      optionsJson: schema.documentPropertyDefinitions.optionsJson,
    })
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, args.database.id),
        eq(schema.documentPropertyDefinitions.name, args.key),
      ),
    )
    .orderBy(schema.documentPropertyDefinitions.position);
  const fitting = named.filter(
    (column) => column.type === args.type || column.type === "text",
  );
  if (fitting.length === 0) return undefined;
  const ids = fitting.map((column) => column.id);
  const owned = await tx
    .select({ id: schema.contentDatabaseSourceFields.propertyId })
    .from(schema.contentDatabaseSourceFields)
    .where(inArray(schema.contentDatabaseSourceFields.propertyId, ids));
  const filled = await tx
    .select({ id: schema.documentPropertyValues.propertyId })
    .from(schema.documentPropertyValues)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.documentPropertyValues.documentId),
    )
    .where(
      and(
        inArray(schema.documentPropertyValues.propertyId, ids),
        isNull(schema.documents.trashedAt),
      ),
    );
  const naturalKey = firstRow(
    await tx
      .select({ id: schema.contentDatabases.naturalKeyPropertyId })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, args.database.id)),
  )?.id;
  const taken = new Set([...owned, ...filled].map((row) => row.id));
  const free = fitting.filter(
    (column) => !taken.has(column.id) && column.id !== naturalKey,
  );
  return (
    firstRow(free.filter((column) => column.type === args.type)) ??
    firstRow(free)
  );
}

async function insertColumnField(
  tx: Db,
  args: ColumnArgs,
  propertyId: string,
  type: GitHubFieldType,
) {
  const fieldId = githubFieldRowId(args.sourceId, args.key);
  await tx
    .insert(schema.contentDatabaseSourceFields)
    .values({
      id: fieldId,
      ownerEmail: args.database.ownerEmail,
      sourceId: args.sourceId,
      propertyId,
      localFieldKey: propertyId,
      sourceFieldKey: args.key,
      sourceFieldLabel: args.key,
      sourceFieldType: type,
      mappingType: "property",
      ...githubFieldWriteAccess(args.mode),
      provenance: "github frontmatter",
      freshness: "fresh",
      lastSyncedAt: args.now,
      createdAt: args.now,
      updatedAt: args.now,
    })
    .onConflictDoNothing();
  return fieldId;
}

async function linkColumn(tx: Db, args: ColumnArgs) {
  const unused = await unusedColumnNamed(tx, args);
  if (unused) {
    const type = unused.type === args.type ? args.type : "text";
    await insertColumnField(tx, args, unused.id, type);
  } else {
    await insertColumn(tx, args);
  }
}

async function insertColumn(tx: Db, args: ColumnArgs): Promise<GitHubColumn> {
  const [maxPosition] = await tx
    .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, args.database.id));
  const propertyId = nanoid();
  // Choices come from the files, so a new select starts without the
  // placeholder option Content gives columns made by hand.
  const options =
    args.type === "select" || args.type === "multi_select"
      ? { options: [] }
      : defaultPropertyOptions(args.type);
  await tx.insert(schema.documentPropertyDefinitions).values({
    id: propertyId,
    ownerEmail: args.database.ownerEmail,
    orgId: args.database.orgId ?? null,
    databaseId: args.database.id,
    name: args.key,
    type: args.type,
    optionsJson: serializePropertyOptions(options),
    position: nextAppendPosition(maxPosition?.max),
    createdAt: args.now,
    updatedAt: args.now,
  });
  const fieldId = await insertColumnField(tx, args, propertyId, args.type);
  return { fieldId, propertyId, key: args.key, type: args.type, options };
}

/** Adds any select options a value names, so its stored ids resolve. */
async function ensureOptions(
  tx: Db,
  column: GitHubColumn,
  value: unknown,
  now: string,
) {
  if (column.type !== "select" && column.type !== "multi_select") return;
  const names = (Array.isArray(value) ? value : [value]).filter(
    (name): name is string => typeof name === "string" && !!name.trim(),
  );
  const cached = new Set(
    (column.options.options ?? []).map((option) =>
      option.name.trim().toLowerCase(),
    ),
  );
  if (names.every((name) => cached.has(name.trim().toLowerCase()))) return;
  // A person may have changed the options since this sync loaded its columns,
  // and a rule may name one they added, so new choices join the options as
  // they are now, under the collection's lock.
  const current = firstRow(
    await tx
      .select({ optionsJson: schema.documentPropertyDefinitions.optionsJson })
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, column.propertyId)),
  );
  if (current) column.options = parsePropertyOptions(current.optionsJson);
  const options = [...(column.options.options ?? [])];
  const known = new Set(
    options.map((option) => option.name.trim().toLowerCase()),
  );
  const usedIds = new Set(options.map((option) => option.id));
  let added = false;
  for (const raw of names) {
    const name = raw.trim();
    if (known.has(name.toLowerCase())) continue;
    known.add(name.toLowerCase());
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "option";
    let id = base;
    for (let index = 2; usedIds.has(id); index++) id = `${base}-${index}`;
    usedIds.add(id);
    options.push({
      id,
      name,
      color: OPTION_COLORS[options.length % OPTION_COLORS.length]!,
    });
    added = true;
  }
  if (!added) return;
  column.options = { ...column.options, options };
  await tx
    .update(schema.documentPropertyDefinitions)
    .set({
      optionsJson: serializePropertyOptions(column.options),
      updatedAt: now,
    })
    .where(eq(schema.documentPropertyDefinitions.id, column.propertyId));
}

function textFromStoredValue(
  column: GitHubColumn,
  raw: unknown,
): string | null {
  if (raw === null || raw === undefined) return null;
  const optionName = (id: unknown) =>
    column.options.options?.find((option) => option.id === id)?.name ??
    String(id);
  if (column.type === "select") return optionName(raw);
  if (column.type === "multi_select" && Array.isArray(raw)) {
    return raw.map(optionName).join(", ");
  }
  if (column.type === "date" && raw && typeof raw === "object") {
    const date = raw as { start?: string; end?: string | null };
    return date.end ? `${date.start} – ${date.end}` : (date.start ?? null);
  }
  return typeof raw === "string" ? raw : JSON.stringify(raw);
}

/**
 * A column a collection rule keys on can't become text: the rule would stop
 * matching and quietly reopen the tabs it freezes. The sync stops and says why.
 */
async function assertNoFreezeRuleKeyedOn(
  tx: Db,
  databaseId: string,
  column: GitHubColumn,
) {
  const definitions = await columnRuleDefinitions(tx, databaseId);
  const frozenTab = firstRow(tabsFrozenBy(definitions, column.propertyId));
  if (!frozenTab) return;
  const name =
    definitions.find((definition) => definition.id === column.propertyId)
      ?.name ?? column.key;
  throw new GitHubSourceError(
    "sync_failed",
    `A file gives ${name} a value its column can't hold, and a rule freezes the ${frozenTab.name} tab while ${name} has certain values, so ${name} can't become text. Fix the value in the file, or remove the rule from the ${frozenTab.name} tab's menu, then refresh.`,
  );
}

/**
 * A file's value no longer fits its column (a number column meets "TBD"),
 * so the column becomes text, keeping every row's value as words.
 */
async function widenColumnToText(tx: Db, column: GitHubColumn, now: string) {
  const values = await tx
    .select()
    .from(schema.documentPropertyValues)
    .where(eq(schema.documentPropertyValues.propertyId, column.propertyId));
  for (const value of values) {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(value.valueJson);
    } catch {
      parsed = value.valueJson;
    }
    await tx
      .update(schema.documentPropertyValues)
      .set({
        valueJson: serializePropertyValue(textFromStoredValue(column, parsed)),
        updatedAt: value.updatedAt > now ? value.updatedAt : now,
      })
      .where(eq(schema.documentPropertyValues.id, value.id));
  }
  column.type = "text";
  column.options = defaultPropertyOptions("text");
  await tx
    .update(schema.documentPropertyDefinitions)
    .set({
      type: "text",
      optionsJson: serializePropertyOptions(column.options),
      updatedAt: now,
    })
    .where(eq(schema.documentPropertyDefinitions.id, column.propertyId));
  await tx
    .update(schema.contentDatabaseSourceFields)
    .set({ sourceFieldType: "text", updatedAt: now })
    .where(eq(schema.contentDatabaseSourceFields.id, column.fieldId));
}

/** What Content's bot last committed for a page, in a link for review. */
export interface RowSent {
  /** The file it committed, on the round's branch. */
  blobSha: string;
  /** Hash of the page body it wrote the file from. */
  contentHash: string;
  /** Hash of the title, description and icon it wrote. */
  metaHash: string;
  /** Hash of the page's column values it wrote. */
  valuesHash: string;
  /** The file's frontmatter values, as a sync reads them. */
  values: Record<string, unknown>;
  /** Hash of the page the file makes, read the way the next sync reads it. */
  fileHash: string;
  /** The file on the folder's branch, as the sync had read it, when the round wrote it. */
  mainBlobSha: string;
  round: number;
  at: string;
}

/**
 * Why the bot's last look at a page sent nothing: the page can't be written
 * to its file, or the file changed on GitHub since the bot's version, or the
 * edit leaves the file as it was. The hashes say which version of the page
 * it looked at.
 */
export interface RowSendNote {
  round?: number;
  reason: "refused" | "waiting" | "unchanged";
  message: string | null;
  line?: number;
  /** The file the bot would have written the page to. */
  blobSha: string;
  /**
   * The commit the folder's branch was synced to then. A page waiting on
   * GitHub looks again once a sync reads a new one, like its pull request's
   * merge.
   */
  syncedCommitSha?: string;
  contentHash: string;
  metaHash: string;
  valuesHash: string;
  at: string;
}

export interface RowState {
  /** Repository path of the file. */
  path: string;
  blobSha: string;
  /** Hash of the stored body, so a reformat-only commit writes nothing. */
  contentHash: string;
  /** Hash of the title, description and icon the file gave the page. */
  metaHash: string;
  frontmatterId: string | null;
  /** Images uploaded for this page, by folder-relative path. */
  assets: Record<string, { sha: string; url: string }>;
  /** Images left out because file storage isn't set up or failed; retried later. */
  imagesWaiting?: number;
  /**
   * When an upload of one of this page's images last failed. Such pages are
   * retried after the rest, oldest failure first, so an image storage always
   * rejects can't hold back the others.
   */
  imagesFailedAt?: string;
  /**
   * Images the page links but left out for a reason a new version of the
   * image file can fix: missing, too large, or not the image its name says.
   * By folder-relative path, with the blob SHA seen (empty when the file
   * wasn't there). The page is rebuilt when one of them changes.
   */
  imagesLeftOut?: Record<string, string>;
  storedHash?: string;
  conflict?: { blobSha: string; at: string };
  takeFile?: true;
  takeFileAt?: string;
  basePath?: string;
  links?: Record<string, string>;
  sent?: RowSent;
  sendNote?: RowSendNote;
  /** When the bot last looked at the page for edits to send. */
  checkedAt?: string;
  /**
   * When the bot last saw the page hold exactly what its file says, or what
   * it committed. The people who edit it after that are a commit's co-authors.
   */
  matchedAt?: string;
}

export function rowState(
  row: Pick<SourceRow, "sourceValuesJson">,
): RowState | null {
  const state = parseJsonObject(row.sourceValuesJson)[ROW_STATE_KEY];
  if (!state || typeof state !== "object") return null;
  const value = state as Record<string, unknown>;
  if (typeof value.path !== "string" || typeof value.blobSha !== "string") {
    return null;
  }
  const assets: RowState["assets"] = {};
  if (value.assets && typeof value.assets === "object") {
    for (const [path, raw] of Object.entries(
      value.assets as Record<string, unknown>,
    )) {
      const asset = raw as { sha?: unknown; url?: unknown };
      if (typeof asset?.sha === "string" && typeof asset.url === "string") {
        assets[path] = { sha: asset.sha, url: asset.url };
      }
    }
  }
  const imagesLeftOut: Record<string, string> = {};
  if (value.imagesLeftOut && typeof value.imagesLeftOut === "object") {
    for (const [path, sha] of Object.entries(
      value.imagesLeftOut as Record<string, unknown>,
    )) {
      if (typeof sha === "string") imagesLeftOut[path] = sha;
    }
  }
  return {
    path: value.path,
    blobSha: value.blobSha,
    contentHash: typeof value.contentHash === "string" ? value.contentHash : "",
    metaHash: typeof value.metaHash === "string" ? value.metaHash : "",
    frontmatterId:
      typeof value.frontmatterId === "string" ? value.frontmatterId : null,
    assets,
    ...(typeof value.imagesWaiting === "number" && value.imagesWaiting > 0
      ? { imagesWaiting: value.imagesWaiting }
      : {}),
    ...(typeof value.imagesFailedAt === "string"
      ? { imagesFailedAt: value.imagesFailedAt }
      : {}),
    ...(Object.keys(imagesLeftOut).length > 0 ? { imagesLeftOut } : {}),
    ...(typeof value.storedHash === "string"
      ? { storedHash: value.storedHash }
      : {}),
    ...conflictState(value.conflict),
    ...(value.takeFile === true
      ? {
          takeFile: true as const,
          ...(typeof value.takeFileAt === "string"
            ? { takeFileAt: value.takeFileAt }
            : {}),
        }
      : {}),
    ...(typeof value.basePath === "string" ? { basePath: value.basePath } : {}),
    ...linksState(value.links),
    ...sentState(value.sent),
    ...sendNoteState(value.sendNote),
    ...(typeof value.checkedAt === "string"
      ? { checkedAt: value.checkedAt }
      : {}),
    ...(typeof value.matchedAt === "string"
      ? { matchedAt: value.matchedAt }
      : {}),
  };
}

function sentState(value: unknown): Pick<RowState, "sent"> {
  const sent = readRowSent(value);
  return sent ? { sent } : {};
}

/** Reads what the bot committed for a page, as a row or a pending commit stores it. */
export function readRowSent(value: unknown): RowSent | null {
  if (!value || typeof value !== "object") return null;
  const sent = value as Record<string, unknown>;
  const text = (key: string) =>
    typeof sent[key] === "string" ? (sent[key] as string) : null;
  const [
    blobSha,
    contentHash,
    metaHash,
    valuesHash,
    fileHash,
    mainBlobSha,
    at,
  ] = [
    text("blobSha"),
    text("contentHash"),
    text("metaHash"),
    text("valuesHash"),
    text("fileHash"),
    text("mainBlobSha"),
    text("at"),
  ];
  if (
    !blobSha ||
    !mainBlobSha ||
    !contentHash ||
    !metaHash ||
    !valuesHash ||
    !fileHash ||
    !at ||
    typeof sent.round !== "number" ||
    !sent.values ||
    typeof sent.values !== "object" ||
    Array.isArray(sent.values)
  ) {
    return null;
  }
  return {
    blobSha,
    contentHash,
    metaHash,
    valuesHash,
    values: sent.values as Record<string, unknown>,
    fileHash,
    mainBlobSha,
    round: sent.round,
    at,
  };
}

function sendNoteState(value: unknown): Pick<RowState, "sendNote"> {
  if (!value || typeof value !== "object") return {};
  const note = value as Record<string, unknown>;
  if (
    (note.reason !== "refused" &&
      note.reason !== "waiting" &&
      note.reason !== "unchanged") ||
    typeof note.blobSha !== "string" ||
    typeof note.contentHash !== "string" ||
    typeof note.metaHash !== "string" ||
    typeof note.valuesHash !== "string" ||
    typeof note.at !== "string"
  ) {
    return {};
  }
  return {
    sendNote: {
      reason: note.reason,
      ...(typeof note.round === "number" ? { round: note.round } : {}),
      message: typeof note.message === "string" ? note.message : null,
      ...(typeof note.line === "number" ? { line: note.line } : {}),
      blobSha: note.blobSha,
      ...(typeof note.syncedCommitSha === "string"
        ? { syncedCommitSha: note.syncedCommitSha }
        : {}),
      contentHash: note.contentHash,
      metaHash: note.metaHash,
      valuesHash: note.valuesHash,
      at: note.at,
    },
  };
}

function linksState(value: unknown): Pick<RowState, "links"> {
  if (!value || typeof value !== "object") return {};
  const links: Record<string, string> = {};
  for (const [path, documentId] of Object.entries(value)) {
    if (typeof documentId === "string") links[path] = documentId;
  }
  return { links };
}

function conflictState(value: unknown): Pick<RowState, "conflict"> {
  if (!value || typeof value !== "object") return {};
  const { blobSha, at } = value as Record<string, unknown>;
  return typeof blobSha === "string" && typeof at === "string"
    ? { conflict: { blobSha, at } }
    : {};
}

export function rowValues(row: Pick<SourceRow, "sourceValuesJson">) {
  const values = parseJsonObject(row.sourceValuesJson);
  delete values[ROW_STATE_KEY];
  return values;
}

/** Whether an image a page left out has a new version, or showed up. */
function leftOutImageChanged(run: SyncRun, previous: RowState) {
  return Object.entries(previous.imagesLeftOut ?? {}).some(
    ([path, sha]) => (run.files.blobs.get(path)?.sha ?? "") !== sha,
  );
}

export function metaHash(page: {
  title: string;
  description: string | null;
  icon: string | null;
}) {
  return hash(
    JSON.stringify([page.title, page.description ?? "", page.icon ?? null]),
  );
}

function frontmatterId(values: Record<string, unknown>): string | null {
  const id = values.id;
  return typeof id === "string" && id.trim()
    ? id.trim()
    : typeof id === "number"
      ? String(id)
      : null;
}

export interface GitHubSyncResult {
  state: "unchanged" | "synced" | "partial" | "busy" | "error";
  commitSha: string | null;
  created: number;
  updated: number;
  unchanged: number;
  renamed: number;
  conflicted: number;
  trashed: number;
  remaining: number;
  /** Images left out because file storage isn't set up or failed. */
  imagesWaiting: number;
  problem: GitHubSourceState["problem"];
}

/**
 * How many images the planned pages wait on: what this run left out of the
 * pages it wrote, and what their last sync left out of the rest. Also whether
 * any of those images failed to upload, rather than waiting for storage.
 */
function waitingImages(planned: readonly PlannedFile[]) {
  let waiting = 0;
  let failed = false;
  for (const file of planned) {
    // A skipped file's page keeps its last version until the file changes,
    // so no sync can add its images before then, storage or not.
    if (file.skipped) continue;
    const linked = file.row ?? file.renamedFrom;
    const last = linked ? rowState(linked) : null;
    const count = file.imagesWaiting ?? last?.imagesWaiting ?? 0;
    waiting += count;
    if (count > 0 && (file.imagesFailed ?? Boolean(last?.imagesFailedAt))) {
      failed = true;
    }
  }
  return { waiting, failed };
}

function emptyResult(
  state: GitHubSyncResult["state"],
  commitSha: string | null,
  problem: GitHubSourceState["problem"] = null,
): GitHubSyncResult {
  return {
    state,
    commitSha,
    created: 0,
    updated: 0,
    unchanged: 0,
    renamed: 0,
    conflicted: 0,
    trashed: 0,
    remaining: 0,
    imagesWaiting: 0,
    problem,
  };
}

/**
 * The problem a sync records when it fails for a reason it can't name, like a
 * database error. The GitHub client names its own failures, a dropped
 * connection included, so this one isn't GitHub's.
 */
function unexpectedProblem(
  at: string,
): NonNullable<GitHubSourceState["problem"]> {
  return {
    code: "sync_failed",
    message: "The sync failed. The background sync tries again.",
    at,
  };
}

/** A sync that failed before it could record why. */
export function unexpectedSyncFailure(at: string): GitHubSyncResult {
  return emptyResult("error", null, unexpectedProblem(at));
}

/**
 * The status problem for images a sync couldn't store, if there are any:
 * storage isn't set up, or `failed` when it's set up but couldn't save them.
 */
function storageProblem(
  imagesWaiting: number,
  at: string,
  failed = false,
): GitHubSourceState["problem"] {
  if (imagesWaiting === 0) return null;
  const images =
    imagesWaiting === 1 ? "1 image isn't" : `${imagesWaiting} images aren't`;
  return failed
    ? {
        code: "storage_failed",
        message: `${images} shown because file storage couldn't save images. The next sync tries again.`,
        at,
      }
    : {
        code: "storage_unavailable",
        message: `${images} shown because file storage isn't set up. Connect storage in Settings → File uploads; the next sync adds ${imagesWaiting === 1 ? "it" : "them"}.`,
        at,
      };
}

export async function readSource(sourceId: string) {
  const [target] = await getDb()
    .select({
      source: schema.contentDatabaseSources,
      database: schema.contentDatabases,
    })
    .from(schema.contentDatabaseSources)
    .innerJoin(
      schema.contentDatabases,
      eq(schema.contentDatabases.id, schema.contentDatabaseSources.databaseId),
    )
    .where(eq(schema.contentDatabaseSources.id, sourceId));
  if (!target || target.source.sourceType !== GITHUB_SOURCE_TYPE) return null;
  const state = readGitHubSourceState(
    parseJsonObject(target.source.metadataJson),
  );
  return state ? { ...target, state } : null;
}

/** Applies a change to the link's state, merged into whatever is stored now. */
export async function updateState(
  sourceId: string,
  now: string,
  change: (state: GitHubSourceState) => GitHubSourceState | null,
  columns: (state: GitHubSourceState) => Partial<{
    syncState: string;
    freshness: string;
    lastRefreshedAt: string;
    lastSourceUpdatedAt: string;
    lastError: string | null;
  }> = () => ({}),
) {
  await mutateContentDatabaseSourceMetadata({
    sourceId,
    now,
    buildPatch: (current) => {
      const metadata = parseJsonObject(current.metadataJson);
      const state = readGitHubSourceState(metadata);
      const next = state ? change(state) : null;
      if (!next) return { metadataJson: current.metadataJson };
      return {
        metadataJson: JSON.stringify({
          ...metadata,
          ...githubSourceMetadataRecord(next),
        }),
        ...columns(next),
      };
    },
  });
}

/**
 * Takes the link's lease, which syncs and the bot's sends share so they never
 * run at once. A send leaves the link's sync status as it is.
 */
export async function claimSync(
  sourceId: string,
  now: string,
  marks: "refreshing" | "unmarked" = "refreshing",
): Promise<{ claimId: string; state: GitHubSourceState } | null> {
  const claimId = randomUUID();
  const claim: { won: GitHubSourceState | null } = { won: null };
  await updateState(
    sourceId,
    now,
    (state) => {
      claim.won = null;
      if (state.claim && Date.parse(state.claim.until) > Date.parse(now)) {
        return null;
      }
      claim.won = state;
      return {
        ...state,
        claim: {
          id: claimId,
          until: new Date(Date.parse(now) + SYNC_LEASE_MS).toISOString(),
        },
      };
    },
    () => (marks === "refreshing" ? { syncState: "refreshing" } : {}),
  );
  return claim.won ? { claimId, state: claim.won } : null;
}

/** Gives up a lease `claimSync` took, applying a last change to the link. */
export async function releaseClaim(
  sourceId: string,
  claimId: string,
  change: (state: GitHubSourceState) => GitHubSourceState = (state) => state,
) {
  await updateState(sourceId, new Date().toISOString(), (current) =>
    current.claim?.id === claimId ? { ...change(current), claim: null } : null,
  );
}

/** Waits, at most until `until`, for the sync holding the link's lease to end. */
export async function waitForGitHubSync(sourceId: string, until: number) {
  for (;;) {
    const claim = (await readSource(sourceId))?.state.claim;
    const left = until - Date.now();
    if (!claim || Date.parse(claim.until) <= Date.now() || left <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, Math.min(200, left)));
  }
}

function problemFrom(
  error: unknown,
  now: string,
): NonNullable<GitHubSourceState["problem"]> | null {
  if (error instanceof GitHubSourceError) {
    return { code: error.code, message: error.message, at: now };
  }
  if (isAgentConnectionRequiredError(error)) {
    return {
      code: "connection",
      message:
        "GitHub isn't connected for the person who linked this folder. Reconnect GitHub, then refresh.",
      at: now,
    };
  }
  return null;
}

interface PlannedFile {
  entry: GitHubTreeEntry;
  repoPath: string;
  row: SourceRow | null;
  /** The row this file takes over when Git renamed it. */
  renamedFrom: SourceRow | null;
  /** The file's text once read, or null when it isn't UTF-8. */
  text?: string | null;
  /** A batched read tried the file, so it isn't asked for again. */
  batched?: boolean;
  /** Images this sync couldn't store for the file's page. */
  imagesWaiting?: number;
  /** Whether any of those failed to upload, this sync or an earlier one. */
  imagesFailed?: boolean;
  /** Whether the file can't become a page, this sync or an earlier one. */
  skipped?: boolean;
}

interface SyncRun {
  db: Db;
  database: DatabaseRow;
  databaseDocument: DocumentRow;
  sourceId: string;
  sourceTable: string;
  state: GitHubSourceState;
  commitSha: string;
  files: FolderFiles;
  columns: Map<string, GitHubColumn>;
  removedKeys: Set<string>;
  /** Document id for each folder-relative path, for links between files. */
  documentIdByPath: Map<string, string>;
  previousDocumentIdByPath: Map<string, string>;
  /**
   * Stored private image links, shared across pages: a file's by its blob
   * SHA and the type its name claims, a data URL's by its hash, which covers
   * its type. The same bytes named as another type are checked again.
   */
  assetUrls: Map<string, string>;
  /**
   * Blob SHAs of images whose upload failed this run. Other pages that use
   * one leave it out without trying again, so one image counts once.
   */
  failedAssetShas: Set<string>;
  /** Images storage refused as not the image they claim to be, keyed as `assetUrls` is. */
  rejectedAssets: Set<string>;
  /** Private images this run stored; see `deleteUnboundImages`. */
  storedMediaIds: Set<string>;
  /** Set once an upload finds no file storage, so later images skip the read. */
  storageMissing: boolean;
  /** Set once an upload fails, so the status says storage couldn't save images. */
  storageFailed: boolean;
  /** Uploads that failed since the last one that worked; see `storageDown`. */
  uploadFailuresInARow: number;
  now: string;
  actor: string;
  /** Aborts GitHub requests once the sync's time budget runs out. */
  signal: AbortSignal;
  /** The lease this run holds; each write checks the link still has it. */
  claimId: string;
  firstImport: boolean;
  webhookEvents: { queued: number };
}

function documentIdForNewFile(run: SyncRun, repoPath: string) {
  return opaqueId("content_github_page", `${run.sourceId}:${repoPath}`);
}

function itemIdForDocument(run: SyncRun, documentId: string) {
  return opaqueId("content_github_item", `${run.sourceId}:${documentId}`);
}

/**
 * A file image's key in a run's caches. Storage checks bytes against the type
 * a file's name claims, so the same bytes under another type are another image.
 */
function fileImageKey(sha: string, mimeType: string) {
  return `${sha} ${mimeType}`;
}

function folderRelative(run: SyncRun, repoPath: string) {
  const folder = normalizeGitHubFolderPath(run.state.path);
  return folder ? repoPath.slice(folder.length + 1) : repoPath;
}

/**
 * Stores one image's bytes privately, as the collection's owner, and returns
 * its link. The page that shows it binds it when the page is written, so the
 * page's readers can load it. Returns null when private storage isn't set up,
 * which stops the run's uploads; `"rejected"` when the bytes aren't the image
 * their type says, which no later sync can change; or `"failed"` when this
 * upload failed, which a later sync tries again.
 */
async function storeImage(
  run: SyncRun,
  file: { data: Uint8Array; filename: string; mimeType: string },
): Promise<{ url: string } | "rejected" | "failed" | null> {
  try {
    const media = await asLinker(run.state, run.database.orgId, () =>
      putPrivateMedia({
        ...file,
        ownerEmail: run.database.ownerEmail,
        orgId: run.database.orgId,
      }),
    );
    run.storedMediaIds.add(media.id);
    run.uploadFailuresInARow = 0;
    return { url: privateMediaPath(media.id) };
  } catch (error) {
    if (error instanceof PrivateMediaStorageUnavailableError) {
      run.storageMissing = true;
      return null;
    }
    if (error instanceof PrivateMediaValidationError) return "rejected";
    return uploadFailed(
      run,
      error instanceof Error ? error.message : String(error),
    );
  }
}

function uploadFailed(run: SyncRun, reason: string): "failed" {
  console.warn(
    "[github-source] couldn't save an image to file storage; the next sync tries again:",
    reason,
  );
  run.storageFailed = true;
  run.uploadFailuresInARow += 1;
  return "failed";
}

/**
 * Uploads that fail in a row before a sync stops trying for the rest of its
 * run. One failure may be that image alone, such as a file storage rejects;
 * several different images in a row mean storage itself is down.
 */
const STORAGE_DOWN_FAILURES = 3;

/** Whether later images should wait for a later sync without being read. */
function storageDown(run: SyncRun) {
  return (
    run.storageMissing || run.uploadFailuresInARow >= STORAGE_DOWN_FAILURES
  );
}

/**
 * Whether a file's page would be rebuilt only to add its images while
 * storage is down. It would come out the same, so it waits for a later sync
 * without reading GitHub.
 */
function waitsForStorage(run: SyncRun, file: PlannedFile) {
  return (
    storageDown(run) &&
    !!file.row &&
    rowState(file.row)?.blobSha === file.entry.sha
  );
}

type StoredAssetRequest = Exclude<ImportAssetRequest, { kind: "remote" }>;

/**
 * Copies one image into Content's private storage. `"no-storage"` means
 * storage isn't set up or is down, and `"failed"` that this upload failed;
 * either way the page leaves the image out until a later sync can store it.
 * Null means the image can't be stored at all, and the page leaves it out.
 */
async function uploadAsset(
  run: SyncRun,
  request: StoredAssetRequest,
): Promise<{ sha: string; url: string } | "no-storage" | "failed" | null> {
  if (request.kind === "data-url") {
    if (!isImportImageMediaType(request.mediaType)) return null;
    const data = dataUrlBytes(request.dataUrl);
    if (!data || data.byteLength > GITHUB_SOURCE_MAX_IMAGE_BYTES) return null;
    const sha = hash(request.dataUrl);
    const cached = run.assetUrls.get(sha);
    if (cached) return { sha, url: cached };
    if (run.rejectedAssets.has(sha)) return null;
    if (run.failedAssetShas.has(sha)) return "failed";
    if (storageDown(run)) return "no-storage";
    const extension = request.mediaType.split("/")[1]?.split("+")[0] ?? "img";
    const stored = await storeImage(run, {
      data,
      filename: `github-image.${extension}`,
      mimeType: request.mediaType,
    });
    if (stored === "rejected") {
      run.rejectedAssets.add(sha);
      return null;
    }
    if (stored === "failed") {
      run.failedAssetShas.add(sha);
      return stored;
    }
    if (!stored) return "no-storage";
    run.assetUrls.set(sha, stored.url);
    return { sha, url: stored.url };
  }
  const entry = run.files.blobs.get(request.path);
  const mimeType = importImageMediaType(request.path);
  if (!entry || !mimeType) return null;
  if (entry.size !== null && entry.size > GITHUB_SOURCE_MAX_IMAGE_BYTES) {
    return null;
  }
  const key = fileImageKey(entry.sha, mimeType);
  const cached = run.assetUrls.get(key);
  if (cached) return { sha: entry.sha, url: cached };
  if (run.rejectedAssets.has(key)) return null;
  if (run.failedAssetShas.has(entry.sha)) return "failed";
  if (storageDown(run)) return "no-storage";
  const data = await asLinker(run.state, run.database.orgId, () =>
    readGitHubBlob({
      owner: run.state.owner,
      repo: run.state.repo,
      connectionId: run.state.connectionId,
      sha: entry.sha,
      signal: run.signal,
    }),
  );
  const stored = await storeImage(run, {
    data,
    filename: request.path.split("/").pop() ?? "image",
    mimeType,
  });
  if (stored === "rejected") {
    run.rejectedAssets.add(key);
    return null;
  }
  if (stored === "failed") {
    run.failedAssetShas.add(entry.sha);
    return stored;
  }
  if (!stored) return "no-storage";
  run.assetUrls.set(key, stored.url);
  return { sha: entry.sha, url: stored.url };
}

/**
 * Turns a file into the page Content stores: the same codec the importer
 * uses, with images copied into Content storage and links to other files in
 * the folder pointing at their pages.
 */
async function buildPage(run: SyncRun, relativePath: string, text: string) {
  const draft = parseMarkdownImport({
    sourcePath: relativePath,
    text,
    tablePadding: newTablePaddingBudget(),
  });
  const requests = new Map<string, StoredAssetRequest>();
  finalizeMarkdownImport(
    draft,
    {
      asset: (request): ImportAssetResolution => {
        if (request.kind === "remote") return { status: "missing" };
        requests.set(
          request.kind === "file"
            ? `file:${request.path}`
            : `data:${request.dataUrl}`,
          request,
        );
        return { status: "available" };
      },
      link: () => null,
    },
    "preview",
  );
  const assets: RowState["assets"] = {};
  const imagesLeftOut: Record<string, string> = {};
  const urls = new Map<string, string>();
  let imagesWaiting = 0;
  let imagesFailed = false;
  for (const [key, request] of requests) {
    const uploaded = await uploadAsset(run, request);
    if (uploaded === "no-storage" || uploaded === "failed") imagesWaiting += 1;
    if (uploaded === "failed") imagesFailed = true;
    if (
      uploaded === null &&
      request.kind === "file" &&
      importImageMediaType(request.path)
    ) {
      imagesLeftOut[request.path] =
        run.files.blobs.get(request.path)?.sha ?? "";
    }
    if (!uploaded || uploaded === "no-storage" || uploaded === "failed") {
      continue;
    }
    urls.set(key, uploaded.url);
    if (request.kind === "file") assets[request.path] = uploaded;
  }
  const links: Record<string, string> = {};
  const page = finishPage(
    run,
    draft,
    (key) => urls.get(key),
    run.documentIdByPath,
    links,
  );
  // Only images this collection's syncs stored, in this run or an earlier
  // one, bind to the page: a link the file itself spells out to some other
  // private image never gains readers this way.
  const mediaIds = [
    ...new Set(
      [...urls.values()].flatMap((url) => {
        const id = privateMediaIdFromSrc(url);
        return id ? [id] : [];
      }),
    ),
  ];
  return {
    draft,
    page,
    assets,
    imagesLeftOut,
    mediaIds,
    imagesWaiting,
    imagesFailed,
    urls,
    links,
  };
}

function finishPage(
  run: SyncRun,
  draft: MarkdownImportDraft,
  url: (key: string) => string | undefined,
  pages: ReadonlyMap<string, string> = run.documentIdByPath,
  resolved: Record<string, string> = {},
) {
  return finalizeMarkdownImport(
    draft,
    {
      asset: (request) => {
        if (request.kind === "remote") return { status: "missing" };
        const found = url(
          request.kind === "file"
            ? `file:${request.path}`
            : `data:${request.dataUrl}`,
        );
        return found
          ? { status: "resolved", url: found }
          : { status: "missing" };
      },
      link: (path) => {
        const documentId = pages.get(path);
        if (!documentId) return null;
        resolved[path] = documentId;
        return `/page/${documentId}`;
      },
    },
    "apply",
  );
}

interface MergeBase {
  content: string;
  title: string;
  description: string;
  icon: string | null;
}

async function readMergeBase(
  run: SyncRun,
  linked: LinkedFile,
): Promise<MergeBase | null> {
  const previous = rowState(linked.row);
  if (!previous) return null;
  const bytes = await asLinker(run.state, run.database.orgId, () =>
    readGitHubBlob({
      owner: run.state.owner,
      repo: run.state.repo,
      connectionId: run.state.connectionId,
      sha: previous.blobSha,
      signal: run.signal,
    }),
  ).catch((error: unknown) => {
    if (error instanceof GitHubSourceError && error.status === 404) return null;
    throw error;
  });
  if (!bytes) return null;
  const text = decodeText(bytes);
  if (text === null) return null;
  const draft = parseMarkdownImport({
    sourcePath: folderRelative(run, previous.basePath ?? previous.path),
    text,
    tablePadding: newTablePaddingBudget(),
  });
  const assets = new Map(Object.entries(previous.assets));
  const page = finishPage(
    run,
    draft,
    (key) =>
      key.startsWith("file:")
        ? assets.get(key.slice("file:".length))?.url
        : linked.urls.get(key),
    previous.links
      ? new Map(Object.entries(previous.links))
      : run.previousDocumentIdByPath,
  );
  if (
    hash(page.content) !== previous.contentHash ||
    metaHash(page) !== previous.metaHash
  ) {
    return null;
  }
  return {
    content: page.content,
    title: page.title,
    description: page.description ?? "",
    icon: page.icon,
  };
}

/**
 * Makes the folder's columns fit a file's values: adds a column for a new
 * key and widens one a value doesn't fit. The select options the values name
 * are added now, or collected in `options` by a caller adding many files'.
 */
async function fitColumns(
  tx: Db,
  run: SyncRun,
  values: Record<string, unknown>,
  options?: Map<GitHubColumn, unknown[]>,
) {
  for (const [key, value] of Object.entries(values)) {
    if (run.removedKeys.has(key) || value === null || value === undefined) {
      continue;
    }
    let column = run.columns.get(key);
    if (!column) {
      column = await insertColumn(tx, {
        database: run.database,
        sourceId: run.sourceId,
        key,
        type: inferGitHubFieldType(key, [value]),
        now: run.now,
        mode: run.state.mode,
      });
      run.columns.set(key, column);
    } else if (!fitsGitHubFieldType(column.type, value)) {
      await assertNoFreezeRuleKeyedOn(tx, run.database.id, column);
      await widenColumnToText(tx, column, run.now);
    }
    if (options) options.set(column, [...(options.get(column) ?? []), value]);
    else await ensureOptions(tx, column, value, run.now);
  }
}

/** A new page's property values, in its columns' current types. */
function newPropertyValues(
  run: SyncRun,
  documentId: string,
  values: Record<string, unknown>,
) {
  const rows: Array<typeof schema.documentPropertyValues.$inferInsert> = [];
  for (const column of run.columns.values()) {
    const normalized = normalizePropertyValueWithOptions(
      column.type,
      githubFieldPropertyInput(column.type, values[column.key]),
      column.options,
    );
    if (normalized === null) continue;
    rows.push({
      id: nanoid(),
      ownerEmail: run.database.ownerEmail,
      documentId,
      propertyId: column.propertyId,
      valueJson: serializePropertyValue(normalized),
      createdAt: run.now,
      updatedAt: run.now,
    });
  }
  return rows;
}

/** Writes the file's frontmatter into its columns; true when a value changed. */
export function columnValueJson(column: GitHubColumn, value: unknown) {
  const normalized = normalizePropertyValueWithOptions(
    column.type,
    githubFieldPropertyInput(column.type, value),
    column.options,
  );
  return normalized === null ? null : serializePropertyValue(normalized);
}

async function storedColumnValues(
  tx: Db,
  documentId: string,
  columns: GitHubColumn[],
) {
  const stored = await tx
    .select()
    .from(schema.documentPropertyValues)
    .where(
      and(
        eq(schema.documentPropertyValues.documentId, documentId),
        inArray(
          schema.documentPropertyValues.propertyId,
          columns.map((column) => column.propertyId),
        ),
      ),
    );
  return new Map(stored.map((row) => [row.propertyId, row] as const));
}

const EMPTY_VALUES = new Set(["null", '""', "[]"]);

export function emptyAsNull(valueJson: string | null | undefined) {
  return valueJson === null ||
    valueJson === undefined ||
    EMPTY_VALUES.has(valueJson)
    ? null
    : valueJson;
}

function sameRawValue(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

async function keysFromFile(
  tx: Db,
  run: SyncRun,
  documentId: string,
  linked: LinkedFile,
): Promise<Set<string> | "conflict" | null> {
  const previous = previousValues(run, linked.row);
  if (!previous) return null;
  // The bot's own commit: the columns already hold what it wrote, or what
  // people changed since, which is still to send.
  if (sentBack(run, linked)) return new Set();
  const columns = [...run.columns.values()];
  const stored: ReadonlyMap<string, { valueJson: string }> =
    columns.length > 0
      ? await storedColumnValues(tx, documentId, columns)
      : new Map();
  const keys = new Set<string>();
  for (const key of new Set([
    ...Object.keys(previous),
    ...Object.keys(linked.values),
  ])) {
    if (run.removedKeys.has(key)) continue;
    if (sameRawValue(previous[key], linked.values[key])) continue;
    const column = run.columns.get(key);
    if (!column) {
      keys.add(key);
      continue;
    }
    const existing = emptyAsNull(stored.get(column.propertyId)?.valueJson);
    if (emptyAsNull(columnValueJson(column, previous[key])) === existing) {
      keys.add(key);
    } else if (
      emptyAsNull(columnValueJson(column, linked.values[key])) !== existing
    ) {
      return "conflict";
    }
  }
  return keys;
}

async function writePropertyValues(
  tx: Db,
  run: SyncRun,
  documentId: string,
  values: Record<string, unknown>,
  keys: ReadonlySet<string> | null,
): Promise<boolean> {
  await fitColumns(tx, run, values);

  const columns = [...run.columns.values()];
  if (columns.length === 0) return false;
  const storedByProperty = await storedColumnValues(tx, documentId, columns);
  let changed = false;
  for (const column of columns) {
    if (keys && !keys.has(column.key)) continue;
    const existing = storedByProperty.get(column.propertyId);
    const valueJson = columnValueJson(column, values[column.key]);
    if (valueJson === null) {
      // A key removed from the file clears its value.
      if (existing) {
        await tx
          .delete(schema.documentPropertyValues)
          .where(eq(schema.documentPropertyValues.id, existing.id));
        changed = true;
      }
      continue;
    }
    if (existing?.valueJson === valueJson) continue;
    changed = true;
    if (existing) {
      await tx
        .update(schema.documentPropertyValues)
        .set({ valueJson, updatedAt: run.now })
        .where(eq(schema.documentPropertyValues.id, existing.id));
    } else {
      await tx.insert(schema.documentPropertyValues).values({
        id: nanoid(),
        ownerEmail: run.database.ownerEmail,
        documentId,
        propertyId: column.propertyId,
        valueJson,
        createdAt: run.now,
        updatedAt: run.now,
      });
    }
  }
  return changed;
}

function sourceRowValues(
  run: SyncRun,
  state: RowState,
  values: Record<string, unknown>,
) {
  return JSON.stringify({ ...values, [ROW_STATE_KEY]: state });
}

interface SourceRowArgs {
  rowId: string;
  itemId: string;
  documentId: string;
  state: RowState;
  values: Record<string, unknown>;
}

async function upsertSourceRow(tx: Db, run: SyncRun, args: SourceRowArgs) {
  const values = sourceRowFields(run, args);
  await tx
    .insert(schema.contentDatabaseSourceRows)
    .values({
      id: args.rowId,
      ownerEmail: run.database.ownerEmail,
      createdAt: run.now,
      ...values,
    })
    .onConflictDoNothing();
  await tx
    .update(schema.contentDatabaseSourceRows)
    .set(values)
    .where(eq(schema.contentDatabaseSourceRows.id, args.rowId));
}

function sourceRowFields(run: SyncRun, args: SourceRowArgs) {
  return {
    sourceId: run.sourceId,
    databaseItemId: args.itemId,
    documentId: args.documentId,
    sourceRowId: args.state.path,
    sourceQualifiedId: `github://${run.state.owner}/${run.state.repo}/${encodeURIComponent(run.state.branch)}/${args.state.path}`,
    sourceDisplayKey: args.state.path,
    sourceValuesJson: sourceRowValues(run, args.state, args.values),
    provenance: "github",
    syncState: "linked",
    freshness: "fresh",
    lastSyncedAt: run.now,
    lastSourceUpdatedAt: run.now,
    updatedAt: run.now,
  };
}

type FileOutcome =
  | "created"
  | "updated"
  | "unchanged"
  | "renamed"
  | "conflicted"
  | { skipped: GitHubSourceSkipReason };

async function readFileText(run: SyncRun, file: PlannedFile) {
  if (file.text !== undefined) return file.text;
  const bytes = await asLinker(run.state, run.database.orgId, () =>
    readGitHubBlob({
      owner: run.state.owner,
      repo: run.state.repo,
      connectionId: run.state.connectionId,
      sha: file.entry.sha,
      signal: run.signal,
    }),
  );
  file.text = decodeText(bytes);
  return file.text;
}

/** A file no read has tried yet, on its own or with others. */
function unread(file: PlannedFile) {
  return file.text === undefined && !file.batched;
}

/**
 * Reads the texts of the next files in one request, so a big push reads in
 * a few requests rather than one a file. A file the batch can't read, like
 * one GitHub sees as binary, is read on its own when its turn comes, as is
 * every file when the batch fails.
 */
async function readTextsAhead(run: SyncRun, work: PlannedFile[], from: number) {
  const batch = fitTextBatch(
    work
      .slice(from)
      .filter((file) => unread(file) && !waitsForStorage(run, file)),
    (file) => file.entry.size,
  );
  if (batch.length < 2) return;
  for (const file of batch) file.batched = true;
  const texts = await asLinker(run.state, run.database.orgId, () =>
    readTextsTogether(
      {
        owner: run.state.owner,
        repo: run.state.repo,
        connectionId: run.state.connectionId,
        signal: run.signal,
      },
      batch.map((file) => file.entry.sha),
    ),
  );
  for (const file of batch) {
    const text = texts.get(file.entry.sha);
    if (text !== undefined) file.text = text;
  }
}

/** A file read and built into the page it becomes, ready to write. */
interface BuiltFile {
  file: PlannedFile;
  page: Awaited<ReturnType<typeof buildPage>>["page"];
  /** The private images this sync stored that the page shows. */
  mediaIds: string[];
  values: Record<string, unknown>;
  state: RowState;
  urls: Map<string, string>;
  /**
   * What Content's bot sent, when the file is the one it committed: its pull
   * request merged. The page already holds what the file says.
   */
  sentFile?: RowSent;
}

/**
 * Reads a file and builds its page, copying its images into storage. A file
 * that can't become a page comes back as the reason it's skipped.
 */
async function buildFile(
  run: SyncRun,
  file: PlannedFile,
): Promise<BuiltFile | { skipped: GitHubSourceSkipReason }> {
  const text = await readFileText(run, file);
  if (text === null) return { skipped: "not-text" };
  const linkedRow = file.row ?? file.renamedFrom;
  const {
    draft,
    page,
    assets,
    imagesLeftOut,
    mediaIds,
    imagesWaiting,
    imagesFailed,
    urls,
    links,
  } = await buildPage(run, file.entry.path, text);
  if (page.content.length > MAX_IMPORT_PAGE_CHARACTERS) {
    return { skipped: "too-large" };
  }
  const values = frontmatterValues(draft);
  const previous = linkedRow ? rowState(linkedRow) : null;
  const sent = previous?.sent;
  // A commit a send made but didn't settle counts too, when its file is this one.
  const pending = linkedRow
    ? readRowSent(run.state.outgoing?.pending?.rows[linkedRow.id])
    : null;
  const sentFile =
    sent?.blobSha === file.entry.sha
      ? sent
      : pending?.blobSha === file.entry.sha
        ? pending
        : undefined;
  // Editors up to the bot's commit are in the file; later ones are still to send.
  const matchedAt =
    sentFile && (!previous?.matchedAt || sentFile.at > previous.matchedAt)
      ? sentFile.at
      : previous?.matchedAt;
  return {
    file,
    page,
    mediaIds,
    values,
    urls,
    ...(sentFile ? { sentFile } : {}),
    state: {
      path: file.repoPath,
      blobSha: file.entry.sha,
      contentHash: hash(page.content),
      metaHash: metaHash(page),
      frontmatterId: frontmatterId(values),
      assets,
      ...(imagesWaiting ? { imagesWaiting } : {}),
      // A page whose images only waited this time keeps its place in line.
      ...(imagesFailed
        ? { imagesFailedAt: run.now }
        : imagesWaiting && previous?.imagesFailedAt
          ? { imagesFailedAt: previous.imagesFailedAt }
          : {}),
      ...(Object.keys(imagesLeftOut).length > 0 ? { imagesLeftOut } : {}),
      ...(run.state.mode === GITHUB_REVIEW_WRITE_MODE ? { links } : {}),
      // The bot's version stays on the row until the file on the branch
      // the folder follows is that version.
      ...(sent && !sentFile ? { sent } : {}),
      ...(matchedAt ? { matchedAt } : {}),
    },
  };
}

/**
 * Counts what this run left out of a page once the page is saved. One that
 * failed to save keeps its row's count, so the next sync still goes back for
 * them.
 */
function countSavedImages({ file, state }: BuiltFile) {
  file.imagesWaiting = state.imagesWaiting ?? 0;
  file.imagesFailed = Boolean(state.imagesFailedAt);
}

/** Holds the collection's next positions while a write may append to it. */
function withAppendPositions<T>(run: SyncRun, write: () => Promise<T>) {
  return withPositionLock(
    documentsPositionScope(run.database.ownerEmail, run.database.documentId),
    () => withPositionLock(databaseItemsPositionScope(run.database.id), write),
  );
}

export function announceGitHubSyncChange(
  documentId: string,
  owner: string | null,
) {
  recordChange({
    source: "action",
    type: "change",
    key: "sync-github-folder",
    ...(owner ? { owner } : {}),
    ...documentChangeResource(documentId),
  });
}

/**
 * Reads one file and makes its row match it, in one transaction. A file
 * that can't become a page is skipped with its reason, and its row, if it
 * has one, keeps the last version that could.
 */
async function applyFile(
  run: SyncRun,
  file: PlannedFile,
): Promise<FileOutcome> {
  const built = await buildFile(run, file);
  if ("skipped" in built) return built;
  const { outcome, created } = await saveFile(run, built);
  const row = file.row ?? file.renamedFrom;
  if (row && typeof outcome === "string" && outcome !== "created") {
    const previous = rowState(row);
    if (previous?.sendNote?.message || (previous?.sent && !built.state.sent)) {
      try {
        announceGitHubSyncChange(row.documentId, run.state.linkedBy);
      } catch (error) {
        console.warn(
          "[github-source] couldn't announce a saved page's status",
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }
  await announceContentRecordsCreated(created, "sync");
  countSavedImages(built);
  return outcome;
}

interface LinkedFile extends BuiltFile {
  row: SourceRow;
}

function pageChanged({ row, state }: LinkedFile) {
  const previous = rowState(row);
  return (
    !previous ||
    previous.takeFile === true ||
    previous.contentHash !== state.contentHash ||
    previous.metaHash !== state.metaHash
  );
}

function syncHistory(run: SyncRun, documentId: string) {
  return {
    groupId: `github:${run.sourceId}:${run.commitSha}:${documentId}`,
    groupKind: "operation" as const,
    actorKind: "source" as const,
    actorEmail: null,
    origin: "github",
  };
}

async function recordPageChange(
  tx: Db,
  run: SyncRun,
  before: DocumentRow,
  after: { title: string; content: string; bodyRevision: number },
  now: string,
) {
  if (before.title === after.title && before.content === after.content) return;
  await recordDocumentHistoryTransition({
    db: tx,
    ownerEmail: before.ownerEmail,
    documentId: before.id,
    before: { title: before.title, content: before.content },
    after: { title: after.title, content: after.content },
    beforeBodyRevision: before.bodyRevision,
    afterBodyRevision: after.bodyRevision,
    cause: {
      ...syncHistory(run, before.id),
      operation: GITHUB_SYNC_OPERATION,
    },
    now,
  });
}

interface PageMeta {
  title: string;
  description: string;
  icon: string | null;
}

type DocumentSnapshot = Pick<
  DocumentRow,
  "content" | "title" | "description" | "icon"
>;

type BodyPlan =
  | { kind: "replace" }
  | { kind: "keep" }
  | { kind: "merge"; base: string; merged: string };

interface PagePlan {
  body: BodyPlan;
  meta: PageMeta;
}

class NeedsMergeBaseError extends Error {}

class HeldConflictError extends Error {}

function mergesEdits(run: SyncRun, row: SourceRow) {
  return (
    run.state.mode === GITHUB_REVIEW_WRITE_MODE && !rowState(row)?.takeFile
  );
}

export function baselineHash(previous: RowState) {
  return previous.storedHash ?? previous.contentHash;
}

function planMeta(
  previous: RowState,
  linked: LinkedFile,
  document: DocumentSnapshot,
  base: MergeBase | null,
): PageMeta | "conflict" | "needs-base" {
  const { page, state } = linked;
  const incoming: PageMeta = {
    title: page.title,
    description: page.description ?? "",
    icon: page.icon,
  };
  const current: PageMeta = {
    title: document.title,
    description: document.description,
    icon: document.icon,
  };
  if (metaHash(current) === previous.metaHash) return incoming;
  if (state.metaHash === previous.metaHash) return current;
  if (!base) return "needs-base";
  const title = mergeValue(base.title, current.title, incoming.title);
  const description = mergeValue(
    base.description,
    current.description,
    incoming.description,
  );
  const icon = mergeValue(base.icon, current.icon, incoming.icon);
  if (!title || !description || !icon) return "conflict";
  return {
    title: title.value,
    description: description.value,
    icon: icon.value,
  };
}

function pageMeta(
  run: SyncRun,
  linked: LinkedFile,
  document: DocumentSnapshot,
  base: MergeBase | null,
): PageMeta | "conflict" | "needs-base" {
  const previous = rowState(linked.row);
  if (previous && mergesEdits(run, linked.row)) {
    return planMeta(previous, linked, document, base);
  }
  const { page } = linked;
  return {
    title: page.title,
    description: page.description ?? "",
    icon: page.icon ?? document.icon,
  };
}

/**
 * Whether the file is the bot's own commit coming back, in a link that
 * merges edits. The page keeps what it holds: the file was written from it,
 * and anything edited since is still to send.
 */
function sentBack(run: SyncRun, linked: LinkedFile) {
  return Boolean(linked.sentFile) && mergesEdits(run, linked.row);
}

function planPage(
  run: SyncRun,
  linked: LinkedFile,
  document: DocumentSnapshot,
  base: MergeBase | null,
): PagePlan | "conflict" | "needs-base" {
  if (sentBack(run, linked)) {
    return {
      body: { kind: "keep" },
      meta: {
        title: document.title,
        description: document.description,
        icon: document.icon,
      },
    };
  }
  const meta = pageMeta(run, linked, document, base);
  if (meta === "needs-base" || meta === "conflict") return meta;
  const previous = rowState(linked.row);
  const { page, state } = linked;
  if (!previous || !mergesEdits(run, linked.row)) {
    return { body: { kind: "replace" }, meta };
  }
  if (hash(document.content) === baselineHash(previous)) {
    return { body: { kind: "replace" }, meta };
  }
  if (state.contentHash === previous.contentHash) {
    return { body: { kind: "keep" }, meta };
  }
  if (!base) return "needs-base";
  const merged = mergeBody(base.content, document.content, page.content);
  if (merged === null) return "conflict";
  if (sameBody(merged, document.content))
    return { body: { kind: "keep" }, meta };
  return { body: { kind: "merge", base: base.content, merged }, meta };
}

function storedHashAfter(linked: LinkedFile, stored: string): string {
  return sameBody(stored, linked.page.content)
    ? hash(stored)
    : hash(linked.page.content);
}

function previousValues(run: SyncRun, row: SourceRow) {
  return mergesEdits(run, row) ? rowValues(row) : null;
}

function pageFields(run: SyncRun, file: PlannedFile, meta: PageMeta) {
  return {
    ...meta,
    sourcePath: file.repoPath,
    sourceUpdatedAt: run.now,
    sourceWriteMode: sourceWriteModeOf(run),
  };
}

function sourceWriteModeOf(run: SyncRun) {
  return run.state.mode === GITHUB_REVIEW_WRITE_MODE
    ? GITHUB_REVIEW_WRITE_MODE
    : null;
}

async function saveFileRecord(
  tx: Db,
  run: SyncRun,
  linked: LinkedFile,
): Promise<FileOutcome> {
  const { file, row, values, state } = linked;
  const keys = await keysFromFile(tx, run, row.documentId, linked);
  if (keys === "conflict") throw new HeldConflictError();
  const valuesChanged = await writePropertyValues(
    tx,
    run,
    row.documentId,
    values,
    keys,
  );
  await upsertSourceRow(tx, run, {
    rowId: row.id,
    itemId: row.databaseItemId,
    documentId: row.documentId,
    state,
    values,
  });
  if (file.renamedFrom) return "renamed";
  return pageChanged(linked) || valuesChanged ? "updated" : "unchanged";
}

async function holdRow(tx: Db, run: SyncRun, linked: LinkedFile) {
  const previous = rowState(linked.row);
  assert(previous, "Only a synced page can hold edits its file doesn't have.");
  const state: RowState = {
    ...previous,
    path: linked.state.path,
    basePath: previous.basePath ?? previous.path,
    conflict: { blobSha: linked.state.blobSha, at: run.now },
  };
  delete state.takeFile;
  delete state.takeFileAt;
  await upsertSourceRow(tx, run, {
    rowId: linked.row.id,
    itemId: linked.row.databaseItemId,
    documentId: linked.row.documentId,
    state,
    values: rowValues(linked.row),
  });
}

async function holdConflict(
  run: SyncRun,
  linked: LinkedFile,
): Promise<FileOutcome> {
  return run.db.transaction(async (tx: Db) => {
    await lockLinkedCollection(tx, run);
    if (!(await recordUnmoved(tx, linked.row))) throw new PageReleasedError();
    await holdRow(tx, run, linked);
    return "conflicted" as const;
  });
}

class RowMovedError extends Error {
  constructor(readonly row: SourceRow) {
    super("The page's GitHub record changed after the sync read it.");
  }
}

async function recordUnmoved(tx: Db, row: SourceRow) {
  const record = firstRow(
    await tx
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(
        and(
          eq(schema.contentDatabaseSourceRows.id, row.id),
          eq(schema.contentDatabaseSourceRows.documentId, row.documentId),
        ),
      ),
  );
  if (record && record.sourceValuesJson !== row.sourceValuesJson) {
    throw new RowMovedError(record as SourceRow);
  }
  return Boolean(record);
}

async function takeFileWithdrawn(tx: Db, row: SourceRow) {
  const since = rowState(row)?.takeFileAt;
  if (!since) return false;
  // guard:allow-unscoped — the page whose record this sync holds under the collection's lock.
  const pages = await tx
    .select({ updatedAt: schema.documents.updatedAt })
    .from(schema.documents)
    .where(eq(schema.documents.id, row.documentId));
  // guard:allow-unscoped — the page whose record this sync holds under the collection's lock.
  const values = await tx
    .select({ updatedAt: schema.documentPropertyValues.updatedAt })
    .from(schema.documentPropertyValues)
    .where(eq(schema.documentPropertyValues.documentId, row.documentId));
  return [...pages, ...values].some((edit) => edit.updatedAt > since);
}

async function readLinkedDocument(
  db: Db,
  row: SourceRow,
): Promise<DocumentSnapshot | undefined> {
  // guard:allow-unscoped — the id comes from the collection's own source record, which the write rechecks under the collection's lock.
  return firstRow(
    await db
      .select({
        content: schema.documents.content,
        title: schema.documents.title,
        description: schema.documents.description,
        icon: schema.documents.icon,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, row.documentId)),
  );
}

async function saveFileThroughLiveCopy(
  run: SyncRun,
  linked: LinkedFile,
  plan: PagePlan,
  stored: string,
  base: MergeBase | null,
  resetColumns: () => void,
): Promise<FileOutcome> {
  const { page, row, mediaIds } = linked;
  let outcome: FileOutcome = "unchanged";
  let meta: PageMeta | null = null;
  const cause: ContentBodyWriteCause = {
    operation: GITHUB_SYNC_OPERATION,
    bySource: true,
    title: plan.meta.title,
    historyGrouping: syncHistory(run, row.documentId),
    lockCollections: [run.database.id],
    beforeWrite: async (exec: DbExec) => {
      resetColumns();
      const tx = drizzleOverExec(exec);
      await lockLinkedCollection(tx, run);
      if (!(await recordUnmoved(tx, row))) throw new PageReleasedError();
      if (await takeFileWithdrawn(tx, row)) throw new HeldConflictError();
      const document = await readLinkedDocument(tx, row);
      assert(document, "A live-copy commit holds its page's lock.");
      const planned = pageMeta(run, linked, document, base);
      if (planned === "needs-base") throw new NeedsMergeBaseError();
      if (planned === "conflict") throw new HeldConflictError();
      if (
        (await keysFromFile(tx, run, row.documentId, linked)) === "conflict"
      ) {
        throw new HeldConflictError();
      }
      meta = planned;
      cause.title = planned.title;
    },
  };
  const persist = async (exec: DbExec) => {
    const planned = meta;
    assert(planned, "The sync plans the page under its locks first.");
    const tx = drizzleOverExec(exec);
    // guard:allow-unscoped — the page this commit locked.
    const document = firstRow(
      await tx
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, row.documentId)),
    );
    assert(document, "A live-copy commit holds its page's lock.");
    const updatedAt = nextDocumentUpdatedAt(document.updatedAt);
    await tx
      .update(schema.documents)
      .set({ ...pageFields(run, linked.file, planned), updatedAt })
      .where(eq(schema.documents.id, document.id));
    await recordPageChange(
      tx,
      run,
      document,
      {
        title: planned.title,
        content: document.content,
        bodyRevision: document.bodyRevision,
      },
      updatedAt,
    );
    await bindStoredImages(tx, [{ documentId: document.id, mediaIds }]);
    linked.state.storedHash = storedHashAfter(linked, document.content);
    outcome = await saveFileRecord(tx, run, linked);
  };
  if (plan.body.kind === "merge") {
    await editContentLiveCopy(row.documentId, {
      edit: CONTENT_LIVE_COPY_EDITS.rebaseBody,
      input: { base: plan.body.base, candidate: page.content },
      cause,
      persist,
    });
  } else {
    await editContentLiveCopy(row.documentId, {
      edit: CONTENT_LIVE_COPY_EDITS.replaceBody,
      input: { content: page.content, expected: stored },
      cause,
      persist,
    });
  }
  return outcome;
}

class PageReleasedError extends Error {}

async function saveFileInTransaction(
  run: SyncRun,
  built: BuiltFile,
  linkedRow: SourceRow | null,
  leaveLiveCopy: boolean,
  base: MergeBase | null,
): Promise<{ outcome: FileOutcome; created: CreatedContentRecord[] }> {
  const { file } = built;
  return withAppendPositions(run, () =>
    run.db.transaction(async (tx: Db) => {
      await lockLinkedCollection(tx, run);
      // A restore that released the page since this sync planned the
      // file deleted its record; the file then gets a new page.
      if (linkedRow && (await recordUnmoved(tx, linkedRow))) {
        const linked: LinkedFile = { ...built, row: linkedRow };
        // guard:allow-unscoped — the id comes from the collection's own
        // source record, which this transaction just found still linked
        // under the collection's lock.
        const [document] = await tx
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, linkedRow.documentId))
          .for("update");
        if (document) {
          if (await takeFileWithdrawn(tx, linkedRow)) {
            throw new HeldConflictError();
          }
          if (
            (await keysFromFile(tx, run, document.id, linked)) === "conflict"
          ) {
            throw new HeldConflictError();
          }
          if (pageChanged(linked)) {
            const plan = planPage(run, linked, document, base);
            if (plan === "needs-base") throw new NeedsMergeBaseError();
            if (plan === "conflict") throw new HeldConflictError();
            const content =
              plan.body.kind === "replace"
                ? linked.page.content
                : plan.body.kind === "merge"
                  ? plan.body.merged
                  : document.content;
            if (leaveLiveCopy) {
              await tx
                .update(schema.documents)
                .set({ liveBodySwitchedAt: null })
                .where(eq(schema.documents.id, document.id));
            }
            const legacy =
              plan.body.kind === "keep"
                ? null
                : await lockLegacyBodyWrites(tx, [document.id], {
                    operation: "GitHub folder sync",
                    content,
                    routed: true,
                  });
            const written = firstRow(
              await tx
                .update(schema.documents)
                .set({
                  ...pageFields(run, file, plan.meta),
                  ...(legacy
                    ? { content, bodyRevision: legacy.bodyRevision(content) }
                    : {}),
                  updatedAt: nextDocumentUpdatedAt(
                    document.updatedAt,
                    Date.parse(run.now),
                  ),
                })
                .where(eq(schema.documents.id, document.id))
                .returning({ bodyRevision: schema.documents.bodyRevision }),
            );
            assert(written, "The sync's transaction holds its page's lock.");
            await recordPageChange(
              tx,
              run,
              document,
              {
                title: plan.meta.title,
                content,
                bodyRevision: written.bodyRevision,
              },
              run.now,
            );
            if (legacy) {
              await bindStoredImages(tx, [
                { documentId: document.id, mediaIds: built.mediaIds },
              ]);
            }
            await syncPageLinks(tx, {
              documentId: document.id,
              before: document.content,
              after: content,
            });
            linked.state.storedHash = storedHashAfter(linked, content);
          } else if (document.sourcePath !== file.repoPath) {
            await tx
              .update(schema.documents)
              .set({
                sourcePath: file.repoPath,
                sourceUpdatedAt: run.now,
                updatedAt: nextDocumentUpdatedAt(
                  document.updatedAt,
                  Date.parse(run.now),
                ),
              })
              .where(eq(schema.documents.id, document.id));
          }
          // The bot wrote the file from the page as it was then, so that
          // version of the page is the one that matches it.
          if (sentBack(run, linked) && linked.sentFile) {
            linked.state.storedHash = linked.sentFile.contentHash;
          }
          if (!linked.state.storedHash) {
            const previous = rowState(linkedRow);
            if (previous?.storedHash) {
              linked.state.storedHash = previous.storedHash;
            }
          }
          return {
            outcome: await saveFileRecord(tx, run, linked),
            created: [],
          };
        }
        // The page is gone for good (purged from Trash): the file gets a
        // new page, and the stale row is replaced below.
        await tx
          .delete(schema.contentDatabaseSourceRows)
          .where(eq(schema.contentDatabaseSourceRows.id, linkedRow.id));
      }
      const created = await insertNewPages(tx, run, [built]);
      return { outcome: "created" as const, created };
    }),
  );
}

const FILE_SAVE_ATTEMPTS = 3;

function pageMovedUnderWrite(error: unknown) {
  return (
    liveCopyWriteLeftPath(error) ||
    liveCopyBaseChanged(error) ||
    (error instanceof LiveCopyError && error.code === "version_conflict") ||
    (error instanceof ActionContractError &&
      error.errorCode === "DOCUMENT_METADATA_SCOPE_CHANGED")
  );
}

function liveCopyWorkerFailed(error: unknown) {
  return (
    error instanceof LiveCopyError &&
    (error.code === "build_failed" || error.code === "derive_failed")
  );
}

async function saveFile(
  run: SyncRun,
  built: BuiltFile,
): Promise<{ outcome: FileOutcome; created: CreatedContentRecord[] }> {
  let row = built.file.row ?? built.file.renamedFrom;
  let leaveLiveCopy = false;
  let base: MergeBase | null = null;
  let baseRead = false;
  let hold = false;
  const columns = structuredClone(run.columns);
  const resetColumns = () => {
    run.columns = structuredClone(columns);
  };
  let retries = 0;
  const retry = () => {
    retries += 1;
    return retries < FILE_SAVE_ATTEMPTS;
  };
  for (;;) {
    resetColumns();
    delete built.state.storedHash;
    const linked = row ? { ...built, row } : null;
    try {
      if (linked && hold) {
        return { outcome: await holdConflict(run, linked), created: [] };
      }
      if (
        linked &&
        !leaveLiveCopy &&
        pageChanged(linked) &&
        (await isLiveBodyWriterPage(linked.row.documentId))
      ) {
        const document = await readLinkedDocument(run.db, linked.row);
        if (document) {
          const plan = planPage(run, linked, document, base);
          if (plan === "needs-base") throw new NeedsMergeBaseError();
          if (plan === "conflict") throw new HeldConflictError();
          if (plan.body.kind !== "keep") {
            const outcome = await saveFileThroughLiveCopy(
              run,
              linked,
              plan,
              document.content,
              base,
              resetColumns,
            );
            return { outcome, created: [] };
          }
        }
      }
      return await saveFileInTransaction(run, built, row, leaveLiveCopy, base);
    } catch (error) {
      if (error instanceof PageReleasedError) {
        row = null;
        hold = false;
        continue;
      }
      if (error instanceof RowMovedError && retry()) {
        row = error.row;
        base = null;
        baseRead = false;
        hold = false;
        continue;
      }
      if (linked && error instanceof NeedsMergeBaseError && !baseRead) {
        baseRead = true;
        base = await readMergeBase(run, linked);
        if (base) continue;
      }
      if (
        linked &&
        (error instanceof NeedsMergeBaseError ||
          error instanceof HeldConflictError ||
          liveCopyRebaseConflict(error))
      ) {
        hold = true;
        continue;
      }
      const moved = pageMovedUnderWrite(error);
      const retryable = moved || liveCopyWorkerFailed(error);
      if (retryable && retry()) continue;
      if (moved || !isLiveCopyRefusal(error)) throw error;
      console.warn(
        `[github-source] page ${row?.documentId} left its live copy, which couldn't take its file:`,
        error.message,
      );
      leaveLiveCopy = true;
    }
  }
}

/** New files a sync writes in one transaction. */
const NEW_FILE_BATCH = 50;

/** A file without a page yet, which a batch can write with others like it. */
function isNewFile(file: PlannedFile) {
  return !file.row && !file.renamedFrom;
}

/**
 * Builds new files' pages, then writes them together in one transaction, so
 * a big folder's first fill doesn't spend most of its time on round trips.
 * Returns an outcome for each file it got to, in order. Once the sync's time
 * is up it starts no more files. When the time runs out reading one, it
 * writes the pages before it and returns that file as `cutShort`; the files
 * after it wait for the next sync. Any other failure while reading also
 * writes the pages before it, then comes back as `failure`.
 */
async function applyNewFiles(
  run: SyncRun,
  files: PlannedFile[],
): Promise<{
  outcomes: FileOutcome[];
  cutShort: PlannedFile | null;
  failure: unknown;
}> {
  const outcomes: FileOutcome[] = [];
  const pages: BuiltFile[] = [];
  let cutShort: PlannedFile | null = null;
  let failure: unknown = null;
  for (const file of files) {
    if (run.signal.aborted) break;
    try {
      const built = await buildFile(run, file);
      outcomes.push("skipped" in built ? built : "created");
      if (!("skipped" in built)) pages.push(built);
    } catch (error) {
      if (error instanceof GitHubSourceDeadlineError) cutShort = file;
      else failure = error;
      break;
    }
  }
  if (pages.length > 0) {
    const created = await withAppendPositions(run, () =>
      run.db.transaction(async (tx: Db) => {
        await lockLinkedCollection(tx, run);
        return insertNewPages(tx, run, pages);
      }),
    );
    await announceContentRecordsCreated(created, "sync");
    for (const page of pages) countSavedImages(page);
  }
  return { outcomes, cutShort, failure };
}

/** Which of these page ids a page already has, in Trash or out of it. */
async function takenDocumentIds(db: Db, ids: string[]) {
  const taken = new Set<string>();
  for (const chunk of chunks(ids, bulkChunkSizeForColumnCount(1))) {
    // guard:allow-unscoped — page ids are unique across every owner, so a
    // new page's id must be free of all of them. Only ids are read.
    const rows = await db
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .where(inArray(schema.documents.id, chunk));
    for (const row of rows as Array<{ id: string }>) taken.add(row.id);
  }
  return taken;
}

/**
 * Settles the ids new files' pages get. A sync settles every new file's
 * before it builds any page, so links between the new pages point at the
 * pages they become. An id a page already has, like one in Trash from an
 * earlier link of the folder, stays that page's: the file's new page gets an
 * id tied to this commit, or, when a relink of the same commit took that
 * too, the next free one after it.
 */
async function settlePageIds(db: Db, run: SyncRun, files: PlannedFile[]) {
  let unsettled = files.map((file) => ({
    file,
    id: run.documentIdByPath.get(file.entry.path)!,
  }));
  for (let attempt = 0; unsettled.length > 0; attempt++) {
    const taken = await takenDocumentIds(
      db,
      unsettled.map(({ id }) => id),
    );
    unsettled = unsettled
      .filter(({ id }) => taken.has(id))
      .map(({ file }) => ({
        file,
        id: opaqueId(
          "content_github_page",
          `${run.sourceId}:${file.repoPath}:${run.commitSha}${attempt > 0 ? `:${attempt}` : ""}`,
        ),
      }));
    for (const { file, id } of unsettled) {
      run.documentIdByPath.set(file.entry.path, id);
    }
  }
}

/**
 * Records that the private images this sync stored for pages belong to
 * them, so each page's readers can load the ones it shows. A row an earlier
 * version of a page left stays: it's inert once the body stops linking it.
 */
async function bindStoredImages(
  tx: Db,
  pages: { documentId: string; mediaIds: string[] }[],
) {
  await inStatements(
    pages.flatMap(({ documentId, mediaIds }) =>
      mediaIds.map((mediaId) => ({ documentId, mediaId })),
    ),
    (rows) =>
      tx
        .insert(schema.privateMediaReferences)
        .values(rows)
        .onConflictDoNothing(),
  );
}

/**
 * Writes rows a few statements at a time rather than one a row, each small
 * enough for SQLite's cap on the values one statement carries.
 */
async function inStatements<T extends object>(
  rows: T[],
  write: (rows: T[]) => Promise<unknown>,
) {
  if (rows.length === 0) return;
  const size = bulkChunkSizeForColumnCount(Object.keys(rows[0]!).length);
  for (const chunk of chunks(rows, size)) await write(chunk);
}

/**
 * Adds new files' pages to the collection, a statement a table rather than
 * a statement a page: the pages and their rows, after the rows already
 * there, the collection's shares, History's first checkpoint, the
 * frontmatter's values, and the records that tie each page to its file. The
 * caller's transaction holds the collection's lock.
 */
async function insertNewPages(
  tx: Db,
  run: SyncRun,
  pages: BuiltFile[],
): Promise<CreatedContentRecord[]> {
  // The sync settled these ids before it built the pages. One is taken by
  // now only when a restore released the file's page from the collection
  // while this sync read the file: that page keeps its id.
  await settlePageIds(
    tx,
    run,
    pages.map(({ file }) => file),
  );
  const documentIds = pages.map(
    ({ file }) => run.documentIdByPath.get(file.entry.path)!,
  );
  const itemIds = documentIds.map((id) => itemIdForDocument(run, id));
  const [maxDocument] = await tx
    .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.ownerEmail, run.database.ownerEmail),
        eq(schema.documents.parentId, run.database.documentId),
      ),
    );
  const [maxItem] = await tx
    .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, run.database.id));
  const documentPosition = createAppendPositionAllocator(maxDocument?.max);
  const itemPosition = createAppendPositionAllocator(maxItem?.max);
  await inStatements(
    pages.map(({ file, page }, index) => ({
      id: documentIds[index]!,
      spaceId: run.database.spaceId ?? run.databaseDocument.spaceId,
      ownerEmail: run.database.ownerEmail,
      orgId: run.database.orgId,
      parentId: run.database.documentId,
      title: page.title,
      content: page.content,
      description: page.description ?? "",
      icon: page.icon,
      position: documentPosition(),
      isFavorite: 0,
      hideFromSearch: run.databaseDocument.hideFromSearch ?? 0,
      visibility: run.databaseDocument.visibility ?? "private",
      sourceMode: "github",
      sourceKind: "file",
      sourceWriteMode: sourceWriteModeOf(run),
      sourcePath: file.repoPath,
      sourceRootPath: run.sourceTable,
      sourceUpdatedAt: run.now,
      createdBy: run.actor,
      updatedBy: run.actor,
      createdAt: run.now,
      updatedAt: run.now,
    })),
    (rows) => tx.insert(schema.documents).values(rows),
  );
  await inStatements(
    documentIds.map((documentId, index) => ({
      id: itemIds[index]!,
      ownerEmail: run.database.ownerEmail,
      orgId: run.database.orgId,
      databaseId: run.database.id,
      documentId,
      position: itemPosition(),
      createdAt: run.now,
      updatedAt: run.now,
    })),
    (rows) => tx.insert(schema.contentDatabaseItems).values(rows),
  );
  const shares = await tx
    .select({
      principalType: schema.documentShares.principalType,
      principalId: schema.documentShares.principalId,
      role: schema.documentShares.role,
    })
    .from(schema.documentShares)
    .where(eq(schema.documentShares.resourceId, run.database.documentId));
  await inStatements(
    documentIds.flatMap((documentId) =>
      shares.map((share) => ({
        id: nanoid(),
        resourceId: documentId,
        principalType: share.principalType,
        principalId: share.principalId,
        role: share.role,
        createdBy: run.actor,
        createdAt: run.now,
      })),
    ),
    (rows) => tx.insert(schema.documentShares).values(rows),
  );
  await ensureDocumentsFilesMembership(
    tx,
    documentIds,
    run.now,
    run.database.ownerEmail,
  );
  await recordCreatedDocumentsHistory({
    db: tx,
    ownerEmail: run.database.ownerEmail,
    documents: pages.map(({ page }, index) => ({
      documentId: documentIds[index]!,
      title: page.title,
      content: page.content,
      cause: {
        groupId: `github:${run.sourceId}:${run.commitSha}:${documentIds[index]}`,
        groupKind: "operation",
        actorKind: "source",
        actorEmail: null,
        origin: "github",
        operation: GITHUB_SYNC_OPERATION,
      },
    })),
    now: run.now,
  });
  await bindStoredImages(
    tx,
    pages.map(({ mediaIds }, index) => {
      const documentId = documentIds[index];
      assert(documentId, "A synced page has no document id.");
      return { documentId, mediaIds };
    }),
  );
  await syncPageLinksMany(
    tx,
    pages.map(({ page }, index) => {
      const documentId = documentIds[index];
      assert(documentId, "A synced page has no document id.");
      return { documentId, before: "", after: page.content };
    }),
  );
  // Every page's values fit the columns before any are written, and each
  // column's new select options are added in one write.
  const options = new Map<GitHubColumn, unknown[]>();
  for (const { values } of pages) await fitColumns(tx, run, values, options);
  for (const [column, values] of options) {
    await ensureOptions(tx, column, values.flat(), run.now);
  }
  await inStatements(
    pages.flatMap(({ values }, index) =>
      newPropertyValues(run, documentIds[index]!, values),
    ),
    (rows) => tx.insert(schema.documentPropertyValues).values(rows),
  );
  const records = pages.map(({ state, values }, index) => ({
    rowId: opaqueId(
      "content_source_row",
      `${run.sourceId}:${documentIds[index]}`,
    ),
    itemId: itemIds[index]!,
    documentId: documentIds[index]!,
    state,
    values,
  }));
  const inserted = new Set<string>();
  await inStatements(
    records.map((record) => ({
      id: record.rowId,
      ownerEmail: run.database.ownerEmail,
      createdAt: run.now,
      ...sourceRowFields(run, record),
    })),
    async (rows) => {
      const written = await tx
        .insert(schema.contentDatabaseSourceRows)
        .values(rows)
        .onConflictDoNothing()
        .returning({ id: schema.contentDatabaseSourceRows.id });
      for (const row of written) inserted.add(row.id);
    },
  );
  // A record an earlier link of the same page left behind is brought up to date.
  for (const record of records) {
    if (!inserted.has(record.rowId)) await upsertSourceRow(tx, run, record);
  }
  const created = records.map((record) => ({
    database: run.database,
    itemId: record.itemId,
    documentId: record.documentId,
  }));
  if (!run.firstImport) {
    run.webhookEvents.queued += await enqueueRowCreatedWebhooks(
      tx,
      created,
      "sync",
    );
  }
  return created;
}

/**
 * Takes the lock disconnect takes, then checks the link is still this run's.
 * A disconnect that lands while this sync reads GitHub has made the pages
 * ordinary again, and relinking the same folder makes the same source id, so
 * the source alone can't tell; the lease can. Updating the link's row, not
 * only reading it, holds it until the write commits, so another sync can't
 * claim the link partway through a write.
 */
async function editedSinceConflict(db: Db, planned: readonly PlannedFile[]) {
  const heldAt = new Map<string, string>();
  for (const file of planned) {
    const conflict = file.row ? rowState(file.row)?.conflict : undefined;
    if (file.row && conflict?.blobSha === file.entry.sha) {
      heldAt.set(file.row.documentId, conflict.at);
    }
  }
  if (heldAt.size === 0) return new Set<string>();
  // guard:allow-unscoped — the ids come from the collection's own source records.
  const documents = await db
    .select({ id: schema.documents.id, updatedAt: schema.documents.updatedAt })
    .from(schema.documents)
    .where(inArray(schema.documents.id, [...heldAt.keys()]));
  // guard:allow-unscoped — the ids come from the collection's own source records.
  const values = await db
    .select({
      id: schema.documentPropertyValues.documentId,
      updatedAt: schema.documentPropertyValues.updatedAt,
    })
    .from(schema.documentPropertyValues)
    .where(
      inArray(schema.documentPropertyValues.documentId, [...heldAt.keys()]),
    );
  return new Set(
    [...documents, ...values]
      .filter((edit) => edit.updatedAt > (heldAt.get(edit.id) ?? ""))
      .map((edit) => edit.id),
  );
}

async function lockLinkedCollection(tx: Db, run: SyncRun) {
  await lockContentDatabaseMutation(tx, run.database.id);
  const [source] = await tx
    .update(schema.contentDatabaseSources)
    .set({ updatedAt: sql`${schema.contentDatabaseSources.updatedAt}` })
    .where(eq(schema.contentDatabaseSources.id, run.sourceId))
    .returning({ metadataJson: schema.contentDatabaseSources.metadataJson });
  if (!source) {
    throw new ActionContractError(
      "This collection isn't linked to a GitHub folder.",
      { errorCode: "SOURCE_NOT_FOUND", statusCode: 404 },
    );
  }
  const state = readGitHubSourceState(parseJsonObject(source.metadataJson));
  if (state?.claim?.id !== run.claimId) {
    throw new ActionContractError(
      "This sync stopped because the folder was linked again or another sync took over, which brings the collection up to date.",
      { errorCode: "SYNC_SUPERSEDED", statusCode: 409 },
    );
  }
}

/**
 * Whether a page's record is still there once the sync holds the lock. A
 * restore that releases the page from the collection deletes it, and the
 * page is then no longer the sync's to write.
 */
async function recordStillLinked(tx: Db, row: SourceRow) {
  const [record] = await tx
    .select({ id: schema.contentDatabaseSourceRows.id })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.id, row.id),
        eq(schema.contentDatabaseSourceRows.documentId, row.documentId),
      ),
    );
  return Boolean(record);
}

/**
 * Moves the page of a file that left the folder to Trash. Returns false when
 * there was nothing to move: a restore released the page first, or it was
 * already in Trash.
 */
async function trashRow(run: SyncRun, row: SourceRow): Promise<boolean> {
  return run.db.transaction(async (tx: Db) => {
    const { ownerEmail } = run.database;
    // The page's other collections may sort before this one, so the whole
    // group is locked in order before the link check takes this collection.
    const locks = await lockLifecycleGroup(tx, {
      operation: "trash",
      roots: [{ id: row.documentId, ownerEmail }],
      alsoLockDatabaseIds: [run.database.id],
    });
    await lockLinkedCollection(tx, run);
    if (!(await recordStillLinked(tx, row))) return false;
    const [document] = await tx
      .select({ trashedAt: schema.documents.trashedAt })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, row.documentId),
          eq(schema.documents.ownerEmail, ownerEmail),
        ),
      );
    let moved = false;
    if (document && !document.trashedAt) {
      await trashDocumentSubtree(
        tx,
        row.documentId,
        ownerEmail,
        run.now,
        locks,
        "github",
      );
      moved = true;
    }
    await tx
      .delete(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.id, row.id));
    return moved;
  });
}

/**
 * Pairs files that left the folder with files that arrived, so a renamed
 * file keeps its page, comments and History. Git's own rename detection
 * comes first, then identical contents.
 */
async function matchRenames(
  run: SyncRun,
  added: PlannedFile[],
  gone: Map<string, SourceRow>,
) {
  if (added.length === 0 || gone.size === 0) return;
  const claim = (file: PlannedFile, row: SourceRow, from: string) => {
    file.renamedFrom = row;
    gone.delete(from);
  };
  const addedByPath = new Map(added.map((file) => [file.repoPath, file]));
  if (run.state.syncedCommitSha) {
    const renames = await asLinker(run.state, run.database.orgId, () =>
      readGitHubRenames({
        owner: run.state.owner,
        repo: run.state.repo,
        connectionId: run.state.connectionId,
        base: run.state.syncedCommitSha!,
        head: run.commitSha,
        signal: run.signal,
      }),
    );
    for (const rename of renames ?? []) {
      const file = addedByPath.get(rename.to);
      const row = gone.get(rename.from);
      if (file && row && !file.renamedFrom) claim(file, row, rename.from);
    }
  }
  // Files that left, by contents, read once: a folder of 2,000 moved files
  // would otherwise read every stored row for every arriving file.
  const goneByBlob = new Map<string, string[]>();
  for (const [path, row] of gone) {
    const blobSha = rowState(row)?.blobSha;
    if (!blobSha) continue;
    const paths = goneByBlob.get(blobSha);
    if (paths) paths.push(path);
    else goneByBlob.set(blobSha, [path]);
  }
  for (const file of added) {
    if (file.renamedFrom) continue;
    const paths = goneByBlob.get(file.entry.sha);
    const from = paths?.shift();
    const row = from ? gone.get(from) : undefined;
    if (from && row) claim(file, row, from);
  }
}

export interface SyncGitHubSourceOptions {
  sourceId: string;
  /**
   * Stop starting new files after this long, and end any GitHub request
   * still waiting then; the next sync resumes.
   */
  budgetMs: number;
  /** Compare against GitHub even when the branch's ETag says nothing moved. */
  force?: boolean;
  /** Rethrow a missing GitHub connection so an interactive caller can offer to connect. */
  throwConnectionErrors?: boolean;
  /**
   * Rethrow a failure the sync can't name, like a database error, once it's
   * on the link, for a caller that reports failures as errors.
   */
  throwUnexpectedErrors?: boolean;
  /** Ends the sync early, as its time budget would, such as when the server stops. */
  signal?: AbortSignal;
  trigger?: ContentSourceSyncTrigger;
}

/**
 * Logs a failed hand-back of the sync's lease, such as a database error or a
 * link disconnected mid-sync. A lease left behind runs out on its own after
 * two minutes, and the next sync takes over.
 */
function warnLeaseNotReleased(error: unknown) {
  console.warn(
    "[github-source] couldn't release the sync's lease:",
    error instanceof Error ? error.message : String(error),
  );
}

/**
 * Brings a linked collection up to its branch's latest commit. Each call does
 * as many files as its time budget allows and records how far it got; rows
 * remember the blob each was built from, so the next call skips them.
 */
export async function syncGitHubSource(
  options: SyncGitHubSourceOptions,
): Promise<GitHubSyncResult> {
  const startedAt = Date.now();
  const deadline = startedAt + options.budgetMs;
  const now = new Date(startedAt).toISOString();
  const loaded = await readSource(options.sourceId);
  if (!loaded) {
    throw new ActionContractError(
      "This collection isn't linked to a GitHub folder.",
      {
        errorCode: "SOURCE_NOT_FOUND",
        statusCode: 404,
      },
    );
  }
  const claim = await claimSync(options.sourceId, now);
  if (!claim) return emptyResult("busy", loaded.state.pendingCommitSha);
  const { claimId } = claim;

  const { database, source } = loaded;
  let state = loaded.state;
  const firstImport = !claim.state.syncedCommitSha;
  const webhookEvents = { queued: 0 };
  let endState: "synced" | "partial" | "error" = "error";
  const release = (
    change: (state: GitHubSourceState) => GitHubSourceState,
    columns: Parameters<typeof updateState>[3],
  ) =>
    updateState(
      options.sourceId,
      new Date().toISOString(),
      (current) =>
        current.claim?.id === claimId
          ? { ...change(current), claim: null }
          : null,
      columns,
    );

  const budget = new AbortController();
  const budgetTimer = setTimeout(
    () => budget.abort(),
    Math.max(0, deadline - Date.now()),
  );
  // Counts what this run writes. A run that fails partway still reports the
  // rows it changed first, so readers hear about them.
  const result = emptyResult("synced", null);
  // Files this run read and had to skip. A run that fails partway keeps
  // them too, so the next one doesn't read them again.
  let readSkipsSoFar: GitHubReadSkip[] | null = null;
  // The images this run's planned files wait on, once it has planned them,
  // whether storage failed to save some, and whether storage is set up. A run
  // that fails partway records them, so the next sync goes back for the ones
  // still missing, stops counting the ones it stored, and the status line
  // still says why.
  let imagesSoFar:
    | (() => { waiting: number; failed: boolean; ready: boolean })
    | null = null;
  // Whether this run found storage set up for the images it found waiting,
  // or null when it hasn't looked.
  let storageFound: boolean | null = null;
  const imagesNow = (current: GitHubSourceState) =>
    imagesSoFar?.() ?? {
      waiting: current.imagesWaiting,
      // Storage this run found missing didn't fail to save them.
      failed: current.imagesFailed && storageFound !== false,
      ready: storageFound ?? current.storageReady,
    };
  const failed = (problem: GitHubSourceState["problem"]): GitHubSyncResult => ({
    ...emptyResult("error", state.pendingCommitSha, problem),
    created: result.created,
    updated: result.updated,
    renamed: result.renamed,
    conflicted: result.conflicted,
    trashed: result.trashed,
    imagesWaiting: imagesNow(state).waiting,
  });
  const endBudget = () => budget.abort();
  if (options.signal?.aborted) endBudget();
  options.signal?.addEventListener("abort", endBudget, { once: true });
  const outOfTime = () => Date.now() >= deadline || budget.signal.aborted;
  const storedMediaIds = new Set<string>();
  try {
    // Pages left without images get rebuilt once storage is set up, even
    // when the branch hasn't moved.
    storageFound =
      state.imagesWaiting > 0
        ? await asLinker(state, database.orgId, () =>
            isPrivateBlobConfiguredForRequest(),
          )
        : null;
    const retryImages = storageFound === true;
    const canSkip =
      !options.force &&
      !retryImages &&
      !!state.syncedCommitSha &&
      !state.pendingCommitSha &&
      !(
        state.mode === GITHUB_REVIEW_WRITE_MODE &&
        (await fileTakePending(options.sourceId))
      );
    const head = await asLinker(state, database.orgId, () =>
      readGitHubBranchHead(
        {
          owner: state.owner,
          repo: state.repo,
          branch: state.branch,
          connectionId: state.connectionId,
          signal: budget.signal,
        },
        canSkip ? state.headEtag : null,
      ),
    );
    if (
      head.status === "not-modified" ||
      (canSkip && head.sha === state.syncedCommitSha)
    ) {
      await release(
        (current) => ({
          ...current,
          checkedAt: now,
          headEtag: head.status === "ok" ? head.etag : current.headEtag,
          problem: storageProblem(current.imagesWaiting, now),
          // Images wait here only when storage isn't set up.
          imagesFailed: false,
          storageReady: false,
        }),
        () => ({
          syncState: "linked",
          freshness: "fresh",
          lastRefreshedAt: now,
          lastError: null,
        }),
      );
      return {
        ...emptyResult(
          "unchanged",
          state.syncedCommitSha,
          storageProblem(state.imagesWaiting, now),
        ),
        imagesWaiting: state.imagesWaiting,
      };
    }

    const db = getDb();
    const [databaseDocument] = await db
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, database.documentId));
    if (!databaseDocument) {
      throw new ActionContractError("Collection page not found.", {
        errorCode: "DATABASE_NOT_FOUND",
        statusCode: 404,
      });
    }
    const files = classifyFolder(
      await asLinker(state, database.orgId, () =>
        readGitHubFolderTree({
          owner: state.owner,
          repo: state.repo,
          connectionId: state.connectionId,
          commitSha: head.sha,
          path: state.path,
          signal: budget.signal,
        }),
      ),
    );
    if (files.markdown.length > GITHUB_SOURCE_MAX_FILES) {
      throw tooManyFiles(files.markdown.length);
    }
    const storedRows = (await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(
        eq(schema.contentDatabaseSourceRows.sourceId, options.sourceId),
      )) as SourceRow[];
    const rowByPath = new Map<string, SourceRow>();
    const assetUrls = new Map<string, string>();
    for (const row of storedRows) {
      const rowValues = rowState(row);
      if (!rowValues) continue;
      rowByPath.set(rowValues.path, row);
      for (const [path, asset] of Object.entries(rowValues.assets)) {
        // Syncs before images went private stored them at public URLs; a
        // page rebuilt now gets a private copy instead of reusing one.
        const mimeType = importImageMediaType(path);
        if (mimeType && privateMediaIdFromSrc(asset.url)) {
          assetUrls.set(fileImageKey(asset.sha, mimeType), asset.url);
        }
      }
    }
    const { columns, removed } = await loadColumns(db, options.sourceId);
    const run: SyncRun = {
      db,
      database,
      databaseDocument,
      sourceId: options.sourceId,
      sourceTable: source.sourceTable,
      state,
      commitSha: head.sha,
      files,
      columns,
      removedKeys: removed,
      documentIdByPath: new Map(),
      previousDocumentIdByPath: new Map(),
      assetUrls,
      failedAssetShas: new Set(),
      rejectedAssets: new Set(),
      storedMediaIds,
      storageMissing: false,
      storageFailed: false,
      uploadFailuresInARow: 0,
      now,
      actor: state.linkedBy,
      signal: budget.signal,
      claimId,
      firstImport,
      webhookEvents,
    };

    for (const [path, row] of rowByPath) {
      run.previousDocumentIdByPath.set(
        folderRelative(run, path),
        row.documentId,
      );
    }
    const planned: PlannedFile[] = [];
    const seen = new Set<string>();
    for (const entry of files.markdown) {
      const repoPath = githubRepoPath(state.path, entry.path);
      seen.add(repoPath);
      const row = rowByPath.get(repoPath) ?? null;
      planned.push({ entry, repoPath, row, renamedFrom: null });
    }
    // A file still in the folder but skipped now, such as one grown past the
    // size limit, keeps its page as last synced; only a file that left is gone.
    for (const skip of files.skipped) {
      seen.add(githubRepoPath(state.path, skip.path));
    }
    const gone = new Map([...rowByPath].filter(([path]) => !seen.has(path)));
    const added = planned.filter((file) => !file.row);
    await matchRenames(run, added, gone);

    // Frontmatter ids follow a file across a rename Git didn't pair up.
    const goneById = new Map<string, [string, SourceRow]>();
    for (const [path, row] of gone) {
      const id = rowState(row)?.frontmatterId;
      if (id) goneById.set(id, [path, row]);
    }

    for (const file of planned) {
      const relative = folderRelative(run, file.repoPath);
      const linked = file.row ?? file.renamedFrom;
      run.documentIdByPath.set(
        relative,
        linked?.documentId ?? documentIdForNewFile(run, file.repoPath),
      );
    }
    for (const [path, row] of gone) {
      run.documentIdByPath.set(folderRelative(run, path), row.documentId);
    }
    await settlePageIds(db, run, planned.filter(isNewFile));

    // A file skipped once it was read is skipped again while its blob is the
    // same, so it isn't read again. It has no row to record that on.
    const readSkipsByPath = new Map(
      state.readSkips.map((skip) => [skip.path, skip] as const),
    );
    const stillSkipped: GitHubReadSkip[] = [];
    const editedSinceHeld = await editedSinceConflict(db, planned);
    const work = planned.filter((file) => {
      const skip = readSkipsByPath.get(file.entry.path);
      if (skip?.blobSha === file.entry.sha) {
        stillSkipped.push(skip);
        file.skipped = true;
        return false;
      }
      const previous = file.row ? rowState(file.row) : null;
      const held =
        previous?.conflict?.blobSha === file.entry.sha &&
        !editedSinceHeld.has(file.row?.documentId ?? "");
      return (
        !previous ||
        previous.takeFile === true ||
        (previous.blobSha !== file.entry.sha && !held) ||
        (previous.conflict !== undefined &&
          previous.blobSha === file.entry.sha) ||
        (retryImages && (previous.imagesWaiting ?? 0) > 0) ||
        leftOutImageChanged(run, previous)
      );
    });
    // Files a run's time ran out on go after the rest, least recently cut
    // short first, so a slow file can't hold back the files after it or
    // another slow one.
    const cutShort = new Map(
      state.cutShort.map((path, index) => [path, index + 1]),
    );
    // A renamed file keeps the place its old path had.
    const cutShortRank = new Map(
      work.map((file) => {
        const from = file.renamedFrom ? rowState(file.renamedFrom)?.path : null;
        const rank =
          cutShort.get(file.repoPath) ?? (from ? cutShort.get(from) : 0) ?? 0;
        return [file, rank];
      }),
    );
    // Pages whose images failed to upload go after those too, oldest failure
    // first, so an image storage always rejects can't stop the rest.
    const failedAt = new Map(
      work.map((file) => [
        file,
        (() => {
          const linked = file.row ?? file.renamedFrom;
          return linked ? rowState(linked)?.imagesFailedAt : undefined;
        })() ?? "",
      ]),
    );
    const imagesFailedTier = (file: PlannedFile) =>
      failedAt.get(file) ? 1 : 0;
    const inLine = (a: PlannedFile, b: PlannedFile) =>
      imagesFailedTier(a) - imagesFailedTier(b) ||
      cutShortRank.get(a)! - cutShortRank.get(b)! ||
      failedAt.get(a)!.localeCompare(failedAt.get(b)!);
    work.sort(inLine);
    result.commitSha = head.sha;
    result.unchanged = planned.length - work.length - stillSkipped.length;
    const readSkips: GitHubReadSkip[] = [...stillSkipped];
    readSkipsSoFar = readSkips;
    // Images that failed to upload say so until they're stored, even when the
    // time ran out before a run got back to them.
    const imagesOfRun = () => {
      const images = waitingImages(planned);
      // Storage that went missing during the run isn't set up any more,
      // whatever failed before it went.
      const storageFailed =
        !run.storageMissing &&
        (run.storageFailed || (retryImages && images.failed));
      return {
        waiting: images.waiting,
        failed: images.waiting > 0 && storageFailed,
        ready: !run.storageMissing && (retryImages || run.storageFailed),
      };
    };
    imagesSoFar = imagesOfRun;
    let done = 0;
    let cutShortPath: string | null = null;
    const record = (file: PlannedFile, outcome: FileOutcome) => {
      if (typeof outcome === "string") result[outcome] += 1;
      else {
        file.skipped = true;
        readSkips.push({
          path: file.entry.path,
          reason: outcome.skipped,
          blobSha: file.entry.sha,
        });
      }
      done += 1;
    };
    for (let index = 0; index < work.length; ) {
      if (outOfTime()) break;
      const file = work[index]!;
      // New files go in batches, unless a file that left the folder may
      // claim one by its frontmatter id, which only reading it shows.
      if (isNewFile(file) && goneById.size === 0) {
        // The next texts are read only once those in hand are written, so a
        // read the deadline ends costs no page that was ready to write.
        if (unread(file)) {
          try {
            await readTextsAhead(run, work, index);
          } catch (error) {
            // A read the deadline cut short leaves its files for the next
            // sync, which takes the first after the rest.
            if (error instanceof GitHubSourceDeadlineError) {
              cutShortPath = file.repoPath;
              break;
            }
            throw error;
          }
        }
        // The new files from here that a read has tried, or this one alone
        // when it was too big to read with others.
        let end = index + 1;
        while (
          end < work.length &&
          end - index < NEW_FILE_BATCH &&
          isNewFile(work[end]!) &&
          !unread(work[end]!)
        ) {
          end++;
        }
        const batch = work.slice(index, end);
        const written = await applyNewFiles(run, batch);
        written.outcomes.forEach((outcome, offset) =>
          record(batch[offset]!, outcome),
        );
        index += written.outcomes.length;
        if (written.failure) throw written.failure;
        if (written.cutShort) {
          cutShortPath = written.cutShort.repoPath;
          break;
        }
        continue;
      }
      index += 1;
      if (waitsForStorage(run, file)) {
        record(file, "unchanged");
        continue;
      }
      let outcome: Awaited<ReturnType<typeof applyFile>>;
      try {
        if (file.text === undefined && !file.batched) {
          await readTextsAhead(run, work, index - 1);
        }
        if (!file.row && !file.renamedFrom && goneById.size > 0) {
          // Only a read shows the id, so the claim waits until the file is read.
          const text = await readFileText(run, file);
          const draft = text
            ? parseMarkdownImport({
                sourcePath: file.entry.path,
                text,
                tablePadding: newTablePaddingBudget(),
              })
            : null;
          const id = draft ? frontmatterId(frontmatterValues(draft)) : null;
          const match = id ? goneById.get(id) : undefined;
          if (match && gone.has(match[0])) {
            file.renamedFrom = match[1];
            gone.delete(match[0]);
            goneById.delete(id!);
            run.documentIdByPath.set(
              folderRelative(run, file.repoPath),
              match[1].documentId,
            );
            // It takes its old page's place in line, so one the time ran out
            // on, or whose images failed to upload, still goes after the
            // files still to come.
            cutShortRank.set(
              file,
              cutShort.get(file.repoPath) ?? cutShort.get(match[0]) ?? 0,
            );
            failedAt.set(file, rowState(match[1])?.imagesFailedAt ?? "");
            // The loop has already moved index past this file.
            const at = index - 1;
            let to = index;
            while (to < work.length && inLine(work[to]!, file) < 0) to += 1;
            if (to > index) {
              work.splice(to, 0, file);
              work.splice(at, 1);
              index = at;
              continue;
            }
          }
        }
        outcome = await applyFile(run, file);
      } catch (error) {
        // A read the deadline cut short leaves this file for the next sync,
        // which takes it after the rest.
        if (error instanceof GitHubSourceDeadlineError) {
          cutShortPath = file.repoPath;
          break;
        }
        throw error;
      }
      record(file, outcome);
    }
    const remainingFiles = work.length - done;
    if (remainingFiles === 0) {
      for (const [, row] of gone) {
        if (outOfTime()) break;
        const moved = await trashRow(run, row);
        gone.delete(rowState(row)?.path ?? "");
        if (moved) result.trashed += 1;
      }
    }
    result.remaining = remainingFiles + gone.size;
    // Pages this run didn't get to still wait on what their last sync left
    // out. Storage that just worked isn't missing, even if the time budget
    // left some pages for the next sync to fill in.
    const images = imagesOfRun();
    result.imagesWaiting = images.waiting;
    result.problem =
      images.ready && !images.failed
        ? null
        : storageProblem(result.imagesWaiting, now, images.failed);
    const complete = result.remaining === 0;
    result.state = complete ? "synced" : "partial";
    // A run that got through some files isn't a finished check, so the
    // background sync carries the push on; a read does only once no run has
    // moved it for two minutes. One that got nowhere waits its turn, as a
    // failed check does.
    const countsAsCheck = complete || (done === 0 && result.trashed === 0);
    const skippedFiles = [...files.skipped, ...readSkips];
    const skipped = rememberedSkips(skippedFiles);
    await release(
      (current) => {
        // A run that carries on a push sees only the files left, so it keeps
        // the total the push started with and counts what's left against it.
        // The count never goes back.
        const before =
          current.pendingCommitSha === head.sha ? current.progress : null;
        const total = before?.total ?? work.length + result.trashed + gone.size;
        const progress = {
          done: Math.min(
            total,
            Math.max(before?.done ?? 0, total - result.remaining),
          ),
          total,
        };
        return {
          ...current,
          checkedAt: now,
          problem: result.problem,
          files: files.markdown.length,
          skipped,
          skippedCount: skippedFiles.length,
          readSkips,
          imagesWaiting: result.imagesWaiting,
          imagesFailed: images.failed,
          storageReady: images.ready,
          ...(complete
            ? {
                syncedCommitSha: head.sha,
                syncedAt: new Date().toISOString(),
                headEtag: head.etag,
                pendingCommitSha: null,
                progress: null,
                cutShort: [],
              }
            : {
                pendingCommitSha: head.sha,
                cutShort: cutShortPath
                  ? [
                      ...current.cutShort.filter(
                        (path) => path !== cutShortPath,
                      ),
                      cutShortPath,
                    ]
                  : current.cutShort,
                progress,
              }),
        };
      },
      () => ({
        syncState: complete ? "linked" : "refreshing",
        freshness: complete ? "fresh" : "stale",
        ...(countsAsCheck ? { lastRefreshedAt: now } : {}),
        ...(complete ? { lastSourceUpdatedAt: now } : {}),
        lastError: null,
      }),
    );
    endState = result.state;
    return result;
  } catch (error) {
    if (error instanceof GitHubSourceDeadlineError) {
      // Only this run failed: a sync with more time, like the background one,
      // may well finish, so the link shows no problem and waits its turn. It
      // can't say the rows match the branch, though, until a check gets through.
      await release(
        (current) => {
          const images = imagesNow(current);
          return {
            ...current,
            imagesWaiting: images.waiting,
            imagesFailed: images.failed,
            storageReady: images.ready,
          };
        },
        (next) => ({
          syncState: next.pendingCommitSha
            ? "refreshing"
            : next.problem
              ? "error"
              : "linked",
          freshness: "stale",
          lastRefreshedAt: now,
        }),
      ).catch(warnLeaseNotReleased);
      return failed({
        code: "unavailable",
        message:
          "GitHub didn't answer in time. The background sync tries again.",
        at: now,
      });
    }
    // A contract error, like the link going away mid-sync, is the caller's to
    // see. Anything else the sync can't name is still a failed check: the
    // status line shows it and the next sync tries again.
    const named = problemFrom(error, now);
    const problem =
      named ??
      (error instanceof ActionContractError ? null : unexpectedProblem(now));
    if (!named && problem) {
      console.warn(
        "[github-source] sync failed:",
        error instanceof Error ? error.message : String(error),
      );
    }
    await release(
      (current) => {
        // The problem says why the sync failed, and imagesFailed and
        // storageReady still say why its pictures are missing.
        const images = imagesNow(current);
        return {
          ...current,
          imagesWaiting: images.waiting,
          imagesFailed: images.failed,
          storageReady: images.ready,
          checkedAt: now,
          problem,
          ...(readSkipsSoFar ? { readSkips: readSkipsSoFar } : {}),
        };
      },
      () => ({
        syncState: "error",
        freshness: "stale",
        lastRefreshedAt: now,
        lastError: problem?.message ?? "GitHub sync failed.",
      }),
    ).catch(warnLeaseNotReleased);
    if (!problem) throw error;
    if (problem.code === "connection" && options.throwConnectionErrors) {
      throw error;
    }
    if (!named && options.throwUnexpectedErrors) throw error;
    return failed(problem);
  } finally {
    clearTimeout(budgetTimer);
    options.signal?.removeEventListener("abort", endBudget);
    await deleteUnboundImages(state, database.orgId, storedMediaIds);
    await enqueueSourceSyncedWebhooks(getDb(), {
      database,
      source: {
        id: source.id,
        type: source.sourceType,
        name: source.sourceName,
      },
      trigger: options.trigger ?? "background",
      state: endState,
      firstImport,
      created: result.created,
      updated: result.updated,
      renamed: result.renamed,
      trashed: result.trashed,
      remaining: endState === "error" ? null : result.remaining,
    })
      .then((queued) => {
        webhookEvents.queued += queued;
      })
      .catch((error: unknown) => {
        console.warn(
          "[github-source] couldn't queue the sync's source.synced webhooks:",
          error instanceof Error ? error.message : String(error),
        );
      });
    sendQueuedContentWebhooks(webhookEvents.queued);
  }
}

/**
 * Deletes the images a run stored that no page it wrote took, such as those
 * of a page whose write failed or that turned out too long, so retries don't
 * pile up copies nobody can open. A later sync stores them again. A page's
 * images bind in the write that saves the page, so once the run is over, an
 * image without a binding was never shown by a saved page.
 */
async function deleteUnboundImages(
  state: GitHubSourceState,
  orgId: string | null,
  mediaIds: Set<string>,
) {
  if (mediaIds.size === 0) return;
  const warn = (what: string, error: unknown) =>
    console.warn(
      `[github-source] couldn't ${what}:`,
      error instanceof Error ? error.message : String(error),
    );
  const bound = new Set<string>();
  try {
    for (const ids of chunks([...mediaIds], 500)) {
      const rows = await getDb()
        .selectDistinct({ mediaId: schema.privateMediaReferences.mediaId })
        .from(schema.privateMediaReferences)
        .where(inArray(schema.privateMediaReferences.mediaId, ids));
      for (const row of rows) bound.add(row.mediaId);
    }
  } catch (error) {
    warn("check which stored images a page took", error);
    return;
  }
  // One delete storage refuses doesn't keep the rest.
  for (const id of mediaIds) {
    if (bound.has(id)) continue;
    try {
      await asLinker(state, orgId, () => deletePrivateMedia(id));
    } catch (error) {
      warn(`delete image ${id}, which no page took`, error);
    }
  }
}

/**
 * Creates the link: the source row, a read-only Title mapping, and the
 * columns the preview found. Rows arrive with the first sync.
 */
export async function createGitHubSourceLink(args: {
  database: DatabaseRow;
  resolved: ResolvedGitHubFolder;
  preview: GitHubFolderPreview;
  connectionId: string | null;
  userEmail: string;
  mode: GitHubSourceMode;
  /** Throws if the collection can no longer be linked; runs under its lock. */
  assertLinkable: (tx: Db) => Promise<void>;
}): Promise<string> {
  const { database, resolved, preview } = args;
  const sourceTable = githubSourceTable(resolved.location);
  const sourceId = githubSourceId(database.id, sourceTable);
  const now = new Date().toISOString();
  const state: GitHubSourceState = {
    ...resolved.location,
    connectionId: args.connectionId,
    linkedBy: args.userEmail,
    linkedOrgId: getRequestOrgId() ?? null,
    linkedAt: now,
    mode: args.mode,
    headEtag: null,
    syncedCommitSha: null,
    syncedAt: null,
    checkedAt: null,
    pendingCommitSha: resolved.commitSha,
    imagesWaiting: 0,
    imagesFailed: false,
    storageReady: false,
    progress: { done: 0, total: preview.markdownFiles },
    cutShort: [],
    files: preview.markdownFiles,
    skipped: rememberedSkips(preview.skipped),
    skippedCount: preview.skipped.length,
    readSkips: [],
    problem: null,
    claim: null,
  };
  const db = getDb();
  await db.transaction(async (tx: Db) => {
    await lockContentDatabaseMutation(tx, database.id);
    await args.assertLinkable(tx);
    await tx.insert(schema.contentDatabaseSources).values({
      id: sourceId,
      ownerEmail: database.ownerEmail,
      orgId: database.orgId,
      databaseId: database.id,
      sourceType: GITHUB_SOURCE_TYPE,
      sourceName: preview.label,
      sourceTable,
      syncState: "refreshing",
      freshness: "unknown",
      capabilitiesJson: JSON.stringify(githubSourceCapabilities()),
      metadataJson: JSON.stringify(githubSourceMetadataRecord(state)),
      lastError: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(schema.contentDatabaseSourceFields).values({
      id: githubFieldRowId(sourceId, "title"),
      ownerEmail: database.ownerEmail,
      sourceId,
      propertyId: null,
      localFieldKey: "title",
      sourceFieldKey: "title",
      sourceFieldLabel: "Title",
      sourceFieldType: "string",
      mappingType: "title",
      ...githubFieldWriteAccess(args.mode),
      provenance: "github frontmatter title, first heading, or file name",
      freshness: "fresh",
      lastSyncedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    for (const field of preview.fields) {
      await linkColumn(tx, {
        database,
        sourceId,
        key: field.key,
        type: field.type,
        now,
        mode: args.mode,
      });
    }
  });
  return sourceId;
}

/** One line on what a sync did, for refresh results and agents. */
const SKIP_REASON_TEXT: Record<GitHubSourceSkipReason, string> = {
  mdx: "MDX isn't supported",
  "too-large": "too large to import",
  "not-text": "not UTF-8 text",
};

/** Most columns and skipped files a preview summary names one by one. */
const PREVIEW_SUMMARY_LIST = 12;

function listWithMore(items: string[]) {
  const shown = items.slice(0, PREVIEW_SUMMARY_LIST).join(", ");
  return items.length > PREVIEW_SUMMARY_LIST
    ? `${shown}, and ${items.length - PREVIEW_SUMMARY_LIST} more`
    : shown;
}

/**
 * The preview in one paragraph. MCP clients read a mutating tool's summary
 * rather than its fields, so it names the columns and the skipped files.
 */
export function githubPreviewSummary(preview: GitHubFolderPreview) {
  const columns = preview.fields.length
    ? ` Its frontmatter becomes ${preview.fields.length} columns: ${listWithMore(
        preview.fields.map(
          (field) => `${field.key} (${field.type.replace("_", " ")})`,
        ),
      )}.`
    : " It has no frontmatter columns.";
  // Columns come from the first files only; later ones can differ.
  const sampled =
    preview.sampledFiles < preview.markdownFiles
      ? ` That frontmatter is read from ${preview.sampledFiles} of its ${preview.markdownFiles} files, so the others can add columns or change their types.`
      : "";
  const skipped = preview.skipped.length
    ? ` ${preview.skipped.length} skipped: ${listWithMore(
        preview.skipped.map(
          (skip) => `${skip.path} (${SKIP_REASON_TEXT[skip.reason]})`,
        ),
      )}.`
    : "";
  const images =
    preview.images > 0 && !preview.storageReady
      ? ` Its ${preview.images === 1 ? "image won't" : `${preview.images} images won't`} show until file storage is set up in Settings → File uploads.`
      : "";
  return `${preview.label} at ${preview.commitSha.slice(0, 7)} has ${preview.markdownFiles} Markdown ${preview.markdownFiles === 1 ? "file" : "files"}.${columns}${sampled}${skipped}${images}`;
}

export function githubSyncSummary(label: string, result: GitHubSyncResult) {
  const commit = result.commitSha?.slice(0, 7) ?? "unknown";
  if (result.state === "error") {
    return `${label} couldn't sync: ${result.problem?.message ?? "GitHub sync failed."}`;
  }
  if (result.state === "busy") {
    return `${label} is already syncing; its rows update when that sync finishes.`;
  }
  const waiting =
    result.problem?.code === "storage_unavailable" ||
    result.problem?.code === "storage_failed"
      ? ` ${result.problem.message}`
      : "";
  if (result.state === "unchanged") {
    return `${label} is up to date with GitHub at ${commit}.${waiting}`;
  }
  const changes = [
    result.created && `${result.created} added`,
    result.updated && `${result.updated} updated`,
    result.renamed && `${result.renamed} renamed`,
    result.conflicted &&
      `${result.conflicted} kept as people edited them, since the push changed the same parts`,
    result.trashed && `${result.trashed} moved to Trash`,
  ].filter(Boolean);
  const done = changes.length ? changes.join(", ") : "no row changes";
  return result.state === "partial"
    ? `${label} is partway to ${commit}: ${done}; ${result.remaining} files left. Sync again to continue.${waiting}`
    : `${label} synced to ${commit}: ${done}.${waiting}`;
}

export async function takeGitHubFileVersion(documentId: string) {
  return getDb().transaction(async (tx: Db) => {
    // guard:allow-unscoped — the caller checked editor access to this page first.
    const linked = async () =>
      firstRow(
        await tx
          .select({
            row: schema.contentDatabaseSourceRows,
            databaseId: schema.contentDatabaseSources.databaseId,
            databaseDocumentId: schema.contentDatabases.documentId,
          })
          .from(schema.contentDatabaseSourceRows)
          .innerJoin(
            schema.contentDatabaseSources,
            eq(
              schema.contentDatabaseSources.id,
              schema.contentDatabaseSourceRows.sourceId,
            ),
          )
          .innerJoin(
            schema.contentDatabases,
            eq(
              schema.contentDatabases.id,
              schema.contentDatabaseSources.databaseId,
            ),
          )
          .where(
            and(
              eq(schema.contentDatabaseSourceRows.documentId, documentId),
              eq(schema.contentDatabaseSources.sourceType, GITHUB_SOURCE_TYPE),
            ),
          ),
      );
    const found = await linked();
    if (!found) return { status: "not-linked" as const };
    await lockContentDatabaseMutation(tx, found.databaseId);
    const locked = await linked();
    const state = locked ? rowState(locked.row) : null;
    if (!locked || !state) return { status: "not-linked" as const };
    if (!state.conflict && !state.takeFile) {
      return { status: "no-conflict" as const };
    }
    const now = new Date().toISOString();
    const next: RowState = {
      ...state,
      takeFile: true,
      takeFileAt: state.takeFileAt ?? now,
    };
    delete next.conflict;
    await tx
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          ...rowValues(locked.row),
          [ROW_STATE_KEY]: next,
        }),
        updatedAt: now,
      })
      .where(eq(schema.contentDatabaseSourceRows.id, locked.row.id));
    return {
      status: "taken" as const,
      sourceId: locked.row.sourceId,
      databaseDocumentId: locked.databaseDocumentId,
    };
  });
}

/** The GitHub link on a collection, if it has one. */
export async function readLinkedGitHubSource(databaseId: string) {
  const [source] = await getDb()
    .select({
      id: schema.contentDatabaseSources.id,
      sourceName: schema.contentDatabaseSources.sourceName,
    })
    .from(schema.contentDatabaseSources)
    .where(
      and(
        eq(schema.contentDatabaseSources.databaseId, databaseId),
        eq(schema.contentDatabaseSources.sourceType, GITHUB_SOURCE_TYPE),
      ),
    )
    .limit(1);
  return source ?? null;
}

async function fileTakePending(sourceId: string) {
  const rows = await getDb()
    .select({ id: schema.contentDatabaseSourceRows.id })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, sourceId),
        sql`${schema.contentDatabaseSourceRows.sourceValuesJson} LIKE ${'%"takeFile":true%'}`,
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function readGitHubRowStatus(documentId: string) {
  // guard:allow-unscoped — the caller checked access to this page first.
  const rows = await getDb()
    .select({
      sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.documentId, documentId));
  const state = rows.map(rowState).find((found) => found !== null);
  if (!state) return "not-linked" as const;
  if (state.takeFile) return "taking-file" as const;
  if (state.conflict) return "conflicted" as const;
  return "synced" as const;
}

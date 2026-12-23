import {
  createGitHubBlob,
  createGitHubBranch,
  createGitHubCommit,
  createGitHubTree,
  findOpenGitHubPullRequest,
  getGitHubBranchHead,
  gitBlobSha,
  GitHubWriteError,
  moveGitHubBranch,
  openOrUpdateGitHubPullRequest,
  readGitHubCommit,
  updateGitHubPullRequest,
  type GitHubTreeFile,
  type GitHubWriteTarget,
} from "@agent-native/core/provider-api/github-git";
import type { FrontmatterValue } from "@agent-native/toolkit/markdown-splice";
import { and, desc, eq, gt, inArray, lte, max, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { firstRow } from "../server/lib/first-row.js";
import {
  GitHubSourceError,
  readGitHubBlob,
  readGitHubFolderTree,
  type GitHubTreeEntry,
} from "../server/lib/github-source-client.js";
import type { DocumentSourceInfo } from "../shared/api.js";
import {
  GITHUB_REVIEW_WRITE_MODE,
  GITHUB_SOURCE_TYPE,
  normalizeGitHubFolderPath,
} from "../shared/github-source.js";
import {
  newTablePaddingBudget,
  parseMarkdownImport,
} from "../shared/import/markdown.js";
import {
  writePageToMarkdownFile,
  type FileReferences,
} from "../shared/import/write-back.js";
import { nfmToDoc } from "../shared/nfm.js";
import { isDocumentPropertyDateValue } from "../shared/properties.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { isGitHubBotSetUp, openGitHubBotWriter } from "./_github-bot.js";
import type {
  GitHubOutgoingRound,
  GitHubPendingCommit,
  GitHubSourceState,
} from "./_github-source-metadata.js";
import {
  asLinker,
  baselineHash,
  claimSync,
  columnValueJson,
  emptyAsNull,
  hash,
  loadColumns,
  metaHash,
  readRowSent,
  readSource,
  releaseClaim,
  ROW_STATE_KEY,
  rowState,
  rowValues,
  updateState,
  type GitHubColumn,
  type RowSendNote,
  type RowSent,
  type RowState,
  type SourceRow,
} from "./_github-source.js";

/** How long a page's edits must stop before the bot commits them (D16). */
export const GITHUB_SEND_QUIET_MS = 60_000;
/** Most pages one send commits; the rest wait for the next. */
const MAX_PAGES_PER_SEND = 25;
/** Most history entries read to find who edited a page since its last version. */
const EDITOR_HISTORY_LIMIT = 200;
/** Most files a pull request's description lists. */
const MAX_LISTED_FILES = 50;
/** Branch names tried before a send gives up on starting a round. */
const BRANCH_NAME_TRIES = 5;
/** How often the bot looks again at a page whose file changed on GitHub. */
const WAITING_RECHECK_MS = 10 * 60_000;
/**
 * How far before its last look the bot still counts a page's edits as new.
 * A column edit stamps its time before it waits for the collection's lock,
 * so it can be saved after the look with a time before it.
 */
const EDIT_LOOKBACK_MS = 5 * 60_000;
/** Git's mode for a symbolic link, which the bot never writes through. */
const SYMLINK_MODE = "120000";
const BOM = String.fromCharCode(0xfeff);

type Db = ReturnType<typeof getDb>;

const BRANCH_CHANGED =
  "Someone changed this file on the pull request's branch since Content's last commit to it.";
const MAIN_CHANGED =
  "This file changed on GitHub after the pull request began, so these edits wait for it to merge or close.";

export interface GitHubSendResult {
  state: "off" | "idle" | "busy" | "sent" | "error";
  changedDocumentIds?: string[];
  /** Pages committed this time. */
  committed: number;
  /** Pages that can't be written to their files. */
  refused: number;
  /** Pages whose files changed on GitHub since the version they'd be written from. */
  waiting: number;
  pullRequest: { number: number; url: string } | null;
}

function result(
  state: GitHubSendResult["state"],
  counts: Partial<Omit<GitHubSendResult, "state">> = {},
): GitHubSendResult {
  return {
    state,
    ...(counts.changedDocumentIds?.length
      ? { changedDocumentIds: counts.changedDocumentIds }
      : {}),
    committed: counts.committed ?? 0,
    refused: counts.refused ?? 0,
    waiting: counts.waiting ?? 0,
    pullRequest: counts.pullRequest ?? null,
  };
}

function itemAt<T>(items: readonly T[], index: number): T | undefined {
  return items[index];
}

interface ScannedRow {
  row: SourceRow;
  state: RowState;
}

type PageStatus = Pick<DocumentSourceInfo, "syncState" | "githubWriteBack">;

export async function readGitHubPageStatuses(
  pages: readonly { id: string; source?: DocumentSourceInfo | undefined }[],
  databaseId?: string,
  opened?: Pick<PageNow, "content" | "title" | "description" | "icon"> & {
    id: string;
  },
) {
  const statuses = new Map<string, PageStatus>();
  const sources = new Map(
    pages.flatMap(({ id, source }) =>
      source?.mode === "github" && source.writeMode === GITHUB_REVIEW_WRITE_MODE
        ? [[id, source] as const]
        : [],
    ),
  );
  if (!sources.size) return statuses;
  const db = getDb();
  const rows = schema.contentDatabaseSourceRows;
  const links = schema.contentDatabaseSources;
  // guard:allow-unscoped — the caller passed only pages the reader can open.
  const records = await db
    .select({ row: rows, table: links.sourceTable })
    .from(rows)
    .innerJoin(links, eq(links.id, rows.sourceId))
    .where(
      and(
        eq(links.sourceType, GITHUB_SOURCE_TYPE),
        databaseId ? eq(links.databaseId, databaseId) : undefined,
        inArray(rows.documentId, [...sources.keys()]),
      ),
    );
  const byLink = new Map<string, ScannedRow[]>();
  for (const { row, table } of records) {
    const source = sources.get(row.documentId);
    if (source?.rootPath !== table) continue;
    const state = rowState(row);
    if (!state) continue;
    if (source.path !== state.path && !state.conflict && !state.takeFile)
      continue;
    if (state.takeFile || state.conflict) {
      statuses.set(row.documentId, {
        syncState: state.takeFile ? "taking-file" : "conflicted",
      });
    }
    if (state.sent || state.sendNote?.message) {
      const group = byLink.get(row.sourceId) ?? [];
      group.push({ row, state });
      byLink.set(row.sourceId, group);
    }
  }
  for (const [sourceId, group] of byLink) {
    const link = await readSource(sourceId);
    if (link?.state.mode !== GITHUB_REVIEW_WRITE_MODE) continue;
    const { outgoing, owner, repo } = link.state;
    const round = outgoing?.round ?? null;
    const number = outgoing?.pullRequest?.number;
    if (number && Number.isSafeInteger(number) && number > 0) {
      const url = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pull/${number}`;
      for (const { row, state } of group) {
        const sent = sentIn(state, round);
        if (
          sent &&
          sent.blobSha !== state.blobSha &&
          sent.blobSha !== sent.mainBlobSha
        ) {
          statuses.set(row.documentId, {
            ...statuses.get(row.documentId),
            githubWriteBack: { pullRequest: { number, url } },
          });
        }
      }
    }
    const noted = group.filter(
      ({ state }) =>
        !state.conflict && !state.takeFile && state.sendNote?.message,
    );
    if (!noted.length) continue;
    const { columns } = await loadColumns(db, sourceId);
    const columnList = [...columns.values()];
    const ids = noted.map(({ row }) => row.documentId);
    const docs = schema.documents;
    const [documents, { valuesByDocument }] = await Promise.all([
      opened
        ? [{ ...opened, contentHash: hash(opened.content) }]
        : db
            .select({
              id: docs.id,
              title: docs.title,
              description: docs.description,
              icon: docs.icon,
              contentHash: sql<string>`encode(sha256(convert_to(${docs.content}, 'UTF8')), 'hex')`,
            })
            .from(docs)
            .where(inArray(docs.id, ids)),
      readColumnValues(db, ids, columnList),
    ]);
    const byId = new Map(documents.map((doc) => [doc.id, doc]));
    for (const { row, state } of noted) {
      const id = row.documentId;
      const doc = byId.get(id);
      const note = state.sendNote;
      const from = sentIn(state, round)?.blobSha ?? state.blobSha;
      if (
        !doc ||
        !note?.message ||
        note.reason === "unchanged" ||
        !noteMatchesPage(
          {
            contentHash: doc.contentHash,
            metaHash: metaHash(doc),
            valuesHash: valuesHashOf(
              columnList,
              valuesByDocument.get(id) ?? new Map(),
            ),
          },
          note,
          from,
          round,
        )
      )
        continue;
      statuses.set(id, {
        githubWriteBack: {
          ...statuses.get(id)?.githubWriteBack,
          note: {
            reason: note.reason,
            message: note.message,
            ...(note.line === undefined ? {} : { line: note.line }),
          },
        },
      });
    }
  }
  return statuses;
}

function isoAt(ms: number) {
  return new Date(ms).toISOString();
}

/** A page as Content holds it now, with what the bot compares it to. */
interface PageNow {
  row: SourceRow;
  state: RowState;
  ownerEmail: string;
  title: string;
  content: string;
  description: string;
  icon: string | null;
  /** The page's value in each of the folder's columns, by property id. */
  values: Map<string, string | null>;
  contentHash: string;
  metaHash: string;
  valuesHash: string;
  lastEditAt: string;
}

function valuesHashOf(
  columns: readonly GitHubColumn[],
  values: ReadonlyMap<string, string | null>,
) {
  return hash(
    JSON.stringify(
      [...columns]
        .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
        .map((column) => [
          column.key,
          emptyAsNull(values.get(column.propertyId)),
        ]),
    ),
  );
}

/** Whether the page's columns hold the values a file's frontmatter gives. */
function sameColumns(
  columns: readonly GitHubColumn[],
  page: PageNow,
  values: Record<string, unknown>,
) {
  return columns.every(
    (column) =>
      emptyAsNull(page.values.get(column.propertyId)) ===
      emptyAsNull(columnValueJson(column, values[column.key])),
  );
}

/** Whether the page holds exactly what the file on the folder's branch makes. */
function matchesFile(columns: readonly GitHubColumn[], page: PageNow) {
  return (
    page.contentHash === baselineHash(page.state) &&
    page.metaHash === page.state.metaHash &&
    sameColumns(columns, page, rowValues(page.row))
  );
}

function matchesSent(page: PageNow, sent: RowSent) {
  return (
    page.contentHash === sent.contentHash &&
    page.metaHash === sent.metaHash &&
    page.valuesHash === sent.valuesHash
  );
}

/** What the bot committed for the page in this round, if anything. */
function sentIn(state: RowState, round: number | null) {
  return round !== null && state.sent?.round === round ? state.sent : null;
}

/** Whether the page holds what the branch it'd be written to holds. */
function matches(
  columns: readonly GitHubColumn[],
  page: PageNow,
  sent: RowSent | null,
) {
  return sent ? matchesSent(page, sent) : matchesFile(columns, page);
}

function isWaiting(page: PageNow) {
  return page.state.sendNote?.reason === "waiting";
}

/**
 * Whether a page waiting on GitHub is due a fresh look: a sync read a new
 * commit, like its pull request's merge, or it has waited a while.
 */
function waitIsOver(
  note: RowSendNote,
  round: number | null,
  syncedCommitSha: string | null,
  nowMs: number,
) {
  return (
    note.reason === "waiting" &&
    (note.round !== round ||
      note.syncedCommitSha !== (syncedCommitSha ?? undefined) ||
      Date.parse(note.at) <= nowMs - WAITING_RECHECK_MS)
  );
}

/**
 * Whether the bot's last note still answers for the page: the same page,
 * written from the same file, and not a wait that's due a fresh look.
 */
function noteCovers(
  page: PageNow,
  note: RowSendNote | undefined,
  fromBlob: string,
  round: number | null,
  syncedCommitSha: string | null,
  nowMs: number,
) {
  return (
    note !== undefined &&
    noteMatchesPage(page, note, fromBlob, round) &&
    !waitIsOver(note, round, syncedCommitSha, nowMs)
  );
}

function noteMatchesPage(
  page: Pick<PageNow, "contentHash" | "metaHash" | "valuesHash">,
  note: RowSendNote,
  fromBlob: string,
  round: number | null,
) {
  return (
    (note.reason !== "waiting" || note.round === round) &&
    note.blobSha === fromBlob &&
    note.contentHash === page.contentHash &&
    note.metaHash === page.metaHash &&
    note.valuesHash === page.valuesHash
  );
}

/**
 * A row's record without what the bot sent in an earlier round, which no
 * open pull request carries now.
 */
function withoutStaleSent(state: RowState, round: number | null): RowState {
  if (!state.sent || state.sent.round === round) return state;
  const next = { ...state };
  delete next.sent;
  return next;
}

/**
 * A row's record once the bot sees its page hold what its file says, or
 * what the bot sent in this round.
 */
function matchedState(state: RowState, at: string, onFile: boolean): RowState {
  const next: RowState = { ...state, checkedAt: at };
  delete next.sendNote;
  if (onFile) {
    next.matchedAt = at;
    delete next.sent;
  }
  return next;
}

function sentState(state: RowState, sent: RowSent): RowState {
  const next: RowState = { ...state, sent, checkedAt: sent.at };
  delete next.sendNote;
  return next;
}

/** A row the bot can look at: synced, not held, with all its images. */
function sendable(state: RowState) {
  return (
    !state.conflict &&
    !state.takeFile &&
    !state.imagesWaiting &&
    Object.keys(state.imagesLeftOut ?? {}).length === 0
  );
}

/**
 * The link's rows the bot should look at: ones edited since it last looked,
 * ones a sync rewrote since, ones whose edits went to an earlier round that
 * didn't merge, and ones that waited a while on a file that changed on
 * GitHub. Reads no page bodies.
 */
async function scanRows(
  db: Db,
  sourceId: string,
  link: GitHubSourceState,
  nowMs: number,
): Promise<{
  rows: ScannedRow[];
  looks: ScannedRow[];
}> {
  // guard:allow-unscoped — the collection's own source records, read by the link's sender.
  const linked = await db
    .select({
      row: schema.contentDatabaseSourceRows,
      updatedAt: schema.documents.updatedAt,
      trashedAt: schema.documents.trashedAt,
    })
    .from(schema.contentDatabaseSourceRows)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseSourceRows.documentId),
    )
    .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId));
  // guard:allow-unscoped — the column values of the collection's own source rows.
  const valueTimes = await db
    .select({
      documentId: schema.documentPropertyValues.documentId,
      at: max(schema.documentPropertyValues.updatedAt),
    })
    .from(schema.documentPropertyValues)
    .innerJoin(
      schema.contentDatabaseSourceRows,
      eq(
        schema.contentDatabaseSourceRows.documentId,
        schema.documentPropertyValues.documentId,
      ),
    )
    .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId))
    .groupBy(schema.documentPropertyValues.documentId);
  const valueAt = new Map(
    valueTimes.map((entry) => [entry.documentId, entry.at ?? ""] as const),
  );
  const rows: ScannedRow[] = [];
  const looks: ScannedRow[] = [];
  for (const { row, updatedAt, trashedAt } of linked) {
    const state = rowState(row);
    if (!state) continue;
    const valueEdit = valueAt.get(row.documentId) ?? "";
    const lastEditAt = valueEdit > updatedAt ? valueEdit : updatedAt;
    const scanned = { row: row as SourceRow, state };
    rows.push(scanned);
    if (trashedAt || !sendable(state)) continue;
    if (
      !state.checkedAt ||
      lastEditAt >= isoAt(Date.parse(state.checkedAt) - EDIT_LOOKBACK_MS) ||
      (state.sent !== undefined && state.sent.round !== link.outgoing?.round) ||
      (state.sendNote !== undefined &&
        waitIsOver(
          state.sendNote,
          link.outgoing?.round ?? null,
          link.syncedCommitSha,
          nowMs,
        ))
    ) {
      looks.push(scanned);
    }
  }
  return { rows, looks };
}

function later(a: string, b: string | null | undefined) {
  return b && b > a ? b : a;
}

/**
 * Reads the pages the bot looks at, each with the time of its last edit
 * read alongside it, so an edit saved after the scan can't pass for quiet.
 */
async function readPages(
  db: Db,
  rows: readonly ScannedRow[],
  columns: readonly GitHubColumn[],
): Promise<PageNow[]> {
  if (rows.length === 0) return [];
  const documentIds = rows.map(({ row }) => row.documentId);
  // guard:allow-unscoped — the pages of the collection's own source rows.
  const documents = await db
    .select({
      id: schema.documents.id,
      ownerEmail: schema.documents.ownerEmail,
      title: schema.documents.title,
      content: schema.documents.content,
      description: schema.documents.description,
      icon: schema.documents.icon,
      updatedAt: schema.documents.updatedAt,
    })
    .from(schema.documents)
    .where(inArray(schema.documents.id, documentIds));
  const byId = new Map(documents.map((document) => [document.id, document]));
  const { valuesByDocument, valueEditAt } = await readColumnValues(
    db,
    documentIds,
    columns,
  );
  return rows.flatMap(({ row, state }): PageNow[] => {
    const document = byId.get(row.documentId);
    if (!document) return [];
    const values = valuesByDocument.get(row.documentId) ?? new Map();
    const lastEditAt = later(
      document.updatedAt,
      valueEditAt.get(row.documentId),
    );
    return [
      {
        row,
        state,
        ownerEmail: document.ownerEmail,
        title: document.title,
        content: document.content,
        description: document.description,
        icon: document.icon,
        values,
        contentHash: hash(document.content),
        metaHash: metaHash(document),
        valuesHash: valuesHashOf(columns, values),
        lastEditAt,
      },
    ];
  });
}

async function readColumnValues(
  db: Db,
  documentIds: string[],
  columns: readonly GitHubColumn[],
) {
  const propertyIds = columns.map((column) => column.propertyId);
  // guard:allow-unscoped — the column values of the collection's own source rows.
  const stored =
    propertyIds.length > 0
      ? await db
          .select({
            documentId: schema.documentPropertyValues.documentId,
            propertyId: schema.documentPropertyValues.propertyId,
            valueJson: schema.documentPropertyValues.valueJson,
            updatedAt: schema.documentPropertyValues.updatedAt,
          })
          .from(schema.documentPropertyValues)
          .where(
            and(
              inArray(schema.documentPropertyValues.documentId, documentIds),
              inArray(schema.documentPropertyValues.propertyId, propertyIds),
            ),
          )
      : [];
  const valuesByDocument = new Map<string, Map<string, string | null>>();
  const valueEditAt = new Map<string, string>();
  for (const value of stored) {
    const values = valuesByDocument.get(value.documentId) ?? new Map();
    values.set(value.propertyId, value.valueJson);
    valuesByDocument.set(value.documentId, values);
    valueEditAt.set(
      value.documentId,
      later(valueEditAt.get(value.documentId) ?? "", value.updatedAt),
    );
  }
  return { valuesByDocument, valueEditAt };
}

/**
 * A column's value as the file's frontmatter writes it, or undefined when
 * frontmatter can't hold it, like a date range. `before` is the file's
 * value, whose shape a lone tag keeps.
 */
function frontmatterValue(
  column: GitHubColumn,
  stored: unknown,
  before: unknown,
): FrontmatterValue | undefined {
  const optionName = (id: unknown) =>
    typeof id === "string"
      ? (column.options.options?.find((option) => option.id === id)?.name ?? id)
      : undefined;
  switch (column.type) {
    case "text":
    case "url":
      return typeof stored === "string" ? stored : undefined;
    case "number":
      return typeof stored === "number" && Number.isFinite(stored)
        ? stored
        : undefined;
    case "checkbox":
      return typeof stored === "boolean" ? stored : undefined;
    case "date":
      if (typeof stored === "string") return stored;
      return isDocumentPropertyDateValue(stored) && !stored.end
        ? stored.start
        : undefined;
    case "select":
      return optionName(stored);
    case "multi_select": {
      if (!Array.isArray(stored)) return undefined;
      const names = stored.map(optionName);
      if (names.some((name) => name === undefined)) return undefined;
      const tags = names as string[];
      const lone = itemAt(tags, 0);
      return typeof before === "string" && tags.length === 1 && lone
        ? lone
        : tags;
    }
  }
}

interface FrontmatterEdits {
  set: Record<string, FrontmatterValue>;
  remove: string[];
}

function frontmatterEdits(
  columns: readonly GitHubColumn[],
  page: PageNow,
  before: Record<string, unknown>,
): FrontmatterEdits | { refused: string } {
  const set: Record<string, FrontmatterValue> = {};
  const remove: string[] = [];
  for (const column of columns) {
    const now = emptyAsNull(page.values.get(column.propertyId));
    if (now === emptyAsNull(columnValueJson(column, before[column.key]))) {
      continue;
    }
    if (now === null) {
      if (column.key in before) remove.push(column.key);
      continue;
    }
    const value = frontmatterValue(
      column,
      JSON.parse(now) as unknown,
      before[column.key],
    );
    if (value === undefined) {
      return {
        refused: `The file's frontmatter can't hold this page's ${column.key} value.`,
      };
    }
    set[column.key] = value;
  }
  return { set, remove };
}

function frontmatterValuesOf(sourcePath: string, text: string) {
  return (
    parseMarkdownImport({
      sourcePath,
      text,
      tablePadding: newTablePaddingBudget(),
    }).frontmatter.unmapped ?? {}
  );
}

/** A file the bot commits for a page, or why it doesn't. */
type PagePlan =
  | {
      kind: "write";
      page: PageNow;
      repoPath: string;
      text: string | null;
      blobSha: string;
      sent: Omit<RowSent, "at" | "round">;
      /** Hash of the page body the editors changed it from. */
      fromHash: string;
      /** Already on the branch, from a send whose record was lost. */
      onBranch: boolean;
      /** Whether the file is a script, whose mode the commit keeps. */
      executable: boolean;
      /** When the page last held what the branch holds, if the bot knows. */
      since: string | null;
    }
  | { kind: "note"; page: PageNow; note: Omit<RowSendNote, "at"> }
  /** The page holds its file, or what the bot sent this round. */
  | { kind: "matched"; page: PageNow; onFile: boolean }
  /** The bot's last note still answers for the page. */
  | { kind: "checked"; page: PageNow };

function note(
  page: PageNow,
  fromBlob: string,
  reason: RowSendNote["reason"],
  message: string | null,
  line?: number,
): PagePlan {
  return {
    kind: "note",
    page,
    note: {
      reason,
      message,
      ...(line === undefined ? {} : { line }),
      blobSha: fromBlob,
      contentHash: page.contentHash,
      metaHash: page.metaHash,
      valuesHash: page.valuesHash,
    },
  };
}

interface Round {
  round: number;
  branch: string;
  baseCommitSha: string;
  /** The branch's head, or null before the round's first commit makes it. */
  head: string | null;
  pullRequest: { number: number; url: string } | null;
  /** Whether the round was already under way, so its sent versions count. */
  continues: boolean;
}

function branchName(collection: string, sourceId: string, round: number) {
  const slug =
    collection
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "collection";
  return `content/${slug}-${hash(sourceId).slice(0, 6)}-${round}`;
}

/**
 * The round the next commit joins: the one under way while its pull request
 * is open, or before it opens while its branch is where the bot left it.
 * Otherwise a new one from the commit the folder last synced. Null when the
 * folder's branch moved past that commit, until a sync reads it.
 */
async function currentRound(
  target: GitHubWriteTarget,
  state: GitHubSourceState,
  collection: string,
  sourceId: string,
): Promise<Round | null> {
  const outgoing = state.outgoing;
  let next = 1;
  if (outgoing) {
    const head = await getGitHubBranchHead(target, outgoing.branch);
    if (head && !outgoing.pullRequest && head === outgoing.headSha) {
      return { ...outgoing, head, pullRequest: null, continues: true };
    }
    if (head && outgoing.pullRequest) {
      const open = await findOpenGitHubPullRequest(target, {
        head: outgoing.branch,
        base: state.branch,
      });
      if (open?.number === outgoing.pullRequest.number) {
        return { ...outgoing, head, continues: true };
      }
    }
    // A round whose first commit never made its branch starts over; one
    // that committed anything is done, so its rows' records don't count.
    next =
      head ||
      outgoing.pullRequest ||
      outgoing.headSha !== outgoing.baseCommitSha
        ? outgoing.round + 1
        : outgoing.round;
  }
  const base = await getGitHubBranchHead(target, state.branch);
  if (!base || base !== state.syncedCommitSha) return null;
  for (let tries = 0; tries < BRANCH_NAME_TRIES; tries++) {
    const round = next + tries;
    const branch = branchName(collection, sourceId, round);
    if (await getGitHubBranchHead(target, branch)) continue;
    return {
      round,
      branch,
      baseCommitSha: base,
      head: null,
      pullRequest: null,
      continues: false,
    };
  }
  // guard:allow-bare-error — invariant: the sweep logs it; a later send tries the next names.
  throw new Error("Content's bot found no free branch name for its edits.");
}

interface SendContext {
  state: GitHubSourceState;
  orgId: string | null;
  columns: GitHubColumn[];
  folder: string;
  pages: ReadonlyMap<string, string>;
  signal: AbortSignal;
}

function folderPath(context: SendContext, repoPath: string) {
  return context.folder ? repoPath.slice(context.folder.length + 1) : repoPath;
}

/** A file's text with any byte order mark kept, or null when it isn't UTF-8. */
async function readFile(context: SendContext, sha: string) {
  const bytes = await asLinker(context.state, context.orgId, () =>
    readGitHubBlob({
      owner: context.state.owner,
      repo: context.state.repo,
      connectionId: context.state.connectionId,
      sha,
      signal: context.signal,
    }),
  );
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    // coercion-ok: null means not UTF-8, which the bot gives as the page's reason.
    return null;
  }
}

/**
 * Works out what the bot commits for one edited page: the file its edits
 * rewrite, read the way the next sync will read it, and checked against
 * what the branch holds now.
 */
async function planPage(
  context: SendContext,
  round: Round,
  page: PageNow,
  branchFiles: ReadonlyMap<string, GitHubTreeEntry>,
  nowMs: number,
): Promise<PagePlan> {
  const { state } = page;
  const sent = round.continues ? sentIn(state, round.round) : null;
  const sourcePath = folderPath(context, state.path);
  const entry = branchFiles.get(sourcePath);
  const onBranch = entry?.sha ?? null;
  const executable = entry?.mode === "100755";
  const fileValues = rowValues(page.row);
  const from = sent
    ? {
        blobSha: sent.blobSha,
        fileHash: sent.fileHash,
        metaHash: sent.metaHash,
        values: sent.values,
        pageHash: sent.contentHash,
      }
    : {
        blobSha: state.blobSha,
        fileHash: state.contentHash,
        metaHash: state.metaHash,
        values: fileValues,
        pageHash: baselineHash(state),
      };
  // Editors since the bot's last commit of the page in this round, or else
  // since the page last held its file.
  const since = sent
    ? later(sent.at, state.matchedAt)
    : (state.matchedAt ?? null);
  const noteFor = (
    reason: RowSendNote["reason"],
    message: string | null,
    line?: number,
  ) => note(page, from.blobSha, reason, message, line);
  if (matches(context.columns, page, sent)) {
    return { kind: "matched", page, onFile: !sent };
  }
  if (
    noteCovers(
      page,
      state.sendNote,
      from.blobSha,
      round.round,
      context.state.syncedCommitSha,
      nowMs,
    )
  ) {
    return { kind: "checked", page };
  }
  // The round's edits went from the folder's file as the sync had read it;
  // when that file changed on main since, the page waits for the pull request.
  if (sent && sent.mainBlobSha !== state.blobSha) {
    return noteFor("waiting", MAIN_CHANGED);
  }
  if (entry?.mode === SYMLINK_MODE) {
    return noteFor(
      "refused",
      "This file is a symbolic link on GitHub, so Content can't write to it.",
    );
  }
  if (sent && matchesFile(context.columns, page)) {
    // The page went back to the folder's version: so does the branch.
    if (onBranch !== state.blobSha && onBranch !== sent.blobSha) {
      return noteFor("waiting", BRANCH_CHANGED);
    }
    return {
      kind: "write",
      page,
      repoPath: state.path,
      text: null,
      blobSha: state.blobSha,
      sent: {
        blobSha: state.blobSha,
        contentHash: page.contentHash,
        metaHash: page.metaHash,
        valuesHash: page.valuesHash,
        values: fileValues,
        fileHash: state.contentHash,
        mainBlobSha: state.blobSha,
      },
      fromHash: sent.contentHash,
      onBranch: onBranch === state.blobSha,
      executable,
      since,
    };
  }

  const read = await readFile(context, from.blobSha);
  if (read === null) return noteFor("refused", "This file isn't UTF-8 text.");
  // A sync reads the file without its byte order mark, so the writer does
  // too, and the file keeps it.
  const bom = read.startsWith(BOM) ? BOM : "";
  const original = read.slice(bom.length);
  const frontmatter = frontmatterEdits(context.columns, page, from.values);
  if ("refused" in frontmatter) return noteFor("refused", frontmatter.refused);
  const references: FileReferences = {
    assets: Object.fromEntries(
      Object.entries(state.assets).map(([path, asset]) => [path, asset.url]),
    ),
    // Rows synced before the link was for review kept no links; the sync
    // read them against the folder's pages, as this does. The bot's own file
    // is read the way the writer checked it, with links to the pages too.
    links: sent
      ? { ...state.links, ...Object.fromEntries(context.pages) }
      : (state.links ?? Object.fromEntries(context.pages)),
    pages: context.pages,
  };
  const written = writePageToMarkdownFile({
    original,
    sourcePath,
    references,
    page: {
      doc: nfmToDoc(page.content),
      title: page.title,
      description: page.description || null,
      icon: page.icon,
    },
    ...(Object.keys(frontmatter.set).length > 0 || frontmatter.remove.length > 0
      ? {
          frontmatter: {
            set: frontmatter.set,
            ...(frontmatter.remove.length > 0
              ? { remove: frontmatter.remove }
              : {}),
          },
        }
      : {}),
  });
  if (
    written.baseline &&
    (hash(written.baseline.content) !== from.fileHash ||
      metaHash(written.baseline) !== from.metaHash)
  ) {
    return noteFor(
      "refused",
      "Content reads this file differently from when it last synced it, so it can't tell which lines the edits change.",
    );
  }
  if (!written.ok) return noteFor("refused", written.message, written.line);
  const values = frontmatterValuesOf(sourcePath, written.text);
  for (const column of context.columns) {
    if (
      emptyAsNull(columnValueJson(column, values[column.key])) !==
      emptyAsNull(page.values.get(column.propertyId))
    ) {
      return noteFor(
        "refused",
        `The file's frontmatter can't hold this page's ${column.key} value so that it reads back the same.`,
      );
    }
  }
  const text = bom + written.text;
  const blobSha = gitBlobSha(text);
  if (onBranch !== blobSha && onBranch !== from.blobSha) {
    return noteFor("waiting", sent ? BRANCH_CHANGED : MAIN_CHANGED);
  }
  if (!written.changed) return noteFor("unchanged", null);
  return {
    kind: "write",
    page,
    repoPath: state.path,
    text,
    blobSha,
    sent: {
      blobSha,
      contentHash: page.contentHash,
      metaHash: page.metaHash,
      valuesHash: page.valuesHash,
      values,
      fileHash: hash(written.readBack.content),
      mainBlobSha: state.blobSha,
    },
    fromHash: from.pageHash,
    onBranch: onBranch === blobSha,
    executable,
    since,
  };
}

function nameFromEmail(email: string) {
  const local = email.split("@")[0] || email;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/**
 * The people who edited a page after `since`, up to `until`. Without
 * `since`, the page's history back to the entry that held `fromHash`.
 */
async function editorsSince(
  db: Db,
  page: PageNow,
  fromHash: string,
  since: string | null,
  until: string,
) {
  // guard:allow-unscoped — the history of a page of the collection's own source rows.
  const versions = await db
    .select({
      content: schema.documentVersions.content,
      actorEmail: schema.documentVersions.actorEmail,
      actorKind: schema.documentVersions.actorKind,
    })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.ownerEmail, page.ownerEmail),
        eq(schema.documentVersions.documentId, page.row.documentId),
        lte(schema.documentVersions.createdAt, until),
        ...(since ? [gt(schema.documentVersions.createdAt, since)] : []),
      ),
    )
    .orderBy(
      desc(schema.documentVersions.createdAt),
      desc(schema.documentVersions.id),
    )
    .limit(EDITOR_HISTORY_LIMIT);
  const editors: string[] = [];
  for (const version of versions) {
    if (!since && hash(version.content) === fromHash) break;
    const email = version.actorEmail?.trim().toLowerCase();
    if (
      email &&
      (version.actorKind === "human" || version.actorKind === "agent") &&
      !editors.includes(email)
    ) {
      editors.push(email);
    }
  }
  return editors;
}

function commitMessage(
  writes: ReadonlyArray<Extract<PagePlan, { kind: "write" }>>,
  editors: readonly string[],
  context: SendContext,
) {
  const only = itemAt(writes, 0);
  const subject =
    writes.length === 1 && only
      ? `Edit "${only.page.title || folderPath(context, only.repoPath)}" in Content`
      : `Edit ${writes.length} pages in Content`;
  const files = writes.map(
    (write) => `- ${folderPath(context, write.repoPath)}`,
  );
  const trailers = editors.map(
    (email) => `Co-authored-by: ${nameFromEmail(email)} <${email}>`,
  );
  return [
    subject,
    "",
    ...files,
    ...(trailers.length > 0 ? ["", ...trailers] : []),
  ].join("\n");
}

function pullRequestText(
  collection: string,
  context: SendContext,
  paths: readonly string[],
) {
  const folder = context.folder
    ? `\`${context.folder}\``
    : "the repository root";
  const listed = [...paths].sort().slice(0, MAX_LISTED_FILES);
  const more = paths.length - listed.length;
  return {
    title: `Edits from Content: ${collection}`,
    body: [
      `People edited these pages in Content's "${collection}" collection, which follows ${folder} on \`${context.state.branch}\`. Content's bot commits their edits a minute after they stop, with each editor as a co-author, and adds later edits here until this pull request merges or closes.`,
      "",
      "Files:",
      ...listed.map((path) => `- \`${folderPath(context, path)}\``),
      ...(more > 0 ? [`- and ${more} more`] : []),
    ].join("\n"),
  };
}

async function readCollectionTitle(db: Db, documentId: string) {
  // guard:allow-unscoped — the collection page of the link being sent.
  const document = firstRow(
    await db
      .select({ title: schema.documents.title })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId)),
  );
  return document?.title.trim() || "Untitled";
}

/** Saves what the bot did on each page's source record, under the collection's lock. */
async function recordPages(
  db: Db,
  databaseId: string,
  changes: ReadonlyMap<string, (state: RowState) => RowState>,
  changed: Set<string>,
) {
  if (changes.size === 0) return;
  const saved = await db.transaction(async (tx: Db) => {
    const ids: string[] = [];
    await lockContentDatabaseMutation(tx, databaseId);
    // guard:allow-unscoped — the collection's own source records, under its lock.
    const rows = await tx
      .select({
        id: schema.contentDatabaseSourceRows.id,
        documentId: schema.contentDatabaseSourceRows.documentId,
        sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
      })
      .from(schema.contentDatabaseSourceRows)
      .where(inArray(schema.contentDatabaseSourceRows.id, [...changes.keys()]));
    for (const row of rows) {
      const state = rowState(row);
      const change = changes.get(row.id);
      if (!state || !change) continue;
      const next = change(state);
      if (next.sent !== state.sent || next.sendNote !== state.sendNote)
        ids.push(row.documentId);
      await tx
        .update(schema.contentDatabaseSourceRows)
        .set({
          sourceValuesJson: JSON.stringify({
            ...rowValues(row),
            [ROW_STATE_KEY]: next,
          }),
        })
        .where(eq(schema.contentDatabaseSourceRows.id, row.id));
    }
    return ids;
  });
  for (const id of saved) changed.add(id);
}

/** Records the round on the link, if the send still holds it. */
async function saveRound(
  sourceId: string,
  claimId: string,
  outgoing: GitHubOutgoingRound,
) {
  const saved = { done: false };
  await updateState(sourceId, new Date().toISOString(), (current) => {
    if (current.claim?.id !== claimId) return null;
    saved.done = true;
    return { ...current, outgoing };
  });
  if (!saved.done) {
    // guard:allow-bare-error — invariant: the send stops and the sync holding the lease carries on.
    throw new Error("Another sync took the collection over from this send.");
  }
}

/**
 * Settles a commit a send made but may not have finished: if the branch
 * got to it, the rows record what it holds; if not, it's dropped and the
 * pages send again.
 */
async function settlePending(
  db: Db,
  link: { sourceId: string; databaseId: string; claimId: string },
  target: GitHubWriteTarget,
  outgoing: GitHubOutgoingRound,
  pending: GitHubPendingCommit,
  changed: Set<string>,
): Promise<GitHubOutgoingRound> {
  const head = await getGitHubBranchHead(target, outgoing.branch);
  const landed = head === pending.commitSha;
  if (landed) {
    const changes = new Map<string, (state: RowState) => RowState>();
    for (const [rowId, raw] of Object.entries(pending.rows)) {
      const sent = readRowSent(raw);
      if (sent) changes.set(rowId, (state) => sentState(state, sent));
    }
    await recordPages(db, link.databaseId, changes, changed);
  }
  const settled: GitHubOutgoingRound = {
    ...outgoing,
    ...(landed ? { headSha: pending.commitSha } : {}),
    pending: null,
  };
  await saveRound(link.sourceId, link.claimId, settled);
  return settled;
}

/** Whether the link's round has GitHub work left from a send cut short. */
function owesGitHub(outgoing: GitHubOutgoingRound | null | undefined) {
  return Boolean(
    outgoing &&
    (outgoing.pending ||
      (!outgoing.pullRequest && outgoing.headSha !== outgoing.baseCommitSha)),
  );
}

/** What a failed send logs: GitHub's step and status, never a request's details. */
function failure(error: unknown) {
  if (error instanceof GitHubWriteError) {
    return `GitHub ${error.step} failed (${error.status ?? error.kind})`;
  }
  if (error instanceof GitHubSourceError) {
    return `reading GitHub failed (${error.status ?? "no response"})`;
  }
  return error instanceof Error ? error.message : "an unknown error";
}

/**
 * Commits a review link's edited pages to its round's branch and opens or
 * updates the round's pull request. A page waits until its edits have
 * stopped for a minute. Does nothing where Content's bot isn't set up or
 * isn't on the repository, so such links stay as they were.
 */
export async function sendGitHubSourceEdits(options: {
  sourceId: string;
  budgetMs: number;
  signal?: AbortSignal | undefined;
}): Promise<GitHubSendResult> {
  if (!isGitHubBotSetUp()) return result("off");
  const db = getDb();
  const first = await readSource(options.sourceId);
  if (!first || first.state.mode !== GITHUB_REVIEW_WRITE_MODE) {
    return result("off");
  }
  if (!first.state.syncedCommitSha || first.state.pendingCommitSha) {
    return result("idle");
  }
  if (
    (await scanRows(db, options.sourceId, first.state, Date.now())).looks
      .length === 0 &&
    !owesGitHub(first.state.outgoing)
  ) {
    return result("idle");
  }

  const startedAt = new Date().toISOString();
  const nowMs = Date.parse(startedAt);
  const claim = await claimSync(options.sourceId, startedAt, "unmarked");
  if (!claim) return result("busy");
  const link = {
    sourceId: options.sourceId,
    databaseId: first.database.id,
    claimId: claim.claimId,
  };
  const budget = new AbortController();
  const timer = setTimeout(() => budget.abort(), options.budgetMs);
  const endBudget = () => budget.abort();
  if (options.signal?.aborted) endBudget();
  options.signal?.addEventListener("abort", endBudget, { once: true });
  // Pages are planned in the first half of the budget, so the commit fits.
  const planUntil = Date.now() + options.budgetMs / 2;
  let released = false;
  const changed = new Set<string>();
  try {
    let state = claim.state;
    if (
      state.mode !== GITHUB_REVIEW_WRITE_MODE ||
      !state.syncedCommitSha ||
      state.pendingCommitSha
    ) {
      return result("idle");
    }
    const repository = { owner: state.owner, repo: state.repo };
    let target: GitHubWriteTarget | null = null;
    if (state.outgoing?.pending) {
      target = await openGitHubBotWriter(repository, budget.signal);
      if (!target) return result("off");
      state = {
        ...state,
        outgoing: await settlePending(
          db,
          link,
          target,
          state.outgoing,
          state.outgoing.pending,
          changed,
        ),
      };
    }
    const owed = owesGitHub(state.outgoing);

    const { columns } = await loadColumns(db, options.sourceId);
    const columnList = [...columns.values()];
    const roundNow = state.outgoing?.round ?? null;
    const { rows, looks } = await scanRows(db, options.sourceId, state, nowMs);
    const pages = await readPages(db, looks, columnList);
    const quietBefore = isoAt(nowMs - GITHUB_SEND_QUIET_MS);
    const changes = new Map<string, (state: RowState) => RowState>();
    const checked = (page: PageNow, round: number | null) =>
      changes.set(page.row.id, (current) => ({
        ...withoutStaleSent(current, round),
        checkedAt: startedAt,
      }));
    const matched = (page: PageNow, onFile: boolean) =>
      changes.set(page.row.id, (current) =>
        matchedState(current, startedAt, onFile),
      );
    const edited: PageNow[] = [];
    for (const page of pages) {
      const sent = sentIn(page.state, roundNow);
      if (matches(columnList, page, sent)) {
        matched(page, !sent);
      } else if (
        noteCovers(
          page,
          page.state.sendNote,
          sent?.blobSha ?? page.state.blobSha,
          roundNow,
          state.syncedCommitSha,
          nowMs,
        )
      ) {
        checked(page, roundNow);
      } else {
        edited.push(page);
      }
    }
    const ready = edited
      .filter((page) => page.lastEditAt <= quietBefore)
      // Pages waiting on GitHub go last, so they can't crowd out the rest.
      .sort((a, b) => (isWaiting(a) ? 1 : 0) - (isWaiting(b) ? 1 : 0))
      .slice(0, MAX_PAGES_PER_SEND);
    if (ready.length === 0 && !owed) {
      await recordPages(db, link.databaseId, changes, changed);
      return result("idle", { changedDocumentIds: [...changed] });
    }

    target ??= await openGitHubBotWriter(repository, budget.signal);
    if (!target) {
      await recordPages(db, link.databaseId, changes, changed);
      return result("off", { changedDocumentIds: [...changed] });
    }
    const collection = await readCollectionTitle(db, first.database.documentId);
    const round = await currentRound(
      target,
      state,
      collection,
      options.sourceId,
    );
    if (!round) {
      await recordPages(db, link.databaseId, changes, changed);
      return result("idle", { changedDocumentIds: [...changed] });
    }
    const roundAt = (
      headSha: string,
      pullRequest: Round["pullRequest"],
      pending: GitHubPendingCommit | null = null,
    ): GitHubOutgoingRound => ({
      round: round.round,
      branch: round.branch,
      baseCommitSha: round.baseCommitSha,
      headSha,
      pullRequest,
      at: startedAt,
      pending,
    });
    // Remember a new round before its first commit, so a send cut short
    // after making the branch carries on with it.
    if (!round.continues) {
      await saveRound(
        link.sourceId,
        link.claimId,
        roundAt(round.baseCommitSha, null),
      );
      if (roundNow !== null && roundNow !== round.round) {
        for (const { row, state: previous } of rows) {
          if (
            sentIn(previous, roundNow) ||
            previous.sendNote?.reason === "waiting"
          )
            changed.add(row.documentId);
        }
      }
    }

    const folder = normalizeGitHubFolderPath(state.path);
    const context: SendContext = {
      state,
      orgId: first.database.orgId,
      columns: columnList,
      folder,
      pages: new Map(
        rows.map(({ row, state: rowFile }) => [
          folder ? rowFile.path.slice(folder.length + 1) : rowFile.path,
          row.documentId,
        ]),
      ),
      signal: budget.signal,
    };
    const parent = round.head ?? round.baseCommitSha;
    const branchFiles = new Map(
      ready.length === 0
        ? []
        : (
            await asLinker(state, first.database.orgId, () =>
              readGitHubFolderTree({
                owner: state.owner,
                repo: state.repo,
                connectionId: state.connectionId,
                commitSha: parent,
                path: state.path,
                signal: budget.signal,
              }),
            )
          )
            .filter((entry) => entry.type === "blob")
            .map((entry) => [entry.path, entry] as const),
    );

    const plans: PagePlan[] = [];
    for (const page of ready) {
      if (
        budget.signal.aborted ||
        (plans.length > 0 && Date.now() > planUntil)
      ) {
        break;
      }
      plans.push(
        await planPage(context, round, page, branchFiles, nowMs).catch(
          (error: unknown) => {
            if (error instanceof GitHubSourceError && error.status === 404) {
              return note(
                page,
                sentIn(page.state, round.continues ? round.round : null)
                  ?.blobSha ?? page.state.blobSha,
                "refused",
                "GitHub no longer has the version of this file Content last synced.",
              );
            }
            throw error;
          },
        ),
      );
    }
    const writes = plans.filter(
      (plan): plan is Extract<PagePlan, { kind: "write" }> =>
        plan.kind === "write",
    );
    let refused = 0;
    let waiting = 0;
    for (const plan of plans) {
      if (plan.kind === "matched") matched(plan.page, plan.onFile);
      if (plan.kind === "checked") checked(plan.page, round.round);
      if (plan.kind === "note") {
        if (plan.note.reason === "refused") refused += 1;
        if (plan.note.reason === "waiting") waiting += 1;
        const recorded: RowSendNote = {
          ...plan.note,
          ...(plan.note.reason === "waiting" ? { round: round.round } : {}),
          ...(state.syncedCommitSha
            ? { syncedCommitSha: state.syncedCommitSha }
            : {}),
          at: startedAt,
        };
        changes.set(plan.page.row.id, (current) => ({
          ...withoutStaleSent(current, round.round),
          sendNote: recorded,
          checkedAt: startedAt,
        }));
      }
    }

    const sentRows = new Map(
      writes.map((write) => [
        write.page.row.id,
        { ...write.sent, round: round.round, at: startedAt } satisfies RowSent,
      ]),
    );
    const toCommit = writes.filter((write) => !write.onBranch);
    let head = round.head;
    if (toCommit.length > 0) {
      const files: GitHubTreeFile[] = [];
      for (const write of toCommit) {
        files.push({
          path: write.repoPath,
          blobSha:
            write.text === null
              ? write.blobSha
              : await createGitHubBlob(target, write.text),
          ...(write.executable ? { mode: "100755" as const } : {}),
        });
      }
      const editors = new Set<string>();
      for (const write of toCommit) {
        for (const email of await editorsSince(
          db,
          write.page,
          write.fromHash,
          write.since,
          startedAt,
        )) {
          editors.add(email);
        }
      }
      const { treeSha } = await readGitHubCommit(target, parent);
      const tree = await createGitHubTree(target, { baseTree: treeSha, files });
      const commit = await createGitHubCommit(target, {
        message: commitMessage(toCommit, [...editors].sort(), context),
        treeSha: tree,
        parents: [parent],
      });
      // Recorded before the branch moves, so a send cut short in between
      // finds out on its next run whether the branch got there.
      await saveRound(
        link.sourceId,
        link.claimId,
        roundAt(parent, round.pullRequest, {
          commitSha: commit,
          at: startedAt,
          rows: Object.fromEntries(sentRows),
        }),
      );
      if (round.head) await moveGitHubBranch(target, round.branch, commit);
      else await createGitHubBranch(target, round.branch, commit);
      head = commit;
    }

    for (const [rowId, sent] of sentRows) {
      changes.set(rowId, (current) => sentState(current, sent));
    }
    await recordPages(db, link.databaseId, changes, changed);
    if (head !== round.head) {
      await saveRound(
        link.sourceId,
        link.claimId,
        roundAt(head ?? round.baseCommitSha, round.pullRequest),
      );
    }

    let pullRequest = round.pullRequest;
    if (head && (writes.length > 0 || !pullRequest)) {
      const inRound = new Set(
        rows
          .filter(
            ({ state: rowFile }) =>
              rowFile.sent?.round === round.round &&
              rowFile.sent.blobSha !== rowFile.blobSha,
          )
          .map(({ state: rowFile }) => rowFile.path),
      );
      for (const write of writes) {
        if (write.blobSha === write.page.state.blobSha) {
          inRound.delete(write.repoPath);
        } else {
          inRound.add(write.repoPath);
        }
      }
      const text = pullRequestText(collection, context, [...inRound]);
      const opened = pullRequest
        ? await updateGitHubPullRequest(target, pullRequest.number, text)
        : (
            await openOrUpdateGitHubPullRequest(target, {
              ...text,
              head: round.branch,
              base: state.branch,
            })
          ).pullRequest;
      pullRequest = { number: opened.number, url: opened.url };
    }
    const finished = roundAt(head ?? round.baseCommitSha, pullRequest);
    await releaseClaim(link.sourceId, link.claimId, (current) => ({
      ...current,
      outgoing: finished,
    }));
    released = true;
    if (!round.pullRequest && pullRequest) {
      for (const { row, state: previous } of rows) {
        if (sentIn(previous, round.round)) changed.add(row.documentId);
      }
    }
    return result("sent", {
      changedDocumentIds: [...changed],
      committed: toCommit.length,
      refused,
      waiting,
      pullRequest,
    });
  } catch (error) {
    // coercion-ok: a failed send is logged and leaves its pages to the next sweep, which tries again.
    console.warn(
      `[github-source] sending edits for ${options.sourceId} failed:`,
      failure(error),
    );
    return result("error", { changedDocumentIds: [...changed] });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", endBudget);
    if (!released) await releaseClaim(link.sourceId, link.claimId);
  }
}

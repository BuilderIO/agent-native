import { createHash } from "node:crypto";

import type {
  ContentDatabaseSourceCapabilities,
  ContentGitHubSourceStatus,
} from "../shared/api.js";
import {
  githubFolderWebUrl,
  type GitHubFolderLocation,
  type GitHubSourceMode,
  type GitHubSourceProblemCode,
  type GitHubSourceSkipReason,
} from "../shared/github-source.js";

/** Most skipped files a link remembers for its status line. */
const MAX_REMEMBERED_SKIPS = 50;

/** A file the folder has that no row shows, and why. */
export interface GitHubSkippedFile {
  path: string;
  reason: GitHubSourceSkipReason;
}

/** A file skipped once it was read, with the blob it was read at. */
export interface GitHubReadSkip extends GitHubSkippedFile {
  blobSha: string;
}

/**
 * Everything a GitHub link keeps between syncs, stored under `github` in the
 * source's metadata. Rows keep their own blob SHA, so a sync that stops
 * partway resumes by comparing again rather than from a cursor.
 */
export interface GitHubSourceState extends GitHubFolderLocation {
  /** The workspace connection the link reads through. */
  connectionId: string | null;
  /** Who linked the folder; background syncs read GitHub as them. */
  linkedBy: string;
  /**
   * The workspace they linked it from. Their GitHub connection is saved
   * under it, so a collection with no workspace of its own, in a Personal
   * space, reads GitHub through this one.
   */
  linkedOrgId: string | null;
  linkedAt: string;
  mode: GitHubSourceMode;
  headEtag: string | null;
  syncedCommitSha: string | null;
  syncedAt: string | null;
  checkedAt: string | null;
  pendingCommitSha: string | null;
  progress: { done: number; total: number } | null;
  /**
   * Files a sync's time ran out on before the push in progress finished,
   * most recently cut short last. The next sync takes them after the rest,
   * in this order, so a slow file can't hold back the files after it or
   * another slow one.
   */
  cutShort: string[];
  files: number;
  /** Up to 50 skipped files; `skippedCount` says how many there are. */
  skipped: GitHubSkippedFile[];
  skippedCount: number;
  /**
   * Every file skipped once it was read, so later syncs pass each by while
   * its blob is unchanged rather than reading it again. One per Markdown
   * file at most, so a link never keeps more than 2,000.
   */
  readSkips: GitHubReadSkip[];
  /** Images rows couldn't store yet because file storage isn't set up or failed. */
  imagesWaiting: number;
  /**
   * Whether storage is set up but failed to save some of those images, so
   * the status line says so even when another problem stopped the sync.
   */
  imagesFailed: boolean;
  /**
   * Whether the last sync found file storage set up while images waited, so
   * a sync another problem stopped doesn't ask for storage that's there.
   */
  storageReady: boolean;
  problem: {
    code: GitHubSourceProblemCode;
    message: string;
    at: string;
  } | null;
  /** Lease held by the sync that's running, so two never overlap. */
  claim: { id: string; until: string } | null;
  /**
   * The branch Content's bot commits people's edits to, and its pull
   * request, in a link for review. Each round is one branch and one pull
   * request; a new round starts once the last pull request merges or closes.
   */
  outgoing?: GitHubOutgoingRound | null;
}

export interface GitHubOutgoingRound {
  round: number;
  branch: string;
  /** The commit on the linked branch the round's branch starts from. */
  baseCommitSha: string;
  /** The round's last commit. */
  headSha: string;
  /** Null until the pull request opens, which the next send tries again. */
  pullRequest: { number: number; url: string } | null;
  at: string;
  /**
   * A commit the bot made but may not have moved the branch to yet, with
   * what each row's record says once it has. The next send keeps it if the
   * branch got there, and drops it if not.
   */
  pending?: GitHubPendingCommit | null;
}

export interface GitHubPendingCommit {
  commitSha: string;
  at: string;
  /** Each row's sent version, by source row id, read with `readRowSent`. */
  rows: Record<string, unknown>;
}

export function githubSourceId(databaseId: string, sourceTable: string) {
  return `content_database_source_github_${createHash("sha256")
    .update(`${databaseId}:${sourceTable}`)
    .digest("hex")
    .slice(0, 32)}`;
}

/** View only: Content reads the folder and never writes to it. */
export function githubSourceCapabilities(): ContentDatabaseSourceCapabilities {
  return {
    canRefresh: true,
    canCreateChangeSets: false,
    canWriteFields: false,
    canWriteBody: false,
    canPush: false,
    canPull: true,
    canPublish: false,
    canDelete: false,
    canStageLocalRevision: false,
    liveWritesEnabled: false,
    readOnlyRefresh: true,
  };
}

export function githubSourceMetadataRecord(state: GitHubSourceState) {
  return {
    primaryKey: "path",
    titleField: "title",
    naturalKeyField: null,
    pushMode: "none",
    ...(state.mode === "review"
      ? {
          pushModeLabel: "Review",
          pushModeDescription:
            "Rows follow the GitHub folder and can be edited here. Each push merges with the edits people made.",
          notes:
            "Each Markdown file is a row. Its text, title and frontmatter columns can be edited; a push that changes what someone edited holds that row back.",
        }
      : {
          pushModeLabel: "View only",
          pushModeDescription:
            "Rows follow the GitHub folder. Edit the files in GitHub; Content updates after each push.",
          notes:
            "Each Markdown file is a row. Frontmatter fields are read-only columns; Content-only columns and comments stay editable.",
        }),
    readMode: "github-api",
    connectionId: state.connectionId,
    github: state,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function readOutgoingRound(value: unknown): GitHubOutgoingRound | null {
  const round = asRecord(value);
  if (
    !round ||
    typeof round.round !== "number" ||
    typeof round.branch !== "string" ||
    typeof round.baseCommitSha !== "string" ||
    typeof round.headSha !== "string"
  ) {
    return null;
  }
  const pullRequest = asRecord(round.pullRequest);
  return {
    round: round.round,
    branch: round.branch,
    baseCommitSha: round.baseCommitSha,
    headSha: round.headSha,
    pullRequest:
      pullRequest &&
      typeof pullRequest.number === "number" &&
      typeof pullRequest.url === "string"
        ? { number: pullRequest.number, url: pullRequest.url }
        : null,
    at: typeof round.at === "string" ? round.at : "",
    pending: readPendingCommit(round.pending),
  };
}

function readPendingCommit(value: unknown): GitHubPendingCommit | null {
  const pending = asRecord(value);
  const rows = asRecord(pending?.rows);
  return pending &&
    rows &&
    typeof pending.commitSha === "string" &&
    typeof pending.at === "string"
    ? { commitSha: pending.commitSha, at: pending.at, rows }
    : null;
}

function readSkippedFiles(
  value: unknown,
): Array<GitHubSkippedFile & { blobSha?: unknown }> {
  return (Array.isArray(value) ? value : []).flatMap((raw) => {
    const skip = asRecord(raw);
    if (
      !skip ||
      typeof skip.path !== "string" ||
      (skip.reason !== "mdx" &&
        skip.reason !== "too-large" &&
        skip.reason !== "not-text")
    ) {
      return [];
    }
    return [{ path: skip.path, reason: skip.reason, blobSha: skip.blobSha }];
  });
}

export function readGitHubSourceState(
  metadata: unknown,
): GitHubSourceState | null {
  const github = asRecord(asRecord(metadata)?.github);
  if (
    !github ||
    typeof github.owner !== "string" ||
    typeof github.repo !== "string" ||
    typeof github.branch !== "string" ||
    typeof github.path !== "string"
  ) {
    return null;
  }
  const progress = asRecord(github.progress);
  const problem = asRecord(github.problem);
  const claim = asRecord(github.claim);
  const skipped = readSkippedFiles(github.skipped).map(({ path, reason }) => ({
    path,
    reason,
  }));
  const readSkips = readSkippedFiles(github.readSkips).flatMap(
    (skip): GitHubReadSkip[] =>
      typeof skip.blobSha === "string"
        ? [{ path: skip.path, reason: skip.reason, blobSha: skip.blobSha }]
        : [],
  );
  return {
    owner: github.owner,
    repo: github.repo,
    branch: github.branch,
    path: github.path,
    connectionId: stringOrNull(github.connectionId),
    linkedBy: typeof github.linkedBy === "string" ? github.linkedBy : "",
    linkedOrgId: stringOrNull(github.linkedOrgId),
    linkedAt: typeof github.linkedAt === "string" ? github.linkedAt : "",
    mode: github.mode === "review" ? "review" : "view_only",
    headEtag: stringOrNull(github.headEtag),
    syncedCommitSha: stringOrNull(github.syncedCommitSha),
    syncedAt: stringOrNull(github.syncedAt),
    checkedAt: stringOrNull(github.checkedAt),
    pendingCommitSha: stringOrNull(github.pendingCommitSha),
    progress:
      progress &&
      typeof progress.done === "number" &&
      typeof progress.total === "number"
        ? { done: progress.done, total: progress.total }
        : null,
    cutShort: (Array.isArray(github.cutShort) ? github.cutShort : []).filter(
      (path): path is string => typeof path === "string",
    ),
    files: typeof github.files === "number" ? github.files : 0,
    skipped,
    skippedCount:
      typeof github.skippedCount === "number"
        ? github.skippedCount
        : skipped.length,
    readSkips,
    imagesWaiting:
      typeof github.imagesWaiting === "number" ? github.imagesWaiting : 0,
    imagesFailed: github.imagesFailed === true,
    storageReady: github.storageReady === true,
    problem:
      problem &&
      typeof problem.code === "string" &&
      typeof problem.message === "string"
        ? {
            code: problem.code as GitHubSourceProblemCode,
            message: problem.message,
            at: typeof problem.at === "string" ? problem.at : "",
          }
        : null,
    claim:
      claim && typeof claim.id === "string" && typeof claim.until === "string"
        ? { id: claim.id, until: claim.until }
        : null,
    outgoing: readOutgoingRound(github.outgoing),
  };
}

/** The first 50 skipped files in path order, which the status line lists. */
export function rememberedSkips(
  skipped: GitHubSkippedFile[],
): GitHubSkippedFile[] {
  return [...skipped]
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .slice(0, MAX_REMEMBERED_SKIPS)
    .map(({ path, reason }) => ({ path, reason }));
}

/** The status agents and the status line read; never includes the claim. */
export function githubSourceStatus(
  metadata: unknown,
): ContentGitHubSourceStatus | undefined {
  const state = readGitHubSourceState(metadata);
  if (!state) return undefined;
  return {
    owner: state.owner,
    repo: state.repo,
    branch: state.branch,
    path: state.path,
    folderUrl: githubFolderWebUrl(state),
    mode: state.mode,
    syncedCommitSha: state.syncedCommitSha,
    syncedAt: state.syncedAt,
    checkedAt: state.checkedAt,
    pendingCommitSha: state.pendingCommitSha,
    progress: state.progress,
    files: state.files,
    skipped: state.skipped.map(({ path, reason }) => ({ path, reason })),
    skippedCount: state.skippedCount,
    imagesWaiting: state.imagesWaiting,
    imagesFailed: state.imagesFailed,
    storageReady: state.storageReady,
    problem: state.problem,
  };
}

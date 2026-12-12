import { createHash } from "node:crypto";

import {
  GITHUB_API_BASE_URL,
  encodePathSegments,
  gitHubHeaders,
  readRecord,
  readString,
  repositoryPath,
  trimBaseUrl,
  type FetchLike,
  type GitHubRepositoryName,
} from "./github-api.js";
import type { GitHubAppToken } from "./github-app.js";

const MAX_ERROR_DETAIL_CHARS = 300;

/** The repository a write goes to and the token it is made with. */
export interface GitHubWriteTarget extends GitHubRepositoryName {
  token: string | GitHubAppToken;
  fetchImpl?: FetchLike | undefined;
  baseUrl?: string | undefined;
  signal?: AbortSignal | undefined;
}

/** A refusal a caller can recover from by re-reading what is there now. */
export type GitHubWriteConflict =
  | "branch-exists"
  | "not-fast-forward"
  | "pull-request-exists";

const CONFLICT_PATTERNS: Record<GitHubWriteConflict, RegExp> = {
  "branch-exists": /reference already exists/i,
  "not-fast-forward": /not a fast[ -]forward/i,
  "pull-request-exists": /pull request already exists/i,
};

/**
 * A failed GitHub write step. `detail` is the start of GitHub's own error
 * text, with the request's token removed.
 */
export class GitHubWriteError extends Error {
  readonly step: string;
  readonly status: number | null;
  readonly kind: "http" | "unexpected-response";
  readonly detail: string;
  readonly conflict: GitHubWriteConflict | null;

  constructor(input: {
    step: string;
    status: number | null;
    kind: "http" | "unexpected-response";
    detail: string;
    conflict?: GitHubWriteConflict | null;
  }) {
    const suffix = input.detail ? ` ${input.detail}` : "";
    super(
      input.kind === "http"
        ? `GitHub ${input.step} failed: HTTP ${input.status ?? "error"}${suffix}`
        : `GitHub ${input.step} returned an unexpected response:${suffix}`,
    );
    this.name = "GitHubWriteError";
    this.step = input.step;
    this.status = input.status;
    this.kind = input.kind;
    this.detail = input.detail;
    this.conflict = input.conflict ?? null;
  }
}

export interface GitHubTreeFile {
  path: string;
  /** The file's new blob, or null to delete the file. */
  blobSha: string | null;
  mode?: "100644" | "100755" | undefined;
}

export interface GitHubCommitPerson {
  name: string;
  email: string;
}

export interface GitHubPullRequestRef {
  number: number;
  url: string;
}

export interface GitHubPullRequestInput {
  title: string;
  body: string;
  /** The branch with the changes, in the target repository. */
  head: string;
  base: string;
  draft?: boolean | undefined;
}

interface SendOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  conflict?: GitHubWriteConflict;
  nullOnNotFound?: boolean;
}

function tokenValue(target: GitHubWriteTarget): string {
  return typeof target.token === "string"
    ? target.token
    : target.token.reveal();
}

function unexpected(step: string, detail: string): GitHubWriteError {
  return new GitHubWriteError({
    step,
    status: null,
    kind: "unexpected-response",
    detail,
  });
}

async function send(
  target: GitHubWriteTarget,
  step: string,
  path: string,
  options: SendOptions = {},
): Promise<unknown> {
  const fetchImpl = target.fetchImpl ?? fetch;
  const token = tokenValue(target);
  const hasBody = options.body !== undefined;
  const response = await fetchImpl(
    `${trimBaseUrl(target.baseUrl ?? GITHUB_API_BASE_URL)}${repositoryPath(target)}${path}`,
    {
      method: options.method ?? "GET",
      headers: gitHubHeaders(token, hasBody),
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
      ...(target.signal ? { signal: target.signal } : {}),
    },
  );
  if (response.status === 404 && options.nullOnNotFound) return null;
  if (!response.ok) {
    const text = await response.text();
    const detail = (token ? text.split(token).join("[redacted]") : text).slice(
      0,
      MAX_ERROR_DETAIL_CHARS,
    );
    const conflict =
      response.status === 422 &&
      options.conflict &&
      CONFLICT_PATTERNS[options.conflict].test(detail)
        ? options.conflict
        : null;
    throw new GitHubWriteError({
      step,
      status: response.status,
      kind: "http",
      detail,
      conflict,
    });
  }
  try {
    return await response.json();
  } catch {
    throw unexpected(step, "the body is not JSON");
  }
}

function sha(step: string, value: unknown): string {
  const found = readString(value);
  if (!found) throw unexpected(step, "it has no sha");
  return found;
}

function pullRequestRef(step: string, value: unknown): GitHubPullRequestRef {
  const body = readRecord(value);
  const number = body?.number;
  const url = readString(body?.html_url);
  if (typeof number !== "number" || !Number.isSafeInteger(number) || !url) {
    throw unexpected(step, "it has no pull request number and URL");
  }
  return { number, url };
}

/** The sha Git gives a file with these exact bytes. */
export function gitBlobSha(content: string | Uint8Array): string {
  const bytes = typeof content === "string" ? Buffer.from(content) : content;
  return createHash("sha1")
    .update(`blob ${bytes.byteLength}\0`)
    .update(bytes)
    .digest("hex");
}

/** The commit a branch points at, or null when the branch does not exist. */
export async function getGitHubBranchHead(
  target: GitHubWriteTarget,
  branch: string,
): Promise<string | null> {
  const step = "read branch";
  const body = await send(
    target,
    step,
    `/git/ref/heads/${encodePathSegments(branch)}`,
    { nullOnNotFound: true },
  );
  if (body === null) return null;
  return sha(step, readRecord(readRecord(body)?.object)?.sha);
}

export async function readGitHubCommit(
  target: GitHubWriteTarget,
  commitSha: string,
): Promise<{ sha: string; treeSha: string }> {
  const step = "read commit";
  const body = readRecord(
    await send(target, step, `/git/commits/${encodeURIComponent(commitSha)}`),
  );
  return {
    sha: sha(step, body?.sha),
    treeSha: sha(step, readRecord(body?.tree)?.sha),
  };
}

/**
 * Stores exact bytes as a blob, sent as base64 so line endings and byte-order
 * marks survive, and checks that GitHub's sha matches them.
 */
export async function createGitHubBlob(
  target: GitHubWriteTarget,
  content: string | Uint8Array,
): Promise<string> {
  const step = "create blob";
  const bytes =
    typeof content === "string"
      ? Buffer.from(content, "utf8")
      : Buffer.from(content);
  const body = readRecord(
    await send(target, step, "/git/blobs", {
      method: "POST",
      body: { content: bytes.toString("base64"), encoding: "base64" },
    }),
  );
  const stored = sha(step, body?.sha);
  const expected = gitBlobSha(bytes);
  if (stored !== expected) {
    throw unexpected(
      step,
      `GitHub stored ${stored}, but the content hashes to ${expected}`,
    );
  }
  return stored;
}

export async function createGitHubTree(
  target: GitHubWriteTarget,
  input: { baseTree: string; files: readonly GitHubTreeFile[] },
): Promise<string> {
  const step = "create tree";
  const body = readRecord(
    await send(target, step, "/git/trees", {
      method: "POST",
      body: {
        base_tree: input.baseTree,
        tree: input.files.map((file) => ({
          path: file.path,
          mode: file.mode ?? "100644",
          type: "blob",
          sha: file.blobSha,
        })),
      },
    }),
  );
  return sha(step, body?.sha);
}

/**
 * Creates a commit. Without an author, GitHub records the account the token
 * belongs to.
 */
export async function createGitHubCommit(
  target: GitHubWriteTarget,
  input: {
    message: string;
    treeSha: string;
    parents: readonly string[];
    author?: GitHubCommitPerson | undefined;
  },
): Promise<string> {
  const step = "create commit";
  const body = readRecord(
    await send(target, step, "/git/commits", {
      method: "POST",
      body: {
        message: input.message,
        tree: input.treeSha,
        parents: [...input.parents],
        ...(input.author ? { author: input.author } : {}),
      },
    }),
  );
  return sha(step, body?.sha);
}

/** Creates a branch; fails with the `branch-exists` conflict if it is there. */
export async function createGitHubBranch(
  target: GitHubWriteTarget,
  branch: string,
  commitSha: string,
): Promise<void> {
  await send(target, "create branch", "/git/refs", {
    method: "POST",
    body: { ref: `refs/heads/${branch}`, sha: commitSha },
    conflict: "branch-exists",
  });
}

/**
 * Moves a branch forward to a commit that descends from its head; fails with
 * the `not-fast-forward` conflict otherwise.
 */
export async function moveGitHubBranch(
  target: GitHubWriteTarget,
  branch: string,
  commitSha: string,
): Promise<void> {
  await send(
    target,
    "move branch",
    `/git/refs/heads/${encodePathSegments(branch)}`,
    {
      method: "PATCH",
      body: { sha: commitSha, force: false },
      conflict: "not-fast-forward",
    },
  );
}

export async function findOpenGitHubPullRequest(
  target: GitHubWriteTarget,
  input: { head: string; base: string },
): Promise<GitHubPullRequestRef | null> {
  const step = "find pull request";
  const query = new URLSearchParams({
    state: "open",
    head: `${target.owner}:${input.head}`,
    base: input.base,
  });
  const body = await send(target, step, `/pulls?${query.toString()}`);
  if (!Array.isArray(body)) throw unexpected(step, "it is not a list");
  const first: unknown = body.at(0);
  return first === undefined ? null : pullRequestRef(step, first);
}

export async function createGitHubPullRequest(
  target: GitHubWriteTarget,
  input: GitHubPullRequestInput,
): Promise<GitHubPullRequestRef> {
  const step = "open pull request";
  return pullRequestRef(
    step,
    await send(target, step, "/pulls", {
      method: "POST",
      body: {
        title: input.title,
        body: input.body,
        head: input.head,
        base: input.base,
        ...(input.draft === undefined ? {} : { draft: input.draft }),
      },
      conflict: "pull-request-exists",
    }),
  );
}

export async function updateGitHubPullRequest(
  target: GitHubWriteTarget,
  pullRequestNumber: number,
  input: { title?: string | undefined; body?: string | undefined },
): Promise<GitHubPullRequestRef> {
  const step = "update pull request";
  return pullRequestRef(
    step,
    await send(target, step, `/pulls/${pullRequestNumber}`, {
      method: "PATCH",
      body: {
        ...(input.title === undefined ? {} : { title: input.title }),
        ...(input.body === undefined ? {} : { body: input.body }),
      },
    }),
  );
}

/**
 * Opens a pull request for `head`, or updates the title and body of the one
 * already open for it.
 */
export async function openOrUpdateGitHubPullRequest(
  target: GitHubWriteTarget,
  input: GitHubPullRequestInput,
): Promise<{ pullRequest: GitHubPullRequestRef; created: boolean }> {
  const update = async (existing: GitHubPullRequestRef) => ({
    pullRequest: await updateGitHubPullRequest(target, existing.number, {
      title: input.title,
      body: input.body,
    }),
    created: false,
  });
  const existing = await findOpenGitHubPullRequest(target, input);
  if (existing) return update(existing);
  try {
    return {
      pullRequest: await createGitHubPullRequest(target, input),
      created: true,
    };
  } catch (error) {
    if (
      !(error instanceof GitHubWriteError) ||
      error.conflict !== "pull-request-exists"
    ) {
      throw error;
    }
    const raced = await findOpenGitHubPullRequest(target, input);
    if (!raced) throw error;
    return update(raced);
  }
}

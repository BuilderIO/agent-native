import { randomUUID } from "node:crypto";

import { getDbExec } from "@agent-native/core/db";
import { listMirroredResourceIds } from "@agent-native/core/review";
import { getSetting, mutateSetting } from "@agent-native/core/settings";
import { asc, gt, inArray } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  copyDocumentComments,
  DOCUMENT_COMMENTS_REVIEW_RESOURCE,
  prepareDocumentCommentMirror,
} from "./document-comment-mirror.js";

export const DOCUMENT_COMMENT_COPY_SWEEP_ID = "content-document-comment-copy";

export const DOCUMENT_COMMENT_COPY_STATE_KEY =
  "content-document-comment-copy-v2";

const PAGE_BATCH = 50;

const DEADLINE_MARGIN_MS = 10_000;

const MAX_ATTEMPTS = 5;

const MAX_LISTED = 50;

const STAGES = ["content", "kit", "done"] as const;

type CopyState = {
  stage: (typeof STAGES)[number];
  after: string;
  failing: { documentId: string; attempts: number } | null;
  pages: number;
  comments: number;
  differences: string[];
  failed: string[];
  run: { id: string; leaseUntil: string } | null;
};

export type DocumentCommentCopyReport =
  | { status: "done" | "busy" | "lease_lost" }
  | ({ status: "ran" } & Omit<CopyState, "run">);

class CopyLeaseLost extends Error {}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function list(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function parseState(value: Record<string, unknown> | null): CopyState {
  const run = record(value?.run);
  const failing = record(value?.failing);
  return {
    stage: STAGES.find((stage) => stage === value?.stage) ?? "content",
    after: text(value?.after),
    failing: failing
      ? {
          documentId: text(failing.documentId),
          attempts: count(failing.attempts),
        }
      : null,
    pages: count(value?.pages),
    comments: count(value?.comments),
    differences: list(value?.differences),
    failed: list(value?.failed),
    run: run ? { id: text(run.id), leaseUntil: text(run.leaseUntil) } : null,
  };
}

function leased(state: CopyState, now: number): boolean {
  return state.run !== null && Date.parse(state.run.leaseUntil) > now;
}

export async function nextDocumentCommentCopyDueAt(): Promise<number | null> {
  const state = parseState(await getSetting(DOCUMENT_COMMENT_COPY_STATE_KEY));
  if (state.stage === "done") return null;
  const now = Date.now();
  return state.run && leased(state, now)
    ? Date.parse(state.run.leaseUntil)
    : now;
}

async function nextPages(state: CopyState): Promise<string[]> {
  if (state.stage === "kit") {
    return listMirroredResourceIds(DOCUMENT_COMMENTS_REVIEW_RESOURCE, {
      after: state.after,
      limit: PAGE_BATCH,
    });
  }
  // guard:allow-unscoped — the copy covers every Page with comments, and reads only their IDs.
  const pages = await getDb()
    .selectDistinct({ documentId: schema.documentComments.documentId })
    .from(schema.documentComments)
    .where(gt(schema.documentComments.documentId, state.after))
    .orderBy(asc(schema.documentComments.documentId))
    .limit(PAGE_BATCH);
  return pages.map(({ documentId }) => documentId);
}

async function pagesLeftToCopy(
  state: CopyState,
  pages: readonly string[],
): Promise<Set<string>> {
  if (state.stage === "content") return new Set(pages);
  // guard:allow-unscoped — the copy covers every Page with comments, and reads only their IDs.
  const copied = await getDb()
    .selectDistinct({ documentId: schema.documentComments.documentId })
    .from(schema.documentComments)
    .where(inArray(schema.documentComments.documentId, [...pages]));
  const held = new Set(copied.map(({ documentId }) => documentId));
  return new Set(pages.filter((documentId) => !held.has(documentId)));
}

function listed(entries: string[], added: string): string[] {
  return entries.length < MAX_LISTED ? [...entries, added] : entries;
}

async function copiedOrGaveUp(
  state: CopyState,
  documentId: string,
): Promise<boolean> {
  try {
    const copied = await copyDocumentComments(documentId);
    state.pages += 1;
    state.comments += copied.comments;
    for (const { id, problem, fields } of copied.differences) {
      const difference = `${documentId} ${id} ${problem}${fields ? ` ${fields.join(",")}` : ""}`;
      console.error(
        `[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] the review kit's copy differs: ${difference}`,
      );
      state.differences = listed(state.differences, difference);
    }
  } catch (error) {
    const earlier =
      state.failing?.documentId === documentId ? state.failing.attempts : 0;
    const attempts = earlier + 1;
    state.failing = { documentId, attempts };
    console.warn(
      `[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] page ${documentId} failed (attempt ${attempts} of ${MAX_ATTEMPTS}):`,
      error instanceof Error ? error.message : error,
    );
    if (attempts < MAX_ATTEMPTS) return false;
    console.error(
      `[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] page ${documentId} left out`,
    );
    state.failed = listed(state.failed, documentId);
  }
  return true;
}

export async function runDocumentCommentCopySweep(context: {
  deadlineAt: number;
  signal?: AbortSignal | undefined;
}): Promise<DocumentCommentCopyReport> {
  const lease = {
    id: randomUUID(),
    leaseUntil: new Date(context.deadlineAt).toISOString(),
  };
  const state = parseState(
    await mutateSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, (current) => {
      const saved = parseState(current);
      return saved.stage === "done" || leased(saved, Date.now())
        ? saved
        : { ...saved, run: lease };
    }),
  );
  if (state.stage === "done") return { status: "done" };
  if (state.run?.id !== lease.id) return { status: "busy" };

  const save = (run: CopyState["run"]) =>
    mutateSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, (current) => {
      if (parseState(current).run?.id !== lease.id) throw new CopyLeaseLost();
      return { ...state, run };
    });
  const outOfTime = () =>
    context.signal?.aborted === true ||
    Date.now() >= context.deadlineAt - DEADLINE_MARGIN_MS;

  try {
    let copying = true;
    while (copying && state.stage !== "done") {
      const pages = await nextPages(state);
      const left = await pagesLeftToCopy(state, pages);
      for (const documentId of pages) {
        if (outOfTime()) {
          copying = false;
          break;
        }
        if (
          left.has(documentId) &&
          !(await copiedOrGaveUp(state, documentId))
        ) {
          copying = false;
          break;
        }
        state.after = documentId;
        state.failing = null;
      }
      if (copying && pages.length < PAGE_BATCH) {
        state.stage = state.stage === "content" ? "kit" : "done";
        state.after = "";
      }
      if (copying && state.stage !== "done") await save(lease);
    }
    await save(null);
  } catch (error) {
    if (error instanceof CopyLeaseLost) return { status: "lease_lost" };
    throw error;
  }
  const { run: _run, ...copied } = state;
  const report = { status: "ran", ...copied } as const;
  console.info(`[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] ${JSON.stringify(report)}`);
  return report;
}

const CHANGED_PAGES_SQL = `SELECT c.document_id
    FROM document_comments c
    JOIN documents d ON d.id = c.document_id
    LEFT JOIN agent_review_comments k
      ON k.id = c.id AND k.resource_type = ? AND k.deleted_at IS NULL
   WHERE k.id IS NULL
      OR k.updated_at <> c.updated_at
      OR (k.status = 'resolved') <> (c.resolved <> 0)
   UNION
  SELECT k.resource_id
    FROM agent_review_comments k
   WHERE k.resource_type = ? AND k.deleted_at IS NULL
     AND NOT EXISTS (
       SELECT 1 FROM document_comments c
        WHERE c.id = k.id AND c.document_id = k.resource_id)
   UNION
  SELECT k.resource_id
    FROM document_comment_reactions r
    JOIN agent_review_comments k
      ON k.id = r.comment_id AND k.resource_type = ? AND k.deleted_at IS NULL
   WHERE NOT EXISTS (
     SELECT 1 FROM agent_review_comment_reactions o
      WHERE o.comment_id = r.comment_id
        AND o.actor_email = r.actor_email AND o.reaction = r.reaction)
   UNION
  SELECT k.resource_id
    FROM agent_review_comment_reactions r
    JOIN agent_review_comments k
      ON k.id = r.comment_id AND k.resource_type = ? AND k.deleted_at IS NULL
   WHERE NOT EXISTS (
     SELECT 1 FROM document_comment_reactions o
      WHERE o.comment_id = r.comment_id
        AND o.actor_email = r.actor_email AND o.reaction = r.reaction)`;

export interface ChangedCommentsCopy {
  pages: number;
  failed: string[];
}

const RELEASE_ATTEMPTS = 4;

const RELEASE_RETRY_MS = 500;

async function pagesNotCopied(pages: readonly string[]): Promise<string[]> {
  const failed: string[] = [];
  for (const documentId of pages) {
    try {
      await copyDocumentComments(documentId);
    } catch (error) {
      failed.push(documentId);
      console.warn(
        `[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] page ${documentId} failed at release:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  return failed;
}

export async function copyChangedDocumentComments(): Promise<ChangedCommentsCopy> {
  await prepareDocumentCommentMirror();
  // guard:allow-unscoped — the copy covers every Page with comments, and reads only their IDs.
  const { rows } = await getDbExec().execute({
    sql: CHANGED_PAGES_SQL,
    args: Array.from({ length: 4 }, () => DOCUMENT_COMMENTS_REVIEW_RESOURCE),
  });
  const pages = rows.map((row) => String(row.document_id));
  let failed = await pagesNotCopied(pages);
  for (let retry = 1; failed.length && retry < RELEASE_ATTEMPTS; retry += 1) {
    const wait = retry * RELEASE_RETRY_MS;
    await new Promise((resolve) => setTimeout(resolve, wait));
    failed = await pagesNotCopied(failed);
  }
  return { pages: pages.length, failed };
}

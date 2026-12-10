import { randomUUID } from "node:crypto";

import { listMirroredResourceIds } from "@agent-native/core/review";
import { getSetting, mutateSetting } from "@agent-native/core/settings";
import { asc, gt, inArray } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  copyDocumentComments,
  DOCUMENT_COMMENTS_REVIEW_RESOURCE,
} from "./document-comment-mirror.js";

// Comments written before Content started copying them to the review kit.
// This copies every Page's once, a minute's sweep at a time, then checks the
// Pages only the kit has comments for.

export const DOCUMENT_COMMENT_COPY_SWEEP_ID = "content-document-comment-copy";

export const DOCUMENT_COMMENT_COPY_STATE_KEY =
  "content-document-comment-copy-v1";

const PAGE_BATCH = 50;

const DEADLINE_MARGIN_MS = 10_000;

const MAX_ATTEMPTS = 5;

/** How many of the Pages that went wrong the saved state names. */
const MAX_LISTED = 50;

const STAGES = ["content", "kit", "done"] as const;

type CopyState = {
  stage: (typeof STAGES)[number];
  /** The last Page this stage finished with. */
  after: string;
  /** How often the next Page has failed. */
  attempts: number;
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

function parseState(value: Record<string, unknown> | null): CopyState {
  const run =
    value?.run && typeof value.run === "object"
      ? (value.run as Record<string, unknown>)
      : null;
  return {
    stage: STAGES.find((stage) => stage === value?.stage) ?? "content",
    after: text(value?.after),
    attempts: count(value?.attempts),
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

/** The first stage copied the Pages Content has comments for. */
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

/** Copies one Page, and says whether to go on to the next. */
async function copyPage(state: CopyState, documentId: string) {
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
    state.attempts += 1;
    console.warn(
      `[${DOCUMENT_COMMENT_COPY_SWEEP_ID}] page ${documentId} failed (attempt ${state.attempts} of ${MAX_ATTEMPTS}):`,
      error instanceof Error ? error.message : error,
    );
    // A comment on it is being changed, or the database is struggling: the
    // next sweep tries again.
    if (state.attempts < MAX_ATTEMPTS) return false;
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
  let claim = null as CopyState | null;
  await mutateSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, (current) => {
    claim = parseState(current);
    return claim.stage === "done" || leased(claim, Date.now())
      ? claim
      : { ...claim, run: lease };
  });
  if (!claim) throw new Error("The comment copy's claim recorded no answer.");
  const state: CopyState = claim;
  if (state.stage === "done") return { status: "done" };
  if (leased(state, Date.now())) return { status: "busy" };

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
        if (left.has(documentId) && !(await copyPage(state, documentId))) {
          copying = false;
          break;
        }
        state.after = documentId;
        state.attempts = 0;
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

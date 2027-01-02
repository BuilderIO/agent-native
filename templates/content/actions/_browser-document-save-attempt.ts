import { createHash } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { and, eq } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import type { LiveCopyBodySave } from "../shared/api.js";

export interface BrowserSaveAttemptConfirmation {
  attemptId: string;
  result: "applied" | "replayed" | "live_copy" | "displaced-preserved";
  revision: string;
  updatedAt: string;
  softDeletedDatabaseIds?: string[];
  bodySave?: LiveCopyBodySave;
  displacedCheckpointId?: string;
}

export interface BrowserSaveAttemptPreservation {
  kind: "preservation-required";
  attemptId: string;
  result: "applied" | "replayed";
  revision: string;
  updatedAt: string;
  reason: "structure" | "provenance";
  checkpointId: string;
}

export type BrowserSaveAttemptResult =
  | BrowserSaveAttemptConfirmation
  | BrowserSaveAttemptPreservation;

export function browserSavePayloadDigest(payload: unknown): string {
  return `sha256:${createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")}`;
}

export async function findBrowserSaveAttempt(args: {
  db: ReturnType<typeof getDb>;
  documentId: string;
  actorEmail: string;
  orgId: string;
  attemptId: string;
}) {
  const [stored] = await args.db
    .select()
    .from(schema.documentBrowserSaveAttempts)
    .where(
      and(
        eq(schema.documentBrowserSaveAttempts.documentId, args.documentId),
        eq(schema.documentBrowserSaveAttempts.actorEmail, args.actorEmail),
        eq(schema.documentBrowserSaveAttempts.orgId, args.orgId),
        eq(schema.documentBrowserSaveAttempts.attemptId, args.attemptId),
      ),
    )
    .limit(1);
  return stored;
}

export function readBrowserSaveAttempt(
  stored: typeof schema.documentBrowserSaveAttempts.$inferSelect,
  payloadDigest?: string | readonly string[],
): BrowserSaveAttemptResult {
  const acceptedDigests =
    typeof payloadDigest === "string"
      ? [payloadDigest]
      : payloadDigest
        ? [...payloadDigest]
        : [];
  if (
    acceptedDigests.length > 0 &&
    !acceptedDigests.includes(stored.payloadDigest)
  ) {
    throw new ActionContractError(
      "This browser save attempt ID was already used for a different payload.",
      { errorCode: "BROWSER_SAVE_ATTEMPT_REUSED", statusCode: 409 },
    );
  }
  const result = JSON.parse(stored.resultJson) as {
    kind?: unknown;
    result?: unknown;
    revision?: unknown;
    updatedAt?: unknown;
    reason?: unknown;
    checkpointId?: unknown;
    displacedCheckpointId?: unknown;
    softDeletedDatabaseIds?: unknown;
    bodySave?: unknown;
  };
  if (
    typeof result.revision !== "string" ||
    typeof result.updatedAt !== "string"
  ) {
    throw new ActionContractError(
      "The stored browser save receipt is inconsistent.",
      { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
    );
  }
  if (result.kind === "preservation-required") {
    if (
      (result.reason !== "structure" && result.reason !== "provenance") ||
      typeof result.checkpointId !== "string" ||
      !result.checkpointId
    ) {
      throw new ActionContractError(
        "The stored browser preservation receipt is inconsistent.",
        { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
      );
    }
    return {
      kind: "preservation-required",
      attemptId: stored.attemptId,
      result: "replayed",
      revision: result.revision,
      updatedAt: result.updatedAt,
      reason: result.reason,
      checkpointId: result.checkpointId,
    };
  }
  if (result.kind !== undefined) {
    throw new ActionContractError(
      "The stored browser save receipt has an unknown outcome.",
      { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
    );
  }
  if (
    result.softDeletedDatabaseIds !== undefined &&
    (!Array.isArray(result.softDeletedDatabaseIds) ||
      result.softDeletedDatabaseIds.some((id) => typeof id !== "string"))
  ) {
    throw new ActionContractError(
      "The stored browser save receipt has invalid database IDs.",
      { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
    );
  }
  if (result.bodySave !== undefined && !isLiveCopyBodySave(result.bodySave)) {
    throw new ActionContractError(
      "The stored browser save receipt has an invalid live-copy body save.",
      { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
    );
  }
  if (
    result.displacedCheckpointId !== undefined &&
    (typeof result.displacedCheckpointId !== "string" ||
      !result.displacedCheckpointId)
  ) {
    throw new ActionContractError(
      "The stored browser save receipt has an invalid displaced checkpoint ID.",
      { errorCode: "BROWSER_SAVE_RECEIPT_INVALID", statusCode: 500 },
    );
  }
  if (result.result === "displaced-preserved") {
    return {
      attemptId: stored.attemptId,
      result: "displaced-preserved",
      revision: result.revision,
      updatedAt: result.updatedAt,
      ...(result.softDeletedDatabaseIds !== undefined
        ? { softDeletedDatabaseIds: result.softDeletedDatabaseIds as string[] }
        : {}),
      ...(typeof result.displacedCheckpointId === "string"
        ? { displacedCheckpointId: result.displacedCheckpointId }
        : {}),
    };
  }
  return {
    attemptId: stored.attemptId,
    result: "replayed",
    revision: result.revision,
    updatedAt: result.updatedAt,
    softDeletedDatabaseIds: result.softDeletedDatabaseIds as
      | string[]
      | undefined,
    ...(result.bodySave ? { bodySave: result.bodySave } : {}),
  };
}

function isLiveCopyBodySave(value: unknown): value is LiveCopyBodySave {
  const save = value as Partial<LiveCopyBodySave> | null;
  return (
    typeof save === "object" &&
    save !== null &&
    save.status === "live_copy" &&
    typeof save.matchesLiveCopy === "boolean" &&
    Number.isSafeInteger(save.bodyRevision) &&
    Number.isSafeInteger(save.collabVersion)
  );
}

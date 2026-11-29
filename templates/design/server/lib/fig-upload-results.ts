import { and, eq, gt, lte } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

const table = schema.figUploadResults;
const retentionMs = 60 * 60 * 1000;

export interface FigUploadKey {
  designId: string;
  ownerEmail: string;
  uploadId: string;
}

function identify(key: FigUploadKey) {
  return and(
    eq(table.designId, key.designId),
    eq(table.ownerEmail, key.ownerEmail),
    eq(table.uploadId, key.uploadId),
  );
}

export async function getFigUploadResult(key: FigUploadKey) {
  const receipts = await getDb()
    .select({ result: table.result })
    .from(table)
    .where(and(identify(key), gt(table.expiresAt, new Date().toISOString())))
    .limit(1);
  return receipts.length ? receipts[0].result : null;
}

export async function claimFigUpload(key: FigUploadKey) {
  const now = Date.now();
  return getDb().transaction(async (tx) => {
    await tx
      .delete(table)
      .where(lte(table.expiresAt, new Date(now).toISOString()));
    const claimed = await tx
      .insert(table)
      .values({ ...key, expiresAt: new Date(now + retentionMs).toISOString() })
      .onConflictDoNothing()
      .returning({ expiresAt: table.expiresAt });
    return claimed[0]?.expiresAt;
  });
}

export async function finishFigUpload(
  key: FigUploadKey,
  claimExpiresAt: string,
  result: Record<string, unknown>,
) {
  const completed = await getDb()
    .update(table)
    .set({
      result,
      expiresAt: new Date(Date.now() + retentionMs).toISOString(),
    })
    .where(and(identify(key), eq(table.expiresAt, claimExpiresAt)))
    .returning({ uploadId: table.uploadId });
  if (!completed.length)
    throw new Error("The upload result could not be confirmed.");
}

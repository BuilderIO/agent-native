import { timingSafeEqual } from "node:crypto";

import { createError, defineEventHandler, getHeader } from "h3";

import { runBrainExportSweepOnce } from "../../../../jobs/brain-export.js";
import { runTransactionalEmailsOnce } from "../../../../jobs/transactional-emails.js";
import { recoverIdleTrackUploads } from "../../../../lib/rich-track-recovery.js";
import { reapExpiredUploads } from "../../../../lib/upload-lease.js";

declare global {
  var __AGENT_NATIVE_CLIPS_BRAIN_EXPORT_SCHEDULED_RUNTIME__:
    | boolean
    | undefined;
}

function productionLike() {
  return (
    process.env.NODE_ENV === "production" || process.env.NETLIFY === "true"
  );
}

function headerMatchesSecret(header: string | undefined, secret: string) {
  const expected = `Bearer ${secret}`;
  const value = header?.trim() ?? "";
  return (
    value.length === expected.length &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected))
  );
}

export default defineEventHandler(async (event) => {
  const scheduled =
    globalThis.__AGENT_NATIVE_CLIPS_BRAIN_EXPORT_SCHEDULED_RUNTIME__ === true;
  const secret = process.env.CLIPS_BRAIN_EXPORT_JOBS_SECRET?.trim(); // guard:allow-env-credential — deployment scheduler route secret
  if (!secret && productionLike() && !scheduled)
    throw createError({
      statusCode: 503,
      statusMessage: "CLIPS_BRAIN_EXPORT_JOBS_SECRET is required",
    });
  if (
    secret &&
    !scheduled &&
    !headerMatchesSecret(getHeader(event, "authorization"), secret)
  )
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  const [uploads, tracks, transactionalEmails, brainExport] =
    await Promise.allSettled([
      reapExpiredUploads(),
      recoverIdleTrackUploads(),
      runTransactionalEmailsOnce().catch((error) => {
        console.error("[transactional-emails] scheduled run failed:", error);
        return null;
      }),
      runBrainExportSweepOnce(),
    ]);
  const failures = [
    ["uploads", uploads],
    ["track-recovery", tracks],
    ["brain-export", brainExport],
  ] as const;
  const failedJobs: string[] = [];
  for (const [name, result] of failures) {
    if (result.status === "rejected") {
      failedJobs.push(name);
      console.error(`[${name}] scheduled run failed:`, result.reason);
    }
  }
  if (
    uploads.status === "rejected" ||
    tracks.status === "rejected" ||
    brainExport.status === "rejected"
  ) {
    throw createError({
      statusCode: 500,
      statusMessage: `Scheduled Clips jobs failed: ${failedJobs.join(", ")}`,
    });
  }
  return {
    ok: true,
    uploads: uploads.value,
    tracks: tracks.value,
    transactionalEmails:
      transactionalEmails.status === "fulfilled"
        ? transactionalEmails.value
        : null,
  };
});

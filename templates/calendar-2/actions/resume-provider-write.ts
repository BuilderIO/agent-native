import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { ProviderWriteRejectedError } from "@agent-native/core/provider-api/write-queue";
import { z } from "zod";

import { resumeCalendarProviderWrite } from "../server/calendar-provider-writes.js";
import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

const errors = defineActionErrors(
  "provider_write_unavailable",
  "provider_write_forbidden",
  "provider_write_not_found",
  "provider_write_rejected",
);
const accessRejectionReasons = new Set([
  "caller_mismatch",
  "connection_unavailable",
  "grant_revoked",
]);
const retryableRejectionReasons = new Set([
  "foreground_required",
  "write_context_unreadable",
  "admission_unavailable",
  "failed_before_dispatch",
]);

export default defineAction({
  description:
    "Check a queued calendar change by the _providerWrite.id returned from manage-event or create-event. The scheduled worker completes eligible writes. A queued or uncertain result is not a completed change.",
  schema: z.object({
    id: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .describe("The queued provider write id."),
  }),
  outputSchema: z.record(z.string(), z.unknown()),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false, // maintenance tooling for queued provider writes
  errors,
  run: async ({ id }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    try {
      return await withCallerOrgContext(ownerEmail, () =>
        resumeCalendarProviderWrite(id, ownerEmail),
      );
    } catch (error) {
      if (error instanceof ProviderWriteRejectedError) {
        if (error.reason === "write_not_found")
          return errors.fail(
            "The queued calendar change could not be found.",
            "provider_write_not_found",
            { statusCode: 404 },
          );
        if (accessRejectionReasons.has(error.reason))
          return errors.fail(
            "Calendar access is no longer available for this change.",
            "provider_write_forbidden",
            { statusCode: 403 },
          );
        if (!retryableRejectionReasons.has(error.reason))
          return errors.fail(
            "The provider rejected this queued calendar change.",
            "provider_write_rejected",
            { statusCode: 422 },
          );
      }
      return errors.fail(
        "The queued calendar change is temporarily unavailable.",
        "provider_write_unavailable",
        { statusCode: 503 },
      );
    }
  },
});

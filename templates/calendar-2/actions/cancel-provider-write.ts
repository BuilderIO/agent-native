import {
  defineAction,
  defineActionErrors,
  isActionContractError,
} from "@agent-native/core/action";
import { ProviderWriteRejectedError } from "@agent-native/core/provider-api/write-queue";
import { z } from "zod";

import { cancelCalendarProviderWrite } from "../server/calendar-provider-writes.js";
import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

const errors = defineActionErrors(
  "provider_write_unavailable",
  "provider_write_forbidden",
  "provider_write_not_found",
  "provider_write_not_queued",
);
export default defineAction({
  description:
    "Stop future attempts for a queued calendar change only when the person explicitly chooses to cancel it. This does not undo earlier provider effects. An active or completed change cannot be cancelled here; verify the calendar before retrying.",
  schema: z.object({ id: z.string().regex(/^[a-f0-9]{64}$/) }),
  outputSchema: z.record(z.string(), z.unknown()),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // maintenance tooling for queued provider writes
  errors,
  run: async ({ id }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    try {
      return await withCallerOrgContext(ownerEmail, () =>
        cancelCalendarProviderWrite(id, ownerEmail),
      );
    } catch (error) {
      if (error instanceof ProviderWriteRejectedError) {
        if (error.reason === "write_not_found")
          return errors.fail(
            "The queued calendar change could not be found.",
            "provider_write_not_found",
            { statusCode: 404 },
          );
        return errors.fail(
          "Calendar access is no longer available for this change.",
          "provider_write_forbidden",
          { statusCode: 403 },
        );
      }
      if (
        isActionContractError(error) &&
        error.errorCode === "provider_write_not_queued"
      )
        return errors.fail(
          "This change is no longer queued. Verify the calendar before retrying.",
          "provider_write_not_queued",
          { statusCode: 409 },
        );
      return errors.fail(
        "The queued calendar change is temporarily unavailable.",
        "provider_write_unavailable",
        { statusCode: 503 },
      );
    }
  },
});

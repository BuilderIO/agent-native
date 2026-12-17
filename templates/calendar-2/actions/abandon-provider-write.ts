import {
  defineAction,
  defineActionErrors,
  isActionContractError,
} from "@agent-native/core/action";
import { ProviderWriteRejectedError } from "@agent-native/core/provider-api/write-queue";
import { z } from "zod";

import { abandonCalendarProviderWrite } from "../server/calendar-provider-writes.js";
import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

const errors = defineActionErrors(
  "provider_write_unavailable",
  "provider_write_forbidden",
  "provider_write_not_found",
  "provider_write_not_uncertain",
);

export default defineAction({
  description:
    "Stop tracking an uncertain calendar change only when the person explicitly chooses to abandon it after verifying the calendar. This releases later queued changes. It does not undo or retry the provider operation.",
  schema: z.object({ id: z.string().regex(/^[a-f0-9]{64}$/) }),
  outputSchema: z.record(z.string(), z.unknown()),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // maintenance tooling for uncertain write queue recovery
  errors,
  run: async ({ id }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    try {
      return await withCallerOrgContext(ownerEmail, () =>
        abandonCalendarProviderWrite(id, ownerEmail),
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
        error.errorCode === "provider_write_not_uncertain"
      )
        return errors.fail(
          "Only an uncertain calendar change can be abandoned.",
          "provider_write_not_uncertain",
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

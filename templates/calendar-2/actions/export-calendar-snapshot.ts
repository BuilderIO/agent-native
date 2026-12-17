import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { calendarSnapshotFile } from "../server/calendar-snapshot-file.js";
import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_SNAPSHOT_INPUT_BYTES,
  calendarSnapshotFileSchema,
  calendarSnapshotSchema,
} from "../shared/calendar-snapshot-export.js";

export default defineAction({
  description:
    "Export a supplied saved standalone event snapshot as ICS without reading or changing calendars. Timed values use UTC; all-day dates must be explicit. Missing UIDs receive stable caller-scoped copy IDs.",
  schema: z
    .object({
      snapshot: calendarSnapshotSchema.describe(
        "Untrusted cached saved-event snapshot; recurring, special, draft and ambiguous all-day events are unsupported.",
      ),
    })
    .strict(),
  outputSchema: calendarSnapshotFileSchema,
  http: { method: "POST" },
  readOnly: true,
  maxBodyBytes: CALENDAR_SNAPSHOT_INPUT_BYTES + 1024,
  mcpTool: false, // maintenance tooling for in-app ICS snapshot export
  run: ({ snapshot }, ctx) =>
    calendarSnapshotFile(
      snapshot,
      requireUserEmail(ctx?.userEmail).trim().toLowerCase(),
    ),
});

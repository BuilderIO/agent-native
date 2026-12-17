import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { calendarSnapshotBundleFile } from "../server/calendar-snapshot-file.js";
import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_SNAPSHOT_BUNDLE_BYTES,
  calendarSnapshotBundleSchema,
  calendarSnapshotFileSchema,
} from "../shared/calendar-snapshot-export.js";

export default defineAction({
  description:
    "Export a supplied selection of saved event snapshots as one ICS file without reading or changing calendars. Every selected event becomes one event in the file; timed values use UTC and all-day dates must be explicit. Missing UIDs receive stable caller-scoped copy IDs.",
  schema: z
    .object({
      snapshots: calendarSnapshotBundleSchema.describe(
        "Untrusted cached saved-event snapshots for the current selection; recurring, special, draft and ambiguous all-day events are unsupported.",
      ),
    })
    .strict(),
  outputSchema: calendarSnapshotFileSchema,
  http: { method: "POST" },
  readOnly: true,
  maxBodyBytes: CALENDAR_SNAPSHOT_BUNDLE_BYTES + 1024,
  mcpTool: false, // maintenance tooling for in-app ICS snapshot export
  run: ({ snapshots }, ctx) =>
    calendarSnapshotBundleFile(
      snapshots,
      requireUserEmail(ctx?.userEmail).trim().toLowerCase(),
    ),
});

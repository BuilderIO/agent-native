import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  collectFrameChanges,
  readStatusByKey,
} from "../server/lib/build-frame-changes.js";
import { BUILD_STATUSES } from "../shared/build-status.js";

const anchor = z.object({
  file: z.string(),
  line: z.number(),
  column: z.number(),
});

const change = z.object({
  frameId: z.string(),
  nodeId: z.string(),
  anchor: anchor.optional(),
  property: z.string(),
  before: z.string(),
  after: z.string(),
  scope: z.union([
    z.literal("all-copies"),
    z.object({ copyIndex: z.number() }),
  ]),
  placedAfter: anchor.optional(),
  lookalikes: z.number().optional(),
  fromData: z.boolean().optional(),
  inherited: z.literal(true).optional(),
  rule: z.literal(true).optional(),
  author: z
    .union([
      z.object({ kind: z.literal("user") }),
      z.object({ kind: z.literal("agent"), runId: z.string() }),
    ])
    .optional(),
});

export default defineAction({
  description:
    "List the waiting changes of every saved copy in a design: each copy compared with the capture it was made from, covering text, variant, inline styles, class, style rules, added and removed elements, with the author (user or agent run) and build status of each.",
  schema: z.object({ designId: z.string() }),
  outputSchema: z.object({
    changes: z.array(change),
    statusByKey: z.record(z.string(), z.enum(BUILD_STATUSES)),
    savedHashByFrame: z.record(z.string(), z.string()),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await requireAnStudio();
    await assertAccess("design", designId, "viewer");
    return {
      ...(await collectFrameChanges(designId)),
      statusByKey: await readStatusByKey(designId),
    };
  },
});

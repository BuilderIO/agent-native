import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  calendarExperienceProfile,
  profileStateSchema,
} from "../server/experience-profile.js";

export default defineAction({
  description: "Read the current user's Calendar experience profile.",
  schema: z.object({}),
  outputSchema: profileStateSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  run: (_args, ctx) => calendarExperienceProfile(ctx),
});

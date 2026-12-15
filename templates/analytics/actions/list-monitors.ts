import { defineAction } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import { monitorForCaller } from "../server/lib/monitor-redaction";
import { listMonitors } from "../server/lib/uptime-monitors";

export default defineAction({
  description:
    "List the current user's uptime monitors with their latest status, latency, and 24h/7d uptime percentage.",
  schema: z.object({}),
  http: { method: "GET" },
  grounding: true,
  mcpTool: "search",
  run: async (_args, ctx) => {
    const email = getRequestUserEmail();
    if (!email) throw new Error("no authenticated user");
    const orgId = getRequestOrgId() || null;
    const monitors = await listMonitors({ email, orgId });
    return monitors.map((monitor) => monitorForCaller(monitor, ctx?.caller));
  },
});

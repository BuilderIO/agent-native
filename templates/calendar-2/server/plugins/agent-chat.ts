import { fail } from "@agent-native/core/action";
import { getOrgContext } from "@agent-native/core/org";
import {
  createAgentChatPlugin,
  loadActionsFromStaticRegistry,
} from "@agent-native/core/server";
import { isEvent } from "h3";
import { z } from "zod";

import actionsRegistry from "../../.generated/actions-registry.js";
import {
  SILENT_PREP_ACTION_SCOPE,
  silentPrepTargetSchema,
} from "../../shared/silent-prep-bot";
import { INITIAL_TOOL_NAMES } from "../agent-initial-tools";
import {
  CALENDAR_AGENT_SYSTEM_PROMPT,
  CALENDAR_MEETING_TRIAGE_GUIDANCE,
} from "../agent-system-prompt";

const prepScope = silentPrepTargetSchema
  .extend({ kind: z.literal(SILENT_PREP_ACTION_SCOPE) })
  .strict();

export default createAgentChatPlugin({
  appId: "calendar-2",
  actions: loadActionsFromStaticRegistry(actionsRegistry),
  historyHiddenScopeTypes: [SILENT_PREP_ACTION_SCOPE],
  mcp: {
    appApprovalPage: true,
    connectorCatalog: [],
    instructions: CALENDAR_MEETING_TRIAGE_GUIDANCE,
  },
  initialToolNames: INITIAL_TOOL_NAMES,
  reasoningEffort: "none",
  resolveOrgId: async (event) => (await getOrgContext(event)).orgId,
  resolveActionSurface: ({ actionScope, availableActionNames, threadId }) => {
    const prepPrefix = `${SILENT_PREP_ACTION_SCOPE}-`;
    if (!actionScope && !threadId?.startsWith(prepPrefix)) {
      return { mode: "default" };
    }
    const parsed = prepScope.safeParse(actionScope);
    if (
      !parsed.success ||
      threadId !== `${prepPrefix}${parsed.data.requestId}`
    ) {
      fail("Invalid Calendar prep request scope", {
        statusCode: 400,
        errorCode: "invalid_prep_scope",
      });
    }
    const saveAction = "save-silent-prep-brief";
    if (!availableActionNames.includes(saveAction)) {
      fail("Saving Calendar prep briefs is unavailable", { statusCode: 503 });
    }
    return { actionScope: parsed.data, allowedActionNames: [saveAction] };
  },
  prepareRequest: async ({
    event,
    ownerEmail,
    threadId,
    mode,
    message,
    displayMessage,
    internalContinuation,
    dispatchToBackground,
    isBackgroundWorker,
  }) => {
    // Mounted chat middleware sees "/" after Core strips the route prefix.
    const path = isEvent(event) ? event.url.pathname : "";
    const mounted = isEvent(event) ? event.context._mountedPathname : undefined;
    const chatPath =
      path === "/" && typeof mounted === "string" ? mounted : path;
    if (
      !ownerEmail ||
      !threadId ||
      mode === "plan" ||
      internalContinuation ||
      dispatchToBackground ||
      (!isBackgroundWorker && !chatPath.endsWith("/_agent-native/agent-chat"))
    )
      return;
    const { prepareCalendarDraftApproval, noteCalendarImmediateSaveConsent } =
      await import("../calendar-agent-drafts.js");
    noteCalendarImmediateSaveConsent(threadId, displayMessage ?? message);
    if (
      await prepareCalendarDraftApproval(
        ownerEmail,
        threadId,
        displayMessage ?? message,
      )
    ) {
      return {
        contextNote:
          "The person just approved the pending Calendar drafts. Call confirm-calendar-draft with no arguments, then report the actual outcomes.",
      };
    }
  },
  systemPrompt: CALENDAR_AGENT_SYSTEM_PROMPT,
});

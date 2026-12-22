import { z } from "zod";

import { defineAction, fail } from "../action.js";
import { isNoApprovalsMode } from "../approval/no-approvals-mode.js";
import { frameworkMcpTool } from "../mcp/framework-tools.js";
import { preserveActionFlags } from "../server/filesystem-action-entry.js";
import { agentNativeToolTitle } from "../shared/agent-mcp-metadata.js";
import type { ActionEntry } from "./production-agent.js";
import {
  listAgentToolApprovalPolicies,
  type AgentToolApprovalPolicy,
} from "./tool-approval-store.js";

export const LIST_TOOL_APPROVAL_POLICIES_ACTION = "list-tool-approval-policies";

/** One action that can ask the signed-in person for approval. */
export interface ToolApprovalRow {
  toolName: string;
  /** The action's plain name. */
  title: string;
  /** The first sentence of what the action does. */
  description: string;
  /** `"always"`: every call asks. `"some-calls"`: the action's rule decides per call. */
  asks: "always" | "some-calls";
  /** Declared `allowPersistentApproval: false`: every call its rule selects asks, whatever the person chose. */
  locked: boolean;
  /** `"dont-ask"`: an "Always allow" the agent loop honors today. */
  choice: "ask" | "dont-ask";
}

export interface ToolApprovalList {
  /** Whether no-approvals mode is on for this person. */
  noApprovals: boolean;
  actions: ToolApprovalRow[];
}

const toolApprovalListSchema: z.ZodType<ToolApprovalList> = z.object({
  noApprovals: z.boolean(),
  actions: z.array(
    z.object({
      toolName: z.string(),
      title: z.string(),
      description: z.string(),
      asks: z.enum(["always", "some-calls"]),
      locked: z.boolean(),
      choice: z.enum(["ask", "dont-ask"]),
    }),
  ),
});

const MAX_DESCRIPTION_CHARS = 240;

function firstSentence(text: string | undefined): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  const sentence = /^.+?[.!?](?=\s|$)/.exec(clean)?.[0] ?? clean;
  return sentence.length > MAX_DESCRIPTION_CHARS
    ? `${sentence.slice(0, MAX_DESCRIPTION_CHARS - 1).trimEnd()}…`
    : sentence;
}

/**
 * The rows the Approvals list shows: every action in `actions` whose
 * `needsApproval` can ask, with the person's saved choice for it. A choice
 * counts only where the agent loop would honor it: for an action that isn't
 * locked, at the revision it was saved for.
 */
export function toolApprovalRows(
  actions: Record<string, ActionEntry>,
  policies: readonly AgentToolApprovalPolicy[],
): ToolApprovalRow[] {
  const policyByTool = new Map(
    policies.map((policy) => [policy.toolName, policy]),
  );
  return Object.entries(actions)
    .flatMap(([toolName, entry]): ToolApprovalRow[] => {
      const gate = entry.needsApproval;
      if (gate !== true && typeof gate !== "function") return [];
      const locked = entry.allowPersistentApproval === false;
      const policy = policyByTool.get(toolName);
      const allowed =
        !locked &&
        policy?.enabled === true &&
        policy.toolRevision === (entry.revision ?? null);
      return [
        {
          toolName,
          title: agentNativeToolTitle(toolName, entry.tool.title),
          description: firstSentence(entry.tool.description),
          asks: gate === true ? "always" : "some-calls",
          locked,
          choice: allowed ? "dont-ask" : "ask",
        },
      ];
    })
    .sort(
      (a, b) =>
        a.title.localeCompare(b.title) || a.toolName.localeCompare(b.toolName),
    );
}

/**
 * The action behind the Approvals list. `getActions` returns the registry the
 * app's own agent runs from, read per call so entries added after mount, such
 * as MCP tools, are listed too.
 */
export function createListToolApprovalPoliciesEntry(
  getActions: () => Record<string, ActionEntry>,
): ActionEntry {
  const definition = defineAction({
    uiOnly: true,
    requiresSignedInBrowser: true,
    description:
      "List the actions that can ask the signed-in user for approval, and whether each one asks.",
    schema: z.object({}),
    outputSchema: toolApprovalListSchema,
    http: { method: "GET" },
    agentTool: false,
    readOnly: true,
    run: async (_args, context): Promise<ToolApprovalList> => {
      const userEmail = context?.userEmail;
      const ownerEmail = userEmail?.trim().toLowerCase();
      if (!userEmail || !ownerEmail) {
        fail("Sign in to see approval preferences.", {
          errorCode: "unauthorized",
          statusCode: 401,
        });
      }
      const [policies, noApprovals] = await Promise.all([
        listAgentToolApprovalPolicies({
          ownerEmail,
          orgId: context.orgId?.trim() || null,
        }),
        isNoApprovalsMode(userEmail),
      ]);
      return { noApprovals, actions: toolApprovalRows(getActions(), policies) };
    },
  });
  return frameworkMcpTool({
    tool: definition.tool,
    run: definition.run,
    ...(definition.http !== undefined ? { http: definition.http } : {}),
    ...preserveActionFlags(
      definition as unknown as Record<string, unknown>,
      LIST_TOOL_APPROVAL_POLICIES_ACTION,
    ),
  });
}

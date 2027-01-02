import { setTimeout as delay } from "node:timers/promises";

import { fail, type ActionRunContext } from "@agent-native/core/action";
import { isLaunchDarklyFlagEnabled } from "@agent-native/core/launchdarkly";
import {
  FusionToolSocketError,
  getAppConfig,
  openFusionToolSocket,
  type FusionToolSocket,
} from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { readFusionApp } from "../../shared/full-app.js";
import { schema } from "../db/index.js";
import { getAnStudioOwner } from "./an-studio.js";
import { markRunFinished } from "./app-runs.js";

export const CONTAINER_TOOLS_FLAG_KEY = "an-studio-container-tools";

export const CONTAINER_TOOL_NAMES = [
  "container-read",
  "container-write",
  "container-edit",
  "container-bash",
  "container-screenshot",
  "container-logs",
  "container-commit",
] as const;

// The flag targets this host so only the design-api Cloud Run deploy, not Netlify or local, can turn the tools on.
function deployHost(): string | null {
  const url = getAppConfig().app.url;
  return url && URL.canParse(url) ? new URL(url).host : null;
}

/** A flag-service failure reads as off; only a missing LaunchDarkly peer dependency throws. Also the actions' `agentDiscoveryAvailable`, so one shared predicate checks the flag once per tool list. */
export function isContainerToolsEnabled(
  ctx?: Pick<ActionRunContext, "userEmail" | "orgId">,
): Promise<boolean> {
  return isLaunchDarklyFlagEnabled(
    CONTAINER_TOOLS_FLAG_KEY,
    {
      userEmail: ctx?.userEmail ?? getRequestUserEmail() ?? null,
      orgId: ctx?.orgId ?? getRequestOrgId() ?? null,
      deployHost: deployHost(),
    },
    false,
  );
}

export const CONTAINER_TOOLS_INSTRUCTIONS =
  "CONTAINER TOOLS: on a Builder app design (it has a fusionApp), change the app's code yourself with container-read, container-write, container-edit and container-bash (run grep, rg or find through container-bash to search; load these tools with tool-search first), check it with container-screenshot and container-logs, and end every turn that touched the container with container-commit and a one-line summary. If container-commit reports a failure, fix it and call container-commit again. Wherever an instruction or tool result says to send a prompt to send-builder-message or to delegate a change to Builder, make that change yourself with these tools instead. For a pending visual-edit handoff, pass its revision as visualEditRevision to container-commit. send-builder-message is only for firstPrompt: true, or when a container tool says the design uses the Studio key.";

export const toolResultSchema = z.object({
  isError: z.boolean(),
  toolResult: z.string(),
});

const BUSY_RETRY_MS = 3_000;
const BUSY_DEADLINE_MS = 3 * 60_000;
// Direct MCP calls carry no turn or run id, so a quiet gap ends their session; matches the socket's own idle close.
const TURNLESS_IDLE_MS = 5 * 60_000;

interface TurnSocket {
  turn: string;
  branchName: string;
  socket: FusionToolSocket;
  ready: Promise<string>;
  // Held until a call succeeds, so a failed first call does not lose them.
  instructions?: string | undefined;
  activeCalls: number;
  // A commit waits for these, so an edit sent just before it lands in the commit.
  pendingCalls: Set<Promise<unknown>>;
  lastUsedAt: number;
  retired?: boolean;
}

// One socket per user and design, replaced each session so its first call takes the branch lock with `context`.
const sockets = new Map<string, TurnSocket>();

// Closing rejects a socket's pending calls, so a busy session closes when its last call ends.
function retire(entry: TurnSocket) {
  entry.retired = true;
  if (entry.activeCalls === 0) entry.socket.close();
}

async function loadProjectContext(socket: FusionToolSocket): Promise<string> {
  const deadline = Date.now() + BUSY_DEADLINE_MS;
  for (;;) {
    try {
      return toolResultSchema.parse(await socket.call("context", [{}]))
        .toolResult;
    } catch (error) {
      // A Builder agent turn holds the branch lock; wait it out.
      const busy =
        error instanceof FusionToolSocketError && error.message === "busy";
      if (!busy || Date.now() + BUSY_RETRY_MS > deadline) throw error;
      await delay(BUSY_RETRY_MS);
    }
  }
}

async function requireBranch(designId: string) {
  if (!(await isContainerToolsEnabled())) {
    fail(
      "Container tools are off for this user. Send the change to Builder with send-builder-message instead.",
      {
        errorCode: "container_tools_disabled",
        statusCode: 412,
      },
    );
  }
  const access = await assertAccess("design", designId, "editor");
  const design = access.resource as typeof schema.designs.$inferSelect;
  const app = readFusionApp(design.data);
  if (!app) {
    fail("This design has no Builder app. Call create-builder-app first.", {
      errorCode: "builder_app_missing",
      statusCode: 412,
    });
  }
  // The tool-session route only accepts a user sign-in, never the Studio key.
  if (await getAnStudioOwner(designId)) {
    fail(
      "This design's app uses the Studio key. Use send-builder-message instead.",
      { errorCode: "studio_owned_design", statusCode: 412 },
    );
  }
  const email = getRequestUserEmail();
  if (!email) {
    fail("Sign in to edit this app's code.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  return { app, key: `${email}\0${designId}` };
}

/**
 * Calls a dev-tools method in the design's branch container. A session's first
 * call also returns the project's own instructions (AGENTS.md, rules, skills).
 * A session is one in-app agent turn or one MCP run-script; direct MCP calls
 * share one until they go idle. A commit or a branch change also ends it.
 */
export async function callContainerTool<T extends z.ZodType>(
  designId: string,
  method: string,
  params: Record<string, unknown>,
  resultSchema: T,
  ctx: ActionRunContext | undefined,
  options: { afterPendingCalls?: boolean } = {},
): Promise<{
  result: z.output<T>;
  projectInstructions?: string;
  endSession: () => void;
}> {
  const { app, key } = await requireBranch(designId);
  const turn = ctx?.turnId ?? ctx?.runId ?? "";
  let entry = sockets.get(key);
  const idle =
    turn === "" &&
    entry?.activeCalls === 0 &&
    Date.now() - entry.lastUsedAt > TURNLESS_IDLE_MS;
  const open =
    !entry ||
    idle ||
    entry.turn !== turn ||
    entry.branchName !== app.branchName;
  if (!entry || open) {
    if (entry) retire(entry);
    const socket = openFusionToolSocket({
      projectId: app.projectId,
      branchName: app.branchName,
    });
    entry = {
      turn,
      branchName: app.branchName,
      socket,
      ready: loadProjectContext(socket),
      activeCalls: 0,
      pendingCalls: new Set(),
      lastUsedAt: Date.now(),
    };
    sockets.set(key, entry);
  }
  const current = entry;
  current.activeCalls += 1;
  try {
    if (open) {
      try {
        current.instructions = await current.ready;
      } catch (error) {
        current.socket.close();
        if (sockets.get(key) === current) sockets.delete(key);
        throw error;
      }
    } else {
      await current.ready;
    }
    if (options.afterPendingCalls) {
      await Promise.allSettled([...current.pendingCalls]);
    }
    const call = current.socket.call(method, [params]);
    current.pendingCalls.add(call);
    let raw: unknown;
    try {
      raw = await call;
    } finally {
      current.pendingCalls.delete(call);
    }
    const result = resultSchema.parse(raw);
    const projectInstructions = current.instructions;
    current.instructions = undefined;
    return {
      result,
      ...(projectInstructions ? { projectInstructions } : {}),
      endSession: () => {
        if (sockets.get(key) === current) sockets.delete(key);
        retire(current);
      },
    };
  } finally {
    current.activeCalls -= 1;
    current.lastUsedAt = Date.now();
    if (current.retired) retire(current);
  }
}

const commitResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("committed"), sha: z.string() }),
  z.object({ status: z.literal("nothing_to_commit") }),
  z.object({ status: z.literal("failed"), reason: z.string() }),
]);

/** Commits and pushes the turn's work; a success releases the branch lock and reloads the app's screens. */
export async function commitContainerTurn(
  designId: string,
  summary: string,
  ctx: ActionRunContext | undefined,
) {
  const { result, endSession } = await callContainerTool(
    designId,
    "commit",
    { summary },
    commitResultSchema,
    ctx,
    { afterPendingCalls: true },
  );
  if (result.status !== "failed") {
    await markRunFinished(designId);
    endSession();
  }
  return result;
}

export const containerToolOutputSchema = z.object({
  output: z.string(),
  projectInstructions: z.string().optional(),
});

/** Runs a tool that answers with a ToolResult; a tool error fails the action so the agent sees it as one. */
export async function runContainerTool<T extends typeof toolResultSchema>(
  designId: string,
  method: string,
  params: Record<string, unknown>,
  ctx: ActionRunContext | undefined,
  resultSchema: T = toolResultSchema as T,
) {
  // Error results carry only the message, so the tool's own fields are checked after isError.
  const { result, projectInstructions } = await callContainerTool(
    designId,
    method,
    params,
    toolResultSchema.passthrough(),
    ctx,
  );
  if (result.isError) {
    fail(
      projectInstructions
        ? `${result.toolResult}\n\n${projectInstructions}`
        : result.toolResult,
      { errorCode: "container_tool_error" },
    );
  }
  return {
    result: resultSchema.parse(result),
    projectInstructions,
  };
}

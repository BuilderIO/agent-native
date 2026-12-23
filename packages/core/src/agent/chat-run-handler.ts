import { defineEventHandler, type EventHandler as H3EventHandler } from "h3";

import {
  createProductionAgentHandler,
  type ProductionAgentOptions,
} from "./production-agent.js";
import { resolveRunContext } from "./run-context.js";

/**
 * The agent-chat endpoint's handler. It loads the turn's context in one step
 * before `createProductionAgentHandler` runs; `agent-chat-run.pglite.spec.ts`
 * holds it to the handler's own SSE stream and saved thread, and to the
 * statement budget.
 */
export function createChatRunHandler(
  options: ProductionAgentOptions,
): H3EventHandler {
  const handler = createProductionAgentHandler(options);
  return defineEventHandler(async (event) => {
    await resolveRunContext({ appId: options.appId });
    return handler(event);
  });
}

import { defineEventHandler, type EventHandler as H3EventHandler } from "h3";

import { getAppConfig } from "../app-config/index.js";
import {
  createProductionAgentHandler,
  type ProductionAgentOptions,
} from "./production-agent.js";
import { resolveRunContext } from "./run-context.js";

/**
 * The agent-chat endpoint's handler. With `agent.runPipeline: "resolved"` it
 * loads the turn's context in one step before `createProductionAgentHandler`
 * runs; `agent-chat-run.pglite.spec.ts` holds both pipelines to the same SSE
 * stream, saved thread and statement budget.
 */
export function createChatRunHandler(
  options: ProductionAgentOptions,
): H3EventHandler {
  const handler = createProductionAgentHandler(options);
  return defineEventHandler(async (event) => {
    if (getAppConfig().agent.runPipeline === "resolved") {
      await resolveRunContext({ appId: options.appId });
    }
    return handler(event);
  });
}

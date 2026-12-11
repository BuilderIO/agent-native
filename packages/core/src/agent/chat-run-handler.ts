import type { EventHandler as H3EventHandler } from "h3";

import {
  createProductionAgentHandler,
  type ProductionAgentOptions,
} from "./production-agent.js";

/**
 * The agent-chat endpoint's handler. A replacement run pipeline lands here
 * request type by request type, each behind a feature flag; any request it
 * does not serve must reach `createProductionAgentHandler` unchanged, and
 * `agent-chat-run.pglite.spec.ts` holds the two to the same SSE stream, saved
 * thread and statement budget.
 */
export function createChatRunHandler(
  options: ProductionAgentOptions,
): H3EventHandler {
  return createProductionAgentHandler(options);
}

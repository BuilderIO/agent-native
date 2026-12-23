import type { ActionMcpAppResultView } from "../action.js";
import { fitResultViewData } from "../shared/mcp-result-view-fit.js";
import type { McpResultViewAnswer } from "../shared/mcp-result-view.js";
import {
  type EmbedCredentialGuard,
  redactEmbedCredentials,
} from "./execute-action-call.js";

/**
 * Builds the `_meta` answer for one finished call. The whole projection is
 * redacted before it is cut: the cut can drop the field that names a
 * credential and keep the text that repeats it. The action already ran, so the
 * caller reports a throw from here in its log and sends no answer.
 */
export async function resultViewAnswer(
  view: ActionMcpAppResultView,
  call: { args: Record<string, unknown>; result: unknown },
  guard: EmbedCredentialGuard,
): Promise<McpResultViewAnswer | undefined> {
  const data: unknown = await view.data(call);
  return fitResultViewData(redactEmbedCredentials(data, guard));
}

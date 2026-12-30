import { GATEWAY_UNAVAILABLE_VISITOR_MESSAGE } from "../agent/engine/credential-errors.js";
import { getLastTerminalRunEvent } from "../agent/run-store.js";
import { isBuilderGatewayDeployConfigured } from "./credential-provider.js";

/**
 * Whether the site's own Builder key paid for a run, so its reader can't fix
 * the account behind it. A configured key doesn't settle that for an unverified
 * email, because the reader's own Builder connection is used first. The engine
 * words that error for the account the run used, so its message does.
 */
export async function didDeploymentPayForRun(run: {
  runId: string;
  terminalReason?: string | null | undefined;
}): Promise<boolean> {
  if (!isBuilderGatewayDeployConfigured()) return false;
  if (run.terminalReason !== "error:email_verification_required") return true;
  const last = await getLastTerminalRunEvent(run.runId);
  return (
    last?.event.type !== "error" ||
    last.event.error === GATEWAY_UNAVAILABLE_VISITOR_MESSAGE
  );
}

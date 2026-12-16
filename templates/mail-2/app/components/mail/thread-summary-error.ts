/**
 * The fixed error surfaced for every summary run failure. It lives in its own
 * dependency-free module so the controller can name the error without pulling
 * the AgentKit adapter (and its 412KB `agent-chat-presence` reach) onto the
 * mount graph. It carries no cause, prompt, model output, or mail body.
 */
export class ThreadSummaryAgentKitError extends Error {
  constructor() {
    super("mail_summary_failed");
    this.name = "ThreadSummaryAgentKitError";
  }
}

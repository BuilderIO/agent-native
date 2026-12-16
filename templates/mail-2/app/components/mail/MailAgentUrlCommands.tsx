import { URLSync } from "@agent-native/toolkit/app/chat/agent-sidebar-url-sync";

import { TAB_ID } from "../../lib/tab-id";

/**
 * Applies the framework URL tools (open-settings-page, set-url-path,
 * set-search-params) to this tab. The docked Ask AI panel does not mount the
 * toolkit's URL sync, so without this the agent reports opening a page while
 * the tab stays put.
 */
export function MailAgentUrlCommands() {
  return <URLSync browserTabId={TAB_ID} />;
}

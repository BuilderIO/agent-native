import { buildLegacyAgentSettingsRoute } from "@agent-native/core/client/navigation";
import { Navigate, useLocation } from "react-router";

import messages from "../i18n/en-US";
import { stripMailSearchQueryFromPath } from "../lib/mail-search-query";

export function meta() {
  return [{ title: messages.mail.context.agent }];
}

export default function AgentPage() {
  const location = useLocation();
  return (
    <Navigate
      to={buildLegacyAgentSettingsRoute(
        location.hash,
        stripMailSearchQueryFromPath(location.search),
      )}
      replace
    />
  );
}

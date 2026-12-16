import { agentNativePath } from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { SsrSessionBootstrapContext } from "@agent-native/core/shared/ssr-session-bootstrap-slot";
import { QueryClientProvider } from "@tanstack/react-query";
import { useContext, useState } from "react";
import { Outlet } from "react-router";

import { i18nCatalog } from "../i18n";

export default function MailCardLayout() {
  useContext(SsrSessionBootstrapContext)?.(
    agentNativePath("/_agent-native/auth/session"),
  );
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AgentNativeI18nProvider catalog={i18nCatalog}>
        <Outlet />
      </AgentNativeI18nProvider>
    </QueryClientProvider>
  );
}

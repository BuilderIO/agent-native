import { useT } from "@agent-native/core/client/i18n";
import { lazy, Suspense } from "react";

import { SettingsSkeleton } from "../../SettingsSkeleton.js";
import { resolveSettingsAppIdentity } from "../app-identity.js";
import type { SettingsPageProps } from "../registry.js";

const IntegrationsPage = lazy(() =>
  import("../../../integrations/index.js").then((module) => ({
    default: module.IntegrationsPage,
  })),
);

const AppIntegrationPage = lazy(() =>
  import("../../../integrations/index.js").then((module) => ({
    default: module.AppIntegrationPage,
  })),
);

const BuilderIntegrationPage = lazy(() =>
  import("../../../integrations/index.js").then((module) => ({
    default: module.BuilderIntegrationPage,
  })),
);

const IntegrationDetailPage = lazy(() =>
  import("../../../integrations/index.js").then((module) => ({
    default: module.IntegrationDetailPage,
  })),
);

// No bridge fallback: the `integrations` tab templates pass comes from core's
// own `useAgentSettingsTabs` and carries the legacy panel this page replaces.
export default function IntegrationsSettingsPage({
  context,
  sub,
  bridge,
}: SettingsPageProps) {
  const t = useT();
  const appIntegration = sub
    ? bridge.appIntegrations.find((integration) => integration.id === sub)
    : undefined;
  const appName =
    resolveSettingsAppIdentity({ appId: context.appId }).name ??
    t("agentChat.settingsShell.appFallbackName");
  return (
    <Suspense fallback={<SettingsSkeleton lines={4} />}>
      {sub === "builder" ? (
        <BuilderIntegrationPage context={context} />
      ) : appIntegration ? (
        <AppIntegrationPage integration={appIntegration} />
      ) : sub ? (
        <IntegrationDetailPage
          id={sub}
          appName={appName}
          context={context}
          extensionContent={bridge.integrationDetailContent(sub)}
        />
      ) : (
        <IntegrationsPage
          appName={appName}
          appIntegrations={bridge.appIntegrations}
        />
      )}
    </Suspense>
  );
}

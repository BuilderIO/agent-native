import { useT } from "@agent-native/core/client/i18n";
import { buildSettingsRoute } from "@agent-native/core/client/navigation";
import { useOrg } from "@agent-native/core/client/org";
import { ObservabilityDashboard } from "@agent-native/toolkit/app/observability";
import { OrgGeneralPageActionsProvider } from "@agent-native/toolkit/app/org";
import {
  AccountSettingsCard,
  SettingsTabsPage,
  useAgentSettingsTabs,
  type SettingsTabItem,
} from "@agent-native/toolkit/app/settings";
import { ActivityLogIcon } from "@radix-ui/react-icons";
import { FULL_APP_BUILDING_LAB } from "@shared/labs";
import { useMemo } from "react";

import { CreateOrganizationButton } from "@/components/layout/CreateOrganizationDialog";
import enUSMessages from "@/i18n/en-US";

import changelog from "../../CHANGELOG.md?raw";
import { useAnStudioEnabled } from "../lib/an-studio";

const createOrganizationAction = <CreateOrganizationButton />;

const OBSERVABILITY_KEYWORDS =
  "observability traces conversations evals experiments feedback review";

export function meta() {
  return [{ title: enUSMessages.routeTitles.settingsDesign }];
}

export default function SettingsRoute() {
  const t = useT();
  const {
    data: activeOrg,
    isLoading: orgLoading,
    isError: orgError,
  } = useOrg();
  const agentSettingsTabs = useAgentSettingsTabs();
  const canViewObservability =
    !orgLoading &&
    !orgError &&
    Boolean(activeOrg?.orgId) &&
    (activeOrg?.role === "owner" || activeOrg?.role === "admin");
  const observabilityBasePath = buildSettingsRoute("observability");
  // Observability is a Design page at its Settings path, so its nav item must
  // not carry `href`: that renders it as a link out of Settings.
  const observabilityTabs: SettingsTabItem[] = canViewObservability
    ? [
        {
          id: "observability",
          label: t("routeTitles.agentObservability"),
          icon: ActivityLogIcon,
          group: "agent",
          keywords: OBSERVABILITY_KEYWORDS,
          content: (
            <ObservabilityDashboard
              routeBasePath={observabilityBasePath}
              showHumanReview
            />
          ),
        },
      ]
    : [];
  const settingsTabs = [...agentSettingsTabs, ...observabilityTabs];
  const anStudioEnabled = useAnStudioEnabled();
  const labs = useMemo(
    () => [
      {
        ...FULL_APP_BUILDING_LAB,
        displayName: t("settings.labFullAppBuilding"),
        description: t(
          anStudioEnabled
            ? "settings.labFullAppBuildingDescription"
            : "settings.labFullAppBuildingDescriptionBuilder",
        ),
      },
    ],
    [t, anStudioEnabled],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-app">
      <OrgGeneralPageActionsProvider actions={createOrganizationAction}>
        <SettingsTabsPage
          account={<AccountSettingsCard />}
          extraTabs={settingsTabs}
          labs={labs}
          mcpAbout={t("settings.mcpAbout")}
          whatsNewMarkdown={changelog}
        />
      </OrgGeneralPageActionsProvider>
    </div>
  );
}

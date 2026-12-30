import { IconPlugConnected } from "@tabler/icons-react";
import { useMemo } from "react";

import type { SettingsAppIntegration } from "../settings/SettingsTabsPage.js";
import { useSettingsPageHeader } from "../settings/shell/context.js";
import { BrandMark, BreadcrumbTitle } from "./IntegrationDetailParts.js";

export interface AppIntegrationPageProps {
  integration: SettingsAppIntegration;
}

/** `/settings/integrations/<id>` for a connection the app owns: its name, then the app's page. */
export function AppIntegrationPage({ integration }: AppIntegrationPageProps) {
  const { id, name, logoUrl } = integration;
  const header = useMemo(
    () => ({
      title: (
        <BreadcrumbTitle
          name={name}
          mark={
            <BrandMark
              logoUrl={logoUrl ?? ""}
              logoId={id}
              icon={<IconPlugConnected />}
              className="size-4 rounded-[3px]"
            />
          }
        />
      ),
    }),
    [id, logoUrl, name],
  );
  useSettingsPageHeader(header);
  return (
    <div className="flex flex-col gap-8" data-app-integration={id}>
      {integration.content}
    </div>
  );
}

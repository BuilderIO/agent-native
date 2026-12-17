import type { ReactNode } from "react";

import { useAppDesignSystem } from "../../design-system";
import { MailHousePart } from "../../house/mail-house";
import { MailToolkitProvider } from "./mail-toolkit-provider";
import { SettingsPartRenderer } from "./settings-part-renderer";

import houseSettingsStylesheet from "../../house-settings.css?url";

export function AppToolkitProvider({ children }: { children: ReactNode }) {
  const designSystem = useAppDesignSystem();
  return (
    <MailToolkitProvider designSystem={designSystem}>
      {designSystem.name === "house" ? (
        <link
          rel="stylesheet"
          href={houseSettingsStylesheet}
          precedence="mail-house"
        />
      ) : null}
      <SettingsPartRenderer>
        <MailHousePart name="MailDialogs">{children}</MailHousePart>
      </SettingsPartRenderer>
    </MailToolkitProvider>
  );
}

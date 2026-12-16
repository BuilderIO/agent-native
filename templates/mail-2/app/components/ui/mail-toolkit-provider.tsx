import { HouseKitProvider } from "@agent-native/toolkit/app/house";
import { ToolkitProvider } from "@agent-native/toolkit/provider";
import type { ReactNode } from "react";

import { useAppDesignSystem } from "../../design-system";
import { MAIL_HOUSE_APP_ID, MAIL_HOUSE_THEME } from "../../house/mail-house";

export function MailToolkitProvider({ children }: { children: ReactNode }) {
  const designSystem = useAppDesignSystem();
  return (
    <ToolkitProvider designSystem={designSystem}>
      <HouseKitProvider appId={MAIL_HOUSE_APP_ID} appTheme={MAIL_HOUSE_THEME}>
        {children}
      </HouseKitProvider>
    </ToolkitProvider>
  );
}

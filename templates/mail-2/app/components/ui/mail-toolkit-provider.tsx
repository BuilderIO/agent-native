import { HouseKitProvider } from "@agent-native/toolkit/app/house";
import type { DesignSystemDefinition } from "@agent-native/toolkit/design-system";
import { ToolkitProvider } from "@agent-native/toolkit/provider";
import type { ReactNode } from "react";

import { MAIL_HOUSE_APP_ID, MAIL_HOUSE_THEME } from "../../house/mail-house";

export function MailToolkitProvider({
  children,
  designSystem,
}: {
  children: ReactNode;
  designSystem: DesignSystemDefinition;
}) {
  return (
    <ToolkitProvider designSystem={designSystem}>
      <HouseKitProvider appId={MAIL_HOUSE_APP_ID} appTheme={MAIL_HOUSE_THEME}>
        {children}
      </HouseKitProvider>
    </ToolkitProvider>
  );
}

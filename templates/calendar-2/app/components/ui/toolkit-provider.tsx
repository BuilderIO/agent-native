import { HouseKitProvider } from "@agent-native/toolkit/app/house";
import { ToolkitProvider } from "@agent-native/toolkit/provider";
import type { ReactNode } from "react";

import { useAppDesignSystem } from "../../design-system";

import houseStylesheet from "../../house-calendar.css?url";
import houseV2Stylesheet from "../../house/house-v2.css?url";

export function AppToolkitProvider({ children }: { children: ReactNode }) {
  const designSystem = useAppDesignSystem();
  return (
    <ToolkitProvider designSystem={designSystem}>
      <link
        rel="stylesheet"
        href={houseStylesheet}
        precedence="calendar-house"
      />
      <link
        rel="stylesheet"
        href={houseV2Stylesheet}
        precedence="calendar-house-v2"
      />
      <HouseKitProvider appId="calendar-2" appTheme="calendar">
        {children}
      </HouseKitProvider>
    </ToolkitProvider>
  );
}

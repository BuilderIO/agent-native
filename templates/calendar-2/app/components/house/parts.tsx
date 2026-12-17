import type { ReactNode } from "react";

import { ThemeProvider } from "@/components/ui/theme-provider";

import { useHouseAppearance, type HouseSurfaceName } from "./surface";

function housePart(surface: HouseSurfaceName) {
  return function CalendarHouseSurface({ children }: { children?: ReactNode }) {
    const appearance = useHouseAppearance();
    return (
      <ThemeProvider
        appTheme="calendar"
        radius="medium"
        corners="round"
        density="compact"
        data-house-calendar={surface}
        data-house-appearance={appearance}
        style={{ display: "contents" }}
      >
        {children}
      </ThemeProvider>
    );
  };
}

export const CalendarSettings = housePart("settings");
export const CalendarMain = housePart("main");
export const CalendarInspector = housePart("inspector");
export const CalendarDialogs = housePart("dialogs");
export const CalendarOnboarding = housePart("onboarding");

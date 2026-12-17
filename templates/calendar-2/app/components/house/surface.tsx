import { useDesignSystem } from "@agent-native/toolkit/design-system/context";
import { useSyncExternalStore, type ReactNode } from "react";

import { CALENDAR_HOUSE_THEME } from "./kit";
import {
  CalendarDialogs,
  CalendarInspector,
  CalendarMain,
  CalendarOnboarding,
  CalendarSettings,
} from "./parts";

export type HouseSurfaceName =
  | "settings"
  | "main"
  | "inspector"
  | "dialogs"
  | "onboarding";

const HOUSE_PART = {
  settings: CalendarSettings,
  main: CalendarMain,
  inspector: CalendarInspector,
  dialogs: CalendarDialogs,
  onboarding: CalendarOnboarding,
} satisfies Record<
  HouseSurfaceName,
  (props: { children?: ReactNode }) => ReactNode
>;

function subscribeNothing() {
  return () => {};
}

function subscribeAppearance(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

export function useHouseAppearance(enabled = true): "dark" | "light" {
  return useSyncExternalStore(
    enabled ? subscribeAppearance : subscribeNothing,
    () =>
      document.documentElement.classList.contains("dark") ? "dark" : "light",
    () => "light",
  );
}

export function useHouse(): boolean {
  return useDesignSystem()?.name === "house";
}

export function useHouseScope(surface: HouseSurfaceName) {
  const house = useHouse();
  const appearance = useHouseAppearance(house);
  return house
    ? ({
        "data-house-calendar": surface,
        "data-app-theme": CALENDAR_HOUSE_THEME,
        "data-radius": "medium",
        "data-corners": "round",
        "data-density": "compact",
        "data-house-appearance": appearance,
      } as const)
    : undefined;
}

export function HouseScope({
  surface,
  children,
}: {
  surface: HouseSurfaceName;
  children?: ReactNode;
}) {
  const house = useHouse();
  const Part = HOUSE_PART[surface];
  return house ? <Part>{children}</Part> : <>{children}</>;
}

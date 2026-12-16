import type { SettingsSectionsProps } from "@agent-native/toolkit/app/settings/rows/index";
import { defineDesignSystem } from "@agent-native/toolkit/design-system";
import { withDesignSystemParts } from "@agent-native/toolkit/design-system/parts";
import { createElement, lazy, Suspense } from "react";

const LazyHouseSettingsSections = lazy(() =>
  import("@agent-native/toolkit/app/house/settings").then((module) => ({
    default: module.SettingsSections,
  })),
);

function SettingsSections(props: SettingsSectionsProps) {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(LazyHouseSettingsSections, props),
  );
}

export const designSystem = defineDesignSystem({
  ...withDesignSystemParts("house", {
    SettingsSections,
  }),
});

export function useAppDesignSystem() {
  return designSystem;
}

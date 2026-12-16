import {
  SettingsSectionsRendererProvider,
  type SettingsSectionsProps,
} from "@agent-native/toolkit/app/settings/rows/index";
import { useDesignSystemPart } from "@agent-native/toolkit/design-system/parts";
import type { ReactNode } from "react";

export function SettingsPartRenderer({ children }: { children: ReactNode }) {
  const part = useDesignSystemPart<SettingsSectionsProps>("SettingsSections");
  return (
    <SettingsSectionsRendererProvider value={part ?? null}>
      {children}
    </SettingsSectionsRendererProvider>
  );
}

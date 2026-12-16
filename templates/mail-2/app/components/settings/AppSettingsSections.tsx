import type { SettingsSectionsProps } from "@agent-native/toolkit/app/settings";
import { SettingsSections } from "@agent-native/toolkit/app/settings/rows/index";
import type { ReactNode } from "react";

import { useMailHouse, useMailHouseRoot } from "../../house/mail-house";

import slotsStylesheet from "../../house/house-settings-slots.css?url";

export function MailHouseSlotStyles() {
  return useMailHouse() ? (
    <link rel="stylesheet" href={slotsStylesheet} precedence="mail-house" />
  ) : null;
}

export function AppSettingsSections(props: SettingsSectionsProps) {
  const house = useMailHouse();
  return (
    <div
      {...(house ? { "data-house-mail-sections": "" } : {})}
      className="mail-house-settings-sections"
    >
      <MailHouseSlotStyles />
      <SettingsSections {...props} />
    </div>
  );
}

export function MailHouseSettingsSlot({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const root = useMailHouseRoot("settings");
  return (
    <div {...root} className={className ?? "mail-house-settings-slot"}>
      <MailHouseSlotStyles />
      {children}
    </div>
  );
}

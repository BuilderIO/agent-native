import * as React from "react";

import { IconButton } from "./button.js";
import { PopoverClose } from "./popover.js";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control.js";

/**
 * The header the font pickers share: the tabs that switch the popup's list
 * and its close button. Without `tabs` the header keeps only the close button.
 * @import import { FontPickerHeader } from "@agent-native/toolkit/ui/base-ui/font-picker-shell";
 */
export function FontPickerHeader<Tab extends string>({
  label,
  tabs,
  value,
  onValueChange,
  closeLabel,
  closeIcon,
}: {
  label: string;
  tabs?: readonly { value: Tab; label: string }[] | undefined;
  value: Tab;
  onValueChange: (tab: Tab) => void;
  closeLabel: string;
  closeIcon: React.ReactNode;
}) {
  return (
    <div className="font-picker-header">
      {tabs === undefined ? (
        <span />
      ) : (
        <SegmentedControl
          className="font-picker-tabs"
          aria-label={label}
          value={value}
          onValueChange={(next) => {
            const tab = tabs.find((item) => item.value === next);
            if (tab) onValueChange(tab.value);
          }}
        >
          {tabs.map((tab) => (
            <SegmentedControlItem key={tab.value} value={tab.value}>
              {tab.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      )}
      <PopoverClose
        render={<IconButton variant="ghost" color="gray" />}
        aria-label={closeLabel}
      >
        {closeIcon}
      </PopoverClose>
    </div>
  );
}

/** The loading, error or empty line in place of a font picker's rows. */
export function FontPickerStatus({
  state,
  children,
}: {
  state: "loading" | "error" | "empty";
  children: React.ReactNode;
}) {
  return (
    <div role="status" className="font-picker-status" data-state={state}>
      {children}
    </div>
  );
}

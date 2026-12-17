import * as Design from "@/components/ui/base-ui/select";
import { Fragment, useCallback, useState } from "react";

import * as Original from "@/components/ui/select";

import { useCalendarHouseSurface, useIsHouseSkin } from "./kit";

type Option = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  separatorBefore?: boolean;
};

export function CalendarChoice({
  label,
  value,
  onValueChange,
  items,
  className,
  width,
  description,
  id,
  defaultOpen = false,
  markLocaleOptions,
  markWorkspaceOptions,
  placeholder,
  title,
  selectedLabel,
  disabled,

  originalContent,
  originalLabel = false,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  items: Option[];
  className?: string;
  width?: string;
  description?: string | undefined;
  id?: string;
  defaultOpen?: boolean;
  markLocaleOptions?: boolean;
  markWorkspaceOptions?: boolean;
  placeholder?: string;
  title?: string | undefined;
  selectedLabel?: React.ReactNode;
  disabled?: boolean;

  originalContent?: Pick<
    React.ComponentProps<typeof Original.SelectContent>,
    "className" | "align" | "sideOffset"
  >;
  originalLabel?: boolean;
}) {
  const house = useIsHouseSkin();
  const surface = useCalendarHouseSurface("menu", "menu.surface");
  // Keep portalled options inside the enclosing dialog's focus scope.
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  const captureDialog = useCallback((node: HTMLButtonElement | null) => {
    if (node)
      setDialog(node.closest<HTMLElement>('[data-house-calendar="settings"]'));
  }, []);
  const trigger = {
    id,
    title,
    disabled,
    "aria-label": house || width || originalLabel ? label : undefined,
    "aria-describedby": description,
    className,
    "data-width": width,
  };
  if (!house)
    return (
      <Original.Select
        defaultOpen={defaultOpen}
        value={value}
        onValueChange={onValueChange}
      >
        <Original.SelectTrigger {...trigger}>
          <Original.SelectValue placeholder={placeholder}>
            {selectedLabel}
          </Original.SelectValue>
        </Original.SelectTrigger>
        <Original.SelectContent {...originalContent}>
          {items.map((o) => (
            <Original.SelectItem
              disabled={!!o.disabled}
              data-ai-workspace-option={
                markWorkspaceOptions ? o.value : undefined
              }
              data-locale-option={markLocaleOptions ? o.value : undefined}
              key={o.value}
              value={o.value}
            >
              {o.label}
            </Original.SelectItem>
          ))}
        </Original.SelectContent>
      </Original.Select>
    );
  return (
    <Design.Select<string>
      aria-label={label}
      items={items}
      disabled={!!disabled}
      value={placeholder && !value ? null : value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      size="md"
      defaultOpen={defaultOpen}
    >
      <Design.SelectTrigger {...trigger} ref={captureDialog}>
        <Design.SelectValue placeholder={placeholder}>
          {selectedLabel}
        </Design.SelectValue>
      </Design.SelectTrigger>
      <Design.SelectPopup
        container={dialog}
        {...surface}
        data-app-theme="design"
      >
        {items.map((o) => (
          <Fragment key={o.value}>
            {o.separatorBefore && <Design.SelectSeparator />}
            <Design.SelectItem
              disabled={!!o.disabled}
              data-ai-workspace-option={
                markWorkspaceOptions ? o.value : undefined
              }
              data-locale-option={markLocaleOptions ? o.value : undefined}
              value={o.value}
            >
              {o.label}
            </Design.SelectItem>
          </Fragment>
        ))}
      </Design.SelectPopup>
    </Design.Select>
  );
}

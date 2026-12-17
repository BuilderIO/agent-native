import { IconButton as DSIconButton } from "@/components/ui/base-ui/button";
import { cn } from "@agent-native/toolkit/utils";
import { IconEdit } from "@tabler/icons-react";
import type { ComponentProps } from "react";

import { useIsHouseSkin } from "@/components/house/kit";
import { Button } from "@/components/ui/button";

export function CalendarNewEventButton({
  label,
  disabled,
  onCreate,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "onClick"> & {
  label: string;
  disabled: boolean;
  onCreate: () => void;
}) {
  const isHouse = useIsHouseSkin();
  if (isHouse) {
    return (
      <DSIconButton
        {...props}
        aria-label={label}
        className={cn(
          "calendar-icon-button calendar-reference-header-action",
          className,
        )}
        color="gray"
        disabled={disabled}
        onClick={onCreate}
        size="md"
        title={label}
        type="button"
        variant="ghost"
      >
        <IconEdit aria-hidden="true" size={16} />
      </DSIconButton>
    );
  }
  return (
    <Button
      {...props}
      aria-label={label}
      className={cn(
        "calendar-icon-button calendar-reference-header-action",
        className,
      )}
      disabled={disabled}
      onClick={onCreate}
      size="icon-sm"
      title={label}
      type="button"
      variant="ghost"
    >
      <IconEdit aria-hidden="true" size={16} />
    </Button>
  );
}

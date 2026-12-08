import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  PopoverBody,
  PopoverHeader,
  PopoverPopup,
  PopoverTitle,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  PropertyLabel,
  PropertyRow,
  PropertyValue,
} from "@agent-native/toolkit/ui/base-ui/property-list";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { IconX } from "@tabler/icons-react";
import { type ComponentProps, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useInspectorEdgeAnchor } from "./inspector-edge-anchor";

export const INSPECTOR_CONTROL_POPOVER_WIDTH_PX = 256;

export function InspectorControlPopoverContent({
  title,
  icon,
  titleAccessory,
  headerActions,
  onClose,
  children,
  footer,
  className,
  bodyClassName,
  side = "left",
  align = "start",
  sideOffset = 8,
  anchor,
}: {
  title: string;
  icon?: ReactNode;
  titleAccessory?: ReactNode;
  headerActions?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  anchor?: ComponentProps<typeof PopoverPopup>["anchor"];
}) {
  const t = useT();
  const { id: popupId, anchor: edgeAnchor } = useInspectorEdgeAnchor();
  // Inspector dialogs sit flush against the panel's left edge, their top level
  // with the row that opened them.
  const edgeAnchored = anchor === undefined && side === "left";
  return (
    <PopoverPopup
      id={popupId}
      anchor={edgeAnchored ? edgeAnchor : anchor}
      side={side}
      align={edgeAnchored ? "start" : align}
      sideOffset={edgeAnchored ? 0 : sideOffset}
      width={`min(${INSPECTOR_CONTROL_POPOVER_WIDTH_PX}px, calc(100vw - 2rem))`}
      className={className}
    >
      <PopoverHeader
        icon={icon}
        accessory={titleAccessory}
        actions={
          <>
            {headerActions}
            <IconButton
              type="button"
              variant="ghost"
              color="gray"
              aria-label={t("designEditor.close")}
              onClick={onClose}
            >
              <IconX />
            </IconButton>
          </>
        }
      >
        <PopoverTitle>{title}</PopoverTitle>
      </PopoverHeader>
      <Separator />
      <PopoverBody className={bodyClassName}>{children}</PopoverBody>
      {footer ? (
        <>
          <Separator />
          <div className="popover-footer">{footer}</div>
        </>
      ) : null}
    </PopoverPopup>
  );
}

export function InspectorControlField({
  label,
  children,
  className,
  labelClassName,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  labelClassName?: string;
}) {
  return (
    <PropertyRow className={className}>
      <PropertyLabel
        render={<span />}
        className={cn("truncate", labelClassName)}
      >
        {label}
      </PropertyLabel>
      <PropertyValue>{children}</PropertyValue>
    </PropertyRow>
  );
}

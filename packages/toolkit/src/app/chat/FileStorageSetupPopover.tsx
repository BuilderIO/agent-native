import { useT } from "@agent-native/core/client/i18n";
import { useRef, type RefObject } from "react";

import { Popover, PopoverPopup } from "../../ui/base-ui/popover.js";
import {
  FileStorageSetupContent,
  type FileStorageSetupCloseReason,
} from "./FileStorageSetupContent.js";

export type { FileStorageSetupCloseReason };

type FileStorageSetupPopoverCommonProps = {
  open: boolean;
  onOpenChange: (open: boolean, reason?: FileStorageSetupCloseReason) => void;
  onConnected?: () => void;
  anchorRef?: RefObject<HTMLElement | null>;
  side?: "top" | "left";
};

export type FileStorageSetupPopoverProps =
  | (FileStorageSetupPopoverCommonProps & {
      status?: "missing";
      onRetry?: never;
    })
  | (FileStorageSetupPopoverCommonProps & {
      status: "unavailable";
      onRetry: () => void;
    });

type VirtualPopoverAnchor =
  | HTMLElement
  | { getBoundingClientRect: () => DOMRect };

/** Show storage setup only from an upload attempt, anchored to that control. */
export function FileStorageSetupPopover(props: FileStorageSetupPopoverProps) {
  const { open, onOpenChange, onConnected, anchorRef, side } = props;
  const status = props.status ?? "missing";
  const t = useT();
  const virtualAnchorRef = useRef<VirtualPopoverAnchor>({
    getBoundingClientRect: () =>
      new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0),
  });

  if (open && typeof document !== "undefined") {
    const focusedElement =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    const anchor = anchorRef?.current;
    virtualAnchorRef.current =
      (focusedElement && (!anchor || anchor.contains(focusedElement))
        ? focusedElement
        : anchor?.querySelector<HTMLElement>(
            '[data-agent-composer-slot="toolbar"] button',
          )) ??
      anchor ??
      virtualAnchorRef.current;
  }

  const title = t("onboarding.fileStorage.title");
  const useLeftSide =
    side === "left" ||
    (!side &&
      open &&
      (anchorRef?.current?.getBoundingClientRect().width ?? 0) >= 500);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) =>
        onOpenChange(nextOpen, nextOpen ? undefined : "dismiss")
      }
    >
      <PopoverPopup
        anchor={() => virtualAnchorRef.current}
        side={useLeftSide ? "left" : "top"}
        align={useLeftSide ? "end" : "center"}
        sideOffset={useLeftSide ? 8 : 4}
        aria-label={
          status === "unavailable"
            ? t("onboarding.fileStorage.statusUnavailable")
            : title
        }
        width={status === "unavailable" ? 256 : 288}
      >
        {props.status === "unavailable" ? (
          <FileStorageSetupContent
            status="unavailable"
            onRetry={props.onRetry}
            onClose={(reason) => onOpenChange(false, reason)}
          />
        ) : (
          <FileStorageSetupContent
            onConnected={onConnected}
            onClose={(reason) => onOpenChange(false, reason)}
          />
        )}
      </PopoverPopup>
    </Popover>
  );
}

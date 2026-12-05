import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@agent-native/toolkit/ui/popover";
import { IconCloudUpload } from "@tabler/icons-react";
import { useRef, type RefObject } from "react";

import { getAgentKitControlsRoute } from "../../design-system/agentkit-controls-route.js";
import { DeferredBuilderConnectPopover as BuilderConnectPopover } from "../settings/deferred-builder-connect-popover.js";
import { BuilderConnectCard } from "../setup-connections/BuilderConnectCard.js";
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
  const onRetry = props.status === "unavailable" ? props.onRetry : undefined;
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
  const description = t("onboarding.fileStorage.description");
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
      <PopoverAnchor virtualRef={virtualAnchorRef} />
      <PopoverContent
        side={useLeftSide ? "left" : "top"}
        align={useLeftSide ? "end" : "center"}
        sideOffset={useLeftSide ? 8 : 4}
        onOpenAutoFocus={(event) => {
          const content = event.currentTarget;
          if (!(content instanceof HTMLElement)) return;
          const firstAction = content.querySelector<HTMLButtonElement>(
            "button:not(:disabled)",
          );
          if (!firstAction) return;
          event.preventDefault();
          firstAction.focus();
        }}
        aria-label={
          status === "unavailable"
            ? t("onboarding.fileStorage.statusUnavailable")
            : title
        }
        className={
          status === "unavailable"
            ? "w-[256px] gap-2 p-2"
            : "w-[288px] gap-2 p-3"
        }
      >
        {getAgentKitControlsRoute() === "base-ui" ? (
          props.status === "unavailable" ? (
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
          )
        ) : status === "unavailable" ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-medium leading-5">
              <IconCloudUpload
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
              {t("onboarding.fileStorage.statusUnavailable")}
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={onRetry}
            >
              {t("agentChat.common.retry")}
            </Button>
          </div>
        ) : (
          <BuilderConnectCard
            title={title}
            trackingSource="file_upload_chat_popover"
            onConnected={onConnected}
            render={({ viewModel }) => {
              const flow = viewModel.connectFlow;
              const connectFlow = flow
                ? {
                    ...flow,
                    cancel: () => {
                      flow.cancel?.();
                      onOpenChange(false, "dismiss");
                    },
                  }
                : null;
              const connectButton = (
                <Button
                  type="button"
                  size="sm"
                  className="h-auto min-h-9 w-full min-w-0 break-words whitespace-normal px-2 py-2 text-center text-xs leading-4"
                  disabled={!flow || viewModel.pending}
                  aria-busy={viewModel.pending}
                >
                  {t("composer.connectBuilder")}
                </Button>
              );

              return (
                <div className="grid gap-2">
                  <div className="grid gap-1">
                    <h2 className="text-sm font-medium leading-5">{title}</h2>
                    <p className="text-xs leading-4 text-muted-foreground">
                      {description}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {connectFlow ? (
                      <BuilderConnectPopover
                        flow={connectFlow}
                        onConnect={(provisionAccount) =>
                          connectFlow.start({ provisionAccount })
                        }
                      >
                        {connectButton}
                      </BuilderConnectPopover>
                    ) : (
                      connectButton
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-auto min-h-9 w-full min-w-0 break-words whitespace-normal px-2 py-2 text-center text-xs leading-4"
                      onClick={() => {
                        onOpenChange(false, "setup");
                        if (typeof window !== "undefined") {
                          window.dispatchEvent(
                            new CustomEvent("agent-panel:open-settings", {
                              detail: { section: "uploads" },
                            }),
                          );
                        }
                      }}
                    >
                      {t("onboarding.fileStorage.custom")}
                    </Button>
                  </div>
                  {viewModel.error ? (
                    <p className="text-xs text-destructive">
                      {viewModel.error}
                    </p>
                  ) : null}
                </div>
              );
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

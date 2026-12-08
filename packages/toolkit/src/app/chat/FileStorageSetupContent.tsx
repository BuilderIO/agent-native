import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { IconCloudUpload } from "@tabler/icons-react";
import { Fragment } from "react";

import { DeferredBuilderConnectPopover as BuilderConnectPopover } from "../settings/deferred-builder-connect-popover.js";
import { BuilderConnectCard } from "../setup-connections/BuilderConnectCard.js";

export type FileStorageSetupCloseReason = "dismiss" | "setup" | "connected";

export type FileStorageSetupContentProps = {
  /** Called when the content is done with: cancelled, or handed to Settings. */
  onClose: (reason: FileStorageSetupCloseReason) => void;
  onConnected?: (() => void) | undefined;
} & (
  | { status?: "missing"; onRetry?: never }
  | { status: "unavailable"; onRetry: () => void }
);

/** The storage setup prompt: connect Builder, use custom keys, or retry the status check. */
export function FileStorageSetupContent(props: FileStorageSetupContentProps) {
  const { onClose, onConnected } = props;
  const status = props.status ?? "missing";
  const onRetry = props.status === "unavailable" ? props.onRetry : undefined;
  const t = useT();
  const title = t("onboarding.fileStorage.title");
  const description = t("onboarding.fileStorage.description");

  return (
    <>
      {status === "unavailable" ? (
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-medium leading-5">
            <IconCloudUpload
              aria-hidden="true"
              className="size-4 shrink-0 text-fg-muted"
            />
            {t("onboarding.fileStorage.statusUnavailable")}
          </h2>
          <Button
            type="button"
            variant="outline"
            color="gray"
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
          {...(onConnected ? { onConnected } : {})}
          render={({ viewModel }) => {
            const flow = viewModel.connectFlow;
            const connectFlow = flow
              ? {
                  ...flow,
                  cancel: () => {
                    flow.cancel();
                    onClose("dismiss");
                  },
                }
              : null;
            const connectButton = (
              <Button
                type="button"
                className="w-full min-w-0"
                disabled={!flow || viewModel.pending}
                aria-busy={viewModel.pending}
              >
                {t("composer.connectBuilder")}
              </Button>
            );

            const primaryAction = (
              <Fragment key="primary">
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
              </Fragment>
            );
            const secondaryAction = (
              <Fragment key="secondary">
                <Button
                  type="button"
                  variant="outline"
                  color="gray"
                  className="w-full min-w-0"
                  onClick={() => {
                    onClose("setup");
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(
                        new CustomEvent("agent-panel:open-settings", {
                          detail: { section: "uploads" },
                        }),
                      );
                    }
                  }}
                >
                  {t("onboarding.fileStorage.setUp")}
                </Button>
              </Fragment>
            );

            return (
              <div className="grid gap-2">
                <div className="grid gap-1">
                  <h2 className="text-sm font-medium leading-5">{title}</h2>
                  <p className="text-xs leading-4 text-fg-muted">
                    {description}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[secondaryAction, primaryAction]}
                </div>
                {viewModel.error ? (
                  <p className="text-xs text-status-danger-fg">
                    {viewModel.error}
                  </p>
                ) : null}
              </div>
            );
          }}
        />
      )}
    </>
  );
}

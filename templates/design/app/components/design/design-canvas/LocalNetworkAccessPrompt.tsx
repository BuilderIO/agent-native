import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { ChevronDownIcon, Cross2Icon } from "@radix-ui/react-icons";
import { IconPlugConnected, IconPlugConnectedX } from "@tabler/icons-react";

import type { BridgeRegistrationFailureKind } from "./external-preview";

export function LocalNetworkAccessPrompt({
  kind,
  connecting,
  onConnect,
  onDismiss,
  proactive = false,
}: {
  kind: BridgeRegistrationFailureKind;
  connecting: boolean;
  onConnect: () => void;
  onDismiss: () => void;
  proactive?: boolean;
}) {
  const t = useT();
  // "unreachable" is the one confident case (permission is confirmed
  // granted, so it's confirmed NOT the cause) — every other kind is
  // deliberately hedged copy, never a diagnosed permission claim. See
  // classifyBridgeRegistrationFailure's doc comment for why.
  const isConfirmedUnreachable = kind === "unreachable";
  const isStalePreviewToken = kind === "stalePreviewToken";
  const title = proactive
    ? t("designCanvas.localBridge.permissionPromptTitle", {
        defaultValue: "Connect your local pages",
      })
    : isStalePreviewToken
      ? "Reconnect this screen" /* i18n-ignore stale local dev preview token title */
      : isConfirmedUnreachable
        ? "Local dev server unreachable" /* i18n-ignore local dev connect card title */
        : "Can't reach your local dev server" /* i18n-ignore local dev connect card title */;
  const description = proactive
    ? t("designCanvas.localBridge.permissionPromptDescription", {
        defaultValue: "Choose Allow in Chrome's prompt to enable live editing.",
      })
    : isStalePreviewToken
      ? "The local bridge restarted, so this screen's preview token is stale. Run design connect again, then click Retry." /* i18n-ignore stale local dev preview token body */
      : isConfirmedUnreachable
        ? "Is it still running?" /* i18n-ignore local dev connect card body */
        : "Your browser may need permission to connect to localhost — or the dev server may be offline." /* i18n-ignore local dev connect card body */;
  const actionLabel = connecting
    ? "Connecting…" /* i18n-ignore local dev connect card button, transient */
    : kind === "maybePermissionBlocked"
      ? t("designCanvas.localBridge.permissionPromptRetry", {
          defaultValue: "Retry connection",
        })
      : "Retry" /* i18n-ignore local dev connect card button */;
  const showPermissionHelp = proactive || kind === "maybePermissionBlocked";
  const noPromptLabel = t("designCanvas.localBridge.permissionPromptNoPrompt", {
    defaultValue: "No Chrome prompt?",
  });
  const permissionSettingsInstructions = t(
    "designCanvas.localBridge.permissionPromptSettingsInstructions",
    {
      defaultValue:
        "Click the site controls icon to the left of the address bar, open Site settings, then set Local network to Allow.",
    },
  );
  const permissionHelp = showPermissionHelp ? (
    <Collapsible className="text-xs text-fg-muted">
      <CollapsibleTrigger
        render={<Button variant="ghost" color="gray" size="sm" />}
      >
        <ChevronDownIcon className="collapsible-chevron" aria-hidden />
        {noPromptLabel}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <img
          src="/local-network-access-prompt.png"
          alt={permissionSettingsInstructions}
          className="mt-3 block w-full rounded-md border border-line"
          width={1300}
          height={780}
          loading="lazy"
        />
        <p className="mt-2 leading-relaxed">{permissionSettingsInstructions}</p>
        <img
          src="/local-network-access-settings.png"
          alt={permissionSettingsInstructions}
          className="mt-3 block w-full rounded-md border border-line"
          width={1660}
          height={948}
          loading="lazy"
        />
      </CollapsiblePanel>
    </Collapsible>
  ) : null;

  if (proactive) {
    return (
      <>
        <Dialog
          open
          onOpenChange={(_open, details) => {
            if (details.reason === "close-press") onDismiss();
            else details.cancel();
          }}
        >
          <DialogPopup closeLabel={t("designEditor.close")}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <IconPlugConnected className="size-4" />
                {title}
              </DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            <img
              src="/local-network-access-permission.png"
              alt={description}
              className="block w-full rounded-md border border-line"
              width={1460}
              height={850}
            />
            {permissionHelp}
          </DialogPopup>
        </Dialog>
      </>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
      <div className="pointer-events-auto relative flex w-full max-w-[22rem] flex-col items-start gap-3 rounded-lg border bg-surface-raised p-4 shadow-md">
        <IconButton
          type="button"
          variant="ghost"
          size="sm"
          className="absolute right-1.5 top-1.5"
          onClick={onDismiss}
          color="gray"
        >
          <Cross2Icon />
          <span className="sr-only">
            {
              "Dismiss" /* i18n-ignore transient local dev connect card dismiss */
            }
          </span>
        </IconButton>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-fill-brand-subtle">
          {isConfirmedUnreachable || isStalePreviewToken ? (
            <IconPlugConnectedX className="size-4 text-fg-brand" />
          ) : (
            <IconPlugConnected className="size-4 text-fg-brand" />
          )}
        </div>
        <div className="flex flex-col gap-0.5 pr-4">
          <div className="text-sm font-medium text-fg">{title}</div>
          <div className="text-xs text-fg-muted">{description}</div>
        </div>
        {permissionHelp}
        <Button
          type="button"
          size="sm"
          onClick={onConnect}
          disabled={connecting}
        >
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}

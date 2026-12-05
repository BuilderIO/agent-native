import { useT } from "@agent-native/core/client/i18n";
import {
  useShareButtonController,
  type ShareButtonController,
  type ShareButtonRole,
} from "@agent-native/core/client/sharing/useShareButtonController";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

import {
  CopyLinkButton,
  ShareSendToMenu,
  useAgentReadSendTo,
  type ShareSendTo,
} from "./ShareFooter";
import { ShareGeneralAccess } from "./ShareGeneralAccess";
import { ShareInvite } from "./ShareInvite";
import { ShareAccessRequests, SharePeopleList } from "./SharePeople";

export interface DesignShareHandle {
  open: (tab?: string) => void;
}

export interface DesignShareTab {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface DesignShareProps {
  resourceType: string;
  resourceId: string;
  actionRef?: Ref<DesignShareHandle> | undefined;
  actionEvent?: string | undefined;
  defaultOpen?: boolean | undefined;
  autoFocusInvite?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  shareUrl?: string | undefined;
  shareUrlLabel?: string | undefined;
  allowedRoles?: readonly ShareButtonRole[] | undefined;
  shareTabs?:
    | {
        shareLabel?: ReactNode;
        defaultValue?: string;
        tabs: DesignShareTab[];
        onValueChange?: (value: string) => void;
      }
    | undefined;
  sendTo?: ShareSendTo | undefined;
  trigger?: ReactElement | undefined;
  anchor?: Element | null | undefined;
  popoverClassName?: string | undefined;
}

function ShareBody({
  controller,
  props,
}: {
  controller: ShareButtonController;
  props: DesignShareProps;
}) {
  const t = useT();
  const { data, canManage, shareError } = controller;
  const loadFailed = controller.sharesQuery.isError;
  const isLoading = !loadFailed && data === undefined;
  const agentReadable = !loadFailed && data?.agentReadable === true;
  const sendTo = useAgentReadSendTo({
    sendTo: props.sendTo,
    agentRead: loadFailed ? undefined : data?.agentRead,
    resourceType: props.resourceType,
    resourceId: props.resourceId,
    shareUrl: props.shareUrl,
  });
  const hasSendTo =
    Boolean(sendTo?.openInAgent) ||
    Boolean(sendTo?.items?.length) ||
    Boolean(sendTo?.copyAgentPrompt) ||
    Boolean(sendTo?.openMcpSettings) ||
    agentReadable;
  const footer =
    props.shareUrl || hasSendTo ? (
      <div className="flex items-center justify-between gap-2 pt-3">
        {props.shareUrl ? (
          <CopyLinkButton
            value={props.shareUrl}
            title={props.shareUrlLabel}
            resourceType={props.resourceType}
            resourceId={props.resourceId}
          />
        ) : (
          <span />
        )}
        {hasSendTo ? (
          <ShareSendToMenu
            key={`${props.resourceType}:${props.resourceId}`}
            resourceType={props.resourceType}
            resourceId={props.resourceId}
            sendTo={sendTo}
            agentReadable={agentReadable}
            agentLinkLabel={t("agentChat.share.copyAgentLink")}
          />
        ) : null}
      </div>
    ) : null;

  if (loadFailed) {
    return (
      <div className="flex flex-col gap-3">
        <div role="alert" className="flex items-center justify-between gap-2">
          <span className="type-label text-fg-muted">
            {t("agentChat.share.loadFailed")}
          </span>
          <Button
            variant="ghost"
            color="gray"
            loading={controller.sharesQuery.isFetching}
            onClick={() => void controller.sharesQuery.refetch()}
          >
            {t("agentChat.common.retry")}
          </Button>
        </div>
        {footer}
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-6 w-40" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <ShareInvite controller={controller} allowedRoles={props.allowedRoles} />
      {canManage ? (
        <ShareAccessRequests
          resourceType={props.resourceType}
          resourceId={props.resourceId}
        />
      ) : null}
      <section className="flex flex-col">
        <h3 className="type-label pt-3 pb-1 text-fg-muted">
          {t("agentChat.share.peopleWithAccess")}
        </h3>
        <SharePeopleList
          controller={controller}
          allowedRoles={props.allowedRoles}
        />
      </section>
      {shareError && !canManage ? (
        <p role="alert" className="type-caption text-fg-danger">
          {shareError}
        </p>
      ) : null}
      <section className="flex flex-col">
        <h3 className="type-label pt-3 pb-1 text-fg-muted">
          {t("agentChat.share.generalAccess")}
        </h3>
        <ShareGeneralAccess
          controller={controller}
          allowedRoles={props.allowedRoles}
        />
      </section>
      {footer}
    </div>
  );
}

export function DesignShare(props: DesignShareProps) {
  const t = useT();
  const popupRef = useRef<HTMLDivElement>(null);
  const controller = useShareButtonController({
    resourceType: props.resourceType,
    resourceId: props.resourceId,
    ...(props.defaultOpen === undefined
      ? {}
      : { defaultOpen: props.defaultOpen }),
    ...(props.onOpenChange ? { onOpenChange: props.onOpenChange } : {}),
    ...(props.shareTabs ? { shareTabs: props.shareTabs } : {}),
    ...(props.shareUrl === undefined ? {} : { shareUrl: props.shareUrl }),
    ...(props.allowedRoles ? { allowedRoles: props.allowedRoles } : {}),
  });
  const { handleOpenChange, handleShareTabChange } = controller;

  useImperativeHandle(
    props.actionRef,
    () => ({
      open: (tab) => {
        handleOpenChange(true);
        if (tab) handleShareTabChange(tab);
      },
    }),
    [handleOpenChange, handleShareTabChange],
  );
  useEffect(() => {
    const actionEvent = props.actionEvent;
    if (!actionEvent) return;
    const openFromAction = (event: Event) => {
      const tab = (event as CustomEvent<{ tab?: unknown }>).detail.tab;
      handleOpenChange(true);
      if (typeof tab === "string") handleShareTabChange(tab);
    };
    window.addEventListener(actionEvent, openFromAction);
    return () => window.removeEventListener(actionEvent, openFromAction);
  }, [props.actionEvent, handleOpenChange, handleShareTabChange]);

  useEffect(() => {
    if (!props.autoFocusInvite || !controller.open || !controller.canManage) {
      return;
    }
    const popup = popupRef.current;
    if (!popup || document.activeElement !== popup) return;
    popup.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
  }, [props.autoFocusInvite, controller.open, controller.canManage]);

  const extraTabs = props.shareTabs?.tabs ?? [];
  const shareTab: DesignShareTab = {
    value: "share",
    label: props.shareTabs?.shareLabel ?? t("agentChat.share.shareLink"),
    content: <ShareBody controller={controller} props={props} />,
  };
  const tabs = [shareTab, ...extraTabs];
  const activeTab = tabs.some((tab) => tab.value === controller.activeShareTab)
    ? controller.activeShareTab
    : "share";

  return (
    <Popover open={controller.open} onOpenChange={handleOpenChange}>
      {props.trigger ? <PopoverTrigger render={props.trigger} /> : null}
      <PopoverPopup
        ref={popupRef}
        align="end"
        sideOffset={6}
        anchor={props.trigger ? undefined : props.anchor}
        width={384}
        padding="3"
        aria-label={t("agentChat.share.share")}
        initialFocus={props.autoFocusInvite ? popupRef : undefined}
        className={props.popoverClassName}
      >
        {extraTabs.length === 0 ? (
          shareTab.content
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(value) => handleShareTabChange(String(value))}
          >
            <TabsList aria-label={t("agentChat.share.shareOptions")}>
              {tabs.map((tab) => (
                <TabsTab
                  key={tab.value}
                  value={tab.value}
                  disabled={tab.disabled ?? false}
                >
                  {tab.label}
                </TabsTab>
              ))}
            </TabsList>
            <div className="grid pt-3">
              {tabs.map((tab) => (
                <TabsPanel
                  key={tab.value}
                  value={tab.value}
                  keepMounted
                  className="col-start-1 row-start-1 data-[hidden]:invisible [&[hidden]]:block"
                >
                  {tab.content}
                </TabsPanel>
              ))}
            </div>
          </Tabs>
        )}
      </PopoverPopup>
    </Popover>
  );
}

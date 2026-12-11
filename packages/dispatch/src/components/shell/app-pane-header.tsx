import { useT } from "@agent-native/core/client/i18n";
import { AppStageBadge } from "@agent-native/toolkit/app/shared";
import {
  Menu,
  MenuLinkItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  IconDots,
  IconExternalLink,
  IconMessage,
  IconX,
} from "@tabler/icons-react";

import { AppMark } from "../app-mark";
import type { ChatPaneApp } from "./chat-pane-context";
import { LabeledIconButton } from "./labeled-icon-button";

export interface AppPaneHeaderProps {
  app: ChatPaneApp;
  /** Where the app opens on its own; More is left out without one. */
  href?: string | null;
  /** The chat column is hidden, so the header leads with a Chat chip. */
  chatHidden: boolean;
  onOpenChat: () => void;
  onClose: () => void;
}

/** The single-app header over the app pane: mark, name, More and close. */
export function AppPaneHeader({
  app,
  href,
  chatHidden,
  onOpenChat,
  onClose,
}: AppPaneHeaderProps) {
  const t = useT();
  return (
    <header className="dispatch-pane-header" data-dispatch-app-pane-header>
      {chatHidden ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="dispatch-pane-chat-chip"
                aria-label={t("mvpHome.openChat")}
                onClick={onOpenChat}
              >
                <IconMessage size={16} aria-hidden="true" />
                <span>{t("mvpHome.chat")}</span>
              </button>
            }
          />
          <TooltipPopup side="bottom">{t("mvpHome.openChat")}</TooltipPopup>
        </Tooltip>
      ) : null}
      <AppMark
        id={app.id}
        name={app.name}
        icon={app.icon}
        color={app.color}
        size="md"
      />
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <span className="dispatch-pane-header__title">{app.name}</span>
        <AppStageBadge appId={app.id} />
      </span>
      {href ? (
        <Menu>
          <MenuTrigger
            render={
              <LabeledIconButton
                className="text-dispatch-icon"
                label={t("mvpHome.more")}
                icon={<IconDots size={16} aria-hidden="true" />}
              />
            }
          />
          <MenuPopup align="end">
            <MenuLinkItem
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              leading={<IconExternalLink size={16} aria-hidden="true" />}
            >
              {t("mvpHome.openInNewTab")}
            </MenuLinkItem>
          </MenuPopup>
        </Menu>
      ) : null}
      <LabeledIconButton
        className="text-dispatch-icon"
        label={t("mvpHome.closeApp", { name: app.name })}
        icon={<IconX size={16} aria-hidden="true" />}
        onClick={onClose}
      />
    </header>
  );
}

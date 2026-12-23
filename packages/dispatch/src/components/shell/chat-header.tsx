import { useChatThreads } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconEdit, IconLayoutSidebar, IconX } from "@tabler/icons-react";

import { AppMark } from "../app-mark";
import type { ChatPaneApp } from "./chat-pane-context";
import { ChatTitle } from "./chat-title";
import { LabeledIconButton } from "./labeled-icon-button";
import { useSidebarChat } from "./use-sidebar-chats";

export interface ChatHeaderProps {
  /** The open chat, or null on a new chat. */
  threadId: string | null;
  /** An app is open beside the chat, so the chat can be closed. */
  paneOpen: boolean;
  /** The app open beside the chat, which a new chat started here keeps. */
  paneApp: ChatPaneApp | null;
  onCloseChat: () => void;
  /** Starts a new chat in place, keeping `paneApp` open. */
  onNewChat: () => void;
  /** The app to bring back once the pane is closed; null when the chat has none. */
  reopenApp: ChatPaneApp | null;
  onReopenApp: (app: ChatPaneApp) => void;
  /** Opens the navigation drawer on narrow screens. */
  onOpenSidebar: () => void;
}

/** The bar over the chat column: title, New chat, then Close chat or the reopen-app button. */
export function ChatHeader({
  threadId,
  paneOpen,
  paneApp,
  onCloseChat,
  onNewChat,
  reopenApp,
  onReopenApp,
  onOpenSidebar,
}: ChatHeaderProps) {
  const t = useT();
  const { threads } = useChatThreads(undefined, "dispatch", undefined, {
    autoCreate: false,
    restoreActiveThread: false,
  });
  const sidebarChat = useSidebarChat(threadId);
  const title = threadId
    ? (sidebarChat?.title ??
      threads.find((thread) => thread.id === threadId)?.title ??
      "")
    : t("mvpHome.newChat");
  const newChatLabel = paneApp
    ? t("mvpHome.newChatWithApp", { name: paneApp.name })
    : t("mvpHome.newChat");
  return (
    <header className="dispatch-chat-header" data-dispatch-chat-header>
      <LabeledIconButton
        className="text-dispatch-icon-strong lg:hidden"
        label={t("mvpHome.openSidebar")}
        icon={<IconLayoutSidebar size={16} aria-hidden="true" />}
        onClick={onOpenSidebar}
      />
      <ChatTitle
        className="dispatch-chat-header__title"
        title={title}
        naming={sidebarChat?.naming === true}
      />
      {threadId ? (
        <LabeledIconButton
          className="text-dispatch-icon-strong"
          label={newChatLabel}
          icon={<IconEdit size={16} aria-hidden="true" />}
          onClick={onNewChat}
          data-dispatch-chat-header-new-chat
        />
      ) : null}
      {paneOpen ? (
        <LabeledIconButton
          className="text-dispatch-icon-strong"
          label={t("mvpHome.closeChat")}
          icon={<IconX size={16} aria-hidden="true" />}
          onClick={onCloseChat}
        />
      ) : reopenApp ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="dispatch-chat-header__reopen"
                aria-label={t("mvpHome.openApp", { name: reopenApp.name })}
                onClick={() => onReopenApp(reopenApp)}
              >
                <AppMark
                  id={reopenApp.id}
                  name={reopenApp.name}
                  icon={reopenApp.icon}
                  color={reopenApp.color}
                  size="md"
                />
                <span>{reopenApp.name}</span>
              </button>
            }
          />
          <TooltipPopup side="bottom">
            {t("mvpHome.openApp", { name: reopenApp.name })}
          </TooltipPopup>
        </Tooltip>
      ) : null}
    </header>
  );
}

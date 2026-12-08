import { useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSeparator,
  ContextMenuSubmenuPopup,
  ContextMenuSubmenuRoot,
  ContextMenuSubmenuTrigger,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { IconTrash } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import type { SidebarChat } from "./use-sidebar-chats";

export interface ChatRowActions {
  togglePin?: ((id: string) => Promise<boolean>) | undefined;
  archive?: ((id: string) => Promise<boolean>) | undefined;
  remove?: ((id: string) => Promise<void>) | undefined;
  copyLink?: ((id: string) => Promise<void>) | undefined;
  /** Opens the session-watch pane; absent where watching is unavailable. */
  watch?: ((chat: SidebarChat) => void) | undefined;
}

/**
 * The chat row's context menu: right-click, Shift+F10 or the ContextMenu key
 * on a focused row. Only actions the chat history already supports.
 */
export function ChatRowMenu({
  chat,
  actions,
  onRename,
  children,
}: {
  chat: SidebarChat;
  actions: ChatRowActions;
  onRename?: (() => void) | undefined;
  children: ReactNode;
}) {
  const t = useT();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const owned = !chat.readOnly;

  async function copy(text: string, done: string) {
    const copied = await writeClipboardText(text);
    if (copied) toast.success(done);
    else toast.error(t("mvpShell.copyFailed"));
  }

  return (
    <>
      <ContextMenu disabled={chat.hideActions}>
        <ContextMenuTrigger
          render={<div className="dispatch-chat-row-frame" />}
        >
          {children}
        </ContextMenuTrigger>
        <ContextMenuPopup>
          {actions.togglePin ? (
            <ContextMenuItem
              onClick={() => {
                void actions.togglePin?.(chat.id).then((saved) => {
                  if (saved)
                    toast.success(
                      t(
                        chat.pinned
                          ? "mvpShell.unpinnedToast"
                          : "mvpShell.pinnedToast",
                      ),
                    );
                });
              }}
            >
              {t(chat.pinned ? "mvpShell.unpinChat" : "mvpShell.pinChat")}
            </ContextMenuItem>
          ) : null}
          {owned && onRename ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem onClick={onRename}>
                {t("mvpShell.renameChat")}
              </ContextMenuItem>
            </>
          ) : null}
          <ContextMenuSeparator />
          <ContextMenuSubmenuRoot>
            <ContextMenuSubmenuTrigger>
              {t("mvpShell.copy")}
            </ContextMenuSubmenuTrigger>
            <ContextMenuSubmenuPopup>
              <ContextMenuItem
                onClick={() => void copy(chat.title, t("mvpShell.copiedTitle"))}
              >
                {t("mvpShell.copyTitle")}
              </ContextMenuItem>
              {actions.copyLink ? (
                <ContextMenuItem
                  onClick={() => void actions.copyLink?.(chat.id)}
                >
                  {t("mvpShell.copyLink")}
                </ContextMenuItem>
              ) : null}
              <ContextMenuItem
                onClick={() =>
                  void copy(chat.id, t("mvpShell.copiedSessionId"))
                }
              >
                {t("mvpShell.copySessionId")}
              </ContextMenuItem>
            </ContextMenuSubmenuPopup>
          </ContextMenuSubmenuRoot>
          {actions.watch ? (
            <ContextMenuItem onClick={() => actions.watch?.(chat)}>
              {t("mvpShell.watchSession")}
            </ContextMenuItem>
          ) : null}
          {owned && (actions.archive || actions.remove) ? (
            <>
              <ContextMenuSeparator />
              {actions.archive ? (
                <ContextMenuItem
                  onClick={() => {
                    void actions.archive?.(chat.id).then((archived) => {
                      if (archived) toast.success(t("mvpShell.archivedToast"));
                    });
                  }}
                >
                  {t("mvpShell.archiveChat")}
                </ContextMenuItem>
              ) : null}
              {actions.remove ? (
                <ContextMenuItem
                  color="danger"
                  leading={<IconTrash aria-hidden="true" />}
                  onClick={() => setConfirmingDelete(true)}
                >
                  {t("mvpShell.delete")}
                </ContextMenuItem>
              ) : null}
            </>
          ) : null}
        </ContextMenuPopup>
      </ContextMenu>
      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <AlertDialogPopup>
          <AlertDialogTitle>{t("mvpShell.deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("mvpShell.deleteBody", { title: chat.title })}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("mvpShell.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              color="danger"
              onClick={() => void actions.remove?.(chat.id)}
            >
              {t("mvpShell.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}

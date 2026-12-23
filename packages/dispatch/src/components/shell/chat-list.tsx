import { useT } from "@agent-native/core/client/i18n";
import type { ChatFirstAppItem } from "@agent-native/toolkit/app/chat/chat-first/types";
import { IconLoader2, IconMessage, IconPinFilled } from "@tabler/icons-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router";

import { AppMark } from "../app-mark";
import { ChatRowMenu, type ChatRowActions } from "./chat-row-menu";
import { ChatTitle } from "./chat-title";
import type { SidebarChat } from "./use-sidebar-chats";

const MINUTE = 60_000;

/** Compact age: "now" under 50s, then minutes, hours, days. */
export function chatAge(
  updatedAt: number,
  now: number,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  const elapsed = Math.max(0, now - updatedAt);
  if (elapsed < 50_000) return t("mvpShell.timeNow");
  const minutes = Math.max(1, Math.round(elapsed / MINUTE));
  if (minutes < 60) return t("mvpShell.timeMinutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("mvpShell.timeHours", { n: hours });
  return t("mvpShell.timeDays", { n: Math.floor(hours / 24) });
}

function isPlainClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export interface ChatListProps {
  chats: readonly SidebarChat[];
  activeId: string | null;
  /** The app each chat shows as its icon, by chat id. */
  appMarks: ReadonlyMap<string, string>;
  apps: readonly ChatFirstAppItem[];
  actions: ChatRowActions;
  rename?: ((id: string, title: string) => Promise<boolean>) | undefined;
  onOpen: (id: string) => void;
}

export function ChatList({
  chats,
  activeId,
  appMarks,
  apps,
  actions,
  rename,
  onOpen,
}: ChatListProps) {
  const now = Date.now();
  return (
    <ul className="dispatch-side-list" role="list">
      {chats.map((chat) => {
        const appId = appMarks.get(chat.id);
        const app = appId ? apps.find((item) => item.id === appId) : undefined;
        return (
          <li key={chat.id}>
            <ChatRow
              chat={chat}
              active={chat.id === activeId}
              now={now}
              app={
                appId
                  ? {
                      id: appId,
                      name: app?.name ?? appId,
                      icon: app?.icon,
                      color: app?.color,
                    }
                  : undefined
              }
              actions={actions}
              rename={rename}
              onOpen={onOpen}
            />
          </li>
        );
      })}
    </ul>
  );
}

function ChatRow({
  chat,
  active,
  now,
  app,
  actions,
  rename,
  onOpen,
}: {
  chat: SidebarChat;
  active: boolean;
  now: number;
  app:
    | {
        id: string;
        name: string;
        icon?: string | undefined;
        color?: string | undefined;
      }
    | undefined;
  actions: ChatRowActions;
  rename?: ((id: string, title: string) => Promise<boolean>) | undefined;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const [renaming, setRenaming] = useState(false);
  const canRename = Boolean(rename) && !chat.readOnly && !chat.hideActions;

  const leading = app ? (
    <AppMark id={app.id} name={app.name} icon={app.icon} color={app.color} />
  ) : (
    <span className="dispatch-chat-row-icon" aria-hidden="true">
      <IconMessage />
    </span>
  );

  const trailing = chat.running ? (
    <span className="dispatch-chat-row-working">
      <IconLoader2 aria-hidden="true" />
      {t("mvpShell.working")}
    </span>
  ) : (
    <>
      {chat.unread ? (
        <span
          className="dispatch-chat-row-unread"
          role="img"
          aria-label={t("mvpShell.unread")}
        />
      ) : null}
      {chat.pinned ? (
        <IconPinFilled
          className="dispatch-chat-row-pin"
          aria-label={t("mvpShell.pinned")}
        />
      ) : null}
      {chat.updatedAt !== undefined ? (
        <span className="dispatch-side-when">
          {chatAge(chat.updatedAt, now, t)}
        </span>
      ) : null}
    </>
  );

  if (renaming) {
    return (
      <div
        className="dispatch-side-row"
        data-active={active ? "true" : undefined}
      >
        {leading}
        <RenameInput
          title={chat.title}
          label={t("mvpShell.renameInput", { title: chat.title })}
          onDone={(next) => {
            setRenaming(false);
            if (next !== null && next !== chat.title)
              void rename?.(chat.id, next);
          }}
        />
      </div>
    );
  }

  return (
    <ChatRowMenu
      chat={chat}
      actions={actions}
      onRename={canRename ? () => setRenaming(true) : undefined}
    >
      <Link
        to={chat.href}
        className="dispatch-side-row"
        data-dispatch-chat-row
        data-chat-id={chat.id}
        data-active={active ? "true" : undefined}
        data-unread={chat.unread ? "true" : undefined}
        aria-current={active ? "page" : undefined}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onOpen(chat.id);
        }}
      >
        {leading}
        <ChatTitle
          className="dispatch-side-row-title"
          title={chat.title}
          naming={chat.naming}
        />
        {trailing}
      </Link>
    </ChatRowMenu>
  );
}

function RenameInput({
  title,
  label,
  onDone,
}: {
  title: string;
  label: string;
  onDone: (next: string | null) => void;
}) {
  const [value, setValue] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);
  const finish = (next: string | null) => {
    if (done.current) return;
    done.current = true;
    const trimmed = next?.trim();
    onDone(trimmed ? trimmed : null);
  };
  return (
    <input
      ref={inputRef}
      className="dispatch-side-rename"
      value={value}
      maxLength={160}
      aria-label={label}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          finish(value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(null);
        }
      }}
    />
  );
}

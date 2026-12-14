import {
  navigateWithAgentChatViewTransition,
  useAgentChatRunningThreads,
  useChatThreads,
  useChatTitleGenerations,
} from "@agent-native/core/client/agent-chat";
import { appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  ownDraftRows,
  useOwnershipChatHistory,
} from "@agent-native/toolkit/app/chat/ownership-history";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

export interface SidebarChat {
  id: string;
  title: string;
  href: string;
  pinned: boolean;
  unread: boolean;
  running: boolean;
  /** The AI is naming it: reads "New chat" until the title arrives. */
  naming: boolean;
  /** Last activity, ms since epoch; absent for a draft with no saved time. */
  updatedAt?: number;
  /** Someone else's chat: it can be opened and pinned, not renamed or removed. */
  readOnly: boolean;
  /** A draft that has not been saved yet: no menu. */
  hideActions: boolean;
}

export interface SidebarChats {
  chats: SidebarChat[];
  activeId: string | null;
  loading: boolean;
  error: ReactNode | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  refresh: () => Promise<void>;
  anyRunning: boolean;
  anyUnread: boolean;
  open: (id: string) => void;
  newChat: () => Promise<void>;
  togglePin: ((id: string) => Promise<boolean>) | undefined;
  rename: ((id: string, title: string) => Promise<boolean>) | undefined;
  archive: ((id: string) => Promise<boolean>) | undefined;
  remove: (id: string) => Promise<void>;
  copyLink: ((id: string) => Promise<void>) | undefined;
}

export interface UseSidebarChatsOptions {
  /** The chat open in the route, or null on the new-chat route. */
  routeThreadId: string | null;
  /** True on the bare new-chat route, where no chat is open. */
  onNewChatRoute: boolean;
  /** Turns an app path into the router target the shell navigates to. */
  navTarget: (path: string) => string;
  includeExternal: boolean;
  onNavigate?: (() => void) | undefined;
}

const RUN_POLL_MS = 5_000;

const NO_CHATS: readonly SidebarChat[] = [];
let publishedChats: readonly SidebarChat[] = NO_CHATS;
const publishedListeners = new Set<() => void>();

function publishChats(chats: readonly SidebarChat[]) {
  if (chats === publishedChats) return;
  publishedChats = chats;
  for (const listener of publishedListeners) listener();
}

function subscribePublished(listener: () => void) {
  publishedListeners.add(listener);
  return () => {
    publishedListeners.delete(listener);
  };
}

/**
 * The sidebar's row for a chat, for surfaces outside the sidebar (the chat
 * header) that must show the same title and naming state as its row.
 */
export function useSidebarChat(threadId: string | null): SidebarChat | null {
  const chats = useSyncExternalStore(
    subscribePublished,
    () => publishedChats,
    () => NO_CHATS,
  );
  return threadId ? (chats.find((chat) => chat.id === threadId) ?? null) : null;
}

export function chatThreadPath(threadId: string | null): string {
  return threadId ? `/chat/${encodeURIComponent(threadId)}` : "/chat";
}

/**
 * The sidebar's chat list: one list, pinned first, with each chat's run and
 * unread state and the row actions the chat history already supports.
 */
export function useSidebarChats({
  routeThreadId,
  onNewChatRoute,
  navTarget,
  includeExternal,
  onNavigate,
}: UseSidebarChatsOptions): SidebarChats {
  const t = useT();
  const navigate = useNavigate();
  const {
    threads,
    activeThreadId,
    createThread,
    switchThread,
    renameThread,
    pinThread,
    archiveThread,
    deleteThread,
    isNewThread,
  } = useChatThreads(undefined, "dispatch", undefined, {
    autoCreate: false,
    includeExternal,
  });
  const titleGenerations = useChatTitleGenerations();
  const { runningThreadIds } = useAgentChatRunningThreads({
    pollIntervalMs: RUN_POLL_MS,
  });
  const activeId = routeThreadId ?? (onNewChatRoute ? null : activeThreadId);
  const history = useOwnershipChatHistory({
    getThreadUrl: (threadId) => appPath(chatThreadPath(threadId)),
    includeExternal,
    activeId,
    localMineRows: ownDraftRows({
      threads,
      isNewThread,
      activeId: activeThreadId,
    }),
    mutations: { pin: pinThread, rename: renameThread, archive: archiveThread },
    onMutationFailed: () =>
      toast.error(t("dispatch.integrations.failedToSave")),
  });

  const open = useCallback(
    (threadId: string, options?: { isNew?: boolean }) => {
      switchThread(threadId);
      navigateWithAgentChatViewTransition(
        navigate,
        navTarget(options?.isNew ? "/chat" : chatThreadPath(threadId)),
      );
      onNavigate?.();
      // The route selects persisted threads. Only /chat lacks an ID for the draft.
      if (!options?.isNew) return;
      window.requestAnimationFrame(() => {
        window.dispatchEvent(
          new CustomEvent("agent-chat:open-thread", {
            detail: { threadId, newThread: true },
          }),
        );
      });
    },
    [navTarget, navigate, onNavigate, switchThread],
  );

  const newChat = useCallback(async () => {
    const threadId = await createThread();
    if (threadId) open(threadId, { isNew: true });
  }, [createThread, open]);

  const { sections, findMine, sharedRows } = history;
  const chats = useMemo(() => {
    const updatedAt = (id: string) => {
      const row = findMine(id) ?? sharedRows.find((shared) => shared.id === id);
      return row?.updatedAt;
    };
    return sections.flatMap((section) =>
      section.items.map((item): SidebarChat => {
        const time = updatedAt(item.id);
        const generation = titleGenerations.get(item.id);
        return {
          id: item.id,
          title:
            generation ??
            item.titleText ??
            (typeof item.title === "string"
              ? item.title
              : t("agentChat.history.untitledChat")),
          href: navTarget(chatThreadPath(item.id)),
          pinned: item.pinned === true,
          unread: item.unread === true,
          running: runningThreadIds.has(item.id),
          naming: generation === null,
          ...(time === undefined ? {} : { updatedAt: time }),
          readOnly: item.readOnly === true,
          hideActions: item.hideActions === true,
        };
      }),
    );
  }, [
    findMine,
    navTarget,
    runningThreadIds,
    sections,
    sharedRows,
    t,
    titleGenerations,
  ]);

  useEffect(() => publishChats(chats), [chats]);

  const pager = sections.find(
    (section) => section.hasMore && section.onLoadMore,
  );
  const failed = sections.find((section) => section.error != null);
  const { listProps, refresh } = history;
  const archive = listProps.onDelete;

  const remove = useCallback(
    async (threadId: string) => {
      await deleteThread(threadId);
      await refresh();
      if (threadId === activeId) await newChat();
    },
    [activeId, deleteThread, newChat, refresh],
  );

  return {
    chats,
    activeId,
    loading: history.loading || sections.some((section) => section.loading),
    error: failed?.error ?? null,
    hasMore: Boolean(pager),
    loadingMore: pager?.loadingMore === true,
    loadMore: () => pager?.onLoadMore?.(),
    refresh,
    anyRunning: chats.some((chat) => chat.running),
    anyUnread: chats.some((chat) => chat.unread),
    open,
    newChat,
    togglePin: listProps.onTogglePin,
    rename: listProps.onRename,
    archive: archive
      ? async (threadId: string) => {
          const archived = await archive(threadId);
          if (archived && threadId === activeId) await newChat();
          return archived === true;
        }
      : undefined,
    remove,
    copyLink: listProps.onCopyLink,
  };
}

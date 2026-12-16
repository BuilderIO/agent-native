import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import type { listGmailDrafts } from "../../server/lib/gmail-draft-list.js";
import {
  draftListKey,
  readFallbackDraftsPage,
  writeCachedDraftsPage,
} from "../lib/mail-drafts-cache";

type DraftPage = Awaited<ReturnType<typeof listGmailDrafts>>;

function createSession() {
  let state = {
    generation: 0,
    recentDraft: null as DraftPage["drafts"][number] | null,
    firstPageReady: false,
    firstPageUpdatedAt: null as number | null,
    pages: [] as Array<{ cursor: string; result: DraftPage }>,
    tokens: new Set<string>(),
    scheduledTokens: new Set<string>(),
    firstPageError: null as Error | null,
    loading: false,
    error: false,
  };
  const listeners = new Set<() => void>();
  return {
    started: false,
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(patch: Partial<typeof state>) {
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener());
    },
    reset() {
      this.started = false;
      this.update({
        generation: state.generation + 1,
        recentDraft: null,
        firstPageReady: false,
        firstPageUpdatedAt: null,
        pages: [],
        tokens: new Set(),
        scheduledTokens: new Set(),
        firstPageError: null,
        loading: false,
        error: false,
      });
    },
  };
}

// Traversal state belongs to the live workspace, never to persisted page data
// or an individual list mount. A new identity cannot reuse an old cursor.
const sessions = new WeakMap<
  QueryClient,
  {
    scope: string;
    session: ReturnType<typeof createSession>;
  }
>();

export function draftSessionFor(
  client: QueryClient,
  accountEmail: string | null,
  viewerScope: readonly unknown[],
) {
  const scope = JSON.stringify([accountEmail, viewerScope]);
  let entry = sessions.get(client);
  if (!entry || entry.scope !== scope) {
    entry = { scope, session: createSession() };
    sessions.set(client, entry);
  }
  return entry.session;
}

// Capture before awaiting a provider write. A replacement session can have
// the same mailbox and cursor, even on the same QueryClient.
export function captureDraftList(
  client: QueryClient,
  accountEmail: string | undefined,
  viewerScope: readonly string[],
  destination: string,
) {
  const key = draftListKey(accountEmail, viewerScope, destination);
  if (!key) return;
  const entry = sessions.get(client);
  if (
    entry &&
    entry.scope !==
      JSON.stringify([accountEmail, [...viewerScope, destination]])
  )
    return;
  // Standalone compose can have a cached first page without a list session.
  const session = entry?.session;
  const generation = session?.getSnapshot().generation;

  const update = (change: (page: DraftPage) => DraftPage) => {
    if (
      sessions.get(client) !== entry ||
      session?.getSnapshot().generation !== generation
    )
      return false;
    client.setQueriesData<DraftPage>({ queryKey: key, exact: true }, (page) =>
      page && Array.isArray(page.drafts) ? change(page) : page,
    );
    const cached = readFallbackDraftsPage(key);
    if (cached)
      writeCachedDraftsPage(key, change(cached.page), cached.invalidated);
    return true;
  };

  return {
    remember(item: DraftPage["drafts"][number], createdHere = false) {
      const current = update((page) => ({
        ...page,
        drafts: [
          item,
          ...page.drafts.filter((draft) => draft.draftId !== item.draftId),
        ],
      }));
      // A newly composed draft can be reopened before Drafts has ever loaded.
      // Keep it in this session only. Never insert it into an Inbox query.
      if (!current || !session) return;
      const editing =
        session.getSnapshot().recentDraft?.draftId === item.draftId;
      if (createdHere || editing)
        session.update({
          recentDraft: item.messageId && !item.threadId ? item : null,
        });
    },
    forget(draftId: string) {
      if (
        update((page) => ({
          ...page,
          drafts: page.drafts.filter((draft) => draft.draftId !== draftId),
        }))
      )
        pruneDraftSessionPages(session, draftId);
    },
  };
}

function pruneDraftSessionPages(
  session: ReturnType<typeof createSession> | undefined,
  draftId: string,
): void {
  if (!session) return;
  const { pages, recentDraft } = session.getSnapshot();
  if (recentDraft?.draftId === draftId) session.update({ recentDraft: null });
  if (
    !pages.some((page) => page.result.drafts.some((d) => d.draftId === draftId))
  )
    return;
  session.update({
    pages: pages.map((page) => ({
      ...page,
      result: {
        ...page.result,
        drafts: page.result.drafts.filter((d) => d.draftId !== draftId),
      },
    })),
  });
}

export function useMailDraftSession(
  accountEmail: string | null,
  viewerScope: readonly unknown[],
) {
  const client = useQueryClient();
  const session = draftSessionFor(client, accountEmail, viewerScope);
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  return { session, state };
}

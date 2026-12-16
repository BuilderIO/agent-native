import { useLocale, useT } from "@agent-native/core/client/i18n";
import { AgentPanel } from "@agent-native/toolkit/app/chat";
import {
  ChatHistoryList,
  useChatThreads,
  type ChatHistorySection,
  type ChatThreadSummary,
} from "@agent-native/toolkit/app/chat/chat";
import { formatLocaleDate } from "@agent-native/toolkit/app/shared/reader-locale";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { useDragGesture } from "@agent-native/toolkit/hooks/use-drag-gesture";
import {
  IconHistory,
  IconMessageCircle,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";

import { routerPath } from "../../hooks/use-navigation-state";
import { pushKeyContext } from "../../lib/key-dispatcher";
import { useDemoMode } from "../experience/DemoModeProvider";
import { Button } from "../ui/button";
import { HumanGithubFilterChip } from "./HumanGithubFilterChip";
import {
  MailDraftSuggestionProvider,
  type MailDraftSuggestion,
} from "./mail-draft-suggestion-renderer";
import { isMailEditableTarget } from "./mail-workflow-keyboard";
import {
  ASK_AI_THREAD_PARAM,
  readMailSearchPath,
} from "./mail-workspace-route";
import { MailDraftFeedbackDialog } from "./MailDraftFeedbackDialog";
import {
  useCompactOrDuoViewport,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import "./mail-archive-review-renderer";

import "./mail-tooltip-layer.css";
import "./ask-ai-approval.css";
import "./ask-ai-empty.css";
import "./ask-ai-sheet.css";
import "./mail-loading.css";
import "./thread-header.css";

const iconButtonClass =
  "inline-flex size-7 max-[767px]:size-11 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function clickedMailPath(event: MouseEvent<HTMLElement>): string | null {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  )
    return null;
  const link = event.target.closest<HTMLAnchorElement>("a[href]");
  if (!link || link.target === "_blank" || link.hasAttribute("download"))
    return null;
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const pathname = routerPath(url.pathname);
  return pathname === "/home" || readMailSearchPath(pathname).kind === "search"
    ? `${pathname}${url.search}${url.hash}`
    : null;
}

export function AskAiDock({
  onClose,
  openThreadId,
  onInsertDraft,
  chatThreadId,
  onChatThreadChange,
  onOpenMailLink,
  online = true,
  pendingNewConversation = false,
  writeWithAiRequest = 0,
  onPendingNewConversationHandled,
}: {
  chatThreadId?: string | null;
  onChatThreadChange?: (threadId: string | null, replace: boolean) => void;
  onOpenMailLink?: (path: string) => void;
  online?: boolean;
  onClose: () => void;
  onOpenKnowledgeBase?: () => void;
  openThreadId: string | null;
  onInsertDraft: (draft: MailDraftSuggestion) => void;
  pendingNewConversation?: boolean;
  writeWithAiRequest?: number;
  onPendingNewConversationHandled?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const askAiInboxSuggestions = [
    t("mail.askAi.suggestionDraft"),
    t("mail.askAi.suggestionSplitInbox"),
    t("mail.askAi.suggestionQuickTask"),
  ];
  // With a conversation open, only the first prompt swaps to the reply draft; the two shared
  // prompts stay.
  const askAiThreadSuggestions = [
    t("mail.askAi.suggestionReplyThread"),
    t("mail.askAi.suggestionSplitInbox"),
    t("mail.askAi.suggestionQuickTask"),
  ];
  const suggestions =
    openThreadId === null ? askAiInboxSuggestions : askAiThreadSuggestions;
  const demoMode = useDemoMode().enabled;
  const [page, setPage] = useState<"chat" | "history">("chat");
  const isPhone = usePhoneViewportQuery();
  const isOverlayLayout = useCompactOrDuoViewport();
  const sheetRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const handledWriteRequest = useRef(0);
  useEffect(() => {
    if (
      !writeWithAiRequest ||
      handledWriteRequest.current === writeWithAiRequest
    )
      return;
    handledWriteRequest.current = writeWithAiRequest;
    setPage("chat");
    sheetRef.current
      ?.querySelector<HTMLElement>(
        ".agentkit-composer [contenteditable=true], .agentkit-composer textarea",
      )
      ?.focus();
  }, [writeWithAiRequest]);
  useAskAiSheetViewport(sheetRef, isPhone);
  const sheetDrag = useDragGesture(handleRef, {
    axis: "y",
    target: () => sheetRef.current,
    threshold: 96,
    bounds: { min: 0 },
    edgeGuardPx: 0,
    rubberBandDimension: 120,
    enabled: isPhone,
    onThresholdChange: (armed) => {
      if (armed !== 0) triggerHapticImpact("light");
    },
    onEnd: ({ commit }) => {
      const sheet = sheetRef.current;
      const controller = sheetDrag.current;
      if (!sheet || !controller) return;
      if (commit === 1) {
        void controller
          .settle(sheet.offsetHeight, { durationMs: 220 })
          .then(onClose);
        return;
      }
      void controller
        .settle(0)
        .then(() => sheet.style.removeProperty("transform"));
    },
  });
  useEffect(() => {
    if (!isOverlayLayout) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector("[data-agent-native-composer-popover]"))
        return;
      event.preventDefault();
      onClose();
      return true;
    };
    return pushKeyContext("overlay", onKey, { editable: true });
  }, [isOverlayLayout, onClose]);
  const [messageCount, setMessageCount] = useState(0);
  const [draftFeedback, setDraftFeedback] = useState<{
    bodyText: string;
    threadId: string | null;
  } | null>(null);
  const lastMessageCount = useRef(0);
  const [initialSuggestionSubmitted, setInitialSuggestionSubmitted] =
    useState(false);
  const showEmptyState = messageCount === 0 && !initialSuggestionSubmitted;
  const [pendingChatCommand, setPendingChatCommand] = useState<
    { type: "new" } | { type: "open-thread"; threadId: string } | null
  >(null);
  useEffect(() => {
    const showChat = () => {
      setMessageCount(0);
      setInitialSuggestionSubmitted(false);
      setPage("chat");
    };
    window.addEventListener("agent-chat:new-chat", showChat);
    window.addEventListener("agent-chat:close-all-tabs", showChat);
    return () => {
      window.removeEventListener("agent-chat:new-chat", showChat);
      window.removeEventListener("agent-chat:close-all-tabs", showChat);
    };
  }, []);
  useEffect(() => {
    if (page !== "chat" || !pendingChatCommand) return;
    if (pendingChatCommand.type === "new") {
      window.dispatchEvent(new Event("agent-chat:close-all-tabs"));
    } else {
      window.dispatchEvent(
        new CustomEvent("agent-chat:open-thread", {
          detail: { threadId: pendingChatCommand.threadId },
        }),
      );
    }
    setPendingChatCommand(null);
  }, [page, pendingChatCommand]);
  // A new-conversation request made while this dock was closed or still
  // loading arrives as a prop instead of a one-shot window event. Consume it
  // once mounted so the request survives the lazy chunk, and acknowledge it so
  // the workspace does not replay it on a later open.
  useEffect(() => {
    if (!pendingNewConversation) return;
    setPendingChatCommand({ type: "new" });
    setPage("chat");
    onPendingNewConversationHandled?.();
  }, [pendingNewConversation, onPendingNewConversationHandled]);
  const { threads, isLoading, threadsLoadError, refreshThreads } =
    useChatThreads(undefined, "mail-2", mailChatScope, {
      autoCreate: false,
      isolateHistoryByScope: true,
    });
  const historySections = useMemo(
    () =>
      groupHistoryByDate(
        threads.filter((thread) => thread.messageCount > 0),
        t("agentChat.common.newChat" /* i18n-key-ignore */),
        locale,
      ),
    [threads, t, locale],
  );

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-ask-ai-scrim
        className="mail-ask-ai-scrim"
        onClick={onClose}
      />
      <aside
        ref={sheetRef}
        aria-label={t("mail.askAi.title")}
        onKeyDownCapture={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          if (!isMailEditableTarget(event.target)) return;
          if (document.querySelector("[data-agent-native-composer-popover]"))
            return;
          (event.target as HTMLElement).blur();
        }}
        className="mail-ask-ai-dock LeftPane LeftPane-open flex w-[388px] max-w-[calc(100vw-40px)] shrink-0 flex-col border-r border-border/70 bg-background"
        onClickCapture={(event) => {
          const target =
            event.target instanceof Element
              ? event.target.closest<HTMLButtonElement>(
                  '[data-message-action="feedback-negative"]',
                )
              : null;
          const message = target?.closest<HTMLElement>("[data-message-id]");
          const draft = message?.querySelector<HTMLElement>(
            "[data-mail-draft-suggestion]",
          );
          if (!target || !draft) return;
          const draftBody = draft.querySelector<HTMLElement>(
            "[data-mail-draft-suggestion-body]",
          );
          const bodyText = draftBody ? draftBody.textContent.trim() : "";
          if (!bodyText) return;
          event.preventDefault();
          event.stopPropagation();
          setDraftFeedback({
            bodyText,
            threadId:
              event.currentTarget.querySelector<HTMLElement>(
                "[data-mail-chat-thread-id]",
              )?.dataset.mailChatThreadId ?? null,
          });
        }}
      >
        <div
          ref={handleRef}
          data-ask-ai-sheet-handle
          className="mail-ask-ai-handle"
        />
        <header className="flex h-[78px] shrink-0 items-center justify-between px-5">
          <div className="flex items-center gap-2 text-[12px] font-medium text-foreground">
            <span>{t("mail.askAi.title")}</span>
          </div>
          <div
            data-ask-ai-header-controls
            className="mail-ask-ai-header-controls flex items-center gap-1"
          >
            {demoMode ? null : (
              <Button
                variant="ghost"
                type="button"
                aria-label={t("mail.askAi.chatHistory")}
                title={t("mail.askAi.chatHistory")}
                aria-pressed={page === "history"}
                onClick={() => {
                  if (page === "history") {
                    setPage("chat");
                    return;
                  }
                  setPage("history");
                  refreshThreads();
                }}
                className={iconButtonClass}
              >
                <IconHistory aria-hidden="true" className="size-4" />
              </Button>
            )}
            {/* New conversation is offered only once the current page has something to leave. */}
            {messageCount > 0 || page === "history" ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={t("mail.askAi.newConversationLabel")}
                title={t("mail.askAi.newConversation")}
                onClick={() => {
                  setPendingChatCommand({ type: "new" });
                  setPage("chat");
                }}
                className={iconButtonClass}
              >
                <IconPlus aria-hidden="true" className="size-4" />
              </Button>
            ) : null}
            <Button
              variant="ghost"
              type="button"
              aria-label={t("mail.askAi.close")}
              title={t("mail.askAi.close")}
              onClick={onClose}
              className={iconButtonClass}
            >
              <IconX aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </header>

        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          {page === "chat" && !online && showEmptyState ? (
            <div
              className="mail-ask-ai-offline absolute inset-0 z-10 flex flex-col items-center justify-center bg-background px-5 max-[1440px]:px-2.5"
              data-ask-ai-offline
            >
              <IconMessageCircle
                aria-hidden="true"
                className="mb-8 text-muted-foreground"
                size={54}
                stroke={1}
              />
              <div className="mb-3 text-center text-[16px] font-semibold leading-6 text-foreground">
                {t("mail.askAi.offline")}
              </div>
            </div>
          ) : null}
          <div
            className={page === "chat" ? "h-full" : "hidden"}
            onClickCapture={(event) => {
              // Attachments are plain download links; following one in this tab unloads the
              // dock and drops the running stream and the attachment pills.
              const attachment =
                event.target instanceof Element
                  ? event.target.closest<HTMLAnchorElement>(
                      "a.agentkit-file[href]",
                    )
                  : null;
              if (attachment) {
                event.preventDefault();
                window.open(attachment.href, "_blank", "noopener,noreferrer");
                return;
              }
              const path = onOpenMailLink && clickedMailPath(event);
              if (path) {
                event.preventDefault();
                onOpenMailLink(path);
                return;
              }
              const button =
                event.target instanceof Element
                  ? event.target.closest("button")
                  : null;
              if (button && suggestions.includes(button.textContent.trim())) {
                window.setTimeout(() => setInitialSuggestionSubmitted(true), 0);
              }
            }}
          >
            <MailDraftSuggestionProvider
              selectedThreadId={openThreadId}
              onInsertDraft={onInsertDraft}
            >
              <AgentPanel
                threadFooterSlot={({ threadId }) => (
                  <>
                    {threadId ? (
                      <span hidden data-mail-chat-thread-id={threadId} />
                    ) : null}
                    {threadId && <HumanGithubFilterChip threadId={threadId} />}
                  </>
                )}
                chatOnly
                showHeader={false}
                showTabBar={false}
                showPageHeader={false}
                storageKey="mail-2"
                scope={mailChatScope}
                isolateHistoryByScope
                threadUrlSync={{
                  ...chatThreadUrlSync,
                  ...(onChatThreadChange
                    ? {
                        routeThreadId: chatThreadId ?? null,
                        navigate: (path, options) =>
                          onChatThreadChange(
                            new URL(
                              path,
                              window.location.origin,
                            ).searchParams.get(ASK_AI_THREAD_PARAM),
                            options?.replace === true,
                          ),
                      }
                    : {}),
                }}
                composerAutoFocus={writeWithAiRequest > 0}
                // The empty page is one vertically centered group: greeting, input, prompt rows.
                centerComposerWhenEmpty={!isPhone}
                {...(showEmptyState
                  ? {
                      suggestions,
                    }
                  : {})}
                // Thread-derived prompts only take over once the page has content; the empty state
                // shows this surface's own prompt set.
                dynamicSuggestions={openThreadId !== null && messageCount > 0}
                // rows, stacked one per row with an 8px gap (AGENT/FINDINGS.tsv A03/A08), so
                // the empty state keeps the artwork and heading and the shared after-composer
                // path renders the cards. The toolkit's empty-state path still owns the
                // "context-chips" layout for hosts that ask for it.
                suggestionPlacement={
                  messageCount === 1 || initialSuggestionSubmitted
                    ? "hidden"
                    : "after-composer"
                }
                afterComposerSuggestionsVariant="filled"
                emptyStateDisplay={showEmptyState ? "default" : "hidden"}
                // The shared empty state renders its greeting at heading weight, so the
                // original's single heading lives there. A second h2 above it stacked two
                // headings in one empty state.
                {...(showEmptyState
                  ? { emptyStateText: t("mail.askAi.emptyTitle") }
                  : {})}
                {...(showEmptyState
                  ? {
                      emptyStateAddon: (
                        <IconMessageCircle
                          data-mail-ask-ai-star
                          aria-hidden="true"
                          size={54}
                          stroke={1}
                        />
                      ),
                    }
                  : {})}
                onMessageCountChange={(count) => {
                  setMessageCount(count);
                  // A page that empties again (switching to a blank thread after a stopped
                  // run) is idle: the one-shot "suggestion submitted" latch must not hide the
                  // prompts there.
                  if (
                    count > 1 ||
                    (count === 0 && lastMessageCount.current > 0)
                  )
                    setInitialSuggestionSubmitted(false);
                  lastMessageCount.current = count;
                }}
                className="h-full min-h-0 min-w-0 w-full flex-1 overflow-hidden"
              />
            </MailDraftSuggestionProvider>
          </div>
          {page === "history" ? (
            <ChatHistoryList
              sections={historySections}
              onSelect={(threadId) => {
                setPendingChatCommand({ type: "open-thread", threadId });
                setPage("chat");
              }}
              loading={isLoading}
              loadingLabel={t("agentChat.common.loading")}
              error={threadsLoadError ?? undefined}
              emptyLabel={t("agentChat.history.empty")}
              className="h-full min-h-0 overflow-y-auto px-5"
              listClassName="min-h-0 min-w-0 flex-1 overflow-y-auto"
            />
          ) : null}
        </div>
      </aside>
      <MailDraftFeedbackDialog
        open={draftFeedback !== null}
        feedback={draftFeedback}
        onOpenChange={(open) => {
          if (!open) setDraftFeedback(null);
        }}
      />
    </>
  );
}

// Keeps the sheet (and its input) above the on-screen keyboard.
function useAskAiSheetViewport(
  ref: { current: HTMLElement | null },
  enabled: boolean,
) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const el = ref.current;
    if (!enabled || !viewport || !el) return;
    const update = () => {
      const covered = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      el.style.setProperty("--mail-ask-ai-bottom", `${covered}px`);
      el.style.setProperty(
        "--mail-ask-ai-height",
        `${Math.round(viewport.height * 0.85)}px`,
      );
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      el.style.removeProperty("--mail-ask-ai-bottom");
      el.style.removeProperty("--mail-ask-ai-height");
    };
  }, [ref, enabled]);
}

function groupHistoryByDate(
  threads: ChatThreadSummary[],
  newChatLabel: string,
  locale: string,
): ChatHistorySection[] {
  const sections = new Map<string, ChatHistorySection>();

  for (const thread of threads) {
    const date = new Date(thread.updatedAt);
    const sectionId = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    let section = sections.get(sectionId);
    if (!section) {
      section = {
        id: sectionId,
        label: formatLocaleDate(date, locale, {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        items: [],
      };
      sections.set(sectionId, section);
    }

    const title = thread.title || thread.preview || newChatLabel;
    section.items.push({
      id: thread.id,
      title,
      titleText: title,
      subtitle:
        thread.preview && thread.preview !== title ? (
          <span aria-hidden="true">{thread.preview}</span>
        ) : undefined,
    });
  }

  return [...sections.values()];
}

// Mail owns `?thread=` for the open email. Left to its default, the chat reads
// that param as one of its own thread links and re-restores on every j/k step.
const chatThreadUrlSync = {
  paramName: ASK_AI_THREAD_PARAM,
  getPath: (threadId: string | null) => {
    const url = new URL(window.location.href);
    if (threadId) {
      url.searchParams.set(ASK_AI_THREAD_PARAM, threadId);
    } else {
      url.searchParams.delete(ASK_AI_THREAD_PARAM);
    }
    return `${url.pathname}${url.search}${url.hash}`;
  },
};

// One chat identity for the whole dock. The toolkit keys the active chat thread
// (and its open tabs) by scope, so a scope derived from the open email swaps the
// chat to a different thread the moment the agent opens a message: the run in
// flight is orphaned ("Thinking", then nothing) and the next turn addresses a
// thread that was never created ("Thread not found"). The open email reaches the
// agent through navigation state instead.
const mailChatScope = { type: "workspace-app", id: "mail-2" } as const;

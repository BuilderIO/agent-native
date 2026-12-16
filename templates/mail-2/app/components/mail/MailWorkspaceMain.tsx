import { useHousePart, useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { useT } from "@agent-native/core/client/i18n";
import { IconArrowLeft, IconX } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { LabelCatalogEntry } from "../../../shared/label-chips";
import type { MailIdentityAlias } from "../../../shared/mail-identity";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail";
import type { getSampleThreadPresentation } from "../../../shared/sample-thread-presentation";
import type {
  InboxThreadMessage,
  MailThreadComment,
} from "../../../shared/thread-detail";
import { useStableHandler } from "../../hooks/use-stable-handler";
import { MailHousePart, useMailHouseRoot } from "../../house/mail-house";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import type { CalendarWeekStartsOn } from "./calendar-week";
import { CalendarSurface } from "./CalendarSurface";
import {
  CalendarWeekSurface,
  type CalendarWeekSurfaceProps,
} from "./CalendarWeekSurface";
import { isComposePopoutWindow } from "./compose-popout-window";
import {
  restoreListScroll,
  shouldRecordListScroll,
} from "./list-scroll-restore";
import { MailThreadToolbar } from "./MailThreadToolbar";
import { spamSearchView } from "./spam-view";
import { ThreadDetail } from "./ThreadDetail";
import type { InboxThreadItem } from "./types";
import { useEdgeSwipeBack } from "./use-edge-swipe-back";
import {
  DUO_TOUCH_QUERY,
  useDuoViewport,
  useMediaQuery,
  useOriginalDuoCompose,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import { useSelectedThreadForward } from "./use-selected-thread-forward";
import type { useWorkspaceCalendar } from "./use-workspace-calendar";
import type { useWorkspaceSelectionSync } from "./use-workspace-selection-sync";
import type { useWorkspaceThreadQueries } from "./use-workspace-thread-queries";
import type { useWorkspaceTriage } from "./use-workspace-triage";

const MailBotWhisper = lazy(() => import("./MailBotWhisper"));
const MailSnippetSurface = lazy(() => import("../snippets/MailSnippetSurface"));
const MailKnowledgeSurface = lazy(() => import("./MailKnowledgeSurface"));

type Calendar = ReturnType<typeof useWorkspaceCalendar>;
type ThreadQueries = ReturnType<typeof useWorkspaceThreadQueries>;
import { useInlineEmbedHeight } from "@agent-native/toolkit/app/house/inline-embed";

export function MailWorkspaceMain({
  inline = false,
  summaryScope,
  botWhisperEnabled,
  whisperAccountEmail,
  onInsertBotWhisper,
  destination,
  threadId,
  composeOpen,
  calendarDate,
  calendarView,
  calendarSurface,
  calendarWeekSurface,
  calendarNotice,
  calendarUndoEventId,
  undoCalendarCreate,
  weekStartsOn,
  updateParams,
  closeThread,
  requestComposeClose,
  selectedItem,
  data,
  folderId,
  searchOpen,
  queryText,
  threadPresentation,
  commandOpen,
  canEditMail,
  mailSource,
  openForward,
  forwardIdentity,
  setFocusedThreadMessage,
  openReply,
  ownAliases,
  threadMessages,
  sampleThreadQuery,
  gmailBodyLoadState,
  retrySelectedThreadMetadata,
  mailSelectionSyncStatus,
  syncMailSelectionState,
  selectedMailThreadId,
  gmailThreadQuery,
  updateThreadTriage,
  localCompose,
  composeInThread,
  composeDocked = true,
  splitReadingPane = false,
  unansweredQuestionsEnabled = false,
  replyDraftBody = "",
  replyDraftHtml,
  sampleMode,
  sampleInboxLoading,
  draftsFolderOpen,
  draftsContent,
  inboxContent,
  inboxHeaderActions,
  onOpenCommand,
  onUnsubscribeBulk,
  onMoveThread,
  labelCatalog,
  onOpenLabel,
  onOpenFolders,
  onNotice,
  onCommentSubmit,
  comments,
}: {
  inline?: boolean;
  onNotice?: ((message: string) => void) | undefined;
  onOpenFolders?: (() => void) | undefined;
  summaryScope?: { key: string; connectionId: string } | null | undefined;
  destination: "mail" | "calendar";
  threadId: string | null;
  composeOpen: boolean;
  calendarDate: string;
  calendarView: "day" | "week";
  calendarSurface: Calendar["calendarSurface"];
  calendarWeekSurface: Omit<
    CalendarWeekSurfaceProps,
    "date" | "weekStartsOn" | "onDateChange" | "onOpenSettings"
  >;
  weekStartsOn: CalendarWeekStartsOn;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  createLocalCalendarEvent: Calendar["createLocalCalendarEvent"];
  calendarNotice: Calendar["calendarNotice"];
  calendarUndoEventId?: Calendar["calendarUndoEventId"] | undefined;
  undoCalendarCreate?: Calendar["undoCalendarCreate"] | undefined;
  closeThread: () => void;
  requestComposeClose: () => void;
  selectedItem: InboxThreadItem | null;
  data: InboxThreadsResult | undefined;
  folderId: string | null;
  searchOpen: boolean;
  queryText: string;
  threadPresentation: ReturnType<typeof getSampleThreadPresentation>;
  commandOpen: boolean;
  canEditMail: boolean;
  mailSource?: InboxThreadsResult["source"] | undefined;
  openForward: (message: InboxThreadMessage) => void;
  forwardIdentity?: string | null;
  setFocusedThreadMessage: Dispatch<
    SetStateAction<{ threadId: string; messageId: string } | null>
  >;
  botWhisperEnabled?: boolean | undefined;
  whisperAccountEmail?: string | undefined;
  onInsertBotWhisper?: ((reply: string) => void) | undefined;
  openReply: (messageId?: string, options?: { all?: boolean }) => void;
  ownAliases?: readonly MailIdentityAlias[] | undefined;
  threadMessages: InboxThreadMessage[] | undefined;
  sampleThreadQuery: ThreadQueries["sampleThreadQuery"];
  gmailBodyLoadState: ThreadQueries["gmailBodyLoadState"];
  retrySelectedThreadMetadata?: (() => void) | undefined;
  mailSelectionSyncStatus: ReturnType<
    typeof useWorkspaceSelectionSync
  >["mailSelectionSyncStatus"];
  syncMailSelectionState: (threadId: string | null) => Promise<boolean>;
  selectedMailThreadId: string | null;
  gmailThreadQuery: ThreadQueries["gmailThreadQuery"];
  updateThreadTriage: ReturnType<
    typeof useWorkspaceTriage
  >["updateThreadTriage"];
  localCompose: ReactNode;
  composeInThread: boolean;
  composeDocked?: boolean;
  splitReadingPane?: boolean;
  unansweredQuestionsEnabled?: boolean;
  replyDraftBody?: string;
  replyDraftHtml?: string | undefined;
  sampleMode: boolean;
  sampleInboxLoading?: boolean;
  draftsFolderOpen: boolean;
  draftsContent: ReactNode;
  inboxContent: ReactNode;
  inboxHeaderActions?: ReactNode;
  onOpenCommand?: () => void;
  onUnsubscribeBulk?: (
    kind: "mark-done" | "trash",
    sender: string,
    automatic: boolean,
  ) => boolean;
  onMoveThread?: (direction: 1 | -1) => void;
  labelCatalog?: readonly LabelCatalogEntry[] | undefined;
  onOpenLabel?: (labelId: string) => void;
  onCommentSubmit?: ((body: string) => void | Promise<unknown>) | undefined;
  comments?: readonly MailThreadComment[] | undefined;
}) {
  const t = useT();
  const houseRoot = useMailHouseRoot("main");
  const listPanePart = useHousePart("mail.list-pane");
  const threadPanePart = useHousePart("mail.thread-pane");
  const phoneViewport = usePhoneViewportQuery();
  const duoViewport = useDuoViewport();
  const isHouse = useIsHouseSkin();
  const duoTouch = useMediaQuery(DUO_TOUCH_QUERY);
  const phoneSinglePaneThread = phoneViewport && Boolean(threadId);
  const mainRef = useRef<HTMLElement | null>(null);
  useInlineEmbedHeight(inline, mainRef);
  const listPaneRef = useRef<HTMLElement | null>(null);
  const edgeScrimRef = useRef<HTMLDivElement | null>(null);
  const threadRegionRef = useRef<HTMLElement | null>(null);
  useEdgeSwipeBack(
    threadRegionRef,
    !inline &&
      destination === "mail" &&
      phoneSinglePaneThread &&
      !composeOpen &&
      !commandOpen,
    closeThread,
    { underlayRef: listPaneRef, scrimRef: edgeScrimRef, fullPage: true },
  );
  const previousThreadIdRef = useRef<string | null>(null);
  const savedListScrollRef = useRef<number>(0);
  const suppressListScrollSaveRef = useRef(false);
  const suppressListScrollSaveTimerRef = useRef(0);
  const savedThreadScrollRef = useRef<{ threadId: string; top: number } | null>(
    null,
  );

  useEffect(() => {
    const aside = listPaneRef.current;
    if (!aside) return;
    aside.inert = phoneSinglePaneThread;
    return () => {
      aside.inert = false;
    };
  }, [phoneSinglePaneThread]);

  useEffect(() => {
    const aside = listPaneRef.current;
    if (!aside) return;
    const onScroll = (event: Event) => {
      if (aside.inert) return;
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.classList.contains("mail-density-list")
      )
        return;
      if (
        shouldRecordListScroll({
          suppressed: suppressListScrollSaveRef.current,
          clientHeight: target.clientHeight,
          scrollHeight: target.scrollHeight,
        })
      ) {
        savedListScrollRef.current = target.scrollTop;
      }
    };
    aside.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => aside.removeEventListener("scroll", onScroll, true);
  }, [destination, folderId]);

  useEffect(() => {
    const onResize = () => {
      suppressListScrollSaveRef.current = true;
      window.clearTimeout(suppressListScrollSaveTimerRef.current);
      suppressListScrollSaveTimerRef.current = window.setTimeout(() => {
        suppressListScrollSaveRef.current = false;
      }, 600);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(suppressListScrollSaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const region = threadRegionRef.current;
    if (!region || !threadId) return;
    const onScroll = (event: Event) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.classList.contains("mail-thread-content-region")
      )
        return;
      if (target.clientHeight > 0) {
        savedThreadScrollRef.current = { threadId, top: target.scrollTop };
      }
    };
    region.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => region.removeEventListener("scroll", onScroll, true);
  }, [threadId]);

  useLayoutEffect(() => {
    const previousThreadId = previousThreadIdRef.current;
    previousThreadIdRef.current = threadId;
    if (!previousThreadId && threadId) {
      threadRegionRef.current
        ?.querySelector<HTMLElement>(".mail-thread-pane")
        ?.focus({ preventScroll: true });
      return;
    }
    if (!previousThreadId || threadId || !selectedItem) return;
    const selectedRow = Array.from(
      listPaneRef.current?.querySelectorAll<HTMLElement>(
        "[data-thread-id], [data-mail-thread-id]",
      ) ?? [],
    ).find(
      (row) =>
        row.dataset.threadId === selectedItem.threadId ||
        row.dataset.mailThreadId === selectedItem.threadId,
    );
    const focusTarget =
      selectedRow?.matches(".mail-row-hit") === true
        ? selectedRow
        : (selectedRow?.querySelector<HTMLElement>(".mail-row-hit") ??
          selectedRow);
    focusTarget?.focus({ preventScroll: true });
  }, [selectedItem, threadId]);

  const threadOpen = Boolean(threadId);
  useLayoutEffect(() => {
    const saved = savedListScrollRef.current;
    if (saved <= 0) return;
    return restoreListScroll({
      saved,
      getScroller: () =>
        listPaneRef.current?.querySelector<HTMLElement>(".mail-density-list") ??
        null,
      schedule: (run) => window.requestAnimationFrame(run),
      cancel: (handle) => window.cancelAnimationFrame(handle),
    });
  }, [phoneViewport, duoViewport, phoneSinglePaneThread, threadOpen]);

  useLayoutEffect(() => {
    const saved = savedThreadScrollRef.current;
    if (!threadId || !saved || saved.threadId !== threadId || saved.top <= 0)
      return;
    const restore = () => {
      const scroller = threadRegionRef.current?.querySelector<HTMLElement>(
        ".mail-thread-content-region",
      );
      if (!scroller || scroller.clientHeight === 0) return;
      if (scroller.scrollHeight > scroller.clientHeight) {
        scroller.scrollTop = Math.min(
          saved.top,
          Math.max(0, scroller.scrollHeight - scroller.clientHeight),
        );
      }
    };
    restore();
    const frame = window.requestAnimationFrame(restore);
    return () => window.cancelAnimationFrame(frame);
  }, [phoneViewport, duoViewport, threadId]);

  const threadSource = mailSource ?? data?.source;
  const botWhisperAccount =
    threadSource === "sample" ? SAMPLE_MAIL_ACCOUNT : whisperAccountEmail;
  const threadItem =
    selectedItem ??
    (sampleThreadQuery.data?.threadId === threadId
      ? (sampleThreadQuery.data.item ?? null)
      : null);
  const fallbackForward = useSelectedThreadForward({
    identity: forwardIdentity ?? null,
    threadId,
    source: threadSource,
    enabled:
      canEditMail &&
      destination === "mail" &&
      selectedItem?.threadId === threadId,
    composeOpen,
    selectionReady:
      mailSelectionSyncStatus === "ready" && selectedMailThreadId === threadId,
    selectionError: mailSelectionSyncStatus === "error",
    syncSelection: () => syncMailSelectionState(threadId),
    load: () =>
      threadSource === "sample"
        ? sampleThreadQuery.refetch()
        : gmailThreadQuery.refetch(),
    open: openForward,
  });
  const threadForward = useStableHandler(canEditMail ? openForward : undefined);
  const threadForwardConversation = useStableHandler(
    canEditMail && forwardIdentity ? fallbackForward.request : undefined,
  );
  const threadMessageFocus = useStableHandler((messageId: string) => {
    if (threadId) setFocusedThreadMessage({ threadId, messageId });
  });
  const threadBack = useStableHandler(closeThread);
  const threadOpenCommand = useStableHandler(onOpenCommand);
  const threadUnsubscribeBulk = useStableHandler(onUnsubscribeBulk);
  const threadMoveThread = useStableHandler(onMoveThread);
  const threadOpenLabel = useStableHandler(onOpenLabel);
  const threadReply = useStableHandler(canEditMail ? openReply : undefined);
  const threadSetTriage = useStableHandler(
    canEditMail ? updateThreadTriage : undefined,
  );
  const threadCommentSubmit = useStableHandler(onCommentSubmit);
  const threadRetryMessages = useStableHandler(
    !selectedItem &&
      threadSource === "gmail" &&
      !retrySelectedThreadMetadata &&
      mailSelectionSyncStatus !== "error"
      ? undefined
      : () => {
          if (threadSource === "sample") {
            void sampleThreadQuery.refetch();
          } else if (mailSelectionSyncStatus === "error") {
            void syncMailSelectionState(selectedMailThreadId);
          } else if (!selectedItem) {
            retrySelectedThreadMetadata?.();
          } else {
            void gmailThreadQuery.refetch();
          }
        },
  );
  const backArrow = (onClick: () => void) => (
    <Button
      variant="ghost"
      type="button"
      aria-label={t("mail.thread.backToInbox")}
      onClick={onClick}
      className={`absolute top-7 inline-flex size-6 items-center p-0 justify-center rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
        threadSource === "gmail"
          ? "left-[34px] text-foreground max-md:left-[18px]"
          : "left-10 text-muted-foreground hover:text-foreground"
      }`}
    >
      <IconArrowLeft aria-hidden="true" className="size-4 shrink-0" />
    </Button>
  );
  const dockCloseButton = (
    <button
      type="button"
      className="mail-new-draft-dock-close"
      aria-label={t("mail.navigation.close")}
      onClick={requestComposeClose}
    >
      <IconX aria-hidden="true" size={14} />
    </button>
  );
  const duoCompose = useOriginalDuoCompose();
  const composePane =
    !threadId &&
    composeOpen &&
    !composeInThread &&
    !composeDocked &&
    !duoCompose;
  const composeWithLandmark =
    isComposePopoutWindow() && localCompose && !composeInThread ? (
      <aside
        className="mail-popout-compose contents"
        aria-label={t("mail.compose.title")}
      >
        {localCompose}
      </aside>
    ) : (
      localCompose
    );
  const main = (
    <main
      {...houseRoot}
      ref={mainRef}
      data-thread-open={threadId ? "true" : undefined}
      data-split-reading-pane={!inline && splitReadingPane ? "true" : undefined}
      className={`mail-workspace-main relative flex min-w-0 min-h-0 flex-1 overflow-hidden ${
        destination === "mail" && !threadId && !composeOpen
          ? "max-w-[1278.96px]"
          : ""
      }`}
    >
      {inline && composeOpen && !threadId ? (
        <div className="mail-inline-compose">{localCompose}</div>
      ) : destination === "calendar" ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {calendarNotice ? (
            <div
              role="status"
              className="flex shrink-0 items-center gap-2 px-[30px] pt-5 text-[12px] leading-4 text-muted-foreground"
            >
              <span>{calendarNotice}</span>
              {calendarUndoEventId && undoCalendarCreate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void undoCalendarCreate()}
                >
                  {t("mail.compose.undo")}
                </Button>
              ) : null}
            </div>
          ) : null}
          {calendarView === "week" ? (
            <CalendarWeekSurface
              {...calendarWeekSurface}
              date={calendarDate}
              weekStartsOn={weekStartsOn}
              onDateChange={(date) => updateParams({ date, view: "week" })}
              onOpenFolders={onOpenFolders}
              onOpenSettings={() =>
                updateParams({
                  destination: "mail",
                  panel: "settings",
                  panelReturn: null,
                })
              }
            />
          ) : (
            <CalendarSurface
              {...calendarSurface}
              date={calendarDate}
              onDateChange={(date) => updateParams({ date, view: "day" })}
              onOpenFolders={onOpenFolders}
            />
          )}
        </div>
      ) : folderId === "knowledge-base" ? (
        <Suspense fallback={<div className="min-w-0 flex-1" />}>
          <MailKnowledgeSurface />
        </Suspense>
      ) : folderId === "snippets" && !threadId ? (
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="flex min-w-0 flex-1 flex-col gap-2 p-5"
              data-mail-snippet-fallback=""
            >
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          }
        >
          <MailSnippetSurface />
        </Suspense>
      ) : (
        <>
          <div
            className={
              threadId || composePane
                ? "mail-thread-layout"
                : "mail-inbox-layout contents"
            }
          >
            {/* One list pane for both states: opening a conversation only flips
                classes, so the list keeps its DOM, scroll and focus target, and
                stays clickable beside the conversation. */}
            {!inline || !threadId ? (
              <aside
                ref={listPaneRef}
                data-mail-list-pane=""
                {...listPanePart}
                tabIndex={-1}
                aria-hidden={phoneSinglePaneThread || undefined}
                data-under-compose={
                  composeOpen &&
                  (composeDocked || duoCompose) &&
                  !threadId &&
                  !composeInThread
                    ? ""
                    : undefined
                }
                aria-label={
                  threadId || composePane
                    ? undefined
                    : t("mail.inbox.conversations")
                }
                className={
                  threadId || composePane
                    ? "mail-thread-inbox LeftPane LeftPane-open relative"
                    : searchOpen
                      ? `relative flex min-w-0 flex-1 flex-col overflow-hidden ${
                          sampleMode ? "mail-sample-search-list" : ""
                        }`
                      : "relative flex min-w-0 flex-1 flex-col overflow-hidden"
                }
              >
                {inboxHeaderActions}
                <div
                  className={
                    threadId || composePane
                      ? "mail-thread-inbox-list"
                      : "mail-inbox-list-host contents"
                  }
                >
                  {draftsFolderOpen ? draftsContent : inboxContent}
                </div>
              </aside>
            ) : null}
            {threadId ? (
              <>
                <div
                  ref={edgeScrimRef}
                  className="mail-edge-swipe-scrim"
                  aria-hidden="true"
                />
                <section
                  ref={threadRegionRef}
                  className="mail-thread-detail-region"
                  {...threadPanePart}
                >
                  {!inline ? (
                    <div className="mail-thread-detail-back">
                      {backArrow(closeThread)}
                    </div>
                  ) : null}
                  <ThreadDetail
                    inline={inline}
                    duoThreadBars={
                      (duoTouch || phoneViewport) &&
                      !splitReadingPane &&
                      !isHouse
                    }
                    hideMissingItemBackButton
                    onNotice={onNotice}
                    summaryScope={summaryScope}
                    item={threadItem}
                    source={threadSource}
                    accountEmail={
                      data?.connection.status === "connected"
                        ? data.connection.accountEmail
                        : undefined
                    }
                    isSpamView={
                      folderId === "spam" ||
                      (searchOpen && spamSearchView(queryText) !== false)
                    }
                    showTrashedMessageMarkers={
                      !searchOpen && folderId !== "trash"
                    }
                    titleOverride={threadPresentation?.title}
                    labelOverride={threadPresentation?.label}
                    hideMessageActions={threadPresentation?.hideMessageActions}
                    showStatusMarks={threadPresentation?.showStatusMarks}
                    keyboardShortcutsBlocked={composeOpen || commandOpen}
                    summaryEscapeShortcutsBlocked={commandOpen}
                    onForward={threadForward}
                    onForwardConversation={threadForwardConversation}
                    forwardConversationPending={fallbackForward.pending}
                    forwardConversationError={fallbackForward.error}
                    onMessageFocus={threadMessageFocus}
                    onBack={threadBack}
                    onOpenCommand={threadOpenCommand}
                    onUnsubscribeBulk={threadUnsubscribeBulk}
                    onMoveThread={threadMoveThread}
                    labelCatalog={labelCatalog}
                    onOpenLabel={threadOpenLabel}
                    onReply={threadReply}
                    ownAliases={ownAliases}
                    messages={threadMessages}
                    messagesLoading={
                      !threadMessages &&
                      ((!selectedItem && sampleInboxLoading) ||
                        (threadSource === "sample"
                          ? sampleThreadQuery.isLoading
                          : threadSource === "gmail" &&
                            gmailBodyLoadState.loading))
                    }
                    messagesError={
                      !threadMessages &&
                      (threadSource === "sample"
                        ? sampleThreadQuery.isError
                        : threadSource === "gmail" && gmailBodyLoadState.error)
                    }
                    messagesRefreshError={
                      Boolean(threadMessages?.length) &&
                      (threadSource === "sample"
                        ? sampleThreadQuery.isError
                        : threadSource === "gmail" &&
                          (gmailThreadQuery.isError ||
                            mailSelectionSyncStatus === "error"))
                    }
                    onRetryMessages={threadRetryMessages}
                    onSetTriage={threadSetTriage}
                    beforeReply={
                      botWhisperEnabled &&
                      botWhisperAccount &&
                      threadMessages?.length ? (
                        <Suspense fallback={null}>
                          <MailBotWhisper
                            key={JSON.stringify([botWhisperAccount, threadId])}
                            accountEmail={botWhisperAccount}
                            threadId={threadId}
                            onInsert={onInsertBotWhisper}
                          />
                        </Suspense>
                      ) : undefined
                    }
                    replyComposer={
                      composeInThread || inline ? localCompose : null
                    }
                    unansweredQuestionsEnabled={unansweredQuestionsEnabled}
                    replyDraftBody={replyDraftBody}
                    replyDraftHtml={replyDraftHtml}
                    onCommentSubmit={threadCommentSubmit}
                    comments={comments}
                  />
                  {composeInThread || inline ? null : composeOpen ? (
                    <div className="mail-new-draft-dock" data-floating-window>
                      {dockCloseButton}
                      {composeWithLandmark}
                    </div>
                  ) : (
                    composeWithLandmark
                  )}
                </section>
              </>
            ) : composePane ? (
              <section
                className="mail-thread-detail-region"
                {...threadPanePart}
              >
                <div className="mail-thread-detail-back">
                  {backArrow(requestComposeClose)}
                </div>
                <div className="mail-new-draft-pane">
                  <header className="mail-new-draft-header">
                    <span role="heading" aria-level={1}>
                      {t("mail.compose.title")}
                    </span>
                    <MailThreadToolbar
                      label={t("mail.thread.conversationActions")}
                      commandLabel={t("mail.thread.openCommand")}
                      previousLabel={t("mail.thread.previousConversation")}
                      nextLabel={t("mail.thread.nextConversation")}
                      onOpenCommand={onOpenCommand}
                      onMove={onMoveThread}
                      showNavigation={!phoneViewport}
                    />
                  </header>
                  {composeWithLandmark}
                </div>
              </section>
            ) : null}
          </div>
          {composePane ? null : !threadId && composeOpen && !composeInThread ? (
            <div className="mail-new-draft-dock" data-floating-window>
              <div className="mail-new-draft-mobile-header">
                <div className="mail-thread-detail-back">
                  {backArrow(requestComposeClose)}
                </div>
                <header className="mail-new-draft-header">
                  <span role="heading" aria-level={1}>
                    {t("mail.compose.title")}
                  </span>
                </header>
              </div>
              {dockCloseButton}
              {composeWithLandmark}
            </div>
          ) : threadId ? null : (
            composeWithLandmark
          )}
        </>
      )}
    </main>
  );
  return <MailHousePart name="MailMain">{main}</MailHousePart>;
}

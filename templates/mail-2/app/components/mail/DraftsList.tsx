import {
  useFormatters,
  useOptionalLocale,
  useT,
} from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconMenu2,
  IconSquare,
  IconSquareCheck,
} from "@tabler/icons-react";
import {
  Fragment,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { GmailDraftListItem } from "../../../server/lib/gmail-draft-list";
import {
  LABEL_CHIP_FOREGROUND,
  visibleInboxLabels,
  type LabelCatalogEntry,
  type LabelChip,
} from "../../../shared/label-chips";
import { useAutoLoadMore } from "../../hooks/use-auto-load-more";
import { useMailExperience } from "../experience/MailExperienceProvider";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import { inboxDateGroups } from "./inbox-date-groups";
import { isDeliberatePointerMove } from "./inbox-keyboard";
import { inboxSenderLabel } from "./inbox-sender-label";
import { InboxSenderNames } from "./InboxSenderNames";
import { MailListSpinner } from "./mail-loading";
import { MailInboxSelectAll } from "./MailInboxSelectAll";
import { useLocalDayKey } from "./use-local-day-key";
import { DESKTOP_VIEWPORT_QUERY, useMediaQuery } from "./use-mail-viewport";

import "./mail-drafts.css";

interface DraftsListProps {
  compactOriginal?: boolean;
  labelCatalog?: readonly LabelCatalogEntry[] | undefined;
  accountEmail?: string | null | undefined;
  drafts: GmailDraftListItem[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: boolean;
  onLoadMore: () => void;
  onRetryLoadMore?: () => void;
  selectedDraftId: string | null;
  selectedDraftIds: ReadonlySet<string>;
  searchQuery: string;
  toolbar: ReactNode;
  isLoading: boolean;
  error: boolean;
  /**
   * The action's typed error code when the drafts read failed. A deployment
   * Gmail pause answers `gmail_paused`, which is a paused state rather than a
   * failure: name it, keep the cached rows and never show a generic error.
   */
  errorDetail?: string | null | undefined;
  /**
   * The failure is a typed partial result or a refused continuation: the rows
   * that loaded stay visible beside it. A failed read still hides cached rows.
   */
  keepLoadedRows?: boolean;
  notConnected: boolean;
  needsReauth: boolean;
  localDrafts?: ReactNode;
  /** Scheduled sends by the id of the Gmail draft that holds the message. */
  scheduledSends?: ReadonlyMap<string, { id: string; label: string }>;
  scheduledFailureCount?: number;
  scheduledLoadFailed?: boolean;
  onRetryScheduled?: () => void;
  onUnschedule?: (id: string) => void | Promise<void>;
  navigationLabel: string;
  onOpenNavigation: () => void;
  onConnect: () => void;
  onReconnect: () => void;
  onRowFocus: (draftId: string) => void;
  onSelect: (draft: GmailDraftListItem) => void;
  onToggleSelection: (draftId: string, range?: boolean) => void;
  onSelectAll?: (() => void) | undefined;
  onClearSelection?: (() => void) | undefined;
  onRetry: () => void;
}

export function highlightedDraft(
  drafts: GmailDraftListItem[],
  selectedDraftId: string | null,
) {
  return drafts.find((draft) => draft.draftId === selectedDraftId) ?? drafts[0];
}

export function filterVisibleDrafts(
  drafts: GmailDraftListItem[],
  searchQuery: string,
) {
  const query = searchQuery.trim().toLocaleLowerCase();
  if (!query) return drafts;
  return drafts.filter((draft) =>
    [draft.to, draft.subject, draft.snippet]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}

/**
 * The same filter for the "On this device" rows. The local rows used to be
 * passed through unfiltered, so a query that matched nothing still listed every
 * local draft and suppressed the no-matches state for the whole list.
 */
export function filterVisibleLocalDrafts<
  T extends { to: string; subject: string; preview: string },
>(drafts: readonly T[], searchQuery: string): T[] {
  const query = searchQuery.trim().toLocaleLowerCase();
  if (!query) return [...drafts];
  return drafts.filter((draft) =>
    [draft.to, draft.subject, draft.preview]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}

function formatDate(
  value: string | undefined,
  formatDateInLocale: ReturnType<typeof useFormatters>["formatDate"],
) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  return formatDateInLocale(date, {
    ...(date.toDateString() === now.toDateString()
      ? { hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric" }),
  });
}

interface DraftRowProps {
  draft: GmailDraftListItem;
  selected: boolean;
  selectedForAction: boolean;
  selectionMode: boolean;
  rowFocused: boolean;
  scheduledId: string | undefined;
  scheduledLabel: string | undefined;
  draftBadgeLabel: string;
  recipient?: ReturnType<typeof inboxSenderLabel> | undefined;
  autoChips?: LabelChip[] | undefined;
  compactOriginal: boolean;
  preview: string;
  noSubjectLabel: string;
  unscheduleLabel: string;
  remindLabel?: string | undefined;
  selectDraftLabel: string;
  formatDateInLocale: ReturnType<typeof useFormatters>["formatDate"];
  onSelect: (draft: GmailDraftListItem) => void;
  onRowFocus: (draftId: string) => void;
  onUnschedule?: ((id: string) => void | Promise<void>) | undefined;
  onToggleSelection: (draftId: string, range?: boolean) => void;
}

const DraftRow = memo(function DraftRow({
  draft,
  selected,
  selectedForAction,
  selectionMode,
  rowFocused,
  scheduledId,
  scheduledLabel,
  draftBadgeLabel,
  recipient,
  autoChips,
  compactOriginal,
  preview,
  noSubjectLabel,
  unscheduleLabel,
  remindLabel,
  selectDraftLabel,
  formatDateInLocale,
  onSelect,
  onRowFocus,
  onUnschedule,
  onToggleSelection,
}: DraftRowProps) {
  const unscheduleInFlight = useRef(false);
  const [unscheduling, setUnscheduling] = useState(false);
  const handleUnschedule = (id: string) => {
    if (!onUnschedule || unscheduleInFlight.current) return;
    unscheduleInFlight.current = true;
    setUnscheduling(true);
    void Promise.resolve()
      .then(() => onUnschedule(id))
      .finally(() => {
        unscheduleInFlight.current = false;
        setUnscheduling(false);
      });
  };
  return (
    <div
      className="mail-draft-row-shell"
      data-highlighted={selected ? "true" : undefined}
      data-row-focused={rowFocused ? "true" : undefined}
      data-selected={selectedForAction ? "true" : undefined}
      onFocus={(event) => {
        if (event.target === event.currentTarget) onRowFocus(draft.draftId);
      }}
      onPointerMove={(event) => {
        if (
          isDeliberatePointerMove(event) &&
          !event.currentTarget.contains(document.activeElement)
        )
          event.currentTarget.focus({ preventScroll: true });
      }}
      role="listitem"
      tabIndex={-1}
    >
      <button
        aria-current={selected ? "true" : undefined}
        className="mail-draft-row-hit"
        data-mail-draft-id={draft.draftId}
        onClick={(event) => {
          if (
            event.shiftKey ||
            event.metaKey ||
            event.ctrlKey ||
            selectionMode
          ) {
            onToggleSelection(draft.draftId, event.shiftKey);
          } else {
            onSelect(draft);
          }
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible"))
            onRowFocus(draft.draftId);
        }}
        type="button"
      >
        {compactOriginal &&
        (draft.labelIds?.includes("STARRED") ||
          draft.labelIds?.includes("UNREAD")) ? (
          <span aria-hidden="true" className="mail-draft-status">
            {draft.labelIds.includes("STARRED") ? (
              <span className="mail-draft-dot" data-kind="starred" />
            ) : null}
            {draft.labelIds.includes("UNREAD") ? (
              <span className="mail-draft-dot" data-kind="unread" />
            ) : null}
          </span>
        ) : null}
        <span className="mail-draft-recipient">
          {recipient && !scheduledLabel ? (
            <InboxSenderNames model={recipient} compactDraft />
          ) : (
            <>
              <span className="mail-draft-badge">
                {scheduledLabel ?? draftBadgeLabel}
              </span>
              {!compactOriginal || draft.to ? (
                <span data-user-content="" className="mail-row-sender">
                  {draft.to || draft.from}
                </span>
              ) : null}
            </>
          )}
        </span>
        <span className="mail-draft-subject">
          <span data-user-content="" className="mail-row-subject">
            {draft.subject.trim() || (compactOriginal ? "—" : noSubjectLabel)}
          </span>
          {preview ? (
            <span data-user-content="" className="mail-row-preview">
              {preview}
            </span>
          ) : null}
          {autoChips && autoChips.length > 0 ? (
            <span className="mail-draft-labels">
              {autoChips.map((chip) => (
                <span
                  className="mail-row-label is-auto"
                  data-label-name={chip.text.trim().toLowerCase()}
                  key={chip.id}
                  style={
                    {
                      background: `var(--mail-auto-label-bg, ${chip.background})`,
                      color: `var(--mail-auto-label-fg, ${chip.foreground ?? LABEL_CHIP_FOREGROUND})`,
                      "--mail-chip-color": `var(--mail-auto-label-bg, ${chip.background})`,
                    } as CSSProperties
                  }
                >
                  {chip.text}
                </span>
              ))}
            </span>
          ) : null}
        </span>
        {remindLabel && compactOriginal ? (
          <span className="mail-draft-remind">
            <time
              className="mail-row-time"
              data-tone="reminder"
              dateTime={draft.reminderAt}
            >
              {remindLabel}
            </time>
            <IconCheck aria-hidden="true" className="mail-draft-remind-check" />
          </span>
        ) : (
          <time
            className="mail-row-time"
            dateTime={remindLabel ? draft.reminderAt : draft.date}
            data-tone={remindLabel ? "reminder" : undefined}
          >
            {remindLabel ?? formatDate(draft.date, formatDateInLocale)}
          </time>
        )}
      </button>
      {scheduledId && onUnschedule ? (
        <button
          className="mail-draft-unschedule"
          disabled={unscheduling}
          onClick={() => handleUnschedule(scheduledId)}
          type="button"
        >
          {unscheduleLabel}
        </button>
      ) : null}
      <button
        aria-checked={selectedForAction}
        aria-label={selectDraftLabel}
        className="mail-draft-select"
        onClick={(event) => onToggleSelection(draft.draftId, event.shiftKey)}
        role="checkbox"
        tabIndex={-1}
        type="button"
      >
        {selectedForAction ? (
          <IconSquareCheck aria-hidden="true" className="size-[15px]" />
        ) : (
          <IconSquare aria-hidden="true" className="size-[15px]" />
        )}
      </button>
    </div>
  );
});
DraftRow.displayName = "DraftRow";

function DesktopDraftGroups({
  drafts,
  getRowsContainer,
  children: renderDraft,
}: {
  drafts: GmailDraftListItem[];
  getRowsContainer: () => HTMLDivElement | null;
  children: (draft: GmailDraftListItem) => ReactNode;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale;
  const { formatDate } = useFormatters();
  const timeZone = primaryMailTimeZone(useMailSettings());
  useLocalDayKey(timeZone);
  const groups = inboxDateGroups(
    drafts.map((draft) => ({ date: draft.date ?? "" })),
    (date, options) => formatDate(date, { ...options, timeZone }),
    new Date(),
    locale,
    {
      today: t("mail.inbox.dateToday"),
      yesterday: t("mail.inbox.dateYesterday"),
      lastSevenDays: t("mail.inbox.dateLastSevenDays"),
      earlierThisMonth: t("mail.inbox.dateEarlierThisMonth"),
      earlierIn: (month) => t("mail.inbox.dateEarlierIn", { month }),
    },
    timeZone,
    true,
  );
  const firstId = drafts[0]?.draftId;
  const secondId = drafts[1]?.draftId;
  const secondGroup = groups.get(1);
  const previous = useRef({ firstId, secondId, secondGroup });
  const [leaving, setLeaving] = useState<{
    draftId: string;
    nextId: string;
    nextGroup: string;
  } | null>(null);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { firstId, secondId, secondGroup };
    if (
      last.firstId &&
      firstId &&
      firstId === last.secondId &&
      last.secondGroup &&
      !drafts.some(({ draftId }) => draftId === last.firstId) &&
      getRowsContainer()?.scrollTop === 0
    ) {
      setLeaving({
        draftId: last.firstId,
        nextId: firstId,
        nextGroup: last.secondGroup,
      });
    } else {
      setLeaving((current) => (current?.nextId === firstId ? current : null));
    }
  }, [drafts, firstId, secondId, secondGroup, getRowsContainer]);
  return (
    <>
      {leaving && leaving.nextId === firstId ? (
        <div
          aria-hidden="true"
          className="mail-draft-leading-exit"
          data-draft-list-leading-exit=""
          key={leaving.draftId}
          onAnimationEnd={() => setLeaving(null)}
        >
          <div className="mail-draft-leading-exit-space" />
          <div className="mail-date-separator">{leaving.nextGroup}</div>
        </div>
      ) : null}
      {drafts.map((draft, index) => {
        const label = groups.get(index);
        return (
          <Fragment key={draft.draftId}>
            {label && (
              <div className="mail-date-separator" data-date-group>
                {label}
              </div>
            )}
            {renderDraft(draft)}
          </Fragment>
        );
      })}
    </>
  );
}

export function DraftsList({
  compactOriginal = false,
  labelCatalog,
  accountEmail,
  drafts,
  hasMore,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
  onRetryLoadMore,
  selectedDraftId,
  selectedDraftIds,
  searchQuery,
  toolbar,
  isLoading,
  error,
  errorDetail,
  keepLoadedRows = false,
  notConnected,
  needsReauth,
  localDrafts,
  scheduledSends,
  scheduledFailureCount = 0,
  scheduledLoadFailed = false,
  onRetryScheduled,
  onUnschedule,
  navigationLabel,
  onOpenNavigation,
  onConnect,
  onReconnect,
  onRowFocus,
  onSelect,
  onToggleSelection,
  onSelectAll,
  onClearSelection,
  onRetry,
}: DraftsListProps) {
  const t = useT();
  const profile = useMailExperience()?.data?.profile;
  const native = profile === "agent-native";
  const desktop = useMediaQuery(
    `${DESKTOP_VIEWPORT_QUERY} and (pointer: fine)`,
  );
  const rowsRef = useRef<HTMLDivElement>(null);
  const getRowsContainer = useCallback(() => rowsRef.current, []);
  const { formatDate: formatDateInLocale } = useFormatters();
  const [focusedDraftId, setFocusedDraftId] = useState<string | null>(null);
  const handleRowFocus = useCallback(
    (draftId: string) => {
      setFocusedDraftId(draftId);
      onRowFocus(draftId);
    },
    [onRowFocus],
  );
  const visibleDrafts = useMemo(
    () => filterVisibleDrafts(drafts, searchQuery),
    [drafts, searchQuery],
  );
  const desktopOriginal =
    desktop && profile === "reference" && !compactOriginal;
  const originalRows = compactOriginal || desktopOriginal;
  const groupByDate = desktopOriginal && !searchQuery.trim();
  const allSelected =
    visibleDrafts.length > 0 &&
    visibleDrafts.every((draft) => selectedDraftIds.has(draft.draftId));
  const paused = errorDetail === "gmail_paused";
  // A paused deployment keeps the last cached drafts page on screen and states
  // the pause in a banner, the same contract the inbox list already follows.
  const pauseWithCachedRows = paused && visibleDrafts.length > 0;
  const { onScroll: handleRowsScroll, exhausted: autoLoadExhausted } =
    useAutoLoadMore({
      listRef: rowsRef,
      canLoad: hasMore && !isLoading && !error && !loadMoreError,
      isLoadingMore,
      itemCount: visibleDrafts.length,
      scopeKey: searchQuery,
      onLoadMore,
      fillAheadPx: 0,
    });

  const showRows =
    (!isLoading && !error) ||
    pauseWithCachedRows ||
    (keepLoadedRows && visibleDrafts.length > 0);
  const renderDraft = (draft: GmailDraftListItem) => {
    const scheduled = scheduledSends?.get(draft.draftId);
    const autoChips =
      originalRows && labelCatalog
        ? visibleInboxLabels(draft.labelIds, labelCatalog)
        : [];
    const preview = draft.snippet.trim();
    const recipientModel = inboxSenderLabel(
      {
        from: draft.from,
        fromEmail: "",
        draftRecipient: draft.to,
        labels: draft.labelIds,
      },
      accountEmail,
      t("mail.thread.participantMe"),
      desktopOriginal ? "full" : "local",
    );
    return (
      <DraftRow
        key={draft.draftId}
        draft={draft}
        selected={selectedDraftId === draft.draftId}
        selectedForAction={selectedDraftIds.has(draft.draftId)}
        rowFocused={focusedDraftId === draft.draftId}
        scheduledId={scheduled?.id}
        scheduledLabel={scheduled?.label}
        draftBadgeLabel={
          autoChips.length > 0
            ? t("mail.compose.autoDraft")
            : t("mail.compose.draft")
        }
        compactOriginal={compactOriginal}
        preview={originalRows || !preview ? preview : ` — ${preview}`}
        recipient={
          recipientModel && autoChips.length > 0
            ? { ...recipientModel, autoDraft: true }
            : recipientModel
        }
        autoChips={autoChips}
        noSubjectLabel={t("mail.inbox.noSubject")}
        unscheduleLabel={t("mail.compose.unschedule")}
        remindLabel={
          originalRows && draft.reminderAt
            ? t("mail.inbox.rowRemindMe", {
                date: formatDateInLocale(new Date(draft.reminderAt), {
                  month: "short",
                  day: "numeric",
                }),
              })
            : undefined
        }
        selectDraftLabel={t("mail.workspace.selectDraft")}
        formatDateInLocale={formatDateInLocale}
        onSelect={onSelect}
        onRowFocus={handleRowFocus}
        onUnschedule={onUnschedule}
        onToggleSelection={onToggleSelection}
        selectionMode={selectedDraftIds.size > 0}
      />
    );
  };
  return (
    <section
      aria-label={t("mail.workspace.draftsTitle")}
      data-desktop-drafts={desktopOriginal || undefined}
      className="mail-drafts-list flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
    >
      <header className="mail-drafts-header flex h-[76px] shrink-0 items-center border-b border-border/70 pr-5 pl-[19px]">
        {!native ? (
          <Button
            aria-label={navigationLabel}
            className="mail-drafts-nav-button mr-[22px] size-9 shrink-0 rounded-sm text-muted-foreground"
            onClick={onOpenNavigation}
            size="icon"
            title={navigationLabel}
            type="button"
            variant="ghost"
          >
            <IconMenu2 aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        <h1 className="min-w-0 flex-1 truncate text-base font-medium text-foreground">
          {t("mail.workspace.draftsTitle")}
        </h1>
        {onSelectAll && onClearSelection && visibleDrafts.length > 0 ? (
          <MailInboxSelectAll
            t={t}
            allSelected={allSelected}
            onToggle={() => {
              if (allSelected) onClearSelection();
              else onSelectAll();
            }}
          />
        ) : null}
        {toolbar}
      </header>

      <div
        aria-label={t("mail.workspace.draftsTitle")}
        aria-live="polite"
        ref={rowsRef}
        className="mail-draft-rows min-h-0 flex-1 overflow-auto"
        onScroll={handleRowsScroll}
        role="list"
      >
        {localDrafts}

        {scheduledLoadFailed ? (
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            data-drafts-scheduled-load-error
            role="status"
          >
            <p className="text-foreground">
              {t("mail.compose.scheduledSendsLoadFailed")}
            </p>
            {onRetryScheduled ? (
              <Button
                className="mail-state-action h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent"
                onClick={onRetryScheduled}
                size="sm"
                type="button"
                variant="ghost"
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : null}

        {scheduledFailureCount > 0 ? (
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            data-drafts-scheduled-failure
            role="status"
          >
            <p className="text-foreground">
              {t("mail.compose.scheduledSendFailed")}
            </p>
          </div>
        ) : null}

        {isLoading && !paused ? (
          <MailListSpinner
            label={t("mail.status.loadingConversations")}
            getContainer={getRowsContainer}
          />
        ) : null}

        {pauseWithCachedRows ? (
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            data-drafts-pause-banner
          >
            <p className="text-foreground">
              {t("mail.inbox.providerPausedTitle")}
            </p>
            <p className="text-muted-foreground">
              {t("mail.inbox.providerPausedBody")}
            </p>
            <Button
              className="mail-state-action h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent"
              onClick={onRetry}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          </div>
        ) : null}

        {(paused || (!isLoading && error)) && !pauseWithCachedRows ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center">
            <p className="text-[13px] text-foreground">
              {paused
                ? t("mail.inbox.providerPausedTitle")
                : t("mail.inbox.draftsLoadError")}
            </p>
            {paused ? (
              <p className="text-[12px] text-muted-foreground">
                {t("mail.inbox.providerPausedBody")}
              </p>
            ) : errorDetail ? (
              <p
                className="max-w-full break-words text-[11px] text-muted-foreground"
                data-drafts-error-detail
              >
                {errorDetail}
              </p>
            ) : null}
            <Button
              className="mail-state-action h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent"
              onClick={onRetry}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          </div>
        ) : null}

        {!isLoading && !error && (notConnected || needsReauth) ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center">
            <p className="text-[13px] text-foreground">
              {needsReauth
                ? t("mail.inbox.needsReconnect")
                : t("mail.workspace.gmailNotConnected")}
            </p>
            <Button
              className="mail-state-action h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent"
              onClick={needsReauth ? onReconnect : onConnect}
              size="sm"
              type="button"
              variant="ghost"
            >
              {needsReauth
                ? t("mail.inbox.reconnectGmail")
                : t("mail.workspace.connectGmail")}
            </Button>
          </div>
        ) : null}

        {!isLoading &&
        !error &&
        !notConnected &&
        !needsReauth &&
        !hasMore &&
        visibleDrafts.length === 0 &&
        !localDrafts ? (
          <div
            className={searchQuery ? "mail-search-status" : "mail-list-status"}
            role="status"
          >
            {t(
              searchQuery
                ? "mail.inbox.noMatches"
                : "mail.status.noConversationsHere",
            )}
          </div>
        ) : null}

        {showRows &&
          (groupByDate ? (
            <DesktopDraftGroups
              key={accountEmail}
              drafts={visibleDrafts}
              getRowsContainer={getRowsContainer}
            >
              {renderDraft}
            </DesktopDraftGroups>
          ) : (
            visibleDrafts.map(renderDraft)
          ))}
        {!isLoading &&
        !error &&
        hasMore &&
        autoLoadExhausted &&
        !isLoadingMore &&
        !loadMoreError ? (
          <div className="flex justify-center p-4">
            <Button
              onClick={onLoadMore}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t("common.loadMore")}
            </Button>
          </div>
        ) : null}
        {!isLoading && !error && hasMore && loadMoreError ? (
          <div className="flex justify-center p-4">
            <Button
              disabled={isLoadingMore}
              onClick={onRetryLoadMore ?? onLoadMore}
              size="sm"
              type="button"
              variant="ghost"
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

import { useT } from "@agent-native/core/client/i18n";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { IconCheck, IconClock, IconX } from "@tabler/icons-react";
import { useMemo, useRef, useState } from "react";

import { orderedInboxLabels } from "../../../../shared/inbox-label-order";
import { hasThreadReminder } from "../../../../shared/inbox-threads";
import { useAutoLoadMore } from "../../../hooks/use-auto-load-more";
import { useTouchOnlyInput } from "../../../hooks/use-touch-only-input";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../../settings/mail-settings-store";
import { isDeliberatePointerMove } from "../inbox-keyboard";
import { inboxSenderLabel } from "../inbox-sender-label";
import {
  cleanInboxPreview,
  formatInboxDate,
  InboxList,
  isDoneListItem,
  type InboxListProps,
} from "../InboxList";
import { MailInboxHeader, SPLIT_LABEL_KEYS } from "../MailInboxHeader";
import { MailInboxSelectionToolbar } from "../MailInboxSelectionToolbar";
import type { InboxThreadItem } from "../types";
import { useMediaQuery } from "../use-mail-viewport";
import { useRowSwipeActions } from "../use-row-swipe-actions";

import "./tokens/mobile-inbox-palette.css";
import "./mobile-inbox.css";

function MobileInboxRow({
  item,
  index,
  props,
  timeZone,
  swipeable,
  hiddenLabelIds,
}: {
  item: InboxThreadItem;
  index: number;
  props: InboxListProps;
  timeZone: string | undefined;
  swipeable: boolean;
  hiddenLabelIds: ReadonlySet<string>;
}) {
  const t = useT();
  const highlighted =
    item.threadId === (props.selectedThreadId ?? props.items[0]?.threadId);
  const actionSelected =
    props.selectedForActionIds?.has(item.threadId) ??
    item.threadId === props.selectedForActionId;
  // Visible-selection only: an archived thread can leave the list while
  // its id is still in the selection set, which must not keep empty
  // checkboxes rendered on the remaining rows.
  const anySelection = props.items.some(
    (candidate) =>
      props.selectedForActionIds?.has(candidate.threadId) ??
      candidate.threadId === props.selectedForActionId,
  );
  const chips = [
    ...(item.displayLabel ? [item.displayLabel] : []),
    ...orderedInboxLabels(item.labels, props.labelCatalog, item.displayLabel, {
      includeUserLabels: true,
    })
      .filter((chip) => !hiddenLabelIds.has(chip.id))
      .map((chip) => chip.text),
  ];
  const meLabel = t("mail.inbox.senderMe");
  const pendingStatus = props.rowPendingStatus?.get(item.threadId);
  const senderModel = inboxSenderLabel(item, props.selectedAccount, meLabel);
  const from =
    props.selectedAccount &&
    item.fromEmail.toLowerCase() === props.selectedAccount.toLowerCase()
      ? meLabel
      : item.from;
  const senderNames = senderModel
    ? (senderModel.draft
        ? senderModel.draftRecipients
        : senderModel.names
      ).join(", ")
    : "";
  const sender = senderModel
    ? senderModel.draft
      ? [
          t("mail.compose.draft"),
          senderNames
            ? `${t("mail.compose.to").toLocaleLowerCase()} ${senderNames}`
            : "",
        ]
          .filter(Boolean)
          .join(" ")
      : senderNames
    : from + (item.participantCount > 1 ? ` (${item.participantCount})` : "");
  return (
    <div
      className="mobile-inbox-row mail-row-shell"
      role="listitem"
      id={`thread-row-${item.threadId}`}
      data-mail-thread-id={item.threadId}
      data-unread={item.isUnread ? "true" : "false"}
      data-starred={item.isStarred ? "true" : undefined}
      data-highlighted={highlighted ? "true" : undefined}
      data-selected={actionSelected ? "true" : undefined}
      data-has-label={item.displayLabel ? "true" : "false"}
    >
      {swipeable ? (
        <div className="mail-row-swipe-reveal" aria-hidden="true">
          <IconCheck />
          <IconClock />
        </div>
      ) : null}
      <button
        type="button"
        className="mobile-inbox-hit mail-row-hit"
        data-thread-id={item.threadId}
        data-mail-row-index={index}
        role="row"
        aria-current={highlighted ? "true" : undefined}
        aria-selected={actionSelected}
        aria-busy={pendingStatus === "read-state" ? true : undefined}
        ref={(element) => {
          if (element) props.rowRefs.current.set(item.threadId, element);
          else props.rowRefs.current.delete(item.threadId);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible"))
            props.onRowFocus(item);
        }}
        onPointerMove={(event) => {
          if (
            event.pointerType !== "touch" &&
            event.buttons === 0 &&
            isDeliberatePointerMove(event)
          )
            props.onRowFocus(item);
        }}
        onClick={(event) => {
          if (anySelection || event.shiftKey) {
            event.preventDefault();
            props.onToggleSelect(item, { shiftKey: event.shiftKey });
            return;
          }
          props.onOpen(item);
        }}
      >
        {item.isStarred || item.isUnread ? (
          <span
            className="mobile-inbox-status"
            role="img"
            aria-label={t(
              item.isStarred && item.isUnread
                ? "mail.inbox.statusUnreadStarred"
                : item.isStarred
                  ? "mail.inbox.statusStarred"
                  : "mail.inbox.statusUnread",
            )}
          >
            {item.isUnread ? (
              <span
                className="mobile-inbox-dot mail-row-status-unread"
                data-kind="unread"
              />
            ) : null}
            {item.isStarred ? (
              <span className="mobile-inbox-dot" data-kind="starred" />
            ) : null}
          </span>
        ) : null}
        <span className="mobile-inbox-sender" data-user-content="">
          {sender}
        </span>
        {pendingStatus === "update" ? (
          <span className="mobile-inbox-date" role="status">
            {t("mail.inbox.pendingUpdate")}
          </span>
        ) : (
          <time className="mobile-inbox-date" dateTime={item.date}>
            {formatInboxDate(item.date, props.locale, "title", timeZone)}
          </time>
        )}
        <span className="mobile-inbox-subject" data-user-content="">
          {item.subject.replace(/﻿/g, "").trimEnd() || t("mail.inbox.noSubject")}
        </span>
        <span className="mobile-inbox-snippet" data-user-content="">
          {cleanInboxPreview(item.snippet, false)}
        </span>
        {chips.length ? (
          <span className="mobile-inbox-chips">
            {chips.map((chip) => (
              <span
                key={chip}
                className="mobile-inbox-chip"
                data-label-name={chip.trim().toLowerCase()}
              >
                {chip}
              </span>
            ))}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        hidden={!anySelection}
        role="checkbox"
        aria-checked={actionSelected}
        aria-label={sender}
        className="mobile-inbox-check"
        data-mail-row-select=""
        onClick={() => props.onToggleSelect(item)}
      >
        {actionSelected ? <IconCheck aria-hidden="true" /> : null}
      </button>
    </div>
  );
}

function needsFullList(props: InboxListProps) {
  return (
    props.isLoading ||
    props.error ||
    props.staleSince !== undefined ||
    props.connectionError ||
    props.syncState ||
    props.accountSelectionRequired ||
    props.notConnected ||
    props.needsReauth ||
    props.offlineIncomplete ||
    !props.items.length ||
    props.searchQuery ||
    props.listHint ||
    props.folderTitle ||
    props.listFilterActive ||
    props.undefinedSplit ||
    props.unhydrated ||
    props.catchUp ||
    props.failedWrites ||
    props.failedReminderThreads?.size ||
    props.offlineSendThreads?.size ||
    props.sortMode === "priority" ||
    props.inline ||
    props.accountChoices?.some((account) => account.status === "needs_reauth")
  );
}

function splitHref(splitId: string) {
  const params = new URLSearchParams(location.search);
  params.set("split", splitId);
  for (const key of ["selected", "thread", "folder", "filters", "cv"])
    params.delete(key);
  const search = params.toString();
  return {
    pathname: location.pathname,
    search: search ? `?${search}` : "",
    hash: location.hash,
  };
}

const noop = () => undefined;

function MobileSelectionHeader({
  props,
  selectedCount,
}: {
  props: InboxListProps;
  selectedCount: number;
}) {
  const t = useT();
  const split = props.splits.find(
    (candidate) => candidate.id === props.activeSplitId,
  );
  const labelKey = SPLIT_LABEL_KEYS[props.activeSplitId];
  return (
    <div className="mobile-inbox-selection-header">
      <h1 className="mobile-inbox-selection-title">
        {labelKey ? t(labelKey) : (split?.name ?? props.activeSplitId)}
        <span className="mobile-inbox-selection-count">{selectedCount}</span>
      </h1>
      <button
        type="button"
        className="mobile-inbox-selection-all"
        data-inbox-select-all
        onClick={() => {
          if (props.onSelectAll) props.onSelectAll();
          else
            props.items
              .filter((item) => !props.selectedForActionIds?.has(item.threadId))
              .forEach((item) => props.onToggleSelect(item));
        }}
      >
        {t("mail.workspace.splitEditor.selectAll")}
      </button>
      <button
        type="button"
        className="mobile-inbox-selection-close"
        aria-label={t("mail.navigation.close")}
        onClick={() => props.onClearSelection?.()}
      >
        <IconX aria-hidden="true" />
      </button>
    </div>
  );
}

function MobileSelectionBar({
  props,
  selectedItems,
}: {
  props: InboxListProps;
  selectedItems: InboxThreadItem[];
}) {
  const t = useT();
  const reminder = props.onRequestSelectionReminder;
  return (
    <div className="mobile-inbox-selection-bar">
      <MailInboxSelectionToolbar
        t={t}
        allDone={selectedItems.every(isDoneListItem)}
        allSnoozed={selectedItems.every(hasThreadReminder)}
        allUnread={selectedItems.every((item) => item.isUnread)}
        allStarred={selectedItems.every((item) => item.isStarred)}
        isSpamView={Boolean(props.isSpamView)}
        canEdit={Boolean(props.canEditSample)}
        onArchive={props.onArchiveSelection}
        onReminder={reminder ? () => reminder(selectedItems) : undefined}
        onToggleRead={props.onToggleReadSelection}
        onStar={props.onStarSelection}
        onCommand={
          props.onOpenSelectionCommand ??
          (() => {
            const item = selectedItems.at(0);
            if (item) props.onOpenCommand(item);
          })
        }
      />
    </div>
  );
}

export function MobileInboxShell(props: InboxListProps) {
  const t = useT();
  const listRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const lastHeaderControlRef = useRef<HTMLElement>(null);
  const [listScrolled, setListScrolled] = useState(false);
  const activeSplit = props.splits.find(
    (split) => split.id === props.activeSplitId,
  );
  const hiddenKey = (activeSplit?.ownLabelIds ?? []).join("\n");
  const hiddenLabelIds = useMemo(
    () => new Set(hiddenKey ? hiddenKey.split("\n") : []),
    [hiddenKey],
  );
  const timeZone = primaryMailTimeZone(useMailSettings());
  const full = Boolean(needsFullList(props));
  const touchOnly = useTouchOnlyInput();
  const swipeItemsRef = useRef(props.items);
  swipeItemsRef.current = props.items;
  useRowSwipeActions(
    listRef,
    !full && touchOnly && props.canEditSample,
    (threadId, action) => {
      const item = swipeItemsRef.current.find(
        (candidate) => candidate.threadId === threadId,
      );
      if (!item) return false;
      if (action === "remind") {
        if (!props.onRequestSelectionReminder) return false;
        props.onRequestSelectionReminder([item]);
        return true;
      }
      const done = isDoneListItem(item);
      if (props.isSpamView || (!done && !item.labels.includes("INBOX")))
        return false;
      props.onSetSampleTriage(item, { isArchived: !done });
      return true;
    },
  );
  const { onScroll } = useAutoLoadMore({
    listRef,
    canLoad: !full && Boolean(props.hasMore),
    isLoadingMore: Boolean(props.isLoadingMore),
    itemCount: props.items.length,
    scopeKey: `${props.activeSplitId}:${props.selectedAccount ?? ""}`,
    onLoadMore: props.onLoadMore,
    requireScrolled: Boolean(props.localFirst),
  });
  if (full) return <InboxList {...props} />;
  const selectedItems = props.items.filter(
    (item) =>
      props.selectedForActionIds?.has(item.threadId) ??
      item.threadId === props.selectedForActionId,
  );
  const selecting = selectedItems.length > 0;
  return (
    <div
      className="mail-inbox-list-shell mobile-inbox-shell relative flex min-h-0 flex-1 flex-col"
      data-mobile-inbox-shell="true"
      data-selecting={selecting ? "true" : undefined}
    >
      {selecting ? (
        <MobileSelectionHeader
          props={props}
          selectedCount={selectedItems.length}
        />
      ) : (
        <MailInboxHeader
          headerRef={headerRef}
          lastHeaderControlRef={lastHeaderControlRef}
          folderTitle={props.folderTitle}
          listScrolled={listScrolled}
          t={t}
          onClearSelection={props.onClearSelection}
          onFocusList={() => {
            const hit =
              listRef.current?.querySelector<HTMLElement>(".mobile-inbox-hit");
            hit?.focus();
            return Boolean(hit);
          }}
          navigationLabel={props.navigationLabel}
          onOpenNavigation={props.onOpenNavigation}
          splits={props.splits}
          allCount={props.allCount}
          countsUnavailable={
            Boolean(props.error) || Boolean(props.splitCountsWithheld)
          }
          activeSplitId={props.activeSplitId}
          splitCountsIncomplete={Boolean(props.splitCountsIncomplete)}
          splitHref={splitHref}
          onSplitChange={props.onSplitChange}
          toolbar={props.toolbar}
          setSplitSettingsOpen={noop}
          demoAccount={props.demoAccount}
        />
      )}
      <div
        ref={listRef}
        className="mobile-inbox-list"
        role="list"
        onScroll={(event) => {
          setListScrolled(event.currentTarget.scrollTop > 0);
          onScroll(event);
        }}
      >
        {props.items.map((item, index) => (
          <MobileInboxRow
            key={item.id}
            item={item}
            index={index}
            props={props}
            timeZone={timeZone}
            swipeable={touchOnly && props.canEditSample}
            hiddenLabelIds={hiddenLabelIds}
          />
        ))}
      </div>
      {selecting ? (
        <MobileSelectionBar props={props} selectedItems={selectedItems} />
      ) : null}
    </div>
  );
}

const MOBILE_INBOX_QUERY =
  "(max-width: 767px), (pointer: coarse) and (max-width: 834px)";

export function useMobileInboxShell(): boolean {
  const mobile = useMediaQuery(MOBILE_INBOX_QUERY);
  const house = useIsHouseSkin();
  return mobile && !house;
}

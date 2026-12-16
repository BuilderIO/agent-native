import { useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconClock,
  IconCommand,
  IconSearch,
  IconSquare,
  IconSquareCheck,
} from "@tabler/icons-react";
import { useState } from "react";

import { Button } from "../../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import {
  isDeliberatePointerMove,
  isInboxPlatformModifierClick,
} from "../inbox-keyboard";
import { populateInboxRowDragData } from "../inbox-row-drag";
import {
  formatInboxDate,
  InboxList,
  isDoneListItem,
  type InboxListProps,
} from "../InboxList";
import type { InboxSplit, InboxThreadItem } from "../types";

import "./generated-inbox.css";

function SplitTab({
  split,
  active,
  countsWithheld,
  onSelect,
}: {
  split: InboxSplit;
  active: boolean;
  countsWithheld: boolean;
  onSelect: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className="compiled-inbox-tab"
    >
      <span className="compiled-inbox-tab-label">{split.name}</span>
      {!countsWithheld &&
      typeof split.total === "number" &&
      split.total > 0 &&
      split.total < 1_000 ? (
        <span className="compiled-inbox-tab-count">
          {split.total}
          {split.hasMore ? "+" : null}
        </span>
      ) : null}
    </Button>
  );
}

function InboxHeader({
  props,
}: {
  props: InboxListProps & { onOpenSearch: () => void };
}) {
  const t = useT();
  const searchLabel = props.searchLabel ?? t("mail.workspace.search");
  return (
    <nav
      className="compiled-inbox-header"
      aria-label={t("mail.inbox.splitsLabel")}
    >
      <div className="compiled-inbox-tabs" role="tablist">
        {props.splits.map((split) => (
          <SplitTab
            key={split.id}
            split={split}
            active={split.id === props.activeSplitId}
            countsWithheld={props.splitCountsWithheld ?? false}
            onSelect={() => props.onSplitChange(split.id)}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="compiled-inbox-search"
        aria-label={searchLabel}
        title={searchLabel}
        onClick={props.onOpenSearch}
      >
        <IconSearch aria-hidden="true" />
      </Button>
    </nav>
  );
}

function RowActions({
  item,
  props,
}: {
  item: InboxThreadItem;
  props: InboxListProps;
}) {
  const t = useT();
  const isDone = isDoneListItem(item);
  const markDoneLabel = t(
    isDone ? "mail.thread.markNotDoneAction" : "mail.thread.markDoneAction",
  );
  const remind = (hours: number) =>
    props.onSetSampleTriage(item, {
      reminderAt: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
    });
  return (
    <div className="compiled-inbox-actions">
      {!props.isSpamView ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="compiled-inbox-action"
          aria-label={markDoneLabel}
          title={markDoneLabel}
          disabled={
            !props.canEditSample || (!isDone && !item.labels.includes("INBOX"))
          }
          onClick={() => props.onSetSampleTriage(item, { isArchived: !isDone })}
        >
          <IconCheck aria-hidden="true" />
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="compiled-inbox-action"
            aria-label={t("mail.thread.remindMeAction")}
            title={t("mail.thread.remindMeAction")}
            disabled={!props.canEditSample}
          >
            <IconClock aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => remind(4)}>
            {t("mail.thread.remindLaterToday")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => remind(24)}>
            {t("mail.thread.remindTomorrowMorning")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => remind(24 * 7)}>
            {t("mail.thread.remindNextWeek")}
          </DropdownMenuItem>
          {item.reminderAt ? (
            <DropdownMenuItem
              onSelect={() =>
                props.onSetSampleTriage(item, { reminderAt: null })
              }
            >
              {t("mail.thread.clearReminder")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="compiled-inbox-action"
        aria-label={t("mail.thread.openCommand")}
        title={t("mail.thread.openCommand")}
        onClick={() => props.onOpenCommand(item)}
      >
        <IconCommand aria-hidden="true" />
      </Button>
    </div>
  );
}

function InboxRow({
  item,
  index,
  props,
  focused,
  onFocus,
  onBlur,
}: {
  item: InboxThreadItem;
  index: number;
  props: InboxListProps;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const t = useT();
  const highlighted =
    item.threadId === (props.selectedThreadId ?? props.items[0]?.threadId);
  const actionSelected =
    props.selectedForActionIds?.has(item.threadId) ??
    item.threadId === props.selectedForActionId;
  return (
    <div
      className="compiled-inbox-row"
      role="listitem"
      tabIndex={-1}
      data-mail-thread-id={item.threadId}
      data-inbox-thread-id={item.threadId}
      data-highlighted={highlighted ? "true" : undefined}
      data-focused={focused ? "true" : undefined}
      data-row-focused={focused ? "true" : undefined}
      data-unread={item.isUnread ? "true" : "false"}
      data-action-selected={actionSelected ? "true" : undefined}
      data-selected={actionSelected ? "true" : undefined}
      data-has-label={item.displayLabel ? "true" : "false"}
      data-ask-ai-open={props.askAiOpen ? "true" : undefined}
      draggable
      onDragStart={(event) => {
        populateInboxRowDragData(event.dataTransfer, {
          item,
          origin: window.location.origin,
          search: window.location.search,
          activeSplitId: props.activeSplitId,
          selectedAccount: props.selectedAccount,
        });
      }}
      onPointerMove={(event) => {
        if (
          event.buttons === 0 &&
          isDeliberatePointerMove(event) &&
          document.activeElement !== event.currentTarget
        )
          event.currentTarget.focus({ preventScroll: true });
      }}
      onFocus={(event) => {
        onFocus();
        if (event.target === event.currentTarget) props.onRowFocus(item);
      }}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget as HTMLElement | null;
        const focusInMenu = nextTarget?.closest(
          '[role="menu"], [data-radix-popper-content-wrapper]',
        );
        if (
          !event.currentTarget.contains(nextTarget) &&
          !focusInMenu &&
          nextTarget instanceof HTMLInputElement
        ) {
          onBlur();
        }
      }}
    >
      <button
        type="button"
        aria-label={
          actionSelected
            ? t("mail.inbox.deselectConversation")
            : t("mail.inbox.selectConversation")
        }
        aria-pressed={actionSelected}
        title={
          actionSelected
            ? t("mail.inbox.deselectConversation")
            : t("mail.inbox.selectConversation")
        }
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible"))
            props.onRowFocus(item);
        }}
        onClick={(event) => {
          event.stopPropagation();
          props.onToggleSelect(item, { shiftKey: event.shiftKey });
        }}
        className="mail-row-slot mail-row-select-glyph"
      >
        {actionSelected ? (
          <IconSquareCheck aria-hidden="true" className="size-[15px]" />
        ) : (
          <IconSquare aria-hidden="true" className="size-[15px]" />
        )}
      </button>
      <button
        type="button"
        className="compiled-inbox-row-hit mail-row-hit"
        data-thread-id={item.threadId}
        data-mail-row-index={index}
        role="row"
        aria-current={highlighted ? "true" : undefined}
        aria-selected={actionSelected}
        ref={(element) => {
          if (element) props.rowRefs.current.set(item.threadId, element);
          else props.rowRefs.current.delete(item.threadId);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible"))
            props.onRowFocus(item);
        }}
        onClick={(event) => {
          if (isInboxPlatformModifierClick(event, navigator.platform)) {
            event.preventDefault();
            props.onToggleSelect(item);
            return;
          }
          if (event.shiftKey) {
            event.preventDefault();
            props.onToggleSelect(item, { shiftKey: true });
            return;
          }
          if (props.selectedForActionIds?.size || props.selectedForActionId) {
            event.preventDefault();
            props.onToggleSelect(item);
            return;
          }
          props.onOpen(item);
        }}
      >
        <span className="compiled-inbox-sender">
          {item.from}
          {item.participantCount > 1 ? " (" + item.participantCount + ")" : ""}
        </span>
        {item.displayLabel ? (
          <span className="compiled-inbox-label">{item.displayLabel}</span>
        ) : null}
        <span className="compiled-inbox-subject">
          {item.subject || t("mail.inbox.noSubject")}
        </span>
        <span className="compiled-inbox-snippet">{item.snippet}</span>
        {props.failedReminderThreads?.has(item.threadId) ? (
          <span
            className="compiled-inbox-date"
            data-tone="failure"
            role="status"
          >
            {t("mail.inbox.reminderCreationFailed")}
          </span>
        ) : props.offlineSendThreads?.has(item.threadId) ? (
          <span className="compiled-inbox-date" role="status">
            {t("mail.inbox.rowSendWhenOnline")}
          </span>
        ) : (
          <time className="compiled-inbox-date" dateTime={item.date}>
            {formatInboxDate(item.date, props.locale)}
          </time>
        )}
      </button>
      <RowActions item={item} props={props} />
    </div>
  );
}

export function GeneratedInboxShell(
  props: InboxListProps & { onOpenSearch: () => void },
) {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  if (
    props.isLoading ||
    props.error ||
    props.syncState ||
    props.accountSelectionRequired ||
    props.notConnected ||
    props.needsReauth ||
    !props.items.length ||
    props.searchQuery
  )
    return <InboxList {...props} />;
  return (
    <section className="compiled-inbox-shell" data-generated-inbox-shell="true">
      <InboxHeader props={props} />
      <div className="compiled-inbox-list" role="list">
        {props.items.map((item, index) => (
          <InboxRow
            key={item.id}
            item={item}
            index={index}
            props={props}
            focused={focusedId === item.threadId}
            onFocus={() => setFocusedId(item.threadId)}
            onBlur={() => setFocusedId(null)}
          />
        ))}
      </div>
    </section>
  );
}

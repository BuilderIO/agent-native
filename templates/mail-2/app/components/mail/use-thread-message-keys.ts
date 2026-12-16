import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useEffect,
  useRef,
} from "react";
import { flushSync } from "react-dom";

import type { InboxThreadMessage } from "../../../shared/thread-detail.js";
import { registerKeyHandler } from "../../lib/key-dispatcher";
import {
  conversationText,
  messageHtml,
  messageText,
} from "./command-palette/message-copy";
import {
  adjacentThreadMessageIndex,
  isMailEditableTarget,
  resolveThreadExpansionShortcut,
  resolveThreadMessageNavigationShortcut,
  THREAD_EXPANSION_EVENT,
  type ThreadExpansionShortcut,
} from "./mail-workflow-keyboard";
import { withPastableDraft } from "./message-paste";
import { messageShadowRoots } from "./message-shadowbox";
import {
  canCollapseThreadMessage,
  cycleMessageExpansion,
  messageQuoteDisclosures,
} from "./thread-message-cycle";
import {
  enteredThreadMessageIndex,
  initialSelectedMessage,
  toggleAllMessages,
} from "./thread-message-state";
import { printThread } from "./thread-print";

type FocusedMessage = { threadId: string; messageId: string } | null;

const G_SEQUENCE_MS = 1000;
const LINE_SCROLL_STEP = 48;
const PAGE_SCROLL_RATIO = 0.9;
// A second copy of the same message inside this window copies the whole thread.
const COPY_CONVERSATION_MS = 10_000;

export type ThreadCopyResult = "message" | "conversation" | "failed";

function hasTextSelection() {
  const selected = (target: Selection | null | undefined) =>
    Boolean(target && !target.isCollapsed);
  if (selected(window.getSelection())) return true;
  for (const pane of document.querySelectorAll(".mail-thread-pane"))
    for (const root of messageShadowRoots(pane)) {
      const getSelection = (
        root as ShadowRoot & { getSelection?: () => Selection | null }
      ).getSelection;
      if (getSelection && selected(getSelection.call(root))) return true;
    }
  return false;
}

function scrollParent(element: Element | null | undefined) {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (
      /(auto|scroll)/.test(overflowY) &&
      node.scrollHeight > node.clientHeight
    )
      return node;
  }
  return element?.closest<HTMLElement>(".mail-thread-content-region") ?? null;
}

function scrollMessageSideways(section: HTMLElement, direction: 1 | -1) {
  const step = direction * LINE_SCROLL_STEP;
  const candidates: HTMLElement[] = [
    section,
    ...section.querySelectorAll<HTMLElement>(
      ".mail-message-body, .mail-message-html",
    ),
  ];
  for (const element of candidates) {
    if (element.scrollWidth <= element.clientWidth + 1) continue;
    const before = element.scrollLeft;
    element.scrollBy({ left: step, behavior: "instant" });
    if (element.scrollLeft !== before) return true;
  }
  return false;
}

export function useThreadMessageKeys({
  threadId,
  messages,
  blocked,
  expandedMessages,
  setExpandedMessages,
  setMessageExpanded,
  toggleRefs,
  focusedRef,
  expedite,
  onBack,
  subject,
  onCopy,
  showTrashedMessageMarkers = true,
  backtickEscape = false,
}: {
  threadId: string | undefined;
  messages: InboxThreadMessage[] | undefined;
  blocked: boolean;
  expandedMessages: ReadonlySet<string>;
  setExpandedMessages: Dispatch<SetStateAction<Set<string>>>;
  setMessageExpanded: (messageId: string, expanded: boolean) => void;
  toggleRefs: MutableRefObject<Map<string, HTMLButtonElement>>;
  focusedRef: MutableRefObject<FocusedMessage>;
  expedite: () => void;
  onBack: () => void;
  subject: string;
  onCopy: (result: ThreadCopyResult) => void;
  showTrashedMessageMarkers?: boolean;
  backtickEscape?: boolean;
}) {
  const latest = useRef({
    messages,
    expandedMessages,
    blocked,
    onBack,
    expedite,
    subject,
    onCopy,
    showTrashedMessageMarkers,
    backtickEscape,
  });
  latest.current = {
    messages,
    expandedMessages,
    blocked,
    onBack,
    expedite,
    subject,
    onCopy,
    showTrashedMessageMarkers,
    backtickEscape,
  };
  const hasMessages = Boolean(messages?.length);
  const gPressedAt = useRef(0);
  const copied = useRef<{ messageId: string; at: number } | null>(null);

  useEffect(() => {
    if (!threadId || !hasMessages) return;

    const focusedMessageId = () => {
      const focused = focusedRef.current;
      const { messages: current = [] } = latest.current;
      return focused?.threadId === threadId &&
        current.some((message) => message.id === focused.messageId)
        ? focused.messageId
        : undefined;
    };

    const runExpansion = (
      shortcut: ThreadExpansionShortcut,
      preventDefault: () => void,
    ) => {
      const { messages: current = [], expandedMessages: expanded } =
        latest.current;
      if (shortcut === "toggle-all") {
        preventDefault();
        setExpandedMessages((previous) =>
          toggleAllMessages(
            current,
            previous,
            latest.current.showTrashedMessageMarkers,
          ),
        );
        return;
      }
      const messageId =
        focusedMessageId() ??
        initialSelectedMessage(
          current,
          latest.current.showTrashedMessageMarkers,
        )?.id;
      const message = current.find((candidate) => candidate.id === messageId);
      if (!message) return;
      preventDefault();
      const isExpanded = expanded.has(message.id);
      const toggle = toggleRefs.current.get(message.id);
      const quotes = isExpanded
        ? messageQuoteDisclosures(toggle?.closest(".mail-thread-message"))
        : [];
      const quoteShown = quotes.some((quote) => quote.open);
      const change = cycleMessageExpansion({
        expanded: isExpanded,
        canCollapse: canCollapseThreadMessage(
          current,
          message.id,
          latest.current.showTrashedMessageMarkers,
        ),
        trashed:
          latest.current.showTrashedMessageMarkers &&
          Boolean(message.labelIds?.includes("TRASH")),
        hasQuote: quotes.length > 0,
        quoteShown,
      });
      if (change.toggleQuote)
        for (const quote of quotes) quote.open = !quoteShown;
      if (change.expanded !== isExpanded)
        setMessageExpanded(message.id, change.expanded);
      toggle?.focus();
    };

    const expansionHandler = (event: KeyboardEvent) => {
      const shortcut = resolveThreadExpansionShortcut(
        event,
        isMailEditableTarget(event.target),
        latest.current.blocked,
      );
      if (shortcut) runExpansion(shortcut, () => event.preventDefault());
    };

    // The command palette runs O and Shift+O through the same path once it has
    // closed, so a palette run and a key press cannot disagree.
    const expansionCommandHandler = (event: Event) => {
      const shortcut = (event as CustomEvent<ThreadExpansionShortcut>).detail;
      if (shortcut === "cycle-current" || shortcut === "toggle-all")
        runExpansion(shortcut, () => {});
    };

    const backHandler = (event: KeyboardEvent) => {
      const key = event.key;
      const dismissAlias =
        (key === "`" && latest.current.backtickEscape && !event.ctrlKey) ||
        (key === "[" && event.ctrlKey && navigator.platform.includes("Mac"));
      if (
        (key !== "Escape" && key !== "Backspace" && !dismissAlias) ||
        event.defaultPrevented ||
        latest.current.blocked ||
        event.altKey ||
        event.metaKey ||
        (event.ctrlKey && !dismissAlias) ||
        event.shiftKey ||
        isMailEditableTarget(event.target)
      )
        return;
      if (dismissAlias) {
        if (
          !(event.target instanceof Element) ||
          !event.target.closest(".mail-thread-message")
        )
          return;
        event.preventDefault();
        if (event.repeat) return;
      }
      const messageId = focusedMessageId();
      const { messages: current = [], expandedMessages: expanded } =
        latest.current;
      if (
        messageId &&
        expanded.has(messageId) &&
        canCollapseThreadMessage(
          current,
          messageId,
          latest.current.showTrashedMessageMarkers,
        )
      ) {
        event.preventDefault();
        setMessageExpanded(messageId, false);
        toggleRefs.current.get(messageId)?.focus();
        return;
      }
      if (key === "Backspace" || dismissAlias) {
        event.preventDefault();
        latest.current.onBack();
      }
    };

    const navigationHandler = (event: KeyboardEvent) => {
      const {
        messages: current = [],
        blocked,
        expandedMessages: expanded,
      } = latest.current;
      const editable = isMailEditableTarget(event.target);
      const key = event.key.toLowerCase();
      const plainKey =
        !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
      const bare =
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !editable &&
        !blocked;
      const shiftN = key === "n" && event.shiftKey && bare;
      const shiftG = key === "g" && event.shiftKey && bare;
      const gPrefix = key === "g" && plainKey && !editable && !blocked;
      const shortcut =
        shiftN || shiftG || gPrefix
          ? null
          : resolveThreadMessageNavigationShortcut(event, editable, blocked);
      const sequenceFirst =
        gPrefix && event.timeStamp - gPressedAt.current <= G_SEQUENCE_MS;
      if (!gPrefix || sequenceFirst) gPressedAt.current = 0;
      if (!shortcut && !shiftN && !shiftG && !gPrefix) return;

      const eventTarget =
        event.target instanceof Element
          ? event.target.closest("[data-thread-message-focus]")
          : null;
      const stepping = shortcut === "next" || shortcut === "previous";
      const target = event.target instanceof Element ? event.target : null;
      const focusedIndex = current.findIndex((message) => {
        const button = toggleRefs.current.get(message.id);
        return button === eventTarget || button === document.activeElement;
      });
      // A control inside a message (reply, quote toggle, link) steps from that
      // message; only n and p do, so space and arrows still reach the control.
      const containingIndex =
        stepping && focusedIndex < 0 && target
          ? current.findIndex((message) =>
              toggleRefs.current
                .get(message.id)
                ?.closest(".mail-thread-message")
                ?.contains(target),
            )
          : -1;
      const domIndex = focusedIndex >= 0 ? focusedIndex : containingIndex;
      if (
        domIndex < 0 &&
        (shiftN ||
          shiftG ||
          gPrefix ||
          !(stepping || shortcut === "first" || shortcut === "last"))
      )
        return;
      // A message that holds the focus marker but not the DOM focus is still
      // the message n and p step away from.
      const markedId =
        domIndex < 0 && stepping ? focusedMessageId() : undefined;
      const markedIndex = markedId
        ? current.findIndex((message) => message.id === markedId)
        : -1;
      // Nothing focused yet: the opening message already carries the focus
      // stripe, so n and p step away from it rather than landing on it.
      const openingIndex =
        domIndex < 0 && markedIndex < 0 && stepping
          ? (enteredThreadMessageIndex(
              current,
              undefined,
              latest.current.showTrashedMessageMarkers,
            ) ?? -1)
          : -1;
      const currentIndex =
        domIndex >= 0
          ? domIndex
          : markedIndex >= 0
            ? markedIndex
            : openingIndex;
      const entering = currentIndex < 0;
      const currentMessage =
        currentIndex >= 0 ? current[currentIndex] : undefined;
      if (gPrefix && !sequenceFirst) {
        gPressedAt.current = event.timeStamp;
        return;
      }
      if (shortcut === "scroll-left" || shortcut === "scroll-right") {
        const section = currentMessage
          ? toggleRefs.current
              .get(currentMessage.id)
              ?.closest<HTMLElement>(".mail-thread-message")
          : undefined;
        if (
          section &&
          scrollMessageSideways(section, shortcut === "scroll-right" ? 1 : -1)
        )
          event.preventDefault();
        return;
      }
      const scrolling =
        shortcut === "page-up" ||
        shortcut === "page-down" ||
        shortcut === "line-up" ||
        shortcut === "line-down";
      if (event.repeat && !editable && !scrolling && !stepping) {
        event.preventDefault();
        return;
      }
      if (event.defaultPrevented) return;

      const toggle = currentMessage
        ? toggleRefs.current.get(currentMessage.id)
        : undefined;
      const scroller = scrollParent(toggle);
      if (scrolling) {
        if (!scroller) return;
        event.preventDefault();
        if (shortcut === "page-up" || shortcut === "page-down") {
          const direction = shortcut === "page-down" ? 1 : -1;
          const before = scroller.scrollTop;
          scroller.scrollBy({
            top: direction * scroller.clientHeight * PAGE_SCROLL_RATIO,
            behavior: "instant",
          });
          const edge = adjacentThreadMessageIndex(
            currentIndex,
            current.length,
            direction === 1 ? "last" : "first",
          );
          const target =
            scroller.scrollTop === before
              ? edge
              : centralMessageIndex(current, toggleRefs.current, scroller);
          const targetMessage = target === null ? undefined : current[target];
          const button = targetMessage
            ? toggleRefs.current.get(targetMessage.id)
            : undefined;
          button?.focus({ preventScroll: true });
          return;
        }
        const section = toggle?.closest<HTMLElement>(".mail-thread-message");
        if (!section) return;
        const box = section.getBoundingClientRect();
        const view = scroller.getBoundingClientRect();
        const overflow =
          shortcut === "line-down"
            ? box.bottom - view.bottom
            : view.top - box.top;
        if (overflow > 1) {
          scroller.scrollBy({
            top:
              (shortcut === "line-down" ? 1 : -1) *
              Math.min(LINE_SCROLL_STEP, overflow),
            behavior: "instant",
          });
          return;
        }
      }

      const nextIndex =
        shiftN || shiftG
          ? current.length - 1
          : gPrefix
            ? 0
            : entering && shortcut !== "first" && shortcut !== "last"
              ? enteredThreadMessageIndex(
                  current,
                  focusedMessageId(),
                  latest.current.showTrashedMessageMarkers,
                )
              : adjacentThreadMessageIndex(
                  currentIndex,
                  current.length,
                  shortcut === "line-down"
                    ? "next"
                    : shortcut === "line-up"
                      ? "previous"
                      : (shortcut as "previous" | "next" | "first" | "last"),
                  (index) => {
                    const message = current[index];
                    return (
                      message !== undefined &&
                      latest.current.showTrashedMessageMarkers &&
                      Boolean(message.labelIds?.includes("TRASH")) &&
                      !expanded.has(message.id)
                    );
                  },
                );
      // Stepping past either end from the unfocused opening message still has
      // to put the focus on it, or the key does nothing visible.
      const steppedIndex =
        nextIndex === null && openingIndex >= 0 ? openingIndex : nextIndex;
      const nextMessage =
        steppedIndex === null ? undefined : current[steppedIndex];
      if (nextMessage && !toggleRefs.current.has(nextMessage.id)) {
        flushSync(latest.current.expedite);
      }
      const nextToggle = nextMessage
        ? toggleRefs.current.get(nextMessage.id)
        : undefined;
      if (!nextToggle) return;

      event.preventDefault();
      nextToggle.focus();
    };

    const copyHandler = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "c" ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented ||
        latest.current.blocked ||
        isMailEditableTarget(event.target) ||
        hasTextSelection()
      )
        return;
      const messageId = focusedMessageId();
      const { messages: current = [], subject: title, onCopy } = latest.current;
      const message = current.find((candidate) => candidate.id === messageId);
      if (!message) return;
      event.preventDefault();
      const again =
        current.length > 1 &&
        copied.current?.messageId === message.id &&
        event.timeStamp - copied.current.at <= COPY_CONVERSATION_MS;
      copied.current = again
        ? null
        : { messageId: message.id, at: event.timeStamp };
      void (
        again
          ? writeClipboardText(conversationText(current, title))
          : writeClipboardText(messageText(message, title), {
              html: withPastableDraft(
                messageHtml(message, title),
                message,
                title,
              ),
            })
      ).then((ok) =>
        onCopy(ok ? (again ? "conversation" : "message") : "failed"),
      );
    };

    const printHandler = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "p" ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented ||
        latest.current.blocked ||
        isMailEditableTarget(event.target)
      )
        return;
      event.preventDefault();
      void printThread(() => undefined);
    };

    const unregister = [
      registerKeyHandler(copyHandler, { context: "thread" }),
      registerKeyHandler(printHandler, { context: "thread" }),
      registerKeyHandler(backHandler, { context: "thread", priority: 10 }),
      registerKeyHandler(expansionHandler, { context: "thread" }),
    ];
    window.addEventListener(THREAD_EXPANSION_EVENT, expansionCommandHandler);
    unregister.push(
      registerKeyHandler(navigationHandler, { context: "thread" }),
    );
    return () => {
      for (const off of unregister) off();
      window.removeEventListener(
        THREAD_EXPANSION_EVENT,
        expansionCommandHandler,
      );
    };
  }, [
    threadId,
    hasMessages,
    focusedRef,
    setExpandedMessages,
    setMessageExpanded,
    toggleRefs,
  ]);
}

// The message under the middle of the scrolling area, or the nearest one when
// the middle falls between cards.
function centralMessageIndex(
  messages: readonly InboxThreadMessage[],
  toggles: Map<string, HTMLButtonElement>,
  scroller: HTMLElement,
) {
  const view = scroller.getBoundingClientRect();
  const middle = view.top + view.height / 2;
  let best: number | null = null;
  let bestDistance = Infinity;
  messages.forEach((message, index) => {
    const section = toggles
      .get(message.id)
      ?.closest<HTMLElement>(".mail-thread-message");
    if (!section) return;
    const box = section.getBoundingClientRect();
    const distance =
      middle < box.top
        ? box.top - middle
        : middle > box.bottom
          ? middle - box.bottom
          : 0;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

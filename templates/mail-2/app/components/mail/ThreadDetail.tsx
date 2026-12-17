import { useDelayedLoading } from "@agent-native/core/client/hooks";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  housePartProps,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconArrowBackUp,
  IconArrowBackUpDouble,
  IconArrowForwardUp,
  IconArrowLeft,
  IconArrowUp,
  IconCalendar,
  IconCheck,
  IconCopy,
  IconChecks,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconDots,
  IconDownload,
  IconFold,
  IconMail,
  IconMessagePlus,
  IconPaperclip,
  IconStar,
  IconStarFilled,
  IconX,
} from "@tabler/icons-react";
import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type SetStateAction,
} from "react";

import { resolvedAttachmentName } from "../../../shared/attachment-name";
import {
  LABEL_CHIP_FOREGROUND,
  labelChipsForThread,
  type LabelCatalogEntry,
} from "../../../shared/label-chips";
import {
  isAccountMailIdentity,
  type MailIdentityAlias,
} from "../../../shared/mail-identity";
import { isMailLabEnabled } from "../../../shared/mail-labs";
import {
  getSampleThreadPresentation,
  QA_FIELD_GUIDE_REPLY_SUGGESTIONS,
  QA_FIELD_GUIDE_SUMMARY,
  SAMPLE_REPLY_SUGGESTIONS,
} from "../../../shared/sample-thread-presentation";
import type {
  InboxMessageAttachment,
  InboxThreadMessage,
  MailThreadComment,
} from "../../../shared/thread-detail.js";
import { useMailLab } from "../../hooks/use-mail-lab";
import { useStableHandler } from "../../hooks/use-stable-handler";
import { pushKeyContext, registerKeyHandler } from "../../lib/key-dispatcher";
import { callInteractiveMailAction as callAction } from "../../lib/mail-action-hooks";
import {
  evaluateUnansweredQuestions,
  extractIncomingQuestions,
  type QuestionCheckItem,
  type QuestionSourceHighlight,
} from "../../lib/unanswered-questions";
import { ModSlot } from "../mods/ModSlot";
import { monthBeforeDayFor } from "../reminders/time-suggest";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { shouldOpenThreadReminderPicker } from "../shortcuts/thread-reminder-shortcut";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Skeleton } from "../ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  attachmentsZipName,
  createStoredZip,
  uniqueAttachmentNames,
} from "./attachments-zip";
import { calendarMessageData, inviteNotice } from "./calendar-invite";
import { CalendarInviteCard } from "./CalendarInviteCard";
import { CalendarInviteRsvp } from "./CalendarInviteRsvp";
import {
  rsvpableInvite,
  type RsvpableInvite,
} from "./command-palette/invite-rsvp";
import { MessageOpenChooser } from "./command-palette/MessageOpenChooser";
import {
  openComposePopoutWindow,
  type ComposePopoutMode,
} from "./compose-popout-window";
import { ExpandedRecipientContacts } from "./ExpandedRecipientContacts";
import { isForwardedSubject } from "./forwarded-subject";
import { resolveUnreadToggle } from "./go-to-shortcut";

import "./attachment-preview.css";
import { resolveHeaderToggleMessageId } from "./header-toggle-target";
import { linkifyMessage } from "./linkify-message";
import { MailCircularLoader } from "./mail-loading";
import {
  isMailEditableTarget,
  MESSAGE_HEADER_TOGGLE_EVENT,
} from "./mail-workflow-keyboard";
import { MailInboxSelectionHint } from "./MailInboxSelectionHint";
import { MailThreadReminderRegion } from "./MailThreadReminderRegion";
import { MailThreadToolbar } from "./MailThreadToolbar";
import {
  findUnsubscribeLink,
  isAllowedUnsubscribeUrl,
} from "./message-body-links";
import { messageBodyScale } from "./message-body-scale";
import {
  reconcileMessageContrast,
  type ColorOverrideEntry,
} from "./message-contrast";
import { expandedParticipantLabel } from "./message-participants";
import {
  isSafeImageUrl,
  MESSAGE_SHADOW_CSS,
  sanitizeMessageHtml,
  SHADOW_BODY_CLASS,
  SHADOW_HTML_CLASS,
} from "./message-shadowbox";
import {
  compactMessageBlankLines,
  trimNormalizedMessagePadding,
} from "./normalized-message-padding";
import { PdfAttachmentPreview } from "./PdfAttachmentPreview";
import {
  PhoneConversationTopBar,
  PhoneQuickReply,
  PhoneTriagePill,
  usePhoneViewport,
  type PhoneReplyMode,
} from "./PhoneConversationBars";
import { isNativeMobileApp } from "./PhoneHomeBar";
import {
  isQuoteAttribution,
  splitAttributedQuote,
  splitPlainQuotedReply,
  splitQuotedReplyTail,
} from "./quote-boundaries";
import {
  getVisibleSyntheticReadStatusReaders,
  isNoteToSelfMessage,
} from "./read-status";
import {
  displayRecipientFrom,
  parseRecipientDisplay,
} from "./recipient-display";
import { replyAllRecipients } from "./reply-all";
import { ReplyVoiceDockButton } from "./ReplyVoiceButton";
import { senderName } from "./sender-name";
import {
  THREAD_ROW_SELECTOR,
  threadBottomScrollTop,
} from "./thread-initial-scroll";
import { ThreadMessageBody } from "./thread-message-body";
import {
  canCollapseThreadMessage,
  toggleMessageExpansion,
} from "./thread-message-cycle";
import { formatExpandedThreadMessageDate } from "./thread-message-expanded-date";
import {
  initialExpandedMessageIds,
  initialSelectedMessage,
  reminderReturnedMessageId,
} from "./thread-message-state";
import { printThread } from "./thread-print";
import { getThreadReminderOptions } from "./thread-reminder-options";
import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";
import { ThreadShareButton } from "./ThreadShareButton";
import { ThreadSubject, hasVisibleSubject } from "./ThreadSubject";
import {
  resolveHeaderCandidate,
  ThreadUnsubscribeAction as ConfirmedThreadUnsubscribeAction,
} from "./ThreadUnsubscribeAction";
import type { InboxThreadItem } from "./types";
import { UnansweredQuestionsChecklist } from "./UnansweredQuestionsChecklist";
import {
  calendarInviteAttachment,
  useCalendarInvites,
} from "./use-calendar-invites";
import { useProgressiveMessages } from "./use-progressive-messages";
import { useReplyViewport } from "./use-reply-viewport";
import {
  type ThreadCopyResult,
  useThreadMessageKeys,
} from "./use-thread-message-keys";

import "./mail-loading.css";
import "./thread-header.css";
import "./thread-reading-flow.css";

const MailThreadSummary = lazy(() =>
  import("./MailThreadSummary").then((module) => ({
    default: module.MailThreadSummary,
  })),
);

const iconButtonClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function HeaderShortcutKeys({ keys = ["shift", "H"] }: { keys?: string[] }) {
  return (
    <span className="mail-header-shortcut-keys">
      {keys.map((key) => (
        <kbd key={key}>
          <span>{key}</span>
        </kbd>
      ))}
    </span>
  );
}

const messageActions = {
  reply: { key: "R", label: "reply" },
  "reply-all": { key: "enter", label: "replyAll" },
  forward: { key: "F", label: "forward" },
} as const;

function MessageActionTooltip({
  mode,
  children,
}: {
  mode: keyof typeof messageActions;
  children: ReactElement;
}) {
  const t = useT();
  const { key, label } = messageActions[mode];
  const [hover, setHover] = useState(false);
  return (
    <Tooltip open={hover}>
      <TooltipTrigger
        asChild
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHover(true);
        }}
        onPointerLeave={() => setHover(false)}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        sideOffset={8}
        className="mail-message-header-tooltip"
        onEscapeKeyDown={() => setHover(false)}
      >
        <span className="mail-header-tooltip-row">
          {t(`mail.thread.${label}`)}
          <HeaderShortcutKeys keys={[key]} />
        </span>
        {isMailLabEnabled("popoutAndCelebration") && (
          <span className="mail-header-tooltip-row mt-2">
            {t(`mail.commandLabels.${label}PopOutDraft`)}
            <HeaderShortcutKeys keys={["shift", key]} />
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

const EMPTY_THREAD_MESSAGES: InboxThreadMessage[] = [];

type CommentDraft = { body: string; submitting: boolean; failed: boolean };
const EMPTY_COMMENT_DRAFT: CommentDraft = {
  body: "",
  submitting: false,
  failed: false,
};

export function normalizeAttachmentMimeType(type: string, name?: string) {
  const base = type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    (base === "" || base === "application/octet-stream") &&
    name?.toLowerCase().endsWith(".pdf")
  ) {
    return "application/pdf";
  }
  return base;
}

const canPreviewAttachment = (type: string, name?: string) =>
  [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
  ].includes(normalizeAttachmentMimeType(type, name));

function decodeAttachmentData(data: string) {
  const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function isAttachmentTooLarge(error: unknown) {
  return (
    error instanceof Error &&
    "errorCode" in error &&
    [
      "mail_attachment_too_large",
      "gmail_response_too_large",
      "gmail_response_truncated",
    ].includes(String(error.errorCode))
  );
}

export type AttachmentPreviewKeys = {
  close: () => void;
  previous?: () => void;
  next?: () => void;
  download?: () => void;
};

const ATTACHMENT_PREVIEW_FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "[contenteditable=true]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function attachmentPreviewFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      ATTACHMENT_PREVIEW_FOCUSABLE_SELECTOR,
    ),
  ).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.hasAttribute("aria-hidden") &&
      !element.hasAttribute("inert"),
  );
}

export function useAttachmentPreviewFocus(
  open: boolean,
  keys: AttachmentPreviewKeys,
  closeButton: React.RefObject<HTMLButtonElement | null>,
) {
  const keysRef = useRef(keys);
  keysRef.current = keys;
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const dialog =
          closeButton.current?.closest<HTMLElement>('[role="dialog"]');
        if (!dialog) return;
        const focusable = attachmentPreviewFocusable(dialog);
        if (focusable.length === 0) {
          event.preventDefault();
          dialog.focus();
          return;
        }
        const index = focusable.indexOf(document.activeElement as HTMLElement);
        const lastIndex = focusable.length - 1;
        if (
          (event.shiftKey && index <= 0) ||
          (!event.shiftKey && (index === lastIndex || index === -1))
        ) {
          event.preventDefault();
          focusable[event.shiftKey ? lastIndex : 0]?.focus();
        }
        return;
      }
      const run = {
        Escape: keysRef.current.close,
        ArrowLeft: keysRef.current.previous,
        ArrowRight: keysRef.current.next,
        Enter: keysRef.current.download,
      }[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    };
    const release = pushKeyContext(
      "overlay",
      (event, info) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        onKeyDown(event);
        return !info.editable;
      },
      { editable: true },
    );
    return () => {
      release();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open, closeButton]);
}

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

function hasPdfHeader(bytes: Uint8Array) {
  const limit = Math.min(bytes.length, 1024) - PDF_SIGNATURE.length;
  for (let offset = 0; offset <= limit; offset += 1) {
    if (
      PDF_SIGNATURE.every((value, index) => bytes[offset + index] === value)
    ) {
      return true;
    }
  }
  return false;
}

export function isSafeAttachmentPreview(type: string, bytes: Uint8Array) {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((value, index) => bytes[offset + index] === value);
  switch (normalizeAttachmentMimeType(type)) {
    case "application/pdf":
      return hasPdfHeader(bytes);
    case "image/png":
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/jpeg":
      return startsWith([0xff, 0xd8, 0xff]);
    case "image/gif":
      return (
        startsWith([0x47, 0x49, 0x46, 0x38]) &&
        (startsWith([0x37, 0x61], 4) || startsWith([0x39, 0x61], 4))
      );
    case "image/webp":
      return (
        startsWith([0x52, 0x49, 0x46, 0x46]) &&
        startsWith([0x57, 0x45, 0x42, 0x50], 8)
      );
    default:
      return false;
  }
}

const threadDateFormatters = new Map<string, Intl.DateTimeFormat>();
const threadTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const threadDatePartFormatters = new Map<string, Intl.DateTimeFormat>();
const threadHourCycleCache = new Map<string, boolean>();

function usesTwentyFourHourClock(locale: string): boolean {
  const cached = threadHourCycleCache.get(locale);
  if (cached !== undefined) return cached;
  const { hourCycle } = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
  }).resolvedOptions();
  const value = hourCycle !== "h11" && hourCycle !== "h12";
  if (threadHourCycleCache.size >= 32) threadHourCycleCache.clear();
  threadHourCycleCache.set(locale, value);
  return value;
}

function getThreadMonthFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  const existing = threadDateFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    month: "short",
    ...(timeZone ? { timeZone } : {}),
  });
  if (threadDateFormatters.size >= 16) threadDateFormatters.clear();
  threadDateFormatters.set(key, formatter);
  return formatter;
}

function getThreadTimeFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  const existing = threadTimeFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  });
  if (threadTimeFormatters.size >= 16) threadTimeFormatters.clear();
  threadTimeFormatters.set(key, formatter);
  return formatter;
}

const threadPriorYearFormatters = new Map<string, Intl.DateTimeFormat>();

function getThreadPriorYearFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  const existing = threadPriorYearFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  });
  if (threadPriorYearFormatters.size >= 16) threadPriorYearFormatters.clear();
  threadPriorYearFormatters.set(key, formatter);
  return formatter;
}

function getThreadDatePartFormatter(
  locale: string,
  timeZone: string,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone}`;
  const existing = threadDatePartFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (threadDatePartFormatters.size >= 16) threadDatePartFormatters.clear();
  threadDatePartFormatters.set(key, formatter);
  return formatter;
}

type ThreadDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function threadDateParts(date: Date, timeZone?: string): ThreadDateParts {
  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
    };
  }
  const parts = getThreadDatePartFormatter("en-US", timeZone).formatToParts(
    date,
  );
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
  };
}

export function formatThreadMessageDate(
  value: string,
  now: Date,
  locale: string,
  timeZone?: string,
  uppercaseMonth = true,
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "…";
  const parts = threadDateParts(date, timeZone);
  const nowParts = threadDateParts(now, timeZone);
  if (
    parts.year === nowParts.year &&
    parts.month === nowParts.month &&
    parts.day === nowParts.day
  ) {
    if (usesTwentyFourHourClock(locale)) {
      return `${parts.hour}:${String(parts.minute).padStart(2, "0")}`;
    }
    return getThreadTimeFormatter(locale, timeZone).format(date);
  }
  if (parts.year !== nowParts.year) {
    return getThreadPriorYearFormatter(locale, timeZone).format(date);
  }
  const month = getThreadMonthFormatter(locale, timeZone).format(date);
  const monthName = uppercaseMonth ? month.toUpperCase() : month;
  return monthBeforeDayFor(locale)
    ? `${monthName} ${parts.day}`
    : `${parts.day} ${monthName}`;
}

export function attachmentNameParts(name: string, type: string) {
  const dot = name.lastIndexOf(".");
  const suffix = name.slice(dot + 1);
  if (dot >= 0 && suffix && !suffix.includes(" ")) {
    return { stem: name.slice(0, dot), extension: suffix.toLowerCase() };
  }
  const imageTypes = [
    "jpg",
    "jpeg",
    "jif",
    "jfif",
    "gif",
    "png",
    "bmp",
    "webp",
  ];
  const imageType = type.startsWith("image/") ? type.slice(6) : "";
  const documentTypes: Record<string, string> = {
    "application/vnd.google-apps.document": "GDoc",
    "application/vnd.google-apps.kix": "GDoc",
    "application/vnd.google-apps.spreadsheet": "GSheet",
    "application/vnd.google-apps.presentation": "GSlide",
  };
  return {
    stem: name,
    extension: imageTypes.includes(imageType)
      ? imageType
      : documentTypes[type] || "",
  };
}

export function attachmentIndicator(
  attachments: InboxMessageAttachment[] = [],
) {
  const files = attachments.filter((attachment) => !attachment.inline);
  if (
    files.some(
      (attachment) =>
        attachmentNameParts(attachment.name, attachment.type).extension !==
        "ics",
    )
  )
    return "attachment";
  if (files.length) return "calendar";
  return null;
}

// Kept as ThreadDetail's own exports: the thread view's helpers have always
// been imported from here, and the implementations now live in one pure module
// so the snippet form reads the same quote boundary.
export { isQuoteAttribution, splitPlainQuotedReply };

export function splitPlainPreviousMessage(text: string, previousText: string) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const previous = previousText.replace(/\r\n?/g, "\n").trim();
  if (previous.length < 20 || !normalized.trimEnd().endsWith(previous))
    return null;
  const start = normalized.trimEnd().length - previous.length;
  const prefix = normalized.slice(0, start);
  if (!prefix.endsWith("\n") || !prefix.trim()) return null;
  const lines = prefix.split("\n");
  let last = lines.length - 1;
  while (last >= 0 && !lines[last]?.trim()) last--;
  const lastLine = lines[last];
  if (lastLine !== undefined && isQuoteAttribution(lastLine)) {
    const body = lines.slice(0, last).join("\n");
    if (!body.trim()) return null;
    const quoteStart = lines.slice(0, last).join("\n").length + 1;
    return { body, quoted: normalized.slice(quoteStart) };
  }
  return { body: prefix, quoted: normalized.slice(start) };
}

export function splitExplicitSignature(root: ParentNode) {
  const children = Array.from(root.children);
  const [first, separator, last] = children;
  if (
    children.length !== 3 ||
    !first ||
    !separator ||
    !last ||
    Array.from(root.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    ) ||
    !children.every((child) => child.matches('div[dir="ltr"]')) ||
    separator.textContent !== "-- " ||
    !first.textContent?.trim() ||
    !last.textContent?.trim()
  )
    return null;
  return [separator, last] as const;
}

export function splitRepeatedSignature(
  root: ParentNode,
  previousText: string,
  senderName: string,
  senderEmail: string,
  previousSenderEmail: string,
) {
  const child = root.children[0];
  if (
    root.children.length !== 1 ||
    !child ||
    child.tagName !== "DIV" ||
    Array.from(root.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
  )
    return null;
  const nodes = Array.from(child.childNodes);
  if (nodes.length < 6) return null;
  const [firstBreak, secondBreak, name, separator, domain] = nodes.slice(-5);
  if (
    !(firstBreak instanceof HTMLBRElement) ||
    !(secondBreak instanceof HTMLBRElement) ||
    !name ||
    name.nodeType !== Node.TEXT_NODE ||
    !(separator instanceof HTMLBRElement) ||
    !domain ||
    domain.nodeType !== Node.TEXT_NODE
  )
    return null;
  const normalize = (value: string) =>
    value.toLowerCase().replace(/\s+/g, " ").trim();
  const nameText = normalize(name.textContent ?? "");
  const domainText = normalize(domain.textContent ?? "");
  const firstName = normalize(senderName).split(" ")[0];
  const senderDomain = normalize(senderEmail).split("@")[1];
  const previous = normalize(previousText);
  const signature = `${nameText} ${domainText}`;
  if (
    !/^[a-z]+$/.test(nameText) ||
    nameText !== firstName ||
    !senderDomain ||
    domainText !== senderDomain ||
    !senderEmail ||
    normalize(previousSenderEmail) !== normalize(senderEmail) ||
    !(previous === signature || previous.endsWith(` ${signature}`)) ||
    !nodes.slice(0, -5).some((node) => node.textContent?.trim())
  )
    return null;
  return { firstBreak, secondBreak, content: [name, separator, domain] };
}

export function hasDesignedEmailLayout(root: ParentNode, senderEmail: string) {
  if (/^(mailer-daemon|postmaster)@/i.test(senderEmail)) return false;
  const visible = (element: Element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      if ((node as HTMLElement).style?.display === "none") return false;
      if (node.tagName === "DETAILS" && node.hasAttribute("data-mail-quote"))
        return false;
    }
    return true;
  };
  const rule = (element: Element): boolean => {
    let node = element;
    while (node.tagName !== "HR") {
      if (node.children.length !== 1 || node.textContent?.trim()) return false;
      const child = node.children[0];
      if (!child) return false;
      node = child;
    }
    return true;
  };
  const elements = Array.from(root.querySelectorAll<HTMLElement>("*"));
  const aligned = elements.some(
    (element) =>
      element.getAttribute("align") === "center" &&
      visible(element) &&
      !rule(element),
  );
  const bordered = elements.some((element) => {
    const style = element.style;
    return (
      visible(element) &&
      element.getAttribute("style")?.includes("border:") &&
      Boolean(style.border) &&
      style.border !== "none" &&
      style.borderWidth !== "0px" &&
      !(style.borderColor === "windowtext" && style.borderWidth === "1pt")
    );
  });
  const centered = elements.some(
    (element) =>
      visible(element) &&
      !rule(element) &&
      element.style.textAlign === "center",
  );
  const positiveLength = (value: string) =>
    value
      .split(/\s+/)
      .some(
        (part) =>
          /^(?:\d*\.)?\d+(?:\.\d+)?(?:px|em|rem|pt)$/i.test(part) &&
          parseFloat(part) > 0,
      );
  const button = elements.some(
    (element) =>
      element.tagName === "A" &&
      visible(element) &&
      ["block", "inline-block"].includes(element.style.display) &&
      [
        element.style.padding,
        element.style.height,
        element.style.lineHeight,
      ].some(positiveLength),
  );
  return aligned || bordered || (centered && button);
}

const TRACKING_PIXEL_HOSTS: { host: string; path?: string }[] = [
  { host: "pixel.mailchimp.com" },
  { host: "list-manage.com", path: "/track" },
  { host: "t.sendinblue.com" },
  { host: "t.sidekickopen.com" },
  { host: "track.hubspot.com" },
  { host: "track.customer.io" },
  { host: "ct.sendgrid.net" },
  { host: "sendgrid.net", path: "/wf/open" },
  { host: "mandrillapp.com", path: "/track" },
  { host: "mailgun.org", path: "/track" },
  { host: "go.pardot.com" },
  { host: "google-analytics.com" },
  { host: "bat.bing.com" },
  { host: "facebook.com", path: "/tr" },
  { host: "ad.doubleclick.net" },
  { host: "ml.klaviyo.com" },
  { host: "trk.klaviyo.com" },
];

function isTrackingPixelUrl(src: string): boolean {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return true;
  }
  return TRACKING_PIXEL_HOSTS.some(
    ({ host, path }) =>
      (url.hostname === host || url.hostname.endsWith(`.${host}`)) &&
      (path === undefined ||
        url.pathname === path ||
        url.pathname.startsWith(`${path}/`)),
  );
}

function imageSourceAllowed(
  src: string,
  policy: "show-all" | "block-trackers" | "block-all",
): boolean {
  if (/^data:/i.test(src.trim())) return true;
  if (policy === "block-all") return false;
  if (policy === "block-trackers") return !isTrackingPixelUrl(src);
  return true;
}

function visibleNodeText(root: Node): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent) parts.push(node.textContent);
      return;
    }
    if (node instanceof Element && node.matches("style, template")) return;
    for (const child of node.childNodes) walk(child);
  };
  walk(root);
  return parts.join("").replace(/\s+/g, " ").trim();
}

function neutralizeDarkMediaQueries(root: ParentNode) {
  root.querySelectorAll("style").forEach((styleEl) => {
    if (!styleEl.textContent) return;
    styleEl.textContent = styleEl.textContent.replace(
      /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi,
      "(prefers-color-scheme: none)",
    );
  });
}

const REMOTE_CSS_URL = /url\(\s*(?!["']?data:)/i;

function dropRemoteUrlDeclarations(style: CSSStyleDeclaration) {
  for (const property of Array.from(style))
    if (REMOTE_CSS_URL.test(style.getPropertyValue(property)))
      style.removeProperty(property);
}

function dropRemoteUrlRules(rules: CSSRuleList) {
  for (const rule of Array.from(rules)) {
    const { style, cssRules } = rule as CSSRule & {
      style?: CSSStyleDeclaration;
      cssRules?: CSSRuleList;
    };
    if (style) dropRemoteUrlDeclarations(style);
    if (cssRules) dropRemoteUrlRules(cssRules);
  }
}

function blockRemoteCssUrls(root: ParentNode) {
  root.querySelectorAll("style").forEach((styleEl) => {
    if (!styleEl.textContent) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(styleEl.textContent);
    dropRemoteUrlRules(sheet.cssRules);
    styleEl.textContent = Array.from(
      sheet.cssRules,
      (rule) => rule.cssText,
    ).join("\n");
  });
  root.querySelectorAll<HTMLElement>("[style]").forEach((element) => {
    dropRemoteUrlDeclarations(element.style);
  });
}

type RichMessageDocumentInput = {
  html: string;
  hasPreviousMessage: boolean;
  previousMessageText: string;
  previousSenderEmail: string;
  previousSenderName: string;
  senderEmail: string;
  senderDisplayName: string;
  signatureLabel: string;
  hideCalendarBody: boolean;
  remoteImagePolicy: "show-all" | "block-trackers" | "block-all";
};

const EMPTY_RICH_MESSAGE_DOCUMENT = { html: "", designed: false };
const richMessageDocumentCache = new Map<
  string,
  { html: string; designed: boolean }
>();

function richMessageDocument(input: RichMessageDocumentInput) {
  if (typeof DOMParser === "undefined") return EMPTY_RICH_MESSAGE_DOCUMENT;
  const key = JSON.stringify(input);
  const cached = richMessageDocumentCache.get(key);
  if (cached) {
    richMessageDocumentCache.delete(key);
    richMessageDocumentCache.set(key, cached);
    return cached;
  }
  const built = buildRichMessageDocument(input);
  richMessageDocumentCache.set(key, built);
  if (richMessageDocumentCache.size > 64) {
    const oldest = richMessageDocumentCache.keys().next().value;
    if (oldest !== undefined) richMessageDocumentCache.delete(oldest);
  }
  return built;
}

function buildRichMessageDocument({
  html,
  hasPreviousMessage,
  previousMessageText,
  previousSenderEmail,
  previousSenderName,
  senderEmail,
  senderDisplayName,
  signatureLabel,
  hideCalendarBody,
  remoteImagePolicy,
}: RichMessageDocumentInput): { html: string; designed: boolean } {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const body = parsed.body;
  if (!body) return EMPTY_RICH_MESSAGE_DOCUMENT;
  parsed
    .querySelectorAll("script, iframe, frame, object, embed, base, meta, link")
    .forEach((element) => element.remove());
  neutralizeDarkMediaQueries(parsed);
  if (remoteImagePolicy === "block-all") blockRemoteCssUrls(parsed);
  const forms = [...body.querySelectorAll("form")];
  for (let index = forms.length - 1; index >= 0; index -= 1) {
    const form = forms[index];
    form?.replaceWith(...form.childNodes);
  }
  const previousContent = previousMessageText.replace(/\s+/g, " ").trim();
  const messageText = visibleNodeText(body);
  const quoteSelector = ".gmail_quote, .yahoo_quoted, blockquote";
  body.querySelectorAll(quoteSelector).forEach((quote) => {
    if (!hasPreviousMessage) return;
    if (
      quote.parentElement?.closest(
        "details, .gmail_quote, .yahoo_quoted, blockquote[type='cite']",
      )
    )
      return;
    let previous = quote.previousSibling;
    while (
      previous &&
      (previous.nodeType === Node.COMMENT_NODE ||
        (previous.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()))
    )
      previous = previous.previousSibling;
    const hasAttribution = isQuoteAttribution(previous?.textContent ?? "");
    let firstQuoteLine = "";
    for (const node of quote.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE && !(node instanceof Element))
        continue;
      if (node instanceof Element && node.matches("style, template")) continue;
      if (
        node instanceof Element &&
        node.matches("br, div, p, blockquote, table")
      ) {
        if (!firstQuoteLine.trim() && !node.matches("br"))
          firstQuoteLine = node.textContent ?? "";
        break;
      }
      firstQuoteLine += node.textContent ?? "";
      firstQuoteLine = firstQuoteLine.replace(/^(?:[^\S\n]*\n)+/, "");
      if (firstQuoteLine.includes("\n")) break;
    }
    const startsWithAttribution =
      hasPreviousMessage &&
      isQuoteAttribution(
        firstQuoteLine.split("\n").find((line) => line.trim()) ?? "",
      );
    const quoteText = visibleNodeText(quote);
    const headerQuote = splitPlainQuotedReply(
      `x\n${quote.textContent ?? ""}`,
      previousSenderEmail,
      previousSenderName,
    );
    if (previousContent && messageText === previousContent) return;
    if (
      !hasAttribution &&
      !startsWithAttribution &&
      !headerQuote &&
      previousContent.length >= 20 &&
      quoteText.length >= 20 &&
      !quoteText.includes(previousContent)
    )
      return;
    if (
      quote.tagName === "BLOCKQUOTE" &&
      !quote.matches(".gmail_quote, .yahoo_quoted, [type='cite']") &&
      !hasAttribution &&
      !startsWithAttribution
    )
      return;
    const disclosure = document.createElement("details");
    disclosure.dataset.mailQuote = "";
    const summary = document.createElement("summary");
    summary.textContent = "…";
    summary.setAttribute("aria-label", "Quoted text");
    disclosure.append(summary);
    quote.replaceWith(disclosure);
    if (hasAttribution && previous) disclosure.append(previous);
    disclosure.append(quote);
  });
  const signature = splitExplicitSignature(body);
  const repeated = signature
    ? null
    : splitRepeatedSignature(
        body,
        previousMessageText,
        senderDisplayName,
        senderEmail,
        previousSenderEmail,
      );
  if (signature || repeated) {
    const disclosure = document.createElement("details");
    disclosure.dataset.mailQuote = "";
    const summary = document.createElement("summary");
    summary.textContent = "…";
    summary.setAttribute("aria-label", signatureLabel);
    disclosure.append(summary);
    if (signature) {
      signature[0].replaceWith(disclosure);
      disclosure.append(...signature);
    } else if (repeated) {
      repeated.firstBreak.replaceWith(disclosure);
      repeated.secondBreak.remove();
      disclosure.append(...repeated.content);
    }
  }
  if (hideCalendarBody && visibleNodeText(body).trim()) {
    const disclosure = parsed.createElement("details");
    disclosure.dataset.mailQuote = "";
    const summary = parsed.createElement("summary");
    summary.textContent = "…";
    summary.setAttribute("aria-label", "Quoted text");
    disclosure.append(summary, ...Array.from(body.childNodes));
    body.append(disclosure);
  }
  const normalizeText = !hasDesignedEmailLayout(body, senderEmail);
  if (normalizeText) {
    const paddingFragment = parsed.createDocumentFragment();
    paddingFragment.append(...body.childNodes);
    trimNormalizedMessagePadding(paddingFragment);
    compactMessageBlankLines(paddingFragment);
    body.append(paddingFragment);
  }
  body
    .querySelectorAll<HTMLImageElement>("img[width][height]")
    .forEach((image) => {
      const width = Number(image.getAttribute("width"));
      const height = Number(image.getAttribute("height"));
      if (
        !normalizeText &&
        !/^data:image\/(?:png|gif|jpeg|webp);base64,/i.test(
          image.getAttribute("src") ?? "",
        ) &&
        Number.isFinite(width) &&
        width > 0 &&
        Number.isFinite(height) &&
        height >= 15 &&
        image.style.width !== "auto" &&
        image.style.height !== "auto" &&
        !image.style.aspectRatio
      ) {
        image.style.aspectRatio = `${width} / ${height}`;
        image.dataset.maintainAspectRatio = "";
      }
    });
  [body, ...Array.from(body.querySelectorAll("*"))].forEach((element) => {
    if (element.matches("input, button, select, textarea")) {
      element.setAttribute("disabled", "");
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name === "href" && element.tagName === "A") {
        try {
          const url = new URL(attribute.value);
          if (["http:", "https:", "mailto:"].includes(url.protocol)) {
            element.setAttribute("target", "_blank");
            element.setAttribute("rel", "noopener noreferrer");
            continue;
          }
        } catch {}
      }
      if (
        name === "src" &&
        element.tagName === "IMG" &&
        isSafeImageUrl(attribute.value) &&
        imageSourceAllowed(attribute.value, remoteImagePolicy)
      ) {
        continue;
      }
      if (
        name.startsWith("on") ||
        [
          "href",
          "src",
          "srcset",
          "action",
          "formaction",
          "download",
          "ping",
          "attributionsrc",
          "contenteditable",
          "autofocus",
          "tabindex",
          "background",
          "poster",
          "xlink:href",
        ].includes(name)
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  });
  const linkifyFragment = parsed.createDocumentFragment();
  linkifyFragment.append(...body.childNodes);
  linkifyMessage(linkifyFragment);
  body.append(linkifyFragment);
  const headStyles = Array.from(parsed.head?.querySelectorAll("style") ?? [])
    .map((styleEl) => styleEl.outerHTML)
    .join("");
  if (normalizeText) body.setAttribute("data-normalize", "");
  const shadowBody = parsed.createElement("div");
  for (const attribute of Array.from(body.attributes))
    shadowBody.setAttribute(attribute.name, attribute.value);
  const bgcolor = body.getAttribute("bgcolor");
  if (bgcolor && !shadowBody.style.backgroundColor)
    shadowBody.style.backgroundColor = bgcolor;
  const textColor = body.getAttribute("text");
  if (textColor && !shadowBody.style.color) shadowBody.style.color = textColor;
  shadowBody.classList.add(SHADOW_BODY_CLASS);
  shadowBody.append(...body.childNodes);
  return {
    designed: !normalizeText,
    html: sanitizeMessageHtml(`${headStyles}${shadowBody.outerHTML}`),
  };
}

export function RichMessageBody({
  html,
  title,
  hasPreviousMessage = false,
  previousMessageText = "",
  previousSenderEmail = "",
  previousSenderName = "",
  senderEmail = "",
  senderDisplayName = "",
  calendarInvite = false,
  hideCalendarBody = false,
  onInteract,
}: {
  html: string;
  title: string;
  hasPreviousMessage?: boolean;
  previousMessageText?: string | undefined;
  previousSenderEmail?: string | undefined;
  previousSenderName?: string | undefined;
  senderEmail?: string | undefined;
  senderDisplayName?: string | undefined;
  calendarInvite?: boolean | undefined;
  hideCalendarBody?: boolean | undefined;
  onInteract?: () => void;
}) {
  const t = useT();
  const signatureLabel = t("mail.workspace.signaturePreferences.title");
  const { remoteImagePolicy } = useMailSettings();
  const [revealImages, setRevealImages] = useState(false);
  const effectiveImagePolicy = revealImages ? "show-all" : remoteImagePolicy;
  const hasBlockedImages =
    !revealImages &&
    remoteImagePolicy === "block-all" &&
    (REMOTE_IMG_SRC.test(html) || REMOTE_CSS_URL.test(html));
  const interactRef = useRef(onInteract);
  interactRef.current = onInteract;
  const hostRef = useRef<HTMLDivElement>(null);
  const { html: documentHtml, designed } = useMemo(
    () =>
      richMessageDocument({
        html,
        hasPreviousMessage,
        previousMessageText,
        previousSenderEmail,
        previousSenderName,
        senderEmail,
        senderDisplayName,
        signatureLabel,
        hideCalendarBody,
        remoteImagePolicy: effectiveImagePolicy,
      }),
    [
      html,
      effectiveImagePolicy,
      hasPreviousMessage,
      previousMessageText,
      previousSenderEmail,
      previousSenderName,
      senderEmail,
      senderDisplayName,
      signatureLabel,
      hideCalendarBody,
    ],
  );

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !documentHtml) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const htmlElement = document.createElement("div");
    htmlElement.className = SHADOW_HTML_CLASS;
    htmlElement.tabIndex = -1;
    htmlElement.setAttribute("role", "group");
    htmlElement.setAttribute("aria-label", title);
    htmlElement.innerHTML = documentHtml;
    const builtInStyle = document.createElement("style");
    builtInStyle.textContent = MESSAGE_SHADOW_CSS;
    if (isNativeMobileApp()) {
      htmlElement
        .querySelectorAll("a[target]")
        .forEach((anchor) => anchor.removeAttribute("target"));
    }
    root.replaceChildren(htmlElement, builtInStyle);
    const body =
      htmlElement.querySelector<HTMLElement>(
        `:scope > .${SHADOW_BODY_CLASS}`,
      ) ?? htmlElement;
    let observer: ResizeObserver | undefined;
    const colorOverrides = new Map<HTMLElement, ColorOverrideEntry>();
    const relayKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null;
      const key = event.key.toLowerCase();
      const claimsKey =
        key === "escape" ||
        ((key === "j" || key === "k") &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey) ||
        (key === "a" && (event.metaKey || event.ctrlKey) && !event.altKey);
      const inControl =
        typeof target?.closest === "function" &&
        target.closest(
          claimsKey
            ? "input, textarea, select, [contenteditable]"
            : "a, button, summary, input, textarea, select, [contenteditable]",
        );
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.key === "Tab" ||
        inControl
      ) {
        if (event.key !== "Tab") event.stopPropagation();
        return;
      }
      const messageButton = host
        .closest(".mail-thread-message")
        ?.querySelector<HTMLElement>("[data-thread-message-focus]");
      if (!messageButton) return;
      event.stopPropagation();
      const forwarded = new KeyboardEvent("keydown", {
        key: event.key,
        code: event.code,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        repeat: event.repeat,
        bubbles: true,
        cancelable: true,
      });
      if (!messageButton.dispatchEvent(forwarded)) event.preventDefault();
    };
    const focusMessage = (event: Event) => {
      const target = event.target as Element | null;
      if (typeof target?.closest === "function" && target.closest("a[href]"))
        return;
      interactRef.current?.();
    };
    root.addEventListener("keydown", relayKey as EventListener);
    root.addEventListener("pointerdown", focusMessage);
    const syncStyle = () => {
      const style = getComputedStyle(host.parentElement ?? host);
      const dark = document.documentElement.classList.contains("dark");
      htmlElement.toggleAttribute("data-mail-dark", dark);
      htmlElement.style.colorScheme = dark ? "dark" : "light";
      body.style.color = style.color;
      body.style.fontFamily = style.fontFamily;
      body.style.fontSize = style.fontSize;
      body.style.lineHeight = style.lineHeight;
      reconcileMessageContrast(body, host, dark, colorOverrides);
    };
    syncStyle();
    const themeObserver = new MutationObserver(syncStyle);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    const workspace = host.closest(".mail-workspace");
    if (workspace) {
      themeObserver.observe(workspace, {
        attributes: true,
        attributeFilter: ["class", "style"],
      });
    }
    const resize = () => {
      body.style.zoom = "1";
      const scale = messageBodyScale(host.clientWidth, body.scrollWidth);
      body.style.zoom = String(scale);
    };
    resize();
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(resize);
      observer.observe(body);
      observer.observe(host);
    }
    return () => {
      observer?.disconnect();
      themeObserver.disconnect();
      root.removeEventListener("keydown", relayKey as EventListener);
      root.removeEventListener("pointerdown", focusMessage);
    };
  }, [documentHtml, title]);

  return documentHtml ? (
    <>
      {hasBlockedImages ? (
        <Button
          variant="outline"
          size="sm"
          className="mb-2"
          onClick={() => setRevealImages(true)}
        >
          {t("mail.thread.showImages")}
        </Button>
      ) : null}
      <div
        // a11y-label-ok: role="group" and aria-label moved onto shadow htmlElement
        ref={hostRef}
        data-designed={designed || undefined}
        data-calendar-invite={calendarInvite || undefined}
        onFocus={(event) => {
          const active = hostRef.current?.shadowRoot?.activeElement;
          if (active?.closest("a[href]")) {
            event.stopPropagation();
            return;
          }
          interactRef.current?.();
        }}
        className="mail-message-html"
        style={MESSAGE_HOST_STYLE}
      />
    </>
  ) : null;
}

const REMOTE_IMG_SRC = /<img\b[^>]*\bsrc\s*=\s*["']?\s*(?!data:)[^\s"'>]/i;

const MESSAGE_HOST_STYLE = {
  position: "relative",
  contain: "content",
  overflowX: "auto",
  overflowY: "hidden",
} as const;

function ThreadUnsubscribeAction({
  html,
  listUnsubscribe,
  listUnsubscribePost,
  listId,
  accountEmail,
  sender,
  contextKey,
  onBulk,
  variant,
  triggerClassName,
}: {
  html: string | undefined;
  listUnsubscribe?: string | undefined;
  listUnsubscribePost?: boolean | undefined;
  listId?: string | undefined;
  accountEmail?: string | undefined;
  sender: string;
  contextKey: string;
  onBulk?:
    | ((
        kind: "mark-done" | "trash",
        sender: string,
        automatic: boolean,
      ) => boolean)
    | undefined;
  variant?: "text" | "icon";
  triggerClassName?: string | undefined;
}) {
  const senderControlsLab = useMailLab("senderControls");
  const unsubscribeLink = useMemo(() => {
    const fromHeader = resolveHeaderCandidate(
      listUnsubscribe,
      listUnsubscribePost,
      listId,
      accountEmail,
    );
    if (fromHeader) return fromHeader;
    if (!html) return null;
    const ownDomain = accountEmail?.split("@")[1]?.trim();
    return findUnsubscribeLink(html, {
      ownDomains: ownDomain ? [ownDomain] : [],
      ownOrigins: typeof window === "undefined" ? [] : [window.location.origin],
    });
  }, [html, listUnsubscribe, listUnsubscribePost, listId, accountEmail]);
  if (
    !senderControlsLab ||
    !unsubscribeLink ||
    !isAllowedUnsubscribeUrl(unsubscribeLink.url)
  )
    return null;
  return (
    <ConfirmedThreadUnsubscribeAction
      html={html}
      {...(listUnsubscribe ? { listUnsubscribe } : {})}
      {...(listUnsubscribePost !== undefined ? { listUnsubscribePost } : {})}
      {...(listId ? { listId } : {})}
      accountEmail={accountEmail}
      sender={sender}
      contextKey={contextKey}
      onBulk={onBulk}
      {...(variant ? { variant } : {})}
      {...(triggerClassName ? { triggerClassName } : {})}
    />
  );
}

function contactCopyText(name: string | undefined, email: string) {
  const trimmedName = name?.trim() ?? "";
  const trimmedEmail = email.trim();
  return trimmedName && trimmedName !== trimmedEmail
    ? `${trimmedName} <${trimmedEmail}>`
    : trimmedEmail;
}

type LazyTooltipTriggerProps = {
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLElement>) => void;
};

function LazyTooltip({ children }: { children: ReactNode }) {
  const [armed, setArmed] = useState(false);
  if (armed) return <Tooltip defaultOpen>{children}</Tooltip>;
  const triggerPart = Children.toArray(children).find(
    (part) => isValidElement(part) && part.type === TooltipTrigger,
  );
  if (
    !isValidElement<{ children: ReactElement<LazyTooltipTriggerProps> }>(
      triggerPart,
    )
  )
    return null;
  const trigger = triggerPart.props.children;
  return cloneElement(trigger, {
    onPointerEnter: (event) => {
      trigger.props.onPointerEnter?.(event);
      setArmed(true);
    },
    onPointerMove: (event) => {
      trigger.props.onPointerMove?.(event);
      setArmed(true);
    },
  });
}

function ContactTooltip({
  enabled,
  name,
  email,
  onNotice,
  children,
}: {
  enabled: boolean;
  name: string | undefined;
  email: string;
  onNotice?: ((message: string) => void) | undefined;
  children: ReactElement;
}) {
  const t = useT();
  if (!enabled) return children;
  const text = contactCopyText(name, email);
  return (
    <TooltipProvider delayDuration={200}>
      <LazyTooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="bottom" className="flex items-center gap-1.5">
          <span className="select-text">{text}</span>
          <button
            type="button"
            aria-label={t("mail.thread.copyContact")}
            className="inline-flex size-5 items-center justify-center rounded hover:bg-accent"
            onClick={(event) => {
              event.stopPropagation();
              void writeClipboardText(text).then(
                (copied) =>
                  onNotice?.(
                    copied
                      ? t("mail.thread.copiedContact", { contact: text })
                      : t("mail.workspace.copyFailed"),
                  ),
                () => onNotice?.(t("mail.workspace.copyFailed")),
              );
            }}
          >
            <IconCopy className="size-3.5" />
          </button>
        </TooltipContent>
      </LazyTooltip>
    </TooltipProvider>
  );
}

function ThreadReplySlot({
  children,
  suggestions,
  checklist,
}: {
  children: ReactNode;
  suggestions?: ReactNode;
  checklist?: ReactNode;
}) {
  const slotRef = useRef<HTMLDivElement>(null);
  useReplyViewport(slotRef);
  return (
    <div ref={slotRef} className="mail-thread-reply-slot">
      {suggestions}
      {checklist}
      {children}
    </div>
  );
}

function ThreadCommentInput({
  visible,
  threadId,
  initialCommentDrafts,
  onCommentDraftChange,
  onCommentSubmit,
}: {
  visible: boolean;
  threadId: string;
  initialCommentDrafts: Record<string, CommentDraft>;
  onCommentDraftChange: (
    threadId: string,
    patch: Partial<CommentDraft>,
  ) => void;
  onCommentSubmit: ((body: string) => void | Promise<unknown>) | undefined;
}) {
  const t = useT();
  const [commentDrafts, setCommentDrafts] = useState(initialCommentDrafts);
  const {
    body: commentBody,
    submitting: commentSubmitting,
    failed: commentError,
  } = commentDrafts[threadId] ?? EMPTY_COMMENT_DRAFT;
  const updateCommentDraft = (patch: Partial<CommentDraft>) => {
    setCommentDrafts((drafts) => ({
      ...drafts,
      [threadId]: {
        ...(drafts[threadId] ?? EMPTY_COMMENT_DRAFT),
        ...patch,
      },
    }));
    onCommentDraftChange(threadId, patch);
  };
  const submitComment = () => {
    const body = commentBody.trim();
    if (!body || !onCommentSubmit || commentSubmitting) return;
    updateCommentDraft({ submitting: true, failed: false });
    void Promise.resolve(onCommentSubmit(body))
      .then(() => updateCommentDraft({ body: "", submitting: false }))
      .catch(() => updateCommentDraft({ submitting: false, failed: true }));
  };

  if (!visible) return null;
  return (
    <div className="mail-thread-comment">
      <div className="mail-thread-comment-surface">
        <label htmlFor="mail-thread-comment" className="sr-only">
          {t("mail.thread.commentLabel")}
        </label>
        <Input
          id="mail-thread-comment"
          placeholder={t("mail.thread.commentPlaceholder")}
          className="mail-thread-comment-editor"
          value={commentBody}
          disabled={commentSubmitting}
          onChange={(event) => updateCommentDraft({ body: event.target.value })}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            submitComment();
          }}
        />
        {onCommentSubmit ? (
          <button
            type="button"
            className="mail-thread-comment-send"
            aria-label={t("mail.thread.commentLabel")}
            disabled={commentSubmitting || commentBody.trim().length === 0}
            onClick={submitComment}
          >
            <IconArrowUp />
          </button>
        ) : null}
      </div>
      {commentError ? (
        <p role="alert" className="mail-thread-comment-error">
          {t("mail.compose.gmailActionError")}
        </p>
      ) : null}
    </div>
  );
}

type ThreadMessageInviteState = ReturnType<
  ReturnType<typeof useCalendarInvites>
>;

type ThreadMessageCardProps = {
  onActionHint: (mode: ComposePopoutMode) => void;
  message: InboxThreadMessage;
  messages: InboxThreadMessage[];
  participantMessages?: InboxThreadMessage[];
  previousMessage: InboxThreadMessage | undefined;
  expanded: boolean;
  isSpamView: boolean;
  showTrashedMessageMarkers: boolean;
  headerDetailsExpanded: boolean;
  inviteState: ThreadMessageInviteState;
  rsvpInvite: RsvpableInvite | undefined;
  isReminderReturned: boolean;
  stripeFocused: boolean;
  openingMessageId: string | undefined;
  attachmentPending: string | null;
  attachmentError: { messageId: string; tooLarge: boolean } | null;
  localReadStatus: boolean;
  sampleReadStatus: NonNullable<
    ReturnType<typeof getSampleThreadPresentation>
  >["readStatus"];
  t: ReturnType<typeof useT>;
  locale: string;
  source: "gmail" | "sample" | undefined;
  item: InboxThreadItem;
  accountEmail: string | undefined;
  calendarLab: boolean;
  showStatusMarks: boolean;
  showSenderFullNames: boolean;
  readStatusesEnabled: boolean;
  hideMessageActions: boolean;
  messageMenu: boolean;
  summaryScope: { key: string; connectionId: string } | null | undefined;
  ownAliases: readonly MailIdentityAlias[] | undefined;
  focusedMessageRef: MutableRefObject<{
    threadId: string;
    messageId: string;
  } | null>;
  messageToggleRefs: MutableRefObject<Map<string, HTMLButtonElement>>;
  setFocusedStripeId: Dispatch<SetStateAction<string | null | undefined>>;
  onReply:
    | ((messageId?: string, options?: { all?: boolean }) => void)
    | undefined;
  onMessageFocus: ((messageId: string) => void) | undefined;
  onForward: ((message: InboxThreadMessage) => void) | undefined;
  onUnsubscribeBulk:
    | ((
        kind: "mark-done" | "trash",
        sender: string,
        automatic: boolean,
      ) => boolean)
    | undefined;
  onNotice: ((message: string) => void) | undefined;
  toggleHeaderDetails: (messageId: string) => void;
  toggleMessageBody: (message: InboxThreadMessage, expanded: boolean) => void;
  openAttachment: (
    messageId: string,
    attachment: InboxMessageAttachment,
    preview: boolean,
  ) => Promise<void>;
  downloadAllAttachments: (
    messageId: string,
    attachments: InboxMessageAttachment[],
    zipName: string,
  ) => Promise<void>;
  formatMessageDate: (date: string) => string;
  formatExpandedMessageDate: (date: string) => string;
  getCalendarMessageData: (
    html: string | undefined,
  ) => ReturnType<typeof calendarMessageData> | null;
  canReplyAll: (message: InboxThreadMessage) => boolean;
  questionHighlightRange?: { start: number; end: number } | undefined;
};

const ThreadMessageCard = memo(function ThreadMessageCard({
  onActionHint,
  message,
  messages,
  participantMessages,
  previousMessage,
  expanded,
  isSpamView,
  showTrashedMessageMarkers,
  headerDetailsExpanded,
  inviteState,
  rsvpInvite,
  isReminderReturned,
  stripeFocused,
  openingMessageId,
  attachmentPending,
  attachmentError,
  localReadStatus,
  sampleReadStatus,
  t,
  locale,
  source,
  item,
  accountEmail,
  calendarLab,
  showStatusMarks,
  showSenderFullNames,
  readStatusesEnabled,
  hideMessageActions,
  messageMenu,
  summaryScope,
  ownAliases,
  focusedMessageRef,
  messageToggleRefs,
  setFocusedStripeId,
  onReply,
  onMessageFocus,
  onForward,
  onUnsubscribeBulk,
  onNotice,
  toggleHeaderDetails,
  toggleMessageBody,
  openAttachment,
  downloadAllAttachments,
  formatMessageDate,
  formatExpandedMessageDate,
  getCalendarMessageData,
  canReplyAll,
  questionHighlightRange,
}: ThreadMessageCardProps) {
  const isHouse = useIsHouseSkin();
  const openMessageAction = (
    event: Pick<
      MouseEvent,
      "detail" | "shiftKey" | "metaKey" | "ctrlKey" | "altKey"
    >,
    mode: ComposePopoutMode,
    openInline: () => void,
  ) => {
    if (
      isMailLabEnabled("popoutAndCelebration") &&
      event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      openComposePopoutWindow({
        threadId: item.threadId,
        messageId: message.id,
        mode,
      });
      return;
    }
    if (event.detail > 0) onActionHint(mode);
    openInline();
  };
  const plainQuote =
    source === "gmail" && !message.untrustedBodyHtml
      ? (splitPlainQuotedReply(
          message.bodyText,
          previousMessage?.fromEmail ?? "",
          previousMessage?.from ?? "",
        ) ??
        splitPlainPreviousMessage(
          message.bodyText,
          previousMessage?.bodyText ?? "",
        ) ??
        splitAttributedQuote(message.bodyText))
      : null;
  const hasHeaderDetails = Boolean(
    message.fromEmail || message.to || message.cc || message.bcc,
  );
  const preview = (
    plainQuote?.body ??
    splitQuotedReplyTail(message.bodyText)?.body ??
    message.bodyText
  )
    .replace(/\s+/g, " ")
    .trim();
  const indicator = attachmentIndicator(message.attachments);
  const invite =
    inviteState?.status === "ready" && !isForwardedSubject(item.subject)
      ? inviteState.invite
      : null;
  const calendarData = invite
    ? getCalendarMessageData(message.untrustedBodyHtml)
    : null;
  const hideCalendarBody = Boolean(
    (calendarLab || rsvpInvite) &&
    invite &&
    (calendarData ||
      message.fromEmail.toLowerCase() === "calendar-notification@google.com"),
  );
  const visibleAttachments = (message.attachments ?? []).filter(
    (attachment) =>
      !attachment.inline &&
      !(
        (calendarLab || rsvpInvite) &&
        invite &&
        calendarInviteAttachment([attachment])
      ),
  );
  const canDownloadAll =
    source === "gmail" &&
    Boolean(accountEmail) &&
    visibleAttachments.length > 1 &&
    visibleAttachments.every((attachment) => Boolean(attachment.partId));
  const downloadingAll = attachmentPending === `${message.id}:all`;
  const statusReaders = getVisibleSyntheticReadStatusReaders({
    accountEnabled: sampleReadStatus?.accountEnabled ?? false,
    messageOrigin:
      source === "sample" && (message.from === "Me" || localReadStatus)
        ? "local-mail"
        : "external",
    trackingPixelsBlocked: false,
    readers: sampleReadStatus?.readers ?? [],
  });
  const hasVisibleReadStatus = showStatusMarks && statusReaders.length > 0;
  const showsNoteToSelfReadStatus =
    source === "gmail" &&
    readStatusesEnabled &&
    isNoteToSelfMessage(message, accountEmail, ownAliases);
  const isSampleOwnMessage = source === "sample" && message.from === "Me";
  const noteToSelfReadStatusBadge = showsNoteToSelfReadStatus ? (
    <LazyTooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={t("mail.thread.emailOpened")}
          className="mail-note-to-self-status relative overflow-visible"
        >
          <span className="mail-note-to-self-glyph">
            <IconChecks
              aria-hidden="true"
              className="size-3.5"
              strokeWidth={1.5}
            />
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent
        align="start"
        side="bottom"
        sideOffset={8}
        className="mail-message-header-tooltip"
      >
        {t("mail.thread.noteToSelfReadStatus")}
      </TooltipContent>
    </LazyTooltip>
  ) : null;
  const registerMessageToggle = (element: HTMLButtonElement | null) => {
    if (element) messageToggleRefs.current.set(message.id, element);
    else messageToggleRefs.current.delete(message.id);
  };
  const showsExpandedRecipientHeader =
    source === "gmail" && expanded && hasHeaderDetails && headerDetailsExpanded;
  const messageDateElement = (
    <time dateTime={message.date} className="mail-message-date">
      {indicator === "attachment" ? (
        <IconPaperclip
          className="mail-message-attachment-indicator"
          role="img"
          aria-label="Attachment"
        />
      ) : indicator === "calendar" ? (
        <IconCalendar
          className="mail-message-attachment-indicator is-calendar"
          role="img"
          aria-label="Calendar"
        />
      ) : null}
      {formatMessageDate(message.date)}
    </time>
  );
  const expandedHeadingLabel =
    expanded && source === "gmail"
      ? expandedParticipantLabel({
          message,
          messages: participantMessages ?? messages,
          accountEmail,
          fullNames: showSenderFullNames,
          spam: Boolean(item.labels.includes("SPAM")),
          labels: {
            me: t("mail.thread.participantMe"),
            to: t("mail.thread.participantTo"),
            noteToSelf: t("mail.thread.noteToSelf"),
            bcc: t("mail.compose.bcc"),
          },
        })
      : null;
  const toWord = t("mail.thread.participantTo");
  const toSplitToken = ` ${toWord} `;
  const expandedHeadingSplitIndex =
    expandedHeadingLabel !== null
      ? expandedHeadingLabel.indexOf(toSplitToken)
      : -1;
  const expandedHeadingSender =
    expandedHeadingLabel !== null && expandedHeadingSplitIndex > 0
      ? expandedHeadingLabel.slice(0, expandedHeadingSplitIndex)
      : null;
  const expandedHeadingRecipients =
    expandedHeadingLabel !== null && expandedHeadingSplitIndex > 0
      ? expandedHeadingLabel.slice(
          expandedHeadingSplitIndex + toSplitToken.length,
        )
      : null;
  const messageToggle = (
    <Button
      variant="ghost"
      type="button"
      ref={registerMessageToggle}
      aria-expanded={expanded}
      data-thread-message-focus={message.id}
      onFocus={() => {
        focusedMessageRef.current = {
          threadId: item.threadId,
          messageId: message.id,
        };
        onMessageFocus?.(message.id);
      }}
      onClick={(event) => {
        if (
          source === "gmail" &&
          expanded &&
          hasHeaderDetails &&
          event.target !== event.currentTarget
        )
          return;
        toggleMessageBody(message, expanded);
      }}
      onKeyDown={(event) => {
        if (
          event.key !== "Enter" ||
          expanded ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.click();
      }}
      className={`mail-message-toggle ${hasVisibleReadStatus ? "mail-message-toggle--with-status" : ""} ${source === "sample" ? "!justify-start !text-left" : ""} ${!expanded && isSampleOwnMessage ? "mail-message-toggle--sample-own-collapsed" : ""}`}
    >
      <span className="mail-message-sender-group">
        <ContactTooltip
          enabled={source === "gmail" && Boolean(message.fromEmail.trim())}
          name={message.from}
          email={message.fromEmail}
          onNotice={onNotice}
        >
          <span
            data-user-content=""
            className={`mail-message-sender-name ${isSampleOwnMessage ? "mail-message-sender-name--sample-own" : ""}`}
            onClick={
              source === "gmail" && expanded && hasHeaderDetails
                ? (event) => {
                    event.stopPropagation();
                    toggleHeaderDetails(message.id);
                  }
                : undefined
            }
          >
            {source === "sample"
              ? message.from
              : !expanded &&
                  message.inSent &&
                  !isSpamView &&
                  !item.labels.includes("SPAM")
                ? t("mail.thread.participantMe")
                : expanded && source === "gmail"
                  ? (expandedHeadingSender ?? expandedHeadingLabel)
                  : senderName(
                      message.from,
                      message.fromEmail,
                      showSenderFullNames ||
                        Boolean(item.labels.includes("SPAM")),
                    )}
          </span>
        </ContactTooltip>
        {expandedHeadingSender && expandedHeadingRecipients ? (
          <span className="mail-message-recipient-run">
            {" "}
            <span>{toWord}</span> <span>{expandedHeadingRecipients}</span>
          </span>
        ) : null}
        {!expanded && isSampleOwnMessage ? (
          <span
            aria-hidden="true"
            className="mail-message-status-mark relative block overflow-visible"
          >
            <IconCheck
              className="absolute left-0 top-[-3px] size-3"
              strokeWidth={1.5}
            />
            <IconCheck
              className="absolute left-0 top-[2px] size-3"
              strokeWidth={1.5}
            />
          </span>
        ) : hasVisibleReadStatus ? (
          <span
            aria-hidden="true"
            className="mail-message-status-mark relative block overflow-visible"
          >
            <IconCheck
              className="absolute left-0 top-[-3px] size-3"
              strokeWidth={1.5}
            />
            <IconCheck
              className="absolute left-0 top-[2px] size-3"
              strokeWidth={1.5}
            />
          </span>
        ) : showsNoteToSelfReadStatus ? (
          noteToSelfReadStatusBadge
        ) : null}
      </span>
      {!expanded ? (
        <span className="mail-message-preview">
          {preview || t("mail.thread.noTextBody")}
        </span>
      ) : null}
    </Button>
  );
  return (
    <Fragment key={message.id}>
      <section
        aria-label={t("mail.thread.message")}
        data-header-details-expanded={headerDetailsExpanded && hasHeaderDetails}
        data-thread-source={source}
        data-thread-sent={message.inSent || undefined}
        data-message-focused={stripeFocused}
        onFocus={(event) => {
          const target = event.target;
          if (
            target instanceof Element &&
            target.classList.contains("mail-message-html") &&
            target.shadowRoot?.activeElement?.closest("a[href]")
          ) {
            return;
          }
          setFocusedStripeId(
            target instanceof HTMLIFrameElement ||
              (target instanceof Element &&
                target.classList.contains("mail-message-html"))
              ? null
              : message.id,
          );
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocusedStripeId((current) =>
              (current === undefined ? openingMessageId : current) ===
              message.id
                ? null
                : current,
            );
        }}
        className={`mail-thread-message ${expanded ? "is-expanded" : "is-collapsed"}`}
        {...housePartProps(isHouse, "mail.message-card")}
      >
        {showsExpandedRecipientHeader ? (
          <div
            className="mail-message-expanded-header"
            onClick={(event) => {
              if (event.defaultPrevented) return;
              const target = event.target;
              if (!(target instanceof Element)) return;
              if (
                target.closest(
                  'button,a,input,textarea,select,[role="button"],[contenteditable]',
                )
              )
                return;
              const current = focusedMessageRef.current;
              if (
                current?.threadId !== item.threadId ||
                current.messageId !== message.id
              ) {
                focusedMessageRef.current = {
                  threadId: item.threadId,
                  messageId: message.id,
                };
                onMessageFocus?.(message.id);
              }
              setFocusedStripeId(message.id);
            }}
          >
            <div
              id={`mail-message-header-details-${message.id}`}
              className="mail-message-expanded-participants"
            >
              {message.fromEmail ? (
                <div className="mail-message-expanded-row">
                  <span
                    className="mail-message-expanded-label"
                    data-label={t("mail.thread.headerFrom")}
                  />
                  <span className="mail-message-expanded-contacts">
                    <ExpandedRecipientContacts
                      recipients={displayRecipientFrom(
                        message.from,
                        message.fromEmail,
                      )}
                    />
                  </span>
                </div>
              ) : null}
              {message.to ? (
                <div className="mail-message-expanded-row">
                  <span
                    className="mail-message-expanded-label"
                    data-label={t("mail.compose.to")}
                  />
                  <span className="mail-message-expanded-contacts">
                    <ExpandedRecipientContacts
                      recipients={parseRecipientDisplay(message.to)}
                    />
                  </span>
                </div>
              ) : null}
              {message.cc ? (
                <div className="mail-message-expanded-row">
                  <span
                    className="mail-message-expanded-label"
                    data-label={t("mail.compose.cc")}
                  />
                  <span className="mail-message-expanded-contacts">
                    <ExpandedRecipientContacts
                      recipients={parseRecipientDisplay(message.cc)}
                    />
                  </span>
                </div>
              ) : null}
              {message.bcc ? (
                <div className="mail-message-expanded-row">
                  <span
                    className="mail-message-expanded-label"
                    data-label={t("mail.compose.bcc")}
                  />
                  <span className="mail-message-expanded-contacts">
                    <ExpandedRecipientContacts
                      recipients={parseRecipientDisplay(message.bcc)}
                    />
                  </span>
                </div>
              ) : null}
            </div>
            <div className="mail-message-expanded-footer">
              <time dateTime={message.date} className="mail-message-date">
                {formatExpandedMessageDate(message.date)}
              </time>
              {noteToSelfReadStatusBadge}
              <LazyTooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    type="button"
                    ref={registerMessageToggle}
                    aria-label={t("mail.thread.hideParticipantDetails")}
                    aria-expanded={true}
                    aria-controls={`mail-message-header-details-${message.id}`}
                    data-thread-message-focus={message.id}
                    data-testid={`mail-message-header-details-toggle-${message.id}`}
                    onFocus={() => {
                      focusedMessageRef.current = {
                        threadId: item.threadId,
                        messageId: message.id,
                      };
                      onMessageFocus?.(message.id);
                    }}
                    onClick={() => toggleHeaderDetails(message.id)}
                    className="mail-message-header-details-toggle mail-message-expanded-collapse"
                  >
                    <IconFold aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  sideOffset={8}
                  className="mail-message-header-tooltip"
                >
                  <span className="mail-header-tooltip-row">
                    {t("mail.thread.collapseMessageHeaderTooltip")}
                    <HeaderShortcutKeys />
                  </span>
                </TooltipContent>
              </LazyTooltip>
            </div>
          </div>
        ) : (
          <div className="mail-message-heading">
            <div
              className="mail-message-heading-sender"
              onClick={(event) => {
                if (event.target !== event.currentTarget) return;
                if (!(source === "gmail" && expanded)) return;
                focusedMessageRef.current = {
                  threadId: item.threadId,
                  messageId: message.id,
                };
                onMessageFocus?.(message.id);
                toggleMessageBody(message, expanded);
              }}
            >
              {statusReaders.length > 0 ? (
                <LazyTooltip>
                  <TooltipTrigger asChild>{messageToggle}</TooltipTrigger>
                  <TooltipContent align="start" className="max-w-xs">
                    <ul className="space-y-1">
                      {statusReaders.map((reader) => (
                        <li key={reader.name}>
                          {reader.name} · {reader.time} · {reader.device}
                        </li>
                      ))}
                    </ul>
                  </TooltipContent>
                </LazyTooltip>
              ) : (
                messageToggle
              )}
              {source === "gmail" &&
              expanded &&
              hasHeaderDetails &&
              !headerDetailsExpanded ? (
                <LazyTooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      type="button"
                      aria-label={t("mail.thread.showParticipantDetails")}
                      aria-expanded={false}
                      onClick={() => toggleHeaderDetails(message.id)}
                      className="mail-message-header-expand sr-only focus:not-sr-only"
                    />
                  </TooltipTrigger>
                  <TooltipContent
                    side="bottom"
                    sideOffset={8}
                    className="mail-message-header-tooltip"
                  >
                    <span className="mail-header-tooltip-row">
                      {t("mail.thread.expandMessageHeaderTooltip")}
                      <HeaderShortcutKeys />
                    </span>
                  </TooltipContent>
                </LazyTooltip>
              ) : null}
            </div>
            <div className="mail-message-hover-actions">
              <MessageActionTooltip mode="reply">
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={t("mail.thread.reply")}
                  disabled={!onReply}
                  onClick={(event) =>
                    openMessageAction(event, "reply", () =>
                      onReply?.(message.id),
                    )
                  }
                  className={iconButtonClass}
                >
                  <IconArrowBackUp aria-hidden="true" className="size-4" />
                </Button>
              </MessageActionTooltip>
              {canReplyAll(message) ? (
                <MessageActionTooltip mode="reply-all">
                  <Button
                    variant="ghost"
                    type="button"
                    aria-label={t("mail.thread.replyAll")}
                    disabled={!onReply}
                    onClick={(event) =>
                      openMessageAction(event, "reply-all", () =>
                        onReply?.(message.id, { all: true }),
                      )
                    }
                    className={iconButtonClass}
                  >
                    <IconArrowBackUpDouble
                      aria-hidden="true"
                      className="size-4"
                    />
                  </Button>
                </MessageActionTooltip>
              ) : null}
              <MessageActionTooltip mode="forward">
                <Button
                  variant="ghost"
                  type="button"
                  aria-labelledby={`mail-forward-label-${message.id}`}
                  disabled={!onForward}
                  onClick={(event) =>
                    openMessageAction(event, "forward", () =>
                      onForward?.(message),
                    )
                  }
                  className={`${iconButtonClass} !rounded-none`}
                >
                  <span hidden id={`mail-forward-label-${message.id}`}>
                    {t("mail.thread.forward")}
                  </span>
                  <IconArrowForwardUp aria-hidden="true" className="size-4" />
                </Button>
              </MessageActionTooltip>
              {source === "gmail" ? (
                <ThreadUnsubscribeAction
                  html={message.untrustedBodyHtml}
                  listUnsubscribe={message.listUnsubscribe}
                  listUnsubscribePost={message.listUnsubscribePost}
                  listId={message.listId}
                  accountEmail={accountEmail}
                  sender={message.fromEmail || message.from}
                  onBulk={onUnsubscribeBulk}
                  variant="icon"
                  triggerClassName={iconButtonClass}
                  contextKey={JSON.stringify([
                    summaryScope?.key ?? null,
                    accountEmail ?? null,
                    item.threadId,
                    message.id,
                  ])}
                />
              ) : null}
            </div>
            {messageMenu ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    type="button"
                    className="mail-duo-message-menu"
                    aria-label={t("mail.mods.more")}
                    disabled={!onReply}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <IconDots aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onReply?.(message.id)}>
                    {t("mail.thread.reply")}
                  </DropdownMenuItem>
                  {canReplyAll(message) ? (
                    <DropdownMenuItem
                      onSelect={() => onReply?.(message.id, { all: true })}
                    >
                      {t("mail.thread.replyAll")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {messageDateElement}
          </div>
        )}

        {expanded ? (
          <>
            {hasHeaderDetails && source !== "gmail" ? (
              <div className="mail-message-header-details">
                <div
                  id={`mail-message-header-details-${message.id}`}
                  className="mail-message-header-details-content"
                >
                  {headerDetailsExpanded ? (
                    <>
                      {message.fromEmail ? (
                        <span data-label={t("mail.thread.headerFrom")}>
                          {message.from}
                          {message.from
                            ? ` · ${message.fromEmail}`
                            : message.fromEmail}
                        </span>
                      ) : null}
                      {message.to ? (
                        <span data-label={t("mail.compose.to")}>
                          {message.to}
                        </span>
                      ) : null}
                      {message.cc ? (
                        <span data-label={t("mail.compose.cc")}>
                          {message.cc}
                        </span>
                      ) : null}
                      {message.bcc ? (
                        <span data-label={t("mail.compose.bcc")}>
                          {message.bcc}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span>
                      {message.to
                        ? t("mail.thread.toRecipient", {
                            email: message.to,
                          })
                        : message.fromEmail}
                    </span>
                  )}
                </div>
                <LazyTooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      type="button"
                      aria-label={t(
                        headerDetailsExpanded
                          ? "mail.thread.hideParticipantDetails"
                          : "mail.thread.showParticipantDetails",
                      )}
                      aria-expanded={headerDetailsExpanded}
                      aria-controls={`mail-message-header-details-${message.id}`}
                      onClick={() => toggleHeaderDetails(message.id)}
                      className="mail-message-header-details-toggle"
                      data-testid={`mail-message-header-details-toggle-${message.id}`}
                    >
                      {headerDetailsExpanded ? (
                        <IconChevronUp aria-hidden="true" />
                      ) : (
                        <IconChevronDown aria-hidden="true" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent
                    side="bottom"
                    sideOffset={8}
                    className="mail-message-header-tooltip"
                  >
                    <span className="mail-header-tooltip-row">
                      {t(
                        headerDetailsExpanded
                          ? "mail.thread.collapseMessageHeaderTooltip"
                          : "mail.thread.expandMessageHeaderTooltip",
                      )}
                      <HeaderShortcutKeys />
                    </span>
                  </TooltipContent>
                </LazyTooltip>
              </div>
            ) : null}
            {inviteState?.status === "error" ? (
              <div
                className="mx-4 my-2 flex items-center justify-between gap-3 rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
                role="alert"
              >
                <span>{t("mail.thread.attachmentError")}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={inviteState.retry}
                >
                  {t("mail.thread.tryAgain")}
                </Button>
              </div>
            ) : null}
            {invite && (calendarLab || rsvpInvite) ? (
              <CalendarInviteCard
                invite={invite}
                notice={inviteNotice(invite, item.subject, accountEmail)}
                accountEmail={accountEmail}
                changedFields={calendarData?.changedFields}
                compact={Boolean(rsvpInvite)}
                rsvp={
                  rsvpInvite && accountEmail ? (
                    <CalendarInviteRsvp
                      key={JSON.stringify([
                        accountEmail,
                        rsvpInvite.uid,
                        rsvpInvite.occurrenceStart,
                      ])}
                      accountEmail={accountEmail}
                      target={rsvpInvite}
                      invite={invite}
                    />
                  ) : null
                }
              />
            ) : null}
            <div
              data-user-content=""
              className={`mail-message-body ${message.untrustedBodyHtml ? "" : "mail-message-body--plain"}`}
            >
              {message.untrustedBodyHtml ? (
                <RichMessageBody
                  html={message.untrustedBodyHtml}
                  title={t("mail.thread.message")}
                  hasPreviousMessage={Boolean(previousMessage)}
                  previousMessageText={previousMessage?.bodyText}
                  previousSenderEmail={previousMessage?.fromEmail}
                  previousSenderName={previousMessage?.from}
                  senderEmail={message.fromEmail}
                  senderDisplayName={message.from}
                  hideCalendarBody={hideCalendarBody}
                  calendarInvite={message.attachments?.some(
                    (attachment) =>
                      attachment.type.toLowerCase().includes("calendar") ||
                      attachment.name.toLowerCase().endsWith(".ics"),
                  )}
                  onInteract={() => {
                    setFocusedStripeId(null);
                    focusedMessageRef.current = {
                      threadId: item.threadId,
                      messageId: message.id,
                    };
                    onMessageFocus?.(message.id);
                  }}
                />
              ) : hideCalendarBody ? (
                message.bodyText ? (
                  <details className="mail-message-plain-quote">
                    <summary aria-label="Quoted text">…</summary>
                    <ThreadMessageBody
                      anchorDate={message.date}
                      locale={locale}
                      text={message.bodyText}
                    />
                  </details>
                ) : null
              ) : plainQuote ? (
                <>
                  <ThreadMessageBody
                    anchorDate={message.date}
                    locale={locale}
                    text={plainQuote.body}
                    highlightRange={questionHighlightRange}
                  />
                  <details className="mail-message-plain-quote">
                    <summary
                      aria-label="Quoted text"
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ")
                          event.stopPropagation();
                      }}
                    >
                      …
                    </summary>
                    <ThreadMessageBody
                      anchorDate={message.date}
                      locale={locale}
                      text={plainQuote.quoted}
                    />
                  </details>
                </>
              ) : (
                <ThreadMessageBody
                  anchorDate={message.date}
                  locale={locale}
                  text={message.bodyText || t("mail.thread.noTextBody")}
                  highlightRange={questionHighlightRange}
                />
              )}
            </div>
            {visibleAttachments.length > 0 ? (
              <>
                <ul className="mail-message-attachments">
                  {visibleAttachments.map((attachment) => {
                    const { stem, extension } = attachmentNameParts(
                      attachment.name,
                      attachment.type,
                    );
                    const previewable = canPreviewAttachment(
                      attachment.type,
                      attachment.name,
                    );
                    const available =
                      source === "gmail" &&
                      Boolean(accountEmail && attachment.partId);
                    return (
                      <li
                        key={attachment.id}
                        className="mail-message-attachment"
                        aria-label={attachment.name}
                        title={attachment.name}
                        aria-busy={
                          attachmentPending === `${message.id}:${attachment.id}`
                        }
                      >
                        {attachmentPending ===
                        `${message.id}:${attachment.id}` ? (
                          <span
                            role="progressbar"
                            aria-label={t("mail.status.downloading")}
                            className="mail-attachment-progress"
                          >
                            <span className="mail-attachment-progress-inner" />
                          </span>
                        ) : null}
                        <button
                          type="button"
                          className="mail-message-attachment-open"
                          disabled={!available || Boolean(attachmentPending)}
                          aria-label={t(
                            previewable
                              ? "mail.thread.previewAttachment"
                              : "mail.thread.downloadAttachment",
                            { name: attachment.name },
                          )}
                          onClick={() =>
                            void openAttachment(
                              message.id,
                              attachment,
                              previewable,
                            )
                          }
                        >
                          <span className="mail-message-attachment-name">
                            {stem}
                          </span>
                          {extension ? (
                            <>
                              <span className="sr-only">.</span>
                              <span
                                className="mail-message-attachment-type"
                                data-extension={extension.toLowerCase()}
                                data-mime-type={attachment.type}
                              >
                                {extension}
                              </span>
                            </>
                          ) : null}
                        </button>
                        {available && previewable ? (
                          <button
                            type="button"
                            className="mail-message-attachment-download"
                            disabled={Boolean(attachmentPending)}
                            aria-label={t("mail.thread.downloadAttachment", {
                              name: attachment.name,
                            })}
                            onClick={() =>
                              void openAttachment(message.id, attachment, false)
                            }
                          >
                            <IconDownload aria-hidden="true" />
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                  {canDownloadAll ? (
                    <li className="mail-message-download-line">
                      <button
                        type="button"
                        className="mail-message-download-all"
                        data-in-progress={downloadingAll || undefined}
                        disabled={Boolean(attachmentPending)}
                        onClick={() =>
                          void downloadAllAttachments(
                            message.id,
                            visibleAttachments,
                            attachmentsZipName(
                              item.subject,
                              messages.indexOf(message) + 1,
                            ),
                          )
                        }
                      >
                        {downloadingAll ? (
                          <MailCircularLoader inherit />
                        ) : (
                          <IconDownload aria-hidden="true" className="size-4" />
                        )}
                        <span>
                          {t(
                            downloadingAll
                              ? "mail.thread.downloadingAll"
                              : "mail.thread.downloadAll",
                          )}
                        </span>
                      </button>
                    </li>
                  ) : null}
                </ul>
                {attachmentError?.messageId === message.id ? (
                  <p role="alert">
                    {t(
                      attachmentError.tooLarge
                        ? "mail.thread.attachmentTooLarge"
                        : "mail.thread.attachmentError",
                    )}
                  </p>
                ) : null}
              </>
            ) : null}
            {showTrashedMessageMarkers &&
            message.labelIds?.includes("TRASH") ? (
              <div className="mail-message-trashed-notice">
                <div className="mail-message-trashed-notice-background">
                  <span>{t("mail.thread.trashNotice")}</span>
                </div>
              </div>
            ) : null}
            {!hideMessageActions && !(source === "gmail" && message.inSent) ? (
              <div className="mail-message-actions">
                <Button
                  variant="ghost"
                  type="button"
                  disabled={!onReply}
                  onClick={() => onReply?.(message.id)}
                >
                  {t("mail.thread.reply")}
                </Button>
                {canReplyAll(message) ? (
                  <Button
                    variant="ghost"
                    type="button"
                    disabled={!onReply}
                    onClick={() => onReply?.(message.id, { all: true })}
                  >
                    {t("mail.thread.replyAll")}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  type="button"
                  disabled={!onForward}
                  onClick={() => onForward?.(message)}
                >
                  {t("mail.thread.forward")}
                </Button>
                {source === "gmail" ? null : (
                  <ThreadUnsubscribeAction
                    html={message.untrustedBodyHtml}
                    listUnsubscribe={message.listUnsubscribe}
                    listUnsubscribePost={message.listUnsubscribePost}
                    listId={message.listId}
                    accountEmail={accountEmail}
                    sender={message.fromEmail || message.from}
                    onBulk={onUnsubscribeBulk}
                    contextKey={JSON.stringify([
                      summaryScope?.key ?? null,
                      accountEmail ?? null,
                      item.threadId,
                    ])}
                  />
                )}
              </div>
            ) : null}
            {source === "gmail" ? (
              <div className="mail-message-unsubscribe-row">
                <ThreadUnsubscribeAction
                  html={message.untrustedBodyHtml}
                  listUnsubscribe={message.listUnsubscribe}
                  listUnsubscribePost={message.listUnsubscribePost}
                  listId={message.listId}
                  accountEmail={accountEmail}
                  sender={message.fromEmail || message.from}
                  onBulk={onUnsubscribeBulk}
                  contextKey={JSON.stringify([
                    summaryScope?.key ?? null,
                    accountEmail ?? null,
                    item.threadId,
                    message.id,
                  ])}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </section>
      {isReminderReturned ? (
        <div data-thread-reminder-row="" className="mail-thread-reminder-row">
          {t("mail.thread.reminderReturned")}
        </div>
      ) : null}
    </Fragment>
  );
});

function removeInsertedStub(
  currentBody: string,
  previousBody: string,
  insertedText: string,
  separator: string,
): string {
  const draft = previousBody.replace(/\s+$/, "");
  const stub = `${separator}${insertedText}`;
  let start = -1;
  let end = -1;
  if (currentBody.startsWith(draft)) {
    // The draft above the inserted answer is unchanged, so the answer sits at
    // the boundary. Locate it there instead of searching by text, which can
    // match an identical answer already earlier in the draft and delete it.
    start = draft.length;
    end = currentBody.startsWith(stub, draft.length)
      ? draft.length + stub.length
      : currentBody.length;
  } else if (stub && currentBody.endsWith(stub)) {
    // The draft above the answer changed, but the answer is still trailing.
    start = currentBody.length - stub.length;
    end = currentBody.length;
  } else if (insertedText && currentBody.endsWith(insertedText)) {
    start = currentBody.length - insertedText.length;
    end = currentBody.length;
  }
  if (start < 0) return currentBody;
  return removeBodySlice(currentBody, start, end);
}

function removeBodySlice(
  currentBody: string,
  start: number,
  end: number,
): string {
  const before = currentBody.slice(0, start).replace(/\n+$/, "");
  const after = currentBody.slice(end).replace(/^\n+/, "");
  if (!before) return after;
  if (!after) return before;
  return `${before}\n\n${after}`;
}

function mapInsertedAnswerRange(
  previousBody: string,
  currentBody: string,
  start: number,
  end: number,
): { start: number; end: number } {
  let prefix = 0;
  const maxPrefix = Math.min(previousBody.length, currentBody.length);
  while (prefix < maxPrefix && previousBody[prefix] === currentBody[prefix]) {
    prefix += 1;
  }
  let suffix = 0;
  const maxSuffix = Math.min(previousBody.length, currentBody.length) - prefix;
  while (
    suffix < maxSuffix &&
    previousBody[previousBody.length - 1 - suffix] ===
      currentBody[currentBody.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const replacedTo = previousBody.length - suffix;
  const replacedWith = currentBody.length - suffix;
  const delta = currentBody.length - previousBody.length;
  const nextStart =
    start <= prefix ? start : start >= replacedTo ? start + delta : prefix;
  const nextEnd =
    end <= prefix ? end : end >= replacedTo ? end + delta : replacedWith;
  return {
    start: Math.min(nextStart, nextEnd),
    end: Math.max(nextStart, nextEnd),
  };
}

export const ThreadDetail = memo(function ThreadDetail({
  summaryScope,
  item,
  source,
  accountEmail,
  titleOverride,
  labelOverride,
  hideMessageActions = false,
  showStatusMarks = false,
  onBack,
  onOpenCommand,
  onUnsubscribeBulk,
  onMoveThread,
  labelCatalog,
  onOpenLabel,
  onReply,
  ownAliases,
  onForward,
  onForwardConversation,
  forwardConversationPending = false,
  forwardConversationError = false,
  onMessageFocus,
  messages: rawMessages,
  messagesLoading = false,
  messagesError = false,
  messagesRefreshError = false,
  onRetryMessages,
  onSetTriage,
  keyboardShortcutsBlocked = false,
  summaryEscapeShortcutsBlocked,
  isSpamView = false,
  showTrashedMessageMarkers = true,
  hideMissingItemBackButton = false,
  duoThreadBars = false,
  replyComposer = null,
  inline = false,
  beforeReply,
  onNotice,
  onCommentSubmit,
  comments = [],
  unansweredQuestionsEnabled = false,
  replyDraftBody = "",
  replyDraftHtml,
}: {
  summaryScope?: { key: string; connectionId: string } | null | undefined;
  item: InboxThreadItem | null;
  source: "gmail" | "sample" | undefined;
  accountEmail?: string | undefined;
  titleOverride?: string | undefined;
  labelOverride?: string | undefined;
  hideMessageActions?: boolean | undefined;
  showStatusMarks?: boolean | undefined;
  onBack: () => void;
  onOpenCommand?: (() => void) | undefined;
  onUnsubscribeBulk?:
    | ((
        kind: "mark-done" | "trash",
        sender: string,
        automatic: boolean,
      ) => boolean)
    | undefined;
  onMoveThread?: ((direction: 1 | -1) => void) | undefined;
  labelCatalog?: readonly LabelCatalogEntry[] | undefined;
  onOpenLabel?: ((labelId: string) => void) | undefined;
  onReply?:
    | ((messageId?: string, options?: { all?: boolean }) => void)
    | undefined;
  ownAliases?: readonly MailIdentityAlias[] | undefined;
  onForward?: ((message: InboxThreadMessage) => void) | undefined;
  onForwardConversation?: (() => void) | undefined;
  forwardConversationPending?: boolean;
  forwardConversationError?: boolean;
  onMessageFocus?: ((messageId: string) => void) | undefined;
  messages?: InboxThreadMessage[] | undefined;
  messagesLoading?: boolean | undefined;
  messagesError?: boolean | undefined;
  messagesRefreshError?: boolean | undefined;
  onRetryMessages?: (() => void) | undefined;
  onSetTriage?:
    | ((patch: {
        isUnread?: boolean;
        isStarred?: boolean;
        isArchived?: boolean;
        reminderAt?: string | null;
        reminderReplyRule?: "if-no-reply" | "regardless";
        reminderMoveToInbox?: boolean;
      }) => void | Promise<unknown>)
    | undefined;
  keyboardShortcutsBlocked?: boolean | undefined;
  summaryEscapeShortcutsBlocked?: boolean | undefined;
  isSpamView?: boolean | undefined;
  showTrashedMessageMarkers?: boolean | undefined;
  hideMissingItemBackButton?: boolean | undefined;
  duoThreadBars?: boolean;
  replyComposer?: ReactNode | undefined;
  inline?: boolean;
  beforeReply?: ReactNode | undefined;
  onNotice?: ((message: string) => void) | undefined;
  onCommentSubmit?: ((body: string) => void | Promise<unknown>) | undefined;
  comments?: readonly MailThreadComment[] | undefined;
  unansweredQuestionsEnabled?: boolean | undefined;
  replyDraftBody?: string | undefined;
  replyDraftHtml?: string | undefined;
}) {
  const sharingLab = useMailLab("sharing");
  const summaryLab = useMailLab("summary");
  const calendarLab = useMailLab("calendar");
  const t = useT();
  const hasReplyComposer = Boolean(replyComposer);
  const messages = useMemo(() => {
    if (!rawMessages?.length || !hasReplyComposer) return rawMessages;
    if (!rawMessages.some((message) => message.labelIds?.includes("DRAFT")))
      return rawMessages;
    const nonDraft = rawMessages.filter(
      (message) => !message.labelIds?.includes("DRAFT"),
    );
    return nonDraft.length ? nonDraft : rawMessages;
  }, [rawMessages, hasReplyComposer]);
  const isHouse = useIsHouseSkin();
  const phoneViewport = usePhoneViewport();
  const useTouchBars = !inline && (phoneViewport || duoThreadBars);
  const showBodyLoading = useDelayedLoading(
    Boolean(item && source && messagesLoading && !useTouchBars),
    { scopeKey: item?.threadId ?? "" },
  );
  const [actionHint, setActionHint] = useState<{
    id: number;
    mode: ComposePopoutMode;
    threadId: string;
  } | null>(null);
  const hintId = useRef(0);
  const showActionHint = useStableHandler((mode: ComposePopoutMode) => {
    if (item && source === "gmail" && !useTouchBars && !isHouse) {
      setActionHint({ id: ++hintId.current, mode, threadId: item.threadId });
    }
  });
  const [phoneReplyMode, setPhoneReplyMode] = useState<PhoneReplyMode | null>(
    null,
  );
  const commentDrafts = useRef<Record<string, CommentDraft>>({});
  const updateCommentDraft = useCallback(
    (threadId: string, patch: Partial<CommentDraft>) =>
      (commentDrafts.current[threadId] = {
        ...(commentDrafts.current[threadId] ?? EMPTY_COMMENT_DRAFT),
        ...patch,
      }),
    [],
  );
  const [attachmentPending, setAttachmentPending] = useState<string | null>(
    null,
  );
  const [attachmentError, setAttachmentError] = useState<{
    messageId: string;
    tooLarge: boolean;
  } | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<{
    attachments: InboxMessageAttachment[];
    index: number;
    messageId: string;
    name: string;
    type: string;
    url: string | null;
    bytes: Uint8Array | null;
    status: "loading" | "ready" | "error";
    offline: boolean;
    tooLarge: boolean;
  } | null>(null);
  const attachmentUrls = useRef(new Set<string>());
  const attachmentPreviewCache = useRef(
    new Map<
      string,
      { url: string; bytes: Uint8Array; type: string; name: string }
    >(),
  );
  const attachmentMounted = useRef(false);
  const attachmentRequestId = useRef(0);
  const attachmentPreviewRequestId = useRef(0);
  const attachmentScope = useRef({ threadId: item?.threadId, accountEmail });
  const modRecord = item?.threadId
    ? JSON.stringify([source, accountEmail, item.threadId])
    : undefined;
  attachmentScope.current = { threadId: item?.threadId, accountEmail };
  useEffect(() => {
    attachmentMounted.current = true;
    attachmentRequestId.current += 1;
    attachmentPreviewRequestId.current += 1;
    setAttachmentError(null);
    setAttachmentPending(null);
    setAttachmentPreview(null);
    const urls = attachmentUrls.current;
    const previewCache = attachmentPreviewCache.current;
    return () => {
      attachmentMounted.current = false;
      previewCache.clear();
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [item?.threadId, accountEmail]);

  useEffect(() => {
    if (!attachmentPreview) return;
    const update = () =>
      setAttachmentPreview((current) =>
        current ? { ...current, offline: !navigator.onLine } : current,
      );
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
    };
  }, [attachmentPreview]);

  const attachmentPreviewCloseRef = useRef<HTMLButtonElement>(null);
  const closeAttachmentPreview = useCallback(() => {
    attachmentPreviewRequestId.current += 1;
    setAttachmentPreview(null);
  }, []);

  const loadAttachmentPreview = useCallback(
    async (
      messageId: string,
      attachments: InboxMessageAttachment[],
      index: number,
    ) => {
      const threadId = item?.threadId;
      const attachment = attachments[index];
      if (!threadId || !accountEmail || !attachment?.partId) return;
      const cacheKey = `${messageId}:${attachment.id}`;
      const cached = attachmentPreviewCache.current.get(cacheKey);
      if (cached) {
        attachmentRequestId.current += 1;
        attachmentPreviewRequestId.current += 1;
        setAttachmentPending(null);
        setAttachmentError(null);
        setAttachmentPreview({
          attachments,
          index,
          messageId,
          name: cached.name,
          type: cached.type,
          url: cached.url,
          bytes: cached.bytes,
          status: "ready",
          offline: !navigator.onLine,
          tooLarge: false,
        });
        return;
      }
      const requestId = ++attachmentRequestId.current;
      const previewRequestId = ++attachmentPreviewRequestId.current;
      const initialType = normalizeAttachmentMimeType(
        attachment.type,
        attachment.name,
      );
      setAttachmentPreview({
        attachments,
        index,
        messageId,
        name: resolvedAttachmentName(attachment.name, initialType),
        type: initialType,
        url: null,
        bytes: null,
        status: "loading",
        offline: !navigator.onLine,
        tooLarge: false,
      });
      setAttachmentPending(cacheKey);
      setAttachmentError(null);
      try {
        const result = await callAction<{
          data: string;
          name: string;
          type: string;
        }>(
          "get-gmail-attachment",
          { accountEmail, threadId, messageId, partId: attachment.partId },
          { method: "POST", uiOnly: true },
        );
        if (
          !attachmentMounted.current ||
          attachmentPreviewRequestId.current !== previewRequestId ||
          attachmentScope.current.threadId !== threadId ||
          attachmentScope.current.accountEmail !== accountEmail
        ) {
          return;
        }
        const bytes = decodeAttachmentData(result.data);
        const normalizedType = normalizeAttachmentMimeType(
          result.type || attachment.type,
          result.name || attachment.name,
        );
        if (!isSafeAttachmentPreview(normalizedType, bytes))
          throw new Error("Attachment preview is unavailable");
        const url = URL.createObjectURL(
          new Blob([bytes], { type: normalizedType }),
        );
        const safeName = resolvedAttachmentName(
          result.name || attachment.name,
          normalizedType,
        );
        attachmentUrls.current.add(url);
        attachmentPreviewCache.current.set(cacheKey, {
          url,
          bytes,
          type: normalizedType,
          name: safeName,
        });
        setAttachmentPreview((current) =>
          current && current.messageId === messageId && current.index === index
            ? {
                ...current,
                url,
                bytes,
                status: "ready",
                type: normalizedType,
                name: safeName,
              }
            : current,
        );
      } catch (error) {
        if (
          attachmentMounted.current &&
          attachmentPreviewRequestId.current === previewRequestId &&
          attachmentScope.current.threadId === threadId &&
          attachmentScope.current.accountEmail === accountEmail
        ) {
          const tooLarge = isAttachmentTooLarge(error);
          setAttachmentPreview((current) =>
            current &&
            current.messageId === messageId &&
            current.index === index
              ? { ...current, status: "error", tooLarge }
              : current,
          );
          setAttachmentError({ messageId, tooLarge });
        }
      } finally {
        if (
          attachmentMounted.current &&
          attachmentRequestId.current === requestId
        ) {
          setAttachmentPending(null);
        }
      }
    },
    [accountEmail, item?.threadId],
  );

  const attachmentPreviewDownloadRef = useRef<HTMLAnchorElement>(null);
  const stepAttachmentPreview = (step: -1 | 1) => {
    if (!attachmentPreview) return;
    const index = attachmentPreview.index + step;
    if (index < 0 || index >= attachmentPreview.attachments.length) return;
    void loadAttachmentPreview(
      attachmentPreview.messageId,
      attachmentPreview.attachments,
      index,
    );
  };
  useAttachmentPreviewFocus(
    attachmentPreview !== null,
    {
      close: closeAttachmentPreview,
      previous: () => stepAttachmentPreview(-1),
      next: () => stepAttachmentPreview(1),
      download: () => attachmentPreviewDownloadRef.current?.click(),
    },
    attachmentPreviewCloseRef,
  );

  const openAttachment = async (
    messageId: string,
    attachment: InboxMessageAttachment,
    preview: boolean,
  ) => {
    const threadId = item?.threadId;
    if (!threadId || !accountEmail || !attachment.partId || attachmentPending)
      return;
    const previewable = (
      messages?.find((entry) => entry.id === messageId)?.attachments ?? []
    ).filter(
      (entry) => entry.partId && canPreviewAttachment(entry.type, entry.name),
    );
    const index = previewable.findIndex((entry) => entry.id === attachment.id);
    if (
      preview &&
      canPreviewAttachment(attachment.type, attachment.name) &&
      index >= 0
    ) {
      void loadAttachmentPreview(messageId, previewable, index);
      return;
    }
    const key = `${messageId}:${attachment.id}`;
    const requestId = ++attachmentRequestId.current;
    setAttachmentPending(key);
    setAttachmentError(null);
    try {
      const result = await callAction<{
        data: string;
        name: string;
        type: string;
      }>(
        "get-gmail-attachment",
        { accountEmail, threadId, messageId, partId: attachment.partId },
        { method: "POST", uiOnly: true },
      );
      if (
        !attachmentMounted.current ||
        attachmentRequestId.current !== requestId ||
        attachmentScope.current.threadId !== threadId ||
        attachmentScope.current.accountEmail !== accountEmail
      )
        return;
      const bytes = decodeAttachmentData(result.data);
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/octet-stream" }),
      );
      attachmentUrls.current.add(url);
      const link = document.createElement("a");
      link.href = url;
      link.download = resolvedAttachmentName(
        result.name || attachment.name,
        result.type || attachment.type,
      );
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        attachmentUrls.current.delete(url);
      }, 10_000);
    } catch (error) {
      if (
        attachmentMounted.current &&
        attachmentRequestId.current === requestId &&
        attachmentScope.current.threadId === threadId &&
        attachmentScope.current.accountEmail === accountEmail
      )
        setAttachmentError({
          messageId,
          tooLarge: isAttachmentTooLarge(error),
        });
    } finally {
      if (
        attachmentMounted.current &&
        attachmentRequestId.current === requestId
      ) {
        setAttachmentPending(null);
      }
    }
  };

  const downloadAllAttachments = async (
    messageId: string,
    attachments: InboxMessageAttachment[],
    zipName: string,
  ) => {
    const threadId = item?.threadId;
    if (!threadId || !accountEmail || attachmentPending) return;
    const requestId = ++attachmentRequestId.current;
    setAttachmentPending(`${messageId}:all`);
    setAttachmentError(null);
    try {
      const files = await Promise.all(
        attachments.map(async (attachment) => {
          if (!attachment.partId) throw new Error("Attachment has no part id");
          const result = await callAction<{
            data: string;
            name: string;
            type: string;
          }>(
            "get-gmail-attachment",
            {
              accountEmail,
              threadId,
              messageId,
              partId: attachment.partId,
            },
            { method: "POST", uiOnly: true },
          );
          return {
            name: result.name || attachment.name,
            bytes: decodeAttachmentData(result.data),
          };
        }),
      );
      if (
        !attachmentMounted.current ||
        attachmentRequestId.current !== requestId ||
        attachmentScope.current.threadId !== threadId ||
        attachmentScope.current.accountEmail !== accountEmail
      )
        return;
      const names = uniqueAttachmentNames(files.map((file) => file.name));
      const url = URL.createObjectURL(
        new Blob(
          [
            createStoredZip(
              files.map((file, index) => {
                const name = names[index];
                if (name === undefined)
                  throw new Error("Missing attachment name");
                return { name, bytes: file.bytes };
              }),
            ),
          ],
          { type: "application/zip" },
        ),
      );
      attachmentUrls.current.add(url);
      const link = document.createElement("a");
      link.href = url;
      link.download = zipName;
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        attachmentUrls.current.delete(url);
      }, 10_000);
    } catch (error) {
      if (
        attachmentMounted.current &&
        attachmentRequestId.current === requestId &&
        attachmentScope.current.threadId === threadId &&
        attachmentScope.current.accountEmail === accountEmail
      )
        setAttachmentError({
          messageId,
          tooLarge: isAttachmentTooLarge(error),
        });
    } finally {
      if (
        attachmentMounted.current &&
        attachmentRequestId.current === requestId
      ) {
        setAttachmentPending(null);
      }
    }
  };

  const mailSettings = useMailSettings();
  const { readStatusesEnabled, showSenderFullNames, backtickEscape } =
    mailSettings;
  const primaryTimeZone = primaryMailTimeZone(mailSettings);
  const { locale } = useLocale();
  const calendarMessageDataCacheRef = useRef(
    new Map<string, ReturnType<typeof calendarMessageData>>(),
  );
  const getCalendarMessageData = useCallback((html: string | undefined) => {
    if (!html) return null;
    const cache = calendarMessageDataCacheRef.current;
    if (cache.has(html)) return cache.get(html) ?? null;
    const parsed = calendarMessageData(html);
    if (cache.size >= 64) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(html, parsed);
    return parsed;
  }, []);
  const formatMessageDate = useCallback(
    (date: string) =>
      formatThreadMessageDate(
        date,
        new Date(),
        locale,
        primaryTimeZone,
        !duoThreadBars && !useTouchBars,
      ),
    [duoThreadBars, useTouchBars, locale, primaryTimeZone],
  );
  const formatExpandedMessageDate = useCallback(
    (date: string) => {
      const parts = formatExpandedThreadMessageDate(
        date,
        new Date(),
        locale,
        primaryTimeZone,
      );
      return parts
        ? t("mail.thread.expandedTimestamp", parts)
        : formatMessageDate(date);
    },
    [formatMessageDate, locale, primaryTimeZone, t],
  );
  const isDraftThread = /^draft[0-9a-f]{16}$/.test(item?.threadId ?? "");
  const gmailActionsEligible =
    source === "gmail" &&
    Boolean(onSetTriage) &&
    Boolean(item) &&
    // A fresh row's per-message labels (and ids) can stay null for seconds
    // after open; the loaded conversation is authoritative once every message
    // carries labels.
    ((messages?.length
      ? messages.every((message) => Array.isArray(message.labelIds))
      : false) ||
      (item?.messageLabelIdsByMessage?.every(
        (labels, index) =>
          labels !== null ||
          Array.isArray(
            messages?.find(
              (message) => message.id === item.messageIdsByMessage?.[index],
            )?.labelIds,
          ),
      ) ??
        true)) &&
    !isDraftThread;
  const reminderPickerAvailable =
    Boolean(onSetTriage) &&
    Boolean(item) &&
    (gmailActionsEligible || (source === "gmail" && !isDraftThread));
  const canTriage =
    Boolean(onSetTriage) &&
    (gmailActionsEligible ||
      (source === "sample" && item?.labels.includes("SAMPLE_ONLY") === true));
  const handleToggleDone = (event: { detail: number }) => {
    if (event.detail > 1) return;
    void onSetTriage?.({
      isArchived: Boolean(item?.labels.includes("INBOX")),
    });
  };
  const displaySubject =
    titleOverride ??
    (source === "gmail"
      ? messages?.find((message) => message.firstInThread)?.subject?.trim() ||
        undefined
      : undefined) ??
    item?.subject;
  const displayLabel = labelOverride ?? item?.displayLabel;
  const samplePresentation =
    source === "sample"
      ? getSampleThreadPresentation(item?.threadId ?? null, item?.date)
      : undefined;
  const sampleSummary = samplePresentation?.summary;
  const sampleReadStatus = samplePresentation?.readStatus;
  const localReadStatusMessageIds =
    samplePresentation?.localReadStatusMessageIds ?? [];
  const summaryHintMarker = "__SUMMARY_SHORTCUT__";
  const summaryHint = displayLabel
    ? t("mail.thread.summarizeHint", { shortcut: summaryHintMarker })
    : "";
  const [summaryHintBefore, summaryHintAfter = ""] =
    summaryHint.split(summaryHintMarker);
  const expansionScope = item?.threadId
    ? `${item.threadId}:${showTrashedMessageMarkers ? "markers" : "plain"}`
    : null;
  const expansionThread = useRef<string | null>(null);
  const initialExpansion = useMemo(
    () =>
      initialExpandedMessageIds(
        messages ?? EMPTY_THREAD_MESSAGES,
        showTrashedMessageMarkers,
        duoThreadBars,
      ),
    [messages, showTrashedMessageMarkers, duoThreadBars],
  );
  const [savedExpandedMessages, setExpandedMessages] =
    useState(initialExpansion);
  const expandedMessages =
    expansionThread.current === expansionScope
      ? savedExpandedMessages
      : initialExpansion;
  const { visibleMessages, expedite } = useProgressiveMessages(
    messages ?? EMPTY_THREAD_MESSAGES,
    item?.threadId,
    expandedMessages,
  );
  const contentRegionRef = useRef<HTMLElement | null>(null);
  const threadPaneRef = useRef<HTMLElement | null>(null);
  const appliedScrollTopRef = useRef<number | null>(null);
  const userScrolledRef = useRef(false);
  useEffect(() => {
    userScrolledRef.current = false;
    appliedScrollTopRef.current = null;
  }, [item?.threadId]);
  const materialisedMessageCount = visibleMessages.length;
  const visibleMessageIds = new Set(
    visibleMessages.map((message) => message.id),
  );
  useEffect(() => {
    if (!item?.threadId) return;
    const region = contentRegionRef.current;
    if (!region || !materialisedMessageCount) return;
    const pin = () => {
      if (
        region.querySelector(
          '.mail-thread-reply-slot .mail-compose-root:not([data-passive-open="true"])',
        )
      )
        return;
      // The reader has started writing a reply: the composer follows its own growth from here and
      // owns the pane position.
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        region.contains(active) &&
        active.isContentEditable
      )
        userScrolledRef.current = true;
      if (userScrolledRef.current) return;
      const scrollTop = threadBottomScrollTop(region);
      if (region.scrollTop !== scrollTop) region.scrollTop = scrollTop;
      // Record what the browser actually allowed: a container too short to reach the target clamps
      // the write, and that clamp is our own position, not the reader scrolling away.
      appliedScrollTopRef.current = region.scrollTop;
      setMessagesScrolled(region.scrollTop > 0);
    };
    pin();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(pin);
    const stack = region.querySelector(".mail-message-stack");
    if (stack) observer.observe(stack);
    for (const row of region.querySelectorAll("[data-thread-message-focus]"))
      observer.observe(row.closest(THREAD_ROW_SELECTOR) ?? row);
    return () => observer.disconnect();
  }, [item?.threadId, messages, expandedMessages, materialisedMessageCount]);
  const reminderMessageId = reminderReturnedMessageId(messages ?? []);
  const previousMessages = new Map(
    (messages ?? EMPTY_THREAD_MESSAGES).map((message, index, all) => [
      message.id,
      all[index - 1],
    ]),
  );
  const [expandedHeaderDetails, setExpandedHeaderDetails] = useState<
    Set<string>
  >(() =>
    source === "gmail"
      ? new Set()
      : initialExpandedMessageIds(messages ?? [], showTrashedMessageMarkers),
  );
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [messagesScrolled, setMessagesScrolled] = useState(false);
  const [copyNotice, setCopyNotice] = useState<
    ThreadCopyResult | "subject" | "summary" | null
  >(null);
  const copyNoticeTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(copyNoticeTimer.current), []);
  const [statusHovered, setStatusHovered] = useState(false);
  const [reminderMenuOpen, setReminderMenuOpen] = useState(false);
  const [reminderQuery, setReminderQuery] = useState("");
  const [highlightedReminderIndex, setHighlightedReminderIndex] = useState(0);
  const knownMessageIds = useRef<Set<string>>(new Set());
  const messageToggleRefs = useRef(new Map<string, HTMLButtonElement>());
  // The message whose representative toggle (compact name button, or the
  // collapse control while recipient details are open) should receive focus
  // exactly once after a header-details transition.
  const headerDetailsFocusIntentRef = useRef<string | null>(null);
  // undefined until the reader interacts: the opening message carries the stripe.
  const [focusedStripeId, setFocusedStripeId] = useState<
    string | null | undefined
  >(undefined);
  useEffect(() => {
    setFocusedStripeId(undefined);
  }, [item?.threadId]);
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".mail-thread-pane"))
        return;
      setFocusedStripeId((current) => (current === undefined ? null : current));
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, []);
  const openingMessageId = messages?.length
    ? initialSelectedMessage(messages, showTrashedMessageMarkers)?.id
    : undefined;
  const inviteFor = useCalendarInvites(messages ?? [], {
    accountEmail,
    threadId: item?.threadId,
    enabled: source === "gmail",
  });
  const rsvpInvite =
    source === "gmail" &&
    !hideMessageActions &&
    item &&
    !isSpamView &&
    !isForwardedSubject(item.subject)
      ? rsvpableInvite(messages ?? [], inviteFor, accountEmail)
      : null;
  const focusedMessageRef = useRef<{
    threadId: string;
    messageId: string;
  } | null>(null);
  // Apply a pending focus intent once the transition has committed. The
  // representative element changes between the compact name button and the
  // collapse control, so this never refocuses on unrelated rerenders.
  useEffect(() => {
    const messageId = headerDetailsFocusIntentRef.current;
    if (!messageId) return;
    headerDetailsFocusIntentRef.current = null;
    messageToggleRefs.current.get(messageId)?.focus();
  }, [expandedHeaderDetails]);
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);
  const chooserReturnFocusRef = useRef<HTMLElement | null>(null);
  const openFocusedMessageLinks = useCallback(() => {
    if (!item || !messages?.length) return;
    const focused = focusedMessageRef.current;
    const messageId =
      focused?.threadId === item.threadId
        ? focused.messageId
        : openingMessageId;
    if (messageId && messages.some((message) => message.id === messageId)) {
      const active = document.activeElement;
      chooserReturnFocusRef.current =
        active instanceof HTMLElement &&
        active.isConnected &&
        active.dataset.threadMessageFocus === messageId
          ? active
          : (messageToggleRefs.current.get(messageId) ?? null);
      setOpenMessageId(messageId);
    }
  }, [item, messages, openingMessageId]);
  useEffect(() => {
    chooserReturnFocusRef.current = null;
    setOpenMessageId(null);
  }, [item?.threadId]);
  useEffect(() => {
    const onOpen = () => openFocusedMessageLinks();
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        keyboardShortcutsBlocked ||
        isMailEditableTarget(event.target) ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        !item ||
        !messages?.length
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "o") {
        if (openMessageId) return;
        event.preventDefault();
        openFocusedMessageLinks();
        return;
      }
      if (key === "p") {
        event.preventDefault();
        void printThread(() => undefined);
      }
    };
    window.addEventListener("mail:open-focused-message", onOpen);
    const unregister = registerKeyHandler(onKeyDown);
    return () => {
      window.removeEventListener("mail:open-focused-message", onOpen);
      unregister();
    };
  }, [
    item,
    messages,
    keyboardShortcutsBlocked,
    openMessageId,
    openFocusedMessageLinks,
  ]);
  const reminderInputRef = useRef<HTMLInputElement>(null);
  const reminderOptions = getThreadReminderOptions(locale, new Date(), {
    tomorrow: t("mail.compose.remindTomorrow"),
    nextWeek: t("mail.thread.remindNextWeek").toLocaleLowerCase(locale),
    thisWeekend: t("mail.compose.remindThisWeekend"),
    nextWeekend: t("mail.compose.remindNextWeekend"),
    someday: t("mail.compose.remindSomeday"),
    somedayDate: t("mail.compose.remindSomedayDate"),
    never: t("mail.compose.remindNever"),
  });

  const openReminderPicker = () => {
    setReminderQuery("");
    setHighlightedReminderIndex(0);
    setReminderMenuOpen(true);
  };

  const closeReminderPicker = () => {
    setReminderQuery("");
    setHighlightedReminderIndex(0);
    setReminderMenuOpen(false);
  };

  const setReminderTriage: NonNullable<typeof onSetTriage> = (patch) => {
    if (
      gmailActionsEligible ||
      source !== "gmail" ||
      (patch.reminderAt !== undefined && reminderPickerAvailable)
    ) {
      return onSetTriage?.(patch);
    }
  };

  const activateReminderOption = async (index: number) => {
    const option = reminderOptions[index];
    if (!option) return;
    if (!option.reminderAt) {
      setReminderQuery(option.label);
      reminderInputRef.current?.focus();
      return;
    }

    try {
      await setReminderTriage({ reminderAt: option.reminderAt });
      closeReminderPicker();
    } catch {}
  };

  useEffect(() => {
    // The display context is part of the expansion scope: switching between a
    // view that marks Trash and one that does not re-derives open messages once
    // for the thread instead of carrying the other view's policy over.
    if (expansionThread.current !== expansionScope) {
      expansionThread.current = null;
      knownMessageIds.current = new Set();
    }
    if (!expansionScope || !messages?.length) return;
    if (!expansionThread.current) {
      expansionThread.current = expansionScope;
      knownMessageIds.current = new Set(messages.map((message) => message.id));
      setExpandedMessages(initialExpansion);
      setExpandedHeaderDetails(
        source === "gmail"
          ? new Set()
          : initialExpandedMessageIds(messages, showTrashedMessageMarkers),
      );
      return;
    }
    // Same thread: reveal a newly appended own reply without reopening
    // messages the reader already collapsed.
    // Only a message after the previously known tail counts as appended; a
    // prepended older message or a reappearing id never auto-expands.
    const knownIds = knownMessageIds.current;
    let lastKnownIndex = -1;
    for (let index = 0; index < messages.length; index++) {
      const message = messages[index];
      if (message && knownIds.has(message.id)) lastKnownIndex = index;
    }
    const appended =
      lastKnownIndex >= 0
        ? messages
            .slice(lastKnownIndex + 1)
            .filter(
              (message) =>
                !knownIds.has(message.id) &&
                isAccountMailIdentity(
                  ownAliases,
                  accountEmail ?? "",
                  message.fromEmail,
                ),
            )
        : [];
    // Keep seen ids so a message that temporarily disappears and reappears is
    // never treated as newly appended.
    for (const message of messages) knownMessageIds.current.add(message.id);
    if (!appended.length) return;
    setExpandedMessages((previous) => {
      const next = new Set(previous);
      for (const message of appended) next.add(message.id);
      return next;
    });
    const newest = appended[appended.length - 1];
    if (newest) {
      setFocusedStripeId(newest.id);
      onMessageFocus?.(newest.id);
    }
  }, [
    accountEmail,
    expansionScope,
    initialExpansion,
    messages,
    onMessageFocus,
    ownAliases,
    showTrashedMessageMarkers,
    source,
  ]);

  useEffect(() => {
    setSummaryExpanded(false);
  }, [item?.threadId]);

  useEffect(() => {
    if (!item || source !== "sample" || !sampleSummary) return;

    const handler = (event: KeyboardEvent) => {
      if (
        keyboardShortcutsBlocked ||
        isMailEditableTarget(event.target) ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "i"
      ) {
        return;
      }

      event.preventDefault();
      setSummaryExpanded(true);
    };

    return registerKeyHandler(handler);
  }, [item, keyboardShortcutsBlocked, sampleSummary, source]);

  useEffect(() => {
    if (!item || !messages?.length) return;

    const handler = (event: KeyboardEvent) => {
      if (
        keyboardShortcutsBlocked ||
        reminderMenuOpen ||
        isMailEditableTarget(event.target) ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        !event.shiftKey ||
        event.key.toLowerCase() !== "h"
      )
        return;

      const focusTarget =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-thread-message-focus]")
          : undefined;
      const targetMessage = focusTarget?.dataset.threadMessageFocus;
      // Shift+H acts from inside the conversation pane or with nothing
      // focused (body); a key from another element outside the pane is not
      // ours. Dropping the body case breaks Shift+H right after opening.
      const target = event.target;
      const insidePane =
        target === document.body ||
        target === document.documentElement ||
        !(target instanceof Node) ||
        !!threadPaneRef.current?.contains(target);
      const focusedByRef = insidePane ? focusedMessageRef.current : null;
      const focusedMessage = resolveHeaderToggleMessageId({
        focusedByTarget:
          targetMessage &&
          messageToggleRefs.current.get(targetMessage) === focusTarget
            ? targetMessage
            : undefined,
        focusedByRef:
          focusedByRef?.threadId === item.threadId
            ? focusedByRef.messageId
            : undefined,
        initial: insidePane
          ? initialSelectedMessage(messages, showTrashedMessageMarkers)?.id
          : undefined,
        messageIds: messages.map((message) => message.id),
      });
      if (!focusedMessage) return;

      event.preventDefault();
      if (source === "gmail")
        headerDetailsFocusIntentRef.current = focusedMessage;
      setExpandedHeaderDetails((previous) => {
        const next = new Set(previous);
        if (next.has(focusedMessage)) next.delete(focusedMessage);
        else next.add(focusedMessage);
        return next;
      });
    };

    // The command palette's Expand/Collapse Header names the message it means.
    const onCommand = (event: Event) => {
      const messageId = (event as CustomEvent<string>).detail;
      if (
        typeof messageId !== "string" ||
        !messages.some((message) => message.id === messageId)
      )
        return;
      if (source === "gmail") headerDetailsFocusIntentRef.current = messageId;
      setExpandedHeaderDetails((previous) => {
        const next = new Set(previous);
        if (next.has(messageId)) next.delete(messageId);
        else next.add(messageId);
        return next;
      });
    };

    const unregister = registerKeyHandler(handler);
    window.addEventListener(MESSAGE_HEADER_TOGGLE_EVENT, onCommand);
    return () => {
      unregister();
      window.removeEventListener(MESSAGE_HEADER_TOGGLE_EVENT, onCommand);
    };
  }, [
    item,
    keyboardShortcutsBlocked,
    messages,
    reminderMenuOpen,
    showTrashedMessageMarkers,
    source,
  ]);

  useEffect(() => {
    if (
      !item ||
      !onSetTriage ||
      (source !== "sample" && !reminderPickerAvailable)
    )
      return;

    const handler = (event: KeyboardEvent) => {
      if (
        !shouldOpenThreadReminderPicker(event, {
          editable: isMailEditableTarget(event.target),
          overlayOpen: Boolean(keyboardShortcutsBlocked || reminderMenuOpen),
          targetAvailable: true,
        })
      ) {
        return;
      }

      event.preventDefault();
      setReminderQuery("");
      setHighlightedReminderIndex(0);
      setReminderMenuOpen(true);
    };

    return registerKeyHandler(handler, { skipWhenOverlayOpen: true });
  }, [
    item,
    keyboardShortcutsBlocked,
    onSetTriage,
    reminderMenuOpen,
    source,
    reminderPickerAvailable,
  ]);

  useEffect(() => {
    setReminderMenuOpen(false);
    setReminderQuery("");
    setHighlightedReminderIndex(0);
  }, [item?.threadId]);

  // A reply-all only differs from a reply when someone besides the sender and
  // the reader is on the message.
  const canReplyAll = useCallback(
    (message: InboxThreadMessage) =>
      replyAllRecipients(message, accountEmail ?? "", ownAliases).cc.length > 0,
    [accountEmail, ownAliases],
  );

  const setMessageExpanded = useCallback(
    (messageId: string, expanded: boolean) => {
      if (!expanded && source === "gmail")
        headerDetailsFocusIntentRef.current = messageId;
      setExpandedMessages((previous) => {
        const next = new Set(previous);
        if (expanded) next.add(messageId);
        else next.delete(messageId);
        return next;
      });
      setExpandedHeaderDetails((previous) => {
        const next = new Set(previous);
        if (!expanded) next.delete(messageId);
        else if (source !== "gmail") next.add(messageId);
        return next;
      });
    },
    [source],
  );

  // Connected Gmail headers reuse one body-toggle policy for the sender row and
  // the blank group background so neither path drifts from the other.
  const toggleMessageBody = useCallback(
    (message: InboxThreadMessage, expanded: boolean) => {
      const change = toggleMessageExpansion({
        expanded,
        canCollapse: canCollapseThreadMessage(
          messages ?? [],
          message.id,
          showTrashedMessageMarkers,
        ),
        trashed:
          showTrashedMessageMarkers &&
          Boolean(message.labelIds?.includes("TRASH")),
      });
      if (change.expanded !== expanded)
        setMessageExpanded(message.id, change.expanded);
    },
    [messages, setMessageExpanded, showTrashedMessageMarkers],
  );

  const toggleHeaderDetails = useCallback(
    (messageId: string) => {
      if (source === "gmail") headerDetailsFocusIntentRef.current = messageId;
      setExpandedHeaderDetails((previous) => {
        const next = new Set(previous);
        if (next.has(messageId)) next.delete(messageId);
        else next.add(messageId);
        return next;
      });
    },
    [source],
  );

  useThreadMessageKeys({
    threadId: item?.threadId,
    messages,
    blocked: keyboardShortcutsBlocked || openMessageId !== null,
    expandedMessages,
    setExpandedMessages,
    setMessageExpanded,
    toggleRefs: messageToggleRefs,
    focusedRef: focusedMessageRef,
    expedite,
    onBack,
    subject: displaySubject ?? "",
    showTrashedMessageMarkers,
    backtickEscape,
    onCopy: (result) => {
      window.clearTimeout(copyNoticeTimer.current);
      setCopyNotice(result);
      copyNoticeTimer.current = window.setTimeout(
        () => setCopyNotice(null),
        4_000,
      );
    },
  });

  const stableOnReply = useStableHandler(onReply);
  const stableOnMessageFocus = useStableHandler(onMessageFocus);
  const stableOnForward = useStableHandler(onForward);
  const stableOnUnsubscribeBulk = useStableHandler(onUnsubscribeBulk);
  const stableOnNotice = useStableHandler(onNotice);
  const stableOpenAttachment = useStableHandler(openAttachment);
  const stableDownloadAllAttachments = useStableHandler(downloadAllAttachments);

  const [highlightedQuestion, setHighlightedQuestion] =
    useState<QuestionSourceHighlight | null>(null);
  const [lastInsertedAnswer, setLastInsertedAnswer] = useState<{
    questionId: string;
    previousBody: string;
    previousHtml?: string | undefined;
    insertedText: string;
    separator: string;
    insertedBody: string;
  } | null>(null);
  const insertedAnswerRangeRef = useRef<{
    body: string;
    start: number;
    end: number;
  } | null>(null);
  useEffect(() => {
    const tracked = insertedAnswerRangeRef.current;
    if (!tracked || tracked.body === replyDraftBody) return;
    insertedAnswerRangeRef.current = {
      body: replyDraftBody,
      ...mapInsertedAnswerRange(
        tracked.body,
        replyDraftBody,
        tracked.start,
        tracked.end,
      ),
    };
  }, [replyDraftBody]);
  useEffect(() => {
    setHighlightedQuestion(null);
    setLastInsertedAnswer(null);
    insertedAnswerRangeRef.current = null;
  }, [item?.threadId, hasReplyComposer, unansweredQuestionsEnabled]);

  const ownEmailAddresses = useMemo(() => {
    const addresses = new Set<string>();
    if (accountEmail?.trim()) addresses.add(accountEmail.trim().toLowerCase());
    if (ownAliases) {
      for (const alias of ownAliases) {
        if (alias.email.trim()) addresses.add(alias.email.trim().toLowerCase());
      }
    }
    addresses.add("sample@agent-native.local");
    return Array.from(addresses);
  }, [accountEmail, ownAliases]);

  const incomingQuestions = useMemo(
    () =>
      unansweredQuestionsEnabled && hasReplyComposer && messages?.length
        ? extractIncomingQuestions(messages, ownEmailAddresses)
        : [],
    [unansweredQuestionsEnabled, hasReplyComposer, messages, ownEmailAddresses],
  );
  const questionChecklist = useMemo(
    () => evaluateUnansweredQuestions(incomingQuestions, replyDraftBody),
    [incomingQuestions, replyDraftBody],
  );

  useEffect(() => {
    if (!highlightedQuestion) return;
    const frame = requestAnimationFrame(() => {
      const mark = threadPaneRef.current?.querySelector<HTMLElement>(
        '[data-question-source-active="true"]',
      );
      mark?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightedQuestion, expandedMessages]);

  const handleSelectQuestion = useCallback(
    (question: QuestionCheckItem) => {
      expedite();
      expansionThread.current = expansionScope;
      setExpandedMessages((current) => {
        const base =
          expansionThread.current === expansionScope
            ? current
            : initialExpansion;
        if (base.has(question.messageId)) return base;
        const next = new Set(base);
        next.add(question.messageId);
        return next;
      });
      setHighlightedQuestion({
        questionId: question.id,
        messageId: question.messageId,
        startOffset: question.startOffset,
        endOffset: question.endOffset,
        questionText: question.questionText,
      });
    },
    [expedite, expansionScope, initialExpansion],
  );

  const handleInsertQuestionAnswer = useCallback(
    (question: QuestionCheckItem) => {
      const editor = threadPaneRef.current?.querySelector(
        ".mail-thread-reply-slot #mail-compose-body",
      );
      if (!editor) return;
      const previousBody = replyDraftBody;
      const separator = previousBody.trim() ? "\n\n" : "";
      const nextBody = previousBody.trim()
        ? `${previousBody.trimEnd()}${separator}${question.proposedAnswer}`
        : question.proposedAnswer;
      setLastInsertedAnswer({
        questionId: question.id,
        previousBody,
        ...(replyDraftHtml !== undefined
          ? { previousHtml: replyDraftHtml }
          : {}),
        insertedText: question.proposedAnswer,
        separator,
        insertedBody: nextBody,
      });
      insertedAnswerRangeRef.current = {
        body: nextBody,
        start: nextBody.length - question.proposedAnswer.length,
        end: nextBody.length,
      };
      editor.dispatchEvent(
        new CustomEvent("mail-set-reply-body", {
          detail: { body: nextBody },
        }),
      );
    },
    [replyDraftBody, replyDraftHtml],
  );

  const handleUndoQuestionAnswer = useCallback(() => {
    if (!lastInsertedAnswer) return;
    const editor = threadPaneRef.current?.querySelector(
      ".mail-thread-reply-slot #mail-compose-body",
    );
    if (!editor) return;
    const snapshot = lastInsertedAnswer;
    const tracked = insertedAnswerRangeRef.current;
    setLastInsertedAnswer(null);
    insertedAnswerRangeRef.current = null;
    const detail =
      replyDraftBody === snapshot.insertedBody
        ? {
            body: snapshot.previousBody,
            ...(snapshot.previousHtml !== undefined
              ? { bodyHtml: snapshot.previousHtml }
              : {}),
          }
        : {
            body:
              tracked && tracked.body === replyDraftBody
                ? removeBodySlice(replyDraftBody, tracked.start, tracked.end)
                : removeInsertedStub(
                    replyDraftBody,
                    snapshot.previousBody,
                    snapshot.insertedText,
                    snapshot.separator,
                  ),
          };
    editor.dispatchEvent(new CustomEvent("mail-set-reply-body", { detail }));
  }, [lastInsertedAnswer, replyDraftBody]);

  if (!item) {
    return (
      <article className="mail-thread-pane">
        <header className="mail-thread-header">
          <div className="mail-thread-header-inner">
            {hideMissingItemBackButton ? null : (
              <Button
                variant="ghost"
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 text-[12px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <IconArrowLeft aria-hidden="true" className="size-4" />
                {t("mail.thread.backToInbox")}
              </Button>
            )}
          </div>
        </header>
        <div className="flex flex-1 items-center justify-center px-6 text-[12px] text-muted-foreground">
          {messagesLoading ? (
            <div
              role="progressbar"
              aria-label={t("mail.status.loadingConversations")}
            >
              <MailCircularLoader size="small" />
            </div>
          ) : messagesError ? (
            <div className="flex flex-col items-start gap-2">
              <p role="alert">{t("mail.thread.loadError")}</p>
              {onRetryMessages ? (
                <Button variant="ghost" type="button" onClick={onRetryMessages}>
                  {t("mail.thread.tryAgain")}
                </Button>
              ) : null}
            </div>
          ) : (
            t("mail.thread.notInCurrentSplit")
          )}
        </div>
      </article>
    );
  }

  const renderReminderRegion = (triggerClassName: string) => (
    <MailThreadReminderRegion
      locale={locale}
      reminderMenuOpen={reminderMenuOpen}
      openReminderPicker={openReminderPicker}
      closeReminderPicker={closeReminderPicker}
      t={t}
      item={item}
      onSetTriage={onSetTriage ? setReminderTriage : undefined}
      reminderInputRef={reminderInputRef}
      reminderOptions={reminderOptions}
      highlightedReminderIndex={highlightedReminderIndex}
      setReminderQuery={setReminderQuery}
      setHighlightedReminderIndex={setHighlightedReminderIndex}
      activateReminderOption={activateReminderOption}
      reminderQuery={reminderQuery}
      triggerClassName={triggerClassName}
    />
  );

  const phoneLastMessage = messages?.at(-1);
  const phoneContactMessage =
    [...(messages ?? [])]
      .reverse()
      .find(
        (message) =>
          !isAccountMailIdentity(
            ownAliases,
            accountEmail ?? "",
            message.fromEmail,
          ),
      ) ?? messages?.[0];
  const phoneCanReplyAll =
    phoneContactMessage !== undefined && canReplyAll(phoneContactMessage);
  const phoneReplyModes: PhoneReplyMode[] =
    phoneCanReplyAll || duoThreadBars
      ? ["reply", "replyAll", "forward"]
      : ["reply", "forward"];
  const phoneMode: PhoneReplyMode =
    phoneReplyMode && phoneReplyModes.includes(phoneReplyMode)
      ? phoneReplyMode
      : phoneCanReplyAll || duoThreadBars
        ? "replyAll"
        : "reply";
  const phoneCanForward = phoneLastMessage
    ? Boolean(onForward)
    : Boolean(onForwardConversation) && !forwardConversationPending;
  const phoneContactName = phoneContactMessage
    ? senderName(phoneContactMessage.from, phoneContactMessage.fromEmail, false)
    : senderName(item.from, item.fromEmail, false);
  const openPhoneReply = (mode: PhoneReplyMode) => {
    if (mode === "forward") {
      if (phoneLastMessage) onForward?.(phoneLastMessage);
      else onForwardConversation?.();
      return;
    }
    onReply?.(
      phoneContactMessage?.id,
      mode === "replyAll" ? { all: true } : undefined,
    );
  };

  const threadComments = (
    <>
      {comments.length > 0 ? (
        <ul
          className="mail-thread-comment-list"
          aria-label={t("mail.thread.commentLabel")}
        >
          {comments.map((comment) => (
            <li key={comment.id} className="mail-thread-comment-item">
              <span data-user-content="" className="mail-thread-comment-author">
                {comment.isPublic
                  ? t("mail.workspace.sharing.commentGuest")
                  : comment.authorEmail}
              </span>
              <p data-user-content="" className="mail-thread-comment-body">
                {comment.body}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      <ThreadCommentInput
        visible={useTouchBars || source !== "gmail" || sharingLab}
        threadId={item.threadId}
        initialCommentDrafts={commentDrafts.current}
        onCommentDraftChange={updateCommentDraft}
        onCommentSubmit={onCommentSubmit}
      />
    </>
  );
  const lastReplyMessageId = messages?.at(-1)?.id;
  const qaFieldGuide =
    source === "gmail" && item.threadId === "qa-capture-field-guide";
  const replySuggestions = qaFieldGuide
    ? QA_FIELD_GUIDE_REPLY_SUGGESTIONS
    : SAMPLE_REPLY_SUGGESTIONS;
  const replySuggestionChips =
    !lastReplyMessageId ||
    (useTouchBars && !duoThreadBars) ||
    (source !== "sample" && !qaFieldGuide) ? null : (
      <div
        role="group"
        aria-label={t("mail.thread.suggestedReplies")}
        className="mail-thread-reply-chips"
        data-thread-reply-chips=""
      >
        {replySuggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="mail-thread-reply-chip"
            disabled={!onReply && !replyComposer}
            onClick={() => {
              if (!replyComposer) {
                stableOnReply?.(lastReplyMessageId, { all: true });
                return;
              }
              threadPaneRef.current
                ?.querySelector(".mail-thread-reply-slot #mail-compose-body")
                ?.dispatchEvent(
                  new CustomEvent("mail-append-reply-suggestion", {
                    detail: suggestion,
                  }),
                );
            }}
          >
            <IconArrowBackUpDouble aria-hidden="true" strokeWidth={1.5} />
            <span data-user-content="">{suggestion}</span>
          </button>
        ))}
      </div>
    );

  const unansweredQuestionsChecklist =
    unansweredQuestionsEnabled &&
    hasReplyComposer &&
    questionChecklist.length > 0 ? (
      <UnansweredQuestionsChecklist
        items={questionChecklist}
        activeQuestionId={highlightedQuestion?.questionId ?? null}
        canUndoInsert={lastInsertedAnswer !== null}
        onSelectQuestion={handleSelectQuestion}
        onInsertAnswer={handleInsertQuestionAnswer}
        onUndoInsert={handleUndoQuestionAnswer}
      />
    ) : null;

  const replySlot = replyComposer ? (
    <ThreadReplySlot
      suggestions={duoThreadBars ? undefined : replySuggestionChips}
      checklist={unansweredQuestionsChecklist}
    >
      {replyComposer}
    </ThreadReplySlot>
  ) : null;
  const quickReply = replyComposer ? null : (
    <PhoneQuickReply
      mode={phoneMode}
      modes={phoneReplyModes}
      labels={{
        reply: t("mail.thread.reply"),
        replyAll: t("mail.thread.replyAll"),
        forward: t("mail.thread.forward"),
      }}
      disabled={phoneMode === "forward" ? !phoneCanForward : !onReply}
      tablet={duoThreadBars}
      modeOptionsLabel={t("mail.thread.replyModeOptions", {
        mode: t(
          phoneMode === "replyAll"
            ? "mail.thread.replyAll"
            : phoneMode === "forward"
              ? "mail.thread.forward"
              : "mail.thread.reply",
        ),
      })}
      onOpen={() => openPhoneReply(phoneMode)}
      onSelectMode={(mode) => {
        setPhoneReplyMode(mode);
        openPhoneReply(mode);
      }}
    />
  );

  return (
    <article
      ref={threadPaneRef}
      aria-labelledby="mail-thread-subject"
      tabIndex={-1}
      data-thread-source={source}
      data-phone-bars={useTouchBars ? "" : undefined}
      className={`mail-thread-pane ${showStatusMarks ? "mail-thread-pane--sample-status" : ""}`}
      data-account-read-status-enabled={
        sampleReadStatus?.accountEnabled ? "true" : undefined
      }
    >
      {actionHint?.threadId === item.threadId && (
        <MailInboxSelectionHint
          t={t}
          request={{
            kind: "action",
            id: actionHint.id,
            shortcut: messageActions[actionHint.mode].key,
            text: t(`mail.inbox.${messageActions[actionHint.mode].label}Hint`, {
              key: "__KEY__",
            }),
          }}
          onDismiss={(id) =>
            setActionHint((current) => (current?.id === id ? null : current))
          }
        />
      )}
      <header
        className={`mail-thread-header${messagesScrolled ? " is-scrolled" : ""}`}
      >
        {useTouchBars ? (
          <PhoneConversationTopBar
            tablet={duoThreadBars}
            backLabel={t("mail.thread.backToInbox")}
            askAiLabel={t("mail.askAi.title")}
            contactName={phoneContactName}
            contactAddress={
              duoThreadBars
                ? phoneContactMessage?.fromEmail || item.fromEmail
                : undefined
            }
            onBack={onBack}
          />
        ) : null}
        <div className="mail-thread-header-inner">
          <div className="mail-thread-title-region">
            <div className="mail-thread-subject-line">
              <TooltipProvider delayDuration={0}>
                <Tooltip
                  open={statusHovered && (item.isUnread || item.isStarred)}
                >
                  <TooltipTrigger asChild>
                    <span
                      className="mail-thread-status"
                      onMouseOver={() => setStatusHovered(true)}
                      onMouseOut={() => setStatusHovered(false)}
                    >
                      {item.isUnread && (
                        <span className="mail-thread-status-unread" />
                      )}
                      {item.isStarred && (
                        <span
                          className={`mail-thread-status-starred ${item.isUnread ? "is-unread" : ""}`}
                        >
                          <IconStarFilled aria-hidden="true" size={15} />
                        </span>
                      )}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {item.isUnread && item.isStarred
                      ? "Conversation is Starred and Unread"
                      : item.isUnread
                        ? "Conversation is Unread"
                        : "Conversation is Starred"}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <ThreadSubject
                subject={displaySubject ?? ""}
                copyable={!item.labels.includes("DRAFT")}
                onCopyResult={(copied) => {
                  window.clearTimeout(copyNoticeTimer.current);
                  setCopyNotice(copied ? "subject" : "failed");
                  copyNoticeTimer.current = window.setTimeout(
                    () => setCopyNotice(null),
                    4_000,
                  );
                }}
              >
                <h1
                  data-user-content=""
                  id="mail-thread-subject"
                  className={`mail-thread-subject${(displaySubject?.length ?? 0) > 96 ? " is-long" : ""}${(displaySubject?.length ?? 0) > 140 ? " is-very-long" : ""}`}
                >
                  {(hasVisibleSubject(displaySubject) ? displaySubject : "") ||
                    (source === "gmail" ? "-" : t("mail.thread.noSubject"))}
                </h1>
              </ThreadSubject>
              {sharingLab &&
              source === "gmail" &&
              accountEmail &&
              !item.labels.includes("DRAFT") ? (
                <ThreadShareButton
                  accountEmail={accountEmail}
                  threadId={item.threadId}
                />
              ) : null}
              {source === "sample" && displayLabel ? (
                <span className="mail-thread-label-chip">{displayLabel}</span>
              ) : null}
              {source === "gmail"
                ? labelChipsForThread(item.labels, labelCatalog).map((chip) => (
                    <button
                      type="button"
                      key={chip.id}
                      className="mail-thread-label-chip is-auto"
                      data-auto-label={chip.text.trim().toLowerCase()}
                      onClick={() => onOpenLabel?.(chip.id)}
                      style={{
                        ["--mail-chip-color" as string]: chip.background,
                        backgroundColor: `var(--mail-auto-label-bg, ${chip.background})`,
                        color: `var(--mail-auto-label-fg, ${chip.foreground ?? LABEL_CHIP_FOREGROUND})`,
                      }}
                    >
                      {chip.text}
                    </button>
                  ))
                : null}
              {isHouse && modRecord ? (
                <ModSlot
                  key={modRecord}
                  slot="mail.message.toolbar"
                  record={modRecord}
                />
              ) : null}
            </div>
            {!messagesLoading && !messagesError && messages?.length
              ? (() => {
                  const latestHeaderUnsubscribe = [...messages]
                    .reverse()
                    .find((candidate) => {
                      if (candidate.listUnsubscribe) return true;
                      if (expandedMessages.has(candidate.id)) return false;
                      const ownDomain = accountEmail?.split("@")[1]?.trim();
                      const link = candidate.untrustedBodyHtml
                        ? findUnsubscribeLink(candidate.untrustedBodyHtml, {
                            ownDomains: ownDomain ? [ownDomain] : [],
                            ownOrigins:
                              typeof window === "undefined"
                                ? []
                                : [window.location.origin],
                          })
                        : null;
                      return Boolean(link && isAllowedUnsubscribeUrl(link.url));
                    });
                  if (!latestHeaderUnsubscribe) return null;
                  const fromHeader = Boolean(
                    latestHeaderUnsubscribe.listUnsubscribe,
                  );
                  return (
                    <ConfirmedThreadUnsubscribeAction
                      html={latestHeaderUnsubscribe.untrustedBodyHtml}
                      listUnsubscribe={latestHeaderUnsubscribe.listUnsubscribe}
                      listUnsubscribePost={
                        latestHeaderUnsubscribe.listUnsubscribePost
                      }
                      listId={latestHeaderUnsubscribe.listId}
                      accountEmail={accountEmail}
                      sender={
                        latestHeaderUnsubscribe.fromEmail ||
                        latestHeaderUnsubscribe.from
                      }
                      onBulk={onUnsubscribeBulk}
                      renderTrigger={fromHeader}
                      triggerClassName="mail-thread-header-unsubscribe"
                      contextKey={JSON.stringify([
                        summaryScope?.key ?? null,
                        accountEmail ?? null,
                        item.threadId,
                        "header",
                      ])}
                    />
                  );
                })()
              : null}
            {summaryLab &&
            source === "gmail" &&
            summaryScope &&
            accountEmail &&
            !messagesLoading &&
            !messagesError &&
            (messages?.length ?? 0) > 0 ? (
              <LazyChunkErrorBoundary fallback={<LazyChunkRetryFallback />}>
                <Suspense fallback={null}>
                  <MailThreadSummary
                    key={JSON.stringify([summaryScope.key, item.threadId])}
                    messages={rawMessages}
                    identity={{
                      key: summaryScope.key,
                      connectionId: summaryScope.connectionId,
                      accountEmail,
                      threadId: item.threadId,
                    }}
                    keyboardBlocked={
                      keyboardShortcutsBlocked ||
                      reminderMenuOpen ||
                      openMessageId !== null ||
                      attachmentPreview !== null
                    }
                    escapeBlocked={
                      (summaryEscapeShortcutsBlocked ??
                        keyboardShortcutsBlocked) ||
                      reminderMenuOpen ||
                      openMessageId !== null ||
                      attachmentPreview !== null
                    }
                    onCopyResult={(copied) => {
                      window.clearTimeout(copyNoticeTimer.current);
                      setCopyNotice(copied ? "summary" : "failed");
                      copyNoticeTimer.current = window.setTimeout(
                        () => setCopyNotice(null),
                        4_000,
                      );
                    }}
                  />
                </Suspense>
              </LazyChunkErrorBoundary>
            ) : null}
            {summaryLab &&
            source === "sample" &&
            displayLabel &&
            !useTouchBars ? (
              <div className="mail-thread-summary-hint">
                <span>{summaryHintBefore}</span>
                <kbd>i</kbd>
                <span>{summaryHintAfter}</span>
              </div>
            ) : null}
            {useTouchBars ? null : (
              <MailThreadToolbar
                label={t("mail.thread.conversationActions")}
                commandLabel={t("mail.thread.openCommand")}
                previousLabel={t("mail.thread.previousConversation")}
                nextLabel={t("mail.thread.nextConversation")}
                onOpenCommand={onOpenCommand}
                onMove={onMoveThread}
              >
                {source === "sample" && canTriage
                  ? (() => {
                      const unreadToggle = resolveUnreadToggle(item, true);
                      return (
                        <>
                          <ThreadActionKeycapTooltip
                            label={
                              unreadToggle.isUnread
                                ? t("mail.thread.markAsUnread")
                                : t("mail.thread.markAsRead")
                            }
                            keycaps={["U"]}
                          >
                            <Button
                              variant="ghost"
                              type="button"
                              aria-label={
                                unreadToggle.isUnread
                                  ? t("mail.thread.markAsUnread")
                                  : t("mail.thread.markAsRead")
                              }
                              onClick={() =>
                                onSetTriage?.({
                                  isUnread: unreadToggle.isUnread,
                                })
                              }
                              className={iconButtonClass}
                            >
                              <IconMail aria-hidden="true" className="size-4" />
                            </Button>
                          </ThreadActionKeycapTooltip>
                          <ThreadActionKeycapTooltip
                            label={
                              item.isStarred
                                ? t("mail.thread.removeStar")
                                : t("mail.thread.addStar")
                            }
                            keycaps={["S"]}
                          >
                            <Button
                              variant="ghost"
                              type="button"
                              aria-label={
                                item.isStarred
                                  ? t("mail.thread.removeStar")
                                  : t("mail.thread.addStar")
                              }
                              onClick={() =>
                                onSetTriage?.({ isStarred: !item.isStarred })
                              }
                              className={iconButtonClass}
                            >
                              <IconStar
                                aria-hidden="true"
                                className={`size-4 ${item.isStarred ? "fill-current text-primary" : ""}`}
                              />
                            </Button>
                          </ThreadActionKeycapTooltip>
                        </>
                      );
                    })()
                  : null}
                {canTriage && !isSpamView ? (
                  <ThreadActionKeycapTooltip
                    label={t(
                      item.labels.includes("INBOX")
                        ? "mail.thread.markDoneAction"
                        : "mail.thread.markNotDoneAction",
                    )}
                    keycaps={
                      item.labels.includes("INBOX") ? ["E"] : ["shift", "E"]
                    }
                  >
                    <Button
                      variant="ghost"
                      type="button"
                      aria-label={t(
                        item.labels.includes("INBOX")
                          ? "mail.thread.markDoneAction"
                          : "mail.thread.markNotDoneAction",
                      )}
                      onClick={handleToggleDone}
                      className="mail-thread-toolbar-button"
                    >
                      <IconCheck aria-hidden="true" strokeWidth={1.5} />
                    </Button>
                  </ThreadActionKeycapTooltip>
                ) : null}
                {canTriage || reminderPickerAvailable
                  ? renderReminderRegion("mail-thread-toolbar-button")
                  : null}
              </MailThreadToolbar>
            )}
          </div>
        </div>
        {qaFieldGuide &&
        (!useTouchBars || duoThreadBars) &&
        !messagesLoading &&
        !messagesError &&
        lastReplyMessageId ? (
          <p className="mail-thread-fixture-summary" data-user-content="">
            {QA_FIELD_GUIDE_SUMMARY}
          </p>
        ) : null}
      </header>
      <div className="mail-thread-scroll-gradient" aria-hidden="true" />

      {summaryExpanded && sampleSummary ? (
        <section
          aria-label={sampleSummary.oneLine}
          className="mail-thread-summary-details px-6 pb-3 text-xs"
          data-testid="mail-thread-summary-details"
        >
          <ul className="list-disc space-y-1 pl-5">
            {sampleSummary.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        ref={contentRegionRef}
        aria-label={t("mail.inbox.conversations")}
        onPointerMove={expedite}
        onScroll={(event) => {
          const { scrollTop } = event.currentTarget;
          if (scrollTop !== appliedScrollTopRef.current)
            userScrolledRef.current = true;
          setMessagesScrolled(scrollTop > 0);
        }}
        className={`mail-thread-content-region${messagesScrolled ? " is-scrolled" : ""}`}
        tabIndex={-1}
      >
        {messagesRefreshError &&
        !messagesLoading &&
        !messagesError &&
        messages?.length ? (
          <div
            role="alert"
            data-thread-refresh-error
            className="mx-auto mb-2 flex w-[calc(100%-72px)] flex-wrap items-center gap-x-2 gap-y-1 text-[12px]"
          >
            <p className="text-muted-foreground">
              {t("mail.inbox.refreshFailed")}
            </p>
            {onRetryMessages ? (
              <Button
                variant="ghost"
                type="button"
                onClick={onRetryMessages}
                className="h-auto rounded-sm px-2 py-1 text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {t("mail.thread.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {source && messagesLoading ? (
          (useTouchBars || showBodyLoading) && (
            <div className="mail-message-stack" aria-busy="true">
              {/* Not.mail-thread-message /.mail-message-body: message
 navigation, focus and readability code treat those as real
 messages. */}
              <div
                className="mail-thread-body-skeleton w-full rounded-[var(--message-radius)] bg-[hsl(var(--mail-message-card-background))] px-[27px] py-5"
                data-thread-body-skeleton=""
              >
                <div>
                  <div className="flex flex-col gap-3" aria-hidden="true">
                    {["100%", "92%", "96%", "64%", "100%", "88%", "40%"].map(
                      (width, index) => (
                        <Skeleton
                          key={index}
                          className="h-3.5"
                          style={{ width }}
                        />
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        ) : source && messagesError ? (
          <div className="mail-message-stack flex flex-col items-start gap-2 text-[12px] text-muted-foreground">
            <p>{t("mail.thread.loadError")}</p>
            <Button
              variant="ghost"
              type="button"
              onClick={onRetryMessages}
              className="rounded-sm px-2 py-1 text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.thread.tryAgain")}
            </Button>
          </div>
        ) : messages?.length ? (
          <TooltipProvider delayDuration={0}>
            <div className="mail-message-stack">
              {messages.map((message) => {
                if (!visibleMessageIds.has(message.id))
                  return (
                    <div
                      key={message.id}
                      aria-hidden="true"
                      data-thread-message-placeholder=""
                      className="mail-thread-message-placeholder"
                    />
                  );
                const expanded = expandedMessages.has(message.id);
                if (
                  showTrashedMessageMarkers &&
                  message.labelIds?.includes("TRASH") &&
                  !expanded
                ) {
                  return (
                    <div key={message.id} className="mail-thread-trash-marker">
                      <span>
                        {t("mail.thread.movedToTrash")}{" "}
                        <button
                          type="button"
                          data-thread-message-focus={message.id}
                          aria-expanded={false}
                          onClick={() => {
                            setMessageExpanded(message.id, true);
                            window.requestAnimationFrame(() => {
                              const toggle = messageToggleRefs.current.get(
                                message.id,
                              );
                              toggle?.focus();
                              toggle?.scrollIntoView({ block: "nearest" });
                            });
                          }}
                        >
                          {t("mail.thread.showTrashedMessage")}
                        </button>
                      </span>
                    </div>
                  );
                }
                const previousMessage = previousMessages.get(message.id);
                return (
                  <ThreadMessageCard
                    key={message.id}
                    onActionHint={showActionHint}
                    message={message}
                    messages={messages}
                    participantMessages={rawMessages ?? messages}
                    previousMessage={previousMessage}
                    expanded={expanded}
                    isSpamView={isSpamView}
                    showTrashedMessageMarkers={showTrashedMessageMarkers}
                    headerDetailsExpanded={expandedHeaderDetails.has(
                      message.id,
                    )}
                    inviteState={inviteFor(message.id)}
                    rsvpInvite={
                      rsvpInvite?.messageId === message.id
                        ? rsvpInvite
                        : undefined
                    }
                    isReminderReturned={message.id === reminderMessageId}
                    stripeFocused={
                      (focusedStripeId === undefined
                        ? openingMessageId
                        : focusedStripeId) === message.id
                    }
                    openingMessageId={openingMessageId}
                    attachmentPending={attachmentPending}
                    attachmentError={attachmentError}
                    localReadStatus={localReadStatusMessageIds.includes(
                      message.id,
                    )}
                    sampleReadStatus={sampleReadStatus}
                    t={t}
                    locale={locale}
                    source={source}
                    item={item}
                    accountEmail={accountEmail}
                    calendarLab={calendarLab}
                    showStatusMarks={showStatusMarks}
                    showSenderFullNames={showSenderFullNames || duoThreadBars}
                    readStatusesEnabled={readStatusesEnabled}
                    hideMessageActions={hideMessageActions}
                    messageMenu={duoThreadBars}
                    summaryScope={summaryScope}
                    ownAliases={ownAliases}
                    focusedMessageRef={focusedMessageRef}
                    messageToggleRefs={messageToggleRefs}
                    setFocusedStripeId={setFocusedStripeId}
                    onReply={stableOnReply}
                    onMessageFocus={stableOnMessageFocus}
                    onForward={stableOnForward}
                    onUnsubscribeBulk={stableOnUnsubscribeBulk}
                    onNotice={stableOnNotice}
                    toggleHeaderDetails={toggleHeaderDetails}
                    toggleMessageBody={toggleMessageBody}
                    openAttachment={stableOpenAttachment}
                    downloadAllAttachments={stableDownloadAllAttachments}
                    formatMessageDate={formatMessageDate}
                    formatExpandedMessageDate={formatExpandedMessageDate}
                    getCalendarMessageData={getCalendarMessageData}
                    canReplyAll={canReplyAll}
                    questionHighlightRange={
                      unansweredQuestionsEnabled &&
                      highlightedQuestion?.messageId === message.id
                        ? {
                            start: highlightedQuestion.startOffset,
                            end: highlightedQuestion.endOffset,
                          }
                        : undefined
                    }
                  />
                );
              })}
              {!replyComposer || duoThreadBars ? replySuggestionChips : null}
              {beforeReply}
              {replySlot}
            </div>
          </TooltipProvider>
        ) : source === "gmail" && messages?.length === 0 ? (
          <div className="mail-message-stack">{replySlot}</div>
        ) : (
          <div className="mail-message-stack">
            <section
              aria-label={t("mail.thread.sampleMessage")}
              className="mail-thread-message is-expanded"
              {...housePartProps(isHouse, "mail.message-card")}
            >
              <div className="mail-message-heading">
                <span data-user-content="" className="mail-message-toggle">
                  {item.from}
                </span>
                <time dateTime={item.date} className="mail-message-date">
                  {formatMessageDate(item.date)}
                </time>
              </div>
              <p className="mail-message-recipient">{item.fromEmail}</p>
              <div data-user-content="" className="mail-message-body">
                {item.snippet || t("mail.thread.noMessagePreview")}
              </div>
              <div className="mail-message-actions">
                <Button
                  variant="ghost"
                  type="button"
                  disabled={!onReply}
                  onClick={() => onReply?.()}
                >
                  {t("mail.thread.reply")}
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  disabled={
                    !onForwardConversation || forwardConversationPending
                  }
                  aria-busy={forwardConversationPending}
                  onClick={onForwardConversation}
                >
                  {t("mail.thread.forward")}
                </Button>
                {forwardConversationError ? (
                  <p role="alert">{t("mail.thread.loadError")}</p>
                ) : null}
              </div>
            </section>
            {beforeReply}
            {replySlot}
          </div>
        )}
        {isHouse && modRecord ? (
          <ModSlot
            key={modRecord}
            slot="mail.message.footer"
            record={modRecord}
          />
        ) : null}
      </section>

      {!useTouchBars ? threadComments : null}

      {copyNotice ? (
        <div role="status" className="mail-thread-copy-notice">
          {t(
            copyNotice === "summary"
              ? "mail.thread.summaryStatus.copied"
              : copyNotice === "failed"
                ? "mail.thread.copyFailed"
                : copyNotice === "subject"
                  ? "mail.thread.subjectCopied"
                  : copyNotice === "conversation"
                    ? "mail.thread.conversationCopied"
                    : (messages?.length ?? 0) > 1
                      ? "mail.thread.messageCopiedMore"
                      : "mail.thread.messageCopied",
          )}
        </div>
      ) : null}

      <MessageOpenChooser
        open={openMessageId !== null}
        onOpenChange={(open) => {
          if (!open) setOpenMessageId(null);
        }}
        message={
          messages?.find((message) => message.id === openMessageId) ?? null
        }
        canOpenAttachment={source === "gmail" && Boolean(accountEmail)}
        onAttachment={(messageId, attachment, preview) => {
          void openAttachment(messageId, attachment, preview);
        }}
        labels={{
          title: t("mail.workspace.paletteCandidateOpenLink"),
        }}
        getReturnFocus={() => {
          const target = chooserReturnFocusRef.current;
          chooserReturnFocusRef.current = null;
          return target && target.isConnected ? target : null;
        }}
      />
      {attachmentPreview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={attachmentPreview.name}
          className="mail-attachment-preview-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeAttachmentPreview();
          }}
        >
          <div className="mail-attachment-preview-header">
            <div className="mail-attachment-preview-header-left">
              {attachmentPreview.url ? (
                <a
                  ref={attachmentPreviewDownloadRef}
                  href={attachmentPreview.url}
                  download={resolvedAttachmentName(
                    attachmentPreview.name,
                    attachmentPreview.type,
                  )}
                  aria-label={t("mail.thread.downloadAttachment", {
                    name: attachmentPreview.name,
                  })}
                  className="mail-attachment-preview-action"
                >
                  <IconDownload size={16} aria-hidden="true" />
                </a>
              ) : null}
            </div>
            <div className="mail-attachment-preview-header-center">
              {(() => {
                const { stem, extension } = attachmentNameParts(
                  attachmentPreview.name,
                  attachmentPreview.type,
                );
                const isPdf = attachmentPreview.type === "application/pdf";
                return (
                  <>
                    {extension ? (
                      <span
                        className="mail-attachment-preview-badge"
                        data-pdf={isPdf ? "true" : undefined}
                      >
                        {extension}
                      </span>
                    ) : null}
                    <span className="mail-attachment-preview-name">
                      {stem || attachmentPreview.name}
                    </span>
                  </>
                );
              })()}
              {attachmentPreview.attachments.length > 1 ? (
                <span
                  className="mail-attachment-preview-counter"
                  aria-hidden="true"
                >
                  {attachmentPreview.index + 1} /{" "}
                  {attachmentPreview.attachments.length}
                </span>
              ) : null}
            </div>
            <div className="mail-attachment-preview-header-right">
              <button
                type="button"
                ref={attachmentPreviewCloseRef}
                aria-label={t("mail.thread.closePreview" /* i18n-key-ignore */)}
                onClick={closeAttachmentPreview}
                className="mail-attachment-preview-action"
              >
                <IconX size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div
            className="mail-attachment-preview-stage"
            onClick={(event) => {
              if (event.target === event.currentTarget)
                closeAttachmentPreview();
            }}
          >
            {attachmentPreview.attachments.length > 1 ? (
              <button
                type="button"
                className="mail-attachment-preview-nav mail-attachment-preview-nav-prev"
                aria-label={t(
                  /* i18n-key-ignore */
                  "mail.thread.previousAttachments" /* i18n-key-ignore */,
                )}
                disabled={attachmentPreview.index === 0}
                onClick={() =>
                  void loadAttachmentPreview(
                    attachmentPreview.messageId,
                    attachmentPreview.attachments,
                    attachmentPreview.index - 1,
                  )
                }
              >
                <IconChevronLeft size={22} aria-hidden="true" />
              </button>
            ) : null}
            {attachmentPreview.status === "loading" &&
            !attachmentPreview.url ? (
              <div
                role="status"
                aria-label={
                  attachmentPreview.offline ? undefined : t("org.loading")
                }
                className="mail-attachment-preview-status"
              >
                {attachmentPreview.offline ? (
                  t(
                    attachmentPreview.type === "application/pdf"
                      ? "mail.thread.pdfOffline"
                      : "mail.thread.imageOffline",
                  )
                ) : (
                  <MailCircularLoader size="medium" inherit />
                )}
              </div>
            ) : attachmentPreview.status === "error" ? (
              <div className="mail-attachment-preview-status">
                <p role="alert">
                  {attachmentPreview.offline
                    ? t(
                        attachmentPreview.type === "application/pdf"
                          ? "mail.thread.pdfOffline"
                          : "mail.thread.imageOffline",
                      )
                    : t(
                        attachmentPreview.tooLarge
                          ? "mail.thread.attachmentTooLarge"
                          : "mail.thread.attachmentError",
                      )}
                </p>
              </div>
            ) : attachmentPreview.url ? (
              attachmentPreview.type === "application/pdf" &&
              attachmentPreview.bytes ? (
                <PdfAttachmentPreview
                  key={attachmentPreview.url}
                  bytes={attachmentPreview.bytes}
                  name={attachmentPreview.name}
                  downloadUrl={attachmentPreview.url}
                  downloadName={resolvedAttachmentName(
                    attachmentPreview.name,
                    attachmentPreview.type,
                  )}
                />
              ) : (
                <img
                  src={attachmentPreview.url}
                  alt={attachmentPreview.name}
                  className="mail-attachment-preview-image"
                />
              )
            ) : null}
            {attachmentPreview.attachments.length > 1 ? (
              <button
                type="button"
                className="mail-attachment-preview-nav mail-attachment-preview-nav-next"
                aria-label={t(
                  /* i18n-key-ignore */
                  "mail.thread.nextAttachments" /* i18n-key-ignore */,
                )}
                disabled={
                  attachmentPreview.index ===
                  attachmentPreview.attachments.length - 1
                }
                onClick={() =>
                  void loadAttachmentPreview(
                    attachmentPreview.messageId,
                    attachmentPreview.attachments,
                    attachmentPreview.index + 1,
                  )
                }
              >
                <IconChevronRight size={22} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {useTouchBars ? (
        <div className="mail-phone-bottom">
          {duoThreadBars ? (
            <div className="mail-duo-thread-response">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    type="button"
                    className="mail-phone-pill-button mail-duo-thread-comment"
                    aria-label={t("mail.thread.commentLabel")}
                  >
                    <IconMessagePlus aria-hidden="true" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  side="top"
                  className="w-96 max-w-[90vw]"
                >
                  {threadComments}
                </PopoverContent>
              </Popover>
              {quickReply}
              {quickReply &&
              phoneViewport &&
              onReply &&
              phoneMode !== "forward" ? (
                <ReplyVoiceDockButton
                  onOpen={() => openPhoneReply(phoneMode)}
                />
              ) : null}
            </div>
          ) : (
            quickReply
          )}
          <PhoneTriagePill
            label={t("mail.thread.conversationActions")}
            moreLabel={t("mail.thread.openCommand")}
            onOpenCommand={onOpenCommand}
            onMove={onMoveThread}
            tablet={duoThreadBars}
          >
            {duoThreadBars && canTriage ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={
                  item.isStarred
                    ? t("mail.thread.removeStar")
                    : t("mail.thread.addStar")
                }
                aria-pressed={item.isStarred}
                onClick={() => onSetTriage?.({ isStarred: !item.isStarred })}
                className="mail-phone-pill-button mail-duo-thread-star"
              >
                {item.isStarred ? (
                  <IconStarFilled aria-hidden="true" />
                ) : (
                  <IconStar aria-hidden="true" strokeWidth={1.5} />
                )}
              </Button>
            ) : null}
            {duoThreadBars && (canTriage || reminderPickerAvailable)
              ? renderReminderRegion("mail-phone-pill-button")
              : null}
            {canTriage && !isSpamView ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={t(
                  item.labels.includes("INBOX")
                    ? "mail.thread.markDoneAction"
                    : "mail.thread.markNotDoneAction",
                )}
                onClick={handleToggleDone}
                className="mail-phone-pill-button"
              >
                <IconCheck aria-hidden="true" strokeWidth={1.5} />
              </Button>
            ) : null}
            {!duoThreadBars && (canTriage || reminderPickerAvailable)
              ? renderReminderRegion("mail-phone-pill-button")
              : null}
            {duoThreadBars && canTriage ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={
                  resolveUnreadToggle(item, true).isUnread
                    ? t("mail.thread.markAsUnread")
                    : t("mail.thread.markAsRead")
                }
                onClick={() =>
                  onSetTriage?.({
                    isUnread: resolveUnreadToggle(item, true).isUnread,
                  })
                }
                className="mail-phone-pill-button"
              >
                <IconMail aria-hidden="true" strokeWidth={1.5} />
              </Button>
            ) : null}
          </PhoneTriagePill>
        </div>
      ) : null}
    </article>
  );
});

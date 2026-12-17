import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  useHousePart,
  useHousePortalSurface,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconArrowBackUpDouble,
  IconArrowsMaximize,
  IconBell,
  IconBraces,
  IconCalendarPlus,
  IconCheck,
  IconClock,
  IconChevronDown,
  IconCopy,
  IconMoodSmile,
  IconPaperclip,
  IconPencil,
  IconPencilStar,
  IconPlus,
  IconSend,
  IconSend2,
  IconShare3,
  IconShieldExclamation,
  IconTrash,
  IconStack2,
  IconX,
} from "@tabler/icons-react";
import {
  Fragment,
  lazy,
  Suspense,
  type MutableRefObject,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ChangeEvent,
  FocusEvent,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from "react";

import {
  formatBookingLinkText,
  type AvailabilitySlot,
  type BookingPage,
} from "../../../shared/booking-pages";
import type { MailIdentityAlias } from "../../../shared/mail-identity.js";
import { isMailLabEnabled } from "../../../shared/mail-labs";
import { normalizeRecipientAddress } from "../../../shared/mail-recipient";
import { MAIL_RECIPIENT_ALLOWLIST } from "../../../shared/mail-recipient-policy.js";
import { useMailLab } from "../../hooks/use-mail-lab";
import { useTouchOnlyInput } from "../../hooks/use-touch-only-input";
import { bookingPageAbsoluteUrl } from "../../lib/booking-pages-client";
import {
  COMPOSE_REMIND_KEYCAPS,
  composeRemindClearanceShowsDate,
  composeRemindSuffix,
  composeShareDraftSuffixVisible,
  composeSendMarksDone,
  composeSubmitTooltip,
} from "../../lib/compose-form-actions";
import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { buildReplyQuote } from "../../lib/reply-quote";
import {
  attachmentsExceedLimit,
  classifyAttachments,
} from "../compose/attachment-validation";
import {
  findAutocorrectReplacement,
  isAutocorrectBoundary,
} from "../compose/autocorrect";
import {
  registerComposeDraftCommandHandler,
  requestPopOutDraftAndSearch,
} from "../compose/compose-field-shortcut";
import {
  publishComposeRecipients,
  registerComposeRecipientHandler,
} from "../compose/compose-recipient-bridge";
import { replyFromAlias } from "../compose/compose-reply-from";
import { endComposeTypeahead } from "../compose/compose-typeahead";
import {
  ComposeAttachments,
  type ComposeAttachmentsHandle,
} from "../compose/ComposeAttachments";
import {
  ComposeAvailability,
  type AvailabilityCalendar,
} from "../compose/ComposeAvailability";
import { ComposeAvailabilityMenuContent } from "../compose/ComposeAvailabilityMenu";
import {
  ComposeFromPicker,
  sendableAliases,
} from "../compose/ComposeFromPicker";
import type { ComposeRichBodyValue } from "../compose/ComposeRichBody";
import { DeferredComposeRichBody } from "../compose/DeferredComposeRichBody";
import type { ComposeEmoji } from "../compose/emoji-catalog";
import { applyComposeEmojiTone } from "../compose/emoji-tone";
import {
  externalRecipientsOf,
  hasExternalRecipients,
  internalRecipientsOf,
  recipientsOnDomain,
} from "../compose/external-recipients";
import {
  findMissingAttachmentMention,
  findUnreplacedVariable,
  hasEmptyMailSubject,
  introductionRecipients,
  isNoteToSelfDraft,
  nextWeekend,
  normalizeMailBody,
  visibleReplyRecipients,
} from "../compose/mail-draft-content";
import { excessRecipientCount } from "../compose/recipient-limit";
import {
  RecipientAutocomplete,
  isValidRecipientAddress,
  type ComposeRecipientSuggestion,
  type RecipientField,
} from "../compose/RecipientAutocomplete";
import { richBodyCaret, type RichBodyCaret } from "../compose/rich-body-caret";
import {
  addComposeSignature,
  appendRichComposeSignature,
  swapComposeSignature,
} from "../compose/sample-mail-signature";
import { type SendLaterSuggestion } from "../compose/SendLaterPicker";
import {
  isReplacementTrigger,
  replaceTypedSequence,
} from "../compose/typed-replacements";
import {
  createUndoSendDeadline,
  UndoSendNotice,
} from "../compose/UndoSendNotice";
import {
  type AccountSignature,
  parseGmailSignature,
} from "../compose/use-account-signature";
import { useComposeViewport } from "../compose/use-compose-viewport";
import {
  applyReminderTime,
  formatReminderDateLabel,
  parseReminderQuery,
} from "../reminders/reminder-query";
import {
  formatZonedTimeLabel,
  mergeTimeChoices,
  suggestTypedTimes,
} from "../reminders/time-suggestion-list";
import {
  saveMailSetting,
  useMailSettings,
} from "../settings/mail-settings-store";
import { findSnippetTrigger } from "../snippets/snippet-matching";
import {
  resolveSnippetVariables,
  type SnippetContact,
} from "../snippets/snippet-variables";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { applyAutoBcc } from "./auto-bcc";
import { ComposeBotContext, ComposeBotMention } from "./compose-bot-context";
import { ComposeSendButton } from "./ComposeSendButton";
import { MailAccountAvatar } from "./MailAccountAvatar";
import { composeDateAtCaret } from "./message-date-detection";
import { formatReminderLabel } from "./reminder-label-format";
import { ReplyVoiceButton } from "./ReplyVoiceButton";
import { senderName } from "./sender-name";
import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";
import type { BookingPageDraft } from "./use-booking-pages";
import {
  useOriginalDuoCompose,
  usePhoneViewportQuery,
} from "./use-mail-viewport";

import "./compose.css";
import "../compose/local-compose-base.css";
import "../compose/local-compose.css";
import "./mobile-reply-compose.css";
import "../reminders/reminder-picker.css";

const ComposeEmojiPicker = lazy(() =>
  import("../compose/ComposeEmojiPicker").then(({ ComposeEmojiPicker }) => ({
    default: ComposeEmojiPicker,
  })),
);
const BookingPageEditorDialog = lazy(() =>
  import("../compose/BookingPageEditorDialog").then(
    ({ BookingPageEditorDialog }) => ({
      default: BookingPageEditorDialog,
    }),
  ),
);

type BodyEditor = Parameters<typeof richBodyCaret>[0];

export type LocalComposeField = "to" | "cc" | "bcc" | "subject" | "body";

export interface LocalMailDraft {
  to: string;
  subject: string;
  body: string;
  bodyHtml?: string;
}

export type LocalComposeDeferredSelection =
  | {
      kind: "send-later";
      scheduledAt: Date;
      recipients: LocalComposeRecipients;
    }
  | {
      kind: "remind-me";
      scheduledAt: Date;
      condition: "if-no-reply" | "regardless";
    };

export interface LocalMailSnippet {
  id: string;
  name: string;
  body: string;
  sourceSnippetId?: string;
}

export interface LocalComposeInlineQuery {
  query: string;
  start: number;
  end: number;
}

export interface LocalComposeRecipients {
  to: string[];
  cc: string[];
  bcc: string[];
  /** Set only when sending as an alias other than the account address. */
  from?: string;
  managedAutoBcc?: string[];
}

export interface LocalComposeProps {
  draft: LocalMailDraft;
  showSubject: boolean;
  /** Decides where the saved signature goes; defaults from `showSubject`. */
  composeKind?: "new" | "reply" | "forward" | undefined;
  initialFocusSubject?: boolean | undefined;
  initialReplyExpanded?: boolean | undefined;
  onReplyExpanded?: (() => void) | undefined;
  /** Puts the caret in the body when the editor opens, e.g. after an undo. */
  initialFocusBody?: boolean | undefined;
  autoFocusInlineBody?: boolean | undefined;
  replySubject?: string | undefined;
  showTitle: boolean;
  windowMode?: "inline" | "pane" | "pop-out" | undefined;
  searchSurface?: boolean | undefined;
  onDraftChange: (draft: LocalMailDraft) => void;
  onDiscard: () => void;
  onSaveDraft: (
    draft: LocalMailDraft,
    recipients: LocalComposeRecipients,
    attachments?: File[],
  ) => void;
  onClose?:
    | ((
        draft: LocalMailDraft,
        recipients: LocalComposeRecipients,
        attachments?: File[],
        unfinishedRecipients?: { to: string; cc: string; bcc: string },
      ) => void)
    | undefined;
  /**
   * Takes over a send still inside its undo window when the composer goes
   * away, so the hold and its Undo outlive the composer.
   */
  onHoldDetached?:
    | ((hold: {
        run: () => void;
        markDone: boolean;
        deadline: number;
        scheduled?: boolean;
      }) => void)
    | undefined;
  /** Receives the composer's own close (the Escape path) for an outside back control. */
  closeRequestRef?: MutableRefObject<(() => void) | null> | undefined;
  onSendLocal: (
    draft: LocalMailDraft,
    recipients: LocalComposeRecipients,
    attachments?: File[],
  ) => void;
  onSendAndMarkDoneLocal?:
    | ((
        draft: LocalMailDraft,
        recipients: LocalComposeRecipients,
        attachments?: File[],
      ) => void)
    | undefined;
  onOpenFromPicker?: (() => void) | undefined;
  fromAliases?: readonly MailIdentityAlias[] | undefined;
  replyAddresses?: readonly string[] | undefined;
  quotedReplyMessage?: Parameters<typeof buildReplyQuote>[0] | undefined;
  accountEmail?: string | undefined;
  // The signature saved for the sending account; sample mode omits it and
  // uses the local sample signature.
  accountSignature?: AccountSignature | undefined;
  skipSignature?: boolean | undefined;
  recipientSuggestions?: readonly ComposeRecipientSuggestion[] | undefined;
  recipientNames?: ReadonlyMap<string, string> | undefined;
  availabilityCalendar?: AvailabilityCalendar | undefined;
  onRequestAvailability?: (() => void) | undefined;
  onActiveDate?: ((date: string) => void) | undefined;
  bookingPages?: readonly BookingPage[] | undefined;
  onSaveBookingPage?:
    | ((draft: BookingPageDraft) => Promise<{ page: BookingPage; url: string }>)
    | undefined;
  onMarkBookingPageUsed?: ((id: string) => Promise<void>) | undefined;
  onCreateBookingLink?:
    | ((slots: AvailabilitySlot[]) => Promise<string>)
    | undefined;
  reminder?:
    | {
        scheduledAt: Date;
        condition: "if-no-reply" | "regardless";
      }
    | null
    | undefined;
  /** Hold each send for the undo window before it leaves. */
  undoSend?: boolean | undefined;
  onRecipientFieldsChange?:
    | ((recipients: LocalComposeRecipients) => void)
    | undefined;
  onSelectDeferredAction?:
    | ((
        draft: LocalMailDraft,
        selection: LocalComposeDeferredSelection,
      ) => void)
    | undefined;
  onClearDeferredReminder?: (() => void) | undefined;
  /** Send Later time held with the draft; reopening restores it. */
  scheduledSendAt?: Date | null | undefined;
  onScheduledSendChange?: ((scheduledAt: Date | null) => void) | undefined;
  onWriteWithAi?: (() => void) | undefined;
  onOpenSnippetPicker?: (() => void) | undefined;
  onInlineSnippetLookup?:
    | ((query: LocalComposeInlineQuery | null) => void)
    | undefined;
  snippetToInsert?: LocalMailSnippet | null | undefined;
  snippetSender?: SnippetContact | null | undefined;
  onSnippetInserted?: ((snippetId: string) => void) | undefined;
  onFocusedFieldChange: (field: LocalComposeField | null) => void;
  autoFocusRecipient?: boolean | undefined;
  expandRecipientsOnOpen?: boolean | undefined;
  showSampleSuggestions?: boolean | undefined;
  recipientHistoryKey?: string | undefined;
  initialCc?: readonly string[] | undefined;
  initialFrom?: string | null | undefined;
  onFromChange?: ((email: string) => void) | undefined;
  initialBcc?: readonly string[] | undefined;
  initialAttachments?: readonly File[] | undefined;
  onAttachmentsChange?: ((files: File[]) => void | Promise<void>) | undefined;
  pendingRecipients?: { to: string; cc: string; bcc: string } | undefined;
  onPendingRecipientChange?:
    | ((field: RecipientField, value: string) => void)
    | undefined;
  preserveExistingDraftRecipients?: boolean | undefined;
  notice?: string | undefined;
  isSaving?: boolean | undefined;
  sendInFlight?: boolean | undefined;
  sendBlocked?: boolean | undefined;
  sendProgress?: "sending" | "retrying" | null | undefined;
  onAllowRetry?: (() => void) | undefined;
  retryDisabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  readOnlyLabel?: string | undefined;
  onAttachmentsTooLarge?: (() => void) | undefined;
  /**
   * Link-shares this draft with its conversation. Absent for sample data, which
   * leaves the control out; `disabled` while the draft has no conversation yet.
   */
  shareDraft?:
    | { shared: boolean; disabled?: boolean; onOpen: () => void }
    | undefined;
}

const syntheticRecipientSuggestions: readonly ComposeRecipientSuggestion[] =
  MAIL_RECIPIENT_ALLOWLIST.map((email) => ({ email }));

function splitRecipientAddresses(value: string): string[] {
  return value
    .split(/[;,]/)
    .map((email) => email.trim())
    .filter(Boolean);
}

function findInlineQuery(
  value: string,
  caret: number,
): LocalComposeInlineQuery | null {
  const prefix = value.slice(0, caret);
  const colon = prefix.lastIndexOf(":");
  if (colon < 0 || (colon > 0 && !/\s/.test(prefix.charAt(colon - 1))))
    return null;
  const query = prefix.slice(colon + 1);
  if (/[^\w+-]/.test(query)) return null;
  return { query, start: colon, end: caret };
}

function sameInlineQuery(
  left: LocalComposeInlineQuery | null,
  right: LocalComposeInlineQuery | null,
): boolean {
  return (
    left?.query === right?.query &&
    left?.start === right?.start &&
    left?.end === right?.end
  );
}

const MAX_COMPOSE_DATE_FORMATTER_CACHE = 32;
const composeDateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getComposeDateFormatter(
  locale: string,
  kind:
    | "short-time"
    | "short-date-time"
    | "weekday-short"
    | "time"
    | "long-weekday-date",
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${kind}`;
  const cached = composeDateFormatterCache.get(key);
  if (cached) return cached;
  const options: Intl.DateTimeFormatOptions =
    kind === "short-time"
      ? { weekday: "short", hour: "numeric", minute: "2-digit" }
      : kind === "short-date-time"
        ? {
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }
        : kind === "weekday-short"
          ? { weekday: "short" }
          : kind === "time"
            ? { hour: "numeric", minute: "2-digit" }
            : { weekday: "long", month: "short", day: "numeric" };
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (composeDateFormatterCache.size >= MAX_COMPOSE_DATE_FORMATTER_CACHE) {
    composeDateFormatterCache.clear();
  }
  composeDateFormatterCache.set(key, formatter);
  return formatter;
}

function getDeferredDates(
  locale: string,
  reminderTime: string,
  reminderDays: number,
  weekdaysOnly: boolean,
) {
  const now = new Date();
  const atEight = (date: Date) => {
    const result = new Date(date);
    result.setHours(8, 0, 0, 0);
    return result;
  };
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const monday = new Date(now);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  const saturday = nextWeekend(now);
  const defaultReminder = parseReminderQuery("remind me", now, locale, "", {
    days: reminderDays,
    time: reminderTime,
    weekdaysOnly,
  });
  const reminderDefaultAt = new Date(defaultReminder!.scheduledAt!);

  const format = (date: Date, includeDate = false, time = "08:00") => {
    const value = applyReminderTime(date, time);
    if (!includeDate && locale.toLowerCase().startsWith("en-us")) {
      const weekday = getComposeDateFormatter(locale, "weekday-short").format(
        value,
      );
      const timeLabel = getComposeDateFormatter(locale, "time").format(value);
      return `${weekday}, ${timeLabel}`.toLocaleUpperCase(locale);
    }
    const formatted = getComposeDateFormatter(
      locale,
      includeDate ? "short-date-time" : "short-time",
    ).format(value);
    return formatted.toLocaleUpperCase(locale);
  };

  const sendDay = now.getHours() < 4 ? now : tomorrow;
  const tomorrowMorning = format(sendDay);
  const tomorrowMorningAt = atEight(sendDay);
  const tomorrowAfternoonAt = new Date(sendDay);
  tomorrowAfternoonAt.setHours(13, 0, 0, 0);
  const tomorrowAfternoon = format(tomorrowAfternoonAt, false, "13:00");
  const mondayMorning = format(monday, true);
  const mondayMorningAt = atEight(monday);
  const reminderTomorrowLabel = format(tomorrow, false, reminderTime);
  const reminderTomorrowAt = applyReminderTime(tomorrow, reminderTime);
  const reminderMondayLabel = format(monday, true, reminderTime);
  const reminderMondayAt = applyReminderTime(monday, reminderTime);
  const reminderDefaultLabel = format(reminderDefaultAt, false, reminderTime);
  const reminderThisWeekendLabel = format(saturday, false, reminderTime);
  const reminderThisWeekendAt = applyReminderTime(saturday, reminderTime);

  return {
    tomorrowMorning: {
      label: tomorrowMorning,
      scheduledAt: tomorrowMorningAt,
    },
    tomorrowAfternoon: {
      label: tomorrowAfternoon,
      scheduledAt: tomorrowAfternoonAt,
    },
    mondayMorning: { label: mondayMorning, scheduledAt: mondayMorningAt },
    sendLaterEarly: now.getHours() < 4,
    sendLaterMonday: now.getDay() !== 0,
    reminderTomorrow: {
      label: reminderTomorrowLabel,
      scheduledAt: reminderTomorrowAt,
    },
    reminderMonday: {
      label: reminderMondayLabel,
      scheduledAt: reminderMondayAt,
    },
    reminderDefault: {
      label: reminderDefaultLabel,
      scheduledAt: reminderDefaultAt,
    },
    reminderThisWeekend: {
      label: reminderThisWeekendLabel,
      scheduledAt: reminderThisWeekendAt,
      nextWeek: now.getDay() === 0 || now.getDay() === 6,
    },
  };
}

function confirmDefaultAlertActionOnModEnter(
  event: ReactKeyboardEvent<HTMLElement>,
) {
  if (
    event.key !== "Enter" ||
    !(event.metaKey || event.ctrlKey) ||
    event.nativeEvent.isComposing
  )
    return;
  const action = event.currentTarget.querySelector<HTMLElement>(
    "[data-alert-default]",
  );
  if (!action) return;
  event.preventDefault();
  event.stopPropagation();
  action.click();
}

export function LocalCompose({
  draft,
  showSubject,
  composeKind = showSubject ? "new" : "reply",
  initialFocusSubject = false,
  initialReplyExpanded = false,
  onReplyExpanded,
  initialFocusBody = false,
  autoFocusInlineBody = true,
  replySubject = "",
  showTitle,
  windowMode = "pop-out",
  searchSurface = !showTitle,
  onDraftChange,
  onDiscard,
  onClose,
  closeRequestRef,
  onHoldDetached,
  onSendLocal,
  onSendAndMarkDoneLocal,
  onOpenFromPicker,
  fromAliases,
  replyAddresses,
  quotedReplyMessage,
  accountEmail = "",
  accountSignature: accountSignatureProp,
  skipSignature = false,
  recipientSuggestions = [],
  recipientNames,
  availabilityCalendar,
  onRequestAvailability,
  onActiveDate,
  bookingPages = [],
  onSaveBookingPage,
  onMarkBookingPageUsed,
  onCreateBookingLink,
  reminder = null,
  scheduledSendAt,
  onScheduledSendChange,
  undoSend = false,
  onRecipientFieldsChange,
  onSelectDeferredAction,
  onClearDeferredReminder,
  onWriteWithAi,
  onOpenSnippetPicker,
  onInlineSnippetLookup,
  snippetToInsert = null,
  snippetSender = null,
  onSnippetInserted,
  onFocusedFieldChange,
  autoFocusRecipient = false,
  expandRecipientsOnOpen = false,
  showSampleSuggestions = false,
  recipientHistoryKey = "",
  initialCc = [],
  initialFrom = null,
  onFromChange,
  initialBcc = [],
  initialAttachments = [],
  onAttachmentsChange,
  pendingRecipients,
  onPendingRecipientChange,
  preserveExistingDraftRecipients = false,
  notice,
  isSaving = false,
  sendInFlight = false,
  sendBlocked = false,
  sendProgress = null,
  onAllowRetry,
  retryDisabled = false,
  readOnly = false,
  readOnlyLabel,
  onAttachmentsTooLarge,
  shareDraft,
}: LocalComposeProps) {
  const isHouse = useIsHouseSkin();
  const writeWithAiLab = useMailLab("writeWithAi");
  const calendarLab = useMailLab("calendar");
  const snippetsLab = useMailLab("snippets");
  const t = useT();
  const composePart = useHousePart("mail.compose");
  const composeSurface = useHousePortalSurface("dialog", "mail-2");
  const composeDialogPart = useHousePart("dialog.surface");
  const { locale } = useLocale();
  const {
    reminderReplyRule,
    reminderTime,
    reminderDays,
    reminderWeekdaysOnly,
    sendAndDone,
    backtickEscape,
    emojiTone,
    autocorrectEnabled,
    signatureText: sampleSignatureText,
    includeSignatureOnReplies,
    autoBccAddresses,
    autoBccExclusions,
  } = useMailSettings();
  const initialCcValue = initialCc.join(", ");
  const initialBccValue = initialBcc.join(", ");
  const [subjectExpanded, setSubjectExpanded] = useState(initialFocusSubject);
  const subjectFocusRef = useRef(initialFocusSubject);
  const [replyHeaderExpanded, setReplyHeaderExpanded] = useState(
    initialFocusSubject || expandRecipientsOnOpen || initialReplyExpanded,
  );
  useEffect(() => {
    if (!showSubject && replyHeaderExpanded) onReplyExpanded?.();
  }, [onReplyExpanded, replyHeaderExpanded, showSubject]);
  const replyFocusAfterExpandRef = useRef<"to" | "cc" | "bcc" | null>(
    expandRecipientsOnOpen ? "to" : null,
  );
  const [recipientFieldsExpanded, setRecipientFieldsExpanded] = useState(
    Boolean(
      initialCc.length ||
      initialBcc.length ||
      pendingRecipients?.cc ||
      pendingRecipients?.bcc,
    ),
  );
  const composeControlId = useId();
  const [cc, setCc] = useState(initialCcValue);
  const [bcc, setBcc] = useState(initialBccValue);
  const recipientFocusAfterExpandRef = useRef<"cc" | "bcc" | null>(null);
  const [attachments, setAttachments] = useState<File[]>(() => [
    ...initialAttachments,
  ]);
  const latestAttachmentsRef = useRef(attachments);
  const attachmentPersistenceRef = useRef(Promise.resolve());
  const [attachmentWarning, setAttachmentWarning] = useState(false);
  const [attachmentRejection, setAttachmentRejection] = useState<string | null>(
    null,
  );
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const [availabilityMode, setAvailabilityMode] = useState<
    "plainText" | "link"
  >("plainText");
  const [bookingEditorOpen, setBookingEditorOpen] = useState(false);
  const [bookingEditorUsed, setBookingEditorUsed] = useState(false);
  // The undo window outlives this render, so a held send must call the
  // handlers current when it leaves, not the ones captured when it was held.
  const sendHandlersRef = useRef({
    sendLocal: onSendLocal,
    sendAndMarkDoneLocal: onSendAndMarkDoneLocal,
  });
  sendHandlersRef.current = {
    sendLocal: onSendLocal,
    sendAndMarkDoneLocal: onSendAndMarkDoneLocal,
  };
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [pendingUndo, setPendingUndo] = useState<{
    run: () => void;
    markDone: boolean;
    deadline: number;
    scheduled?: boolean;
  } | null>(null);
  const staysOpenOnEscape =
    windowMode === "inline" ||
    (windowMode === "pane" && composeKind === "forward");
  const onHoldDetachedRef = useRef(onHoldDetached);
  onHoldDetachedRef.current = onHoldDetached;
  // A held send lives in this component, and the composer is remounted with a
  // new key whenever the open conversation changes. Changing conversation or
  // route inside the undo window used to discard the hold silently: nothing
  // was sent and nothing said so. The hold is flushed on unmount instead, so
  // the message the person already sent leaves exactly once.
  const pendingHeldSendRef = useRef<{
    run: () => void;
    markDone: boolean;
    deadline: number;
    scheduled?: boolean;
  } | null>(null);
  const sendClaimRef = useRef(false);
  useEffect(() => {
    sendClaimRef.current = false;
  });
  const undoSendRef = useRef(undoSend);
  undoSendRef.current = undoSend;
  if (!undoSend) pendingHeldSendRef.current = null;
  useEffect(() => {
    if (!undoSend) setPendingUndo(null);
  }, [undoSend]);
  useEffect(() => {
    pendingHeldSendRef.current = undoSend && pendingUndo ? pendingUndo : null;
  }, [pendingUndo, undoSend]);
  useEffect(
    () => () => {
      const held = pendingHeldSendRef.current;
      pendingHeldSendRef.current = null;
      if (!held || !undoSendRef.current) return;
      // The window keeps running after the composer closes; only without an
      // owner to hold it does the message leave at once.
      if (held.deadline > Date.now() && onHoldDetachedRef.current)
        onHoldDetachedRef.current(held);
      else held.run();
    },
    [],
  );

  useEffect(() => {
    // A held send has not left the browser yet: closing the page inside the
    // undo window would drop it with nothing said, so the same guard that
    // protects attachments also covers the hold.
    if (!attachments.length && !pendingUndo) return;
    const preventLoss = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [attachments.length, pendingUndo]);
  const senderAliases = sendableAliases(fromAliases);
  const [localFrom, setLocalFrom] = useState(initialFrom);
  const selectedFrom = onFromChange ? initialFrom : localFrom;
  const [fromOpen, setFromOpen] = useState(false);
  const fromValue =
    selectedFrom &&
    senderAliases.some(
      (alias) => alias.email.toLowerCase() === selectedFrom.toLowerCase(),
    )
      ? selectedFrom
      : replyFromAlias(replyAddresses ?? [], senderAliases) ||
        accountEmail ||
        senderAliases.find((alias) => alias.isPrimary)?.email ||
        "";
  const sendingAsAlias =
    fromValue !== "" &&
    fromValue.toLowerCase() !== accountEmail.toLowerCase() &&
    senderAliases.length > 0;
  const [invalidRecipientFields, setInvalidRecipientFields] = useState<
    ReadonlySet<RecipientField>
  >(() => new Set());
  const hasInvalidRecipient = invalidRecipientFields.size > 0;
  const sendDisabled =
    isSaving || sendInFlight || sendBlocked || hasInvalidRecipient;
  const [recipientLimitBlocked, setRecipientLimitBlocked] = useState(false);
  // Source `_showInvalidRecipientsAlert` raises one "Almost there…" alert on send, with a body that
  // depends on whether the draft has no recipients at all or malformed ones.
  const [pendingRecipientAlert, setPendingRecipientAlert] = useState<
    "empty" | "invalid" | null
  >(null);
  const invalidRecipientAlertFieldRef = useRef<RecipientField | null>(null);
  const [pendingEmptySubjectSend, setPendingEmptySubjectSend] = useState<
    "send" | "done" | null
  >(null);
  const [pendingVariableSend, setPendingVariableSend] = useState<{
    markDone: boolean;
    confirmedSubject: boolean;
    variable: string;
  } | null>(null);
  const [pendingMissingAttachmentSend, setPendingMissingAttachmentSend] =
    useState<{
      markDone: boolean;
      confirmedSubject: boolean;
      mention: string;
    } | null>(null);
  const [optionsSurface, setOptionsSurface] = useState<
    "send-later" | "remind-me" | null
  >(null);
  const [scheduledAt, setScheduledAt] = useState<Date | null>(
    scheduledSendAt ?? null,
  );
  const scheduledSendMs = scheduledSendAt?.getTime() ?? null;
  useEffect(() => {
    setScheduledAt(scheduledSendMs === null ? null : new Date(scheduledSendMs));
  }, [scheduledSendMs]);
  const scheduledAtMs = scheduledAt?.getTime() ?? null;
  const expireScheduledAtRef = useRef(() => {});
  expireScheduledAtRef.current = () => {
    setScheduledAt(null);
    onScheduledSendChange?.(null);
    setSendNotice(t("mail.compose.scheduledTimePassed"));
  };
  useEffect(() => {
    if (scheduledAtMs === null) return;
    let timer: number | null = null;
    const schedule = () => {
      const remaining = scheduledAtMs - Date.now();
      if (remaining <= 0) {
        expireScheduledAtRef.current();
        return;
      }
      timer = window.setTimeout(schedule, Math.min(remaining, 0x7fffffff));
    };
    schedule();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [scheduledAtMs]);
  const [highlightedOptionIndex, setHighlightedOptionIndex] = useState(0);
  const phoneViewport = usePhoneViewportQuery();
  const duoCompose = useOriginalDuoCompose();
  const isHouseSkin = useIsHouseSkin();
  const phoneOrDuoReply = duoCompose || (phoneViewport && !showSubject);
  const mobileReply =
    (phoneViewport || duoCompose) && !showSubject && windowMode === "inline";
  const replyQuoteText = useMemo(
    () =>
      quotedReplyMessage &&
      !isHouseSkin &&
      !mobileReply &&
      windowMode === "inline"
        ? buildReplyQuote(quotedReplyMessage, locale).text
        : undefined,
    [quotedReplyMessage, isHouseSkin, mobileReply, windowMode, locale],
  );
  const mobileCompose =
    mobileReply ||
    ((phoneViewport || duoCompose) && showSubject && windowMode === "pane");
  const touchTabletCompose = duoCompose && showSubject && windowMode === "pane";
  const touchPhoneCompose =
    phoneViewport && showSubject && windowMode === "pane";
  const duoReply = duoCompose && mobileReply;
  const touchRecipientNames =
    (mobileCompose && showSubject) ||
    touchTabletCompose ||
    touchPhoneCompose ||
    duoReply;
  const selfRecipientSuggestion = useMemo(() => {
    if (!accountEmail) return undefined;
    const name =
      snippetSender?.email.trim().toLowerCase() ===
      accountEmail.trim().toLowerCase()
        ? snippetSender.name.trim()
        : undefined;
    if (!name && !(phoneViewport && mobileCompose) && !touchTabletCompose)
      return undefined;
    return { email: accountEmail, ...(name ? { name } : {}) };
  }, [
    accountEmail,
    mobileCompose,
    phoneViewport,
    snippetSender,
    touchTabletCompose,
  ]);
  const optionsListRef = useRef<Array<HTMLButtonElement | null>>([]);
  const optionsPreviousFocusRef = useRef<HTMLElement | null>(null);
  const mobileActionsButtonRef = useRef<HTMLButtonElement>(null);
  const wasOptionsOpenRef = useRef(false);
  const optionsOpen =
    optionsSurface === "remind-me" || optionsSurface === "send-later";
  if (
    optionsOpen &&
    !wasOptionsOpenRef.current &&
    typeof document !== "undefined"
  ) {
    const active = document.activeElement;
    optionsPreviousFocusRef.current =
      active instanceof HTMLElement
        ? active.closest(".mail-compose-mobile-menu")
          ? mobileActionsButtonRef.current
          : active
        : null;
  }
  useEffect(() => {
    if (!mobileCompose && !optionsOpen && wasOptionsOpenRef.current) {
      const target = optionsPreviousFocusRef.current;
      optionsPreviousFocusRef.current = null;
      if (target?.isConnected) {
        target.focus();
      }
    }
    wasOptionsOpenRef.current = optionsOpen;
  }, [mobileCompose, optionsOpen]);
  const [reminderQuery, setReminderQuery] = useState("");
  const [replyRule, setReplyRule] = useState(reminderReplyRule);
  function openReminder() {
    setReplyRule(reminder?.condition ?? reminderReplyRule);
    setHighlightedOptionIndex(0);
    setOptionsSurface("remind-me");
  }
  const composeFormRef = useRef<HTMLFormElement>(null);
  const attachmentPickerRef = useRef<ComposeAttachmentsHandle>(null);
  const lastReplacementRef = useRef<{
    field: HTMLInputElement | HTMLTextAreaElement | "body";
    typed: { value: string; caret: number };
    replaced: string;
  } | null>(null);
  // The rich body speaks the plain-text caret API of the field it replaced, so
  // snippet, emoji and signature offsets keep working against `draft.body`.
  const bodyRef = useRef<RichBodyCaret | null>(null);
  const composeBot = useContext(ComposeBotContext);
  const [botEditor, setBotEditor] = useState<BodyEditor | null>(null);
  const bodyEditorRef = useRef<BodyEditor | null>(null);
  const followedDateRef = useRef<string | null>(null);
  const editorBodyRef = useRef<string | null>(null);
  const latestDraftRef = useRef(draft);
  const draftPropRef = useRef(draft);
  if (draftPropRef.current !== draft) {
    draftPropRef.current = draft;
    latestDraftRef.current = draft;
  }
  const programmaticBodyEditRef = useRef(false);
  const accountSignature: AccountSignature = accountSignatureProp ?? {
    status: "ready",
    signature: sampleSignatureText,
  };
  const signatureText =
    accountSignature.status === "ready" ? accountSignature.signature : "";
  const accountSignatureHtml =
    accountSignature.status === "ready"
      ? (accountSignature.signatureHtml ?? "")
      : "";
  const initialDraftHadHtmlRef = useRef(Boolean(draft.bodyHtml));
  const senderSignature = (email: string) => {
    const rawHtml =
      senderAliases.find(
        (alias) => alias.email.toLowerCase() === email.toLowerCase(),
      )?.signature ?? "";
    const parsed = parseGmailSignature(rawHtml);
    if (parsed.hasContent) {
      return {
        text: parsed.text,
        html: parsed.richHtml,
      };
    }
    if (email.toLowerCase() === accountEmail.toLowerCase()) {
      return {
        text: signatureText,
        html: accountSignatureHtml,
      };
    }
    return { text: "", html: "" };
  };
  const signsAsSender =
    senderAliases.length > 0 &&
    accountEmail !== "" &&
    (selectedFrom !== null ||
      fromValue.toLowerCase() !== accountEmail.toLowerCase());
  const chosenSignature = signsAsSender ? senderSignature(fromValue) : null;
  const activeSignatureText = chosenSignature?.text ?? signatureText;
  const activeRichSignatureHtml = chosenSignature?.html ?? accountSignatureHtml;
  const showRichSignature = Boolean(
    !skipSignature &&
    !initialDraftHadHtmlRef.current &&
    accountSignature.status === "ready" &&
    (composeKind === "new" || includeSignatureOnReplies) &&
    activeRichSignatureHtml,
  );
  const withRichSignature = (target: LocalMailDraft): LocalMailDraft =>
    showRichSignature
      ? appendRichComposeSignature(
          target,
          composeKind,
          activeSignatureText,
          activeRichSignatureHtml,
        )
      : target;
  const signatureSeededRef = useRef(false);
  const pendingSeededBodyRef = useRef<string | null>(null);
  if (draft.body || draft.bodyHtml) {
    pendingSeededBodyRef.current = null;
  }
  const seededSignatureBody =
    !skipSignature &&
    !signatureSeededRef.current &&
    !editorBodyRef.current &&
    accountSignature.status === "ready" &&
    !activeRichSignatureHtml &&
    !draft.bodyHtml &&
    (composeKind === "new" || includeSignatureOnReplies)
      ? addComposeSignature(draft.body, composeKind, activeSignatureText)
      : draft.body === "" && !draft.bodyHtml && pendingSeededBodyRef.current
        ? pendingSeededBodyRef.current
        : draft.body;
  // The saved signature goes in once, when the composer opens. A draft that
  // already carries it (or its rich body) is left alone so reopening never
  // stacks a second copy.
  useEffect(() => {
    if (skipSignature || signatureSeededRef.current) return;
    if (accountSignature.status === "loading") return;
    signatureSeededRef.current = true;
    if (accountSignature.status === "error") return;
    if (activeRichSignatureHtml) return;
    const current = latestDraftRef.current;
    if (current.bodyHtml) return;
    if (composeKind !== "new" && !includeSignatureOnReplies) return;
    // Replies and forwards carry quoted text in the body; the signature sits
    // above it, with the caret on the empty line above the signature.
    const body = addComposeSignature(
      current.body,
      composeKind,
      activeSignatureText,
    );
    if (body === current.body) return;
    pendingSeededBodyRef.current = body;
    onDraftChange({ ...current, body });
    requestAnimationFrame(() => bodyRef.current?.setSelectionRange(0, 0));
  }, [accountSignature.status, skipSignature]);
  const lastInsertedSnippetIdRef = useRef<string | null>(null);
  const inlineSnippetQueryRef = useRef<LocalComposeInlineQuery | null>(null);
  const emojiQueryRef = useRef<LocalComposeInlineQuery | null>(null);
  const composeBodyRef = useRef<HTMLDivElement>(null);
  const [inlineEmojiQuery, setInlineEmojiQuery] =
    useState<LocalComposeInlineQuery | null>(null);
  const [inlineEmojiIndex, setInlineEmojiIndex] = useState(0);
  const [emojiCatalog, setEmojiCatalog] =
    useState<typeof import("../compose/emoji-catalog")>();
  const emojiButtonRef = useRef<HTMLButtonElement>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiPickerUsed, setEmojiPickerUsed] = useState(false);
  const needsEmojiCatalog = Boolean(inlineEmojiQuery) || emojiPickerOpen;
  useEffect(() => {
    if (!needsEmojiCatalog || emojiCatalog) return;
    let current = true;
    void import("../compose/emoji-catalog").then(
      (catalog) => {
        if (current) setEmojiCatalog(catalog);
      },
      (error) => console.error("Failed to load compose emoji catalog", error),
    );
    return () => {
      current = false;
    };
  }, [needsEmojiCatalog, emojiCatalog]);
  const inlineEmojiMatches =
    inlineEmojiQuery && emojiCatalog
      ? emojiCatalog.searchComposeEmojiInLocale(
          inlineEmojiQuery.query,
          locale,
          8,
        )
      : [];
  const toggleEmojiPicker = (open: boolean) => {
    if (open) setEmojiPickerUsed(true);
    setEmojiPickerOpen(open);
  };
  const introductionCycleRef = useRef<{
    recipients: LocalComposeRecipients;
    index: number;
  } | null>(null);
  const managedBccRef = useRef(new Set<string>());
  const recipientHistoryRef = useRef<{
    past: { recipients: LocalComposeRecipients; managed: string[] }[];
    future: { recipients: LocalComposeRecipients; managed: string[] }[];
  }>({ past: [], future: [] });
  const initialRecipientState = useRef(
    preserveExistingDraftRecipients
      ? JSON.stringify([draft.to, initialCcValue, initialBccValue])
      : null,
  );
  const previousRecipientHistoryKey = useRef(recipientHistoryKey);
  const waitingForDraftRecipients = useRef(false);
  useEffect(() => {
    const previous = previousRecipientHistoryKey.current;
    if (previous === recipientHistoryKey) return;
    previousRecipientHistoryKey.current = recipientHistoryKey;
    recipientHistoryRef.current = { past: [], future: [] };
    const previousPrefix = previous.slice(0, previous.lastIndexOf(":"));
    const nextPrefix = recipientHistoryKey.slice(
      0,
      recipientHistoryKey.lastIndexOf(":"),
    );
    const justSaved =
      previous.endsWith(":unsaved") && previousPrefix === nextPrefix;
    if (justSaved) return;
    setInvalidRecipientFields(new Set());
    managedBccRef.current = new Set();
    initialRecipientState.current = preserveExistingDraftRecipients
      ? JSON.stringify([draft.to, initialCcValue, initialBccValue])
      : null;
    waitingForDraftRecipients.current = true;
  }, [recipientHistoryKey]);
  const showReplySubject =
    !showSubject && replyHeaderExpanded && recipientFieldsExpanded;
  const toRecipients = splitRecipientAddresses(draft.to);
  const ccRecipients = splitRecipientAddresses(cc);
  const bccRecipients = splitRecipientAddresses(bcc);
  const recipientLimitExcess = recipientLimitBlocked
    ? excessRecipientCount({
        to: toRecipients,
        cc: ccRecipients,
        bcc: bccRecipients,
      })
    : 0;
  const allRecipients = [...toRecipients, ...ccRecipients, ...bccRecipients];
  const copyRecipientsIcon = (
    <IconCopy aria-hidden="true" className="mail-compose-copy-icon size-4" />
  );
  const externalRecipients = hasExternalRecipients(
    allRecipients,
    fromValue || accountEmail,
  );
  const paletteSenderEmail = fromValue || accountEmail;
  const paletteRecipientKey = [
    ...toRecipients,
    ...ccRecipients,
    ...bccRecipients,
  ].join("\n");
  useEffect(() => {
    publishComposeRecipients({
      recipients: paletteRecipientKey ? paletteRecipientKey.split("\n") : [],
      senderEmail: paletteSenderEmail,
    });
    return () => publishComposeRecipients(null);
  }, [paletteRecipientKey, paletteSenderEmail]);
  useEffect(() =>
    registerComposeRecipientHandler((command) => {
      const all = [...toRecipients, ...ccRecipients, ...bccRecipients];
      const removed = new Set(
        (command.kind === "external"
          ? externalRecipientsOf(all, paletteSenderEmail)
          : command.kind === "internal"
            ? internalRecipientsOf(all, paletteSenderEmail)
            : recipientsOnDomain(all, command.domain)
        ).map((email) => email.toLowerCase()),
      );
      if (removed.size === 0) return;
      const keep = (list: string[]) =>
        list.filter((email) => !removed.has(email.toLowerCase()));
      updateRecipientFields({
        to: keep(toRecipients),
        cc: keep(ccRecipients),
        bcc: keep(bccRecipients),
      });
    }),
  );
  useEffect(() =>
    registerComposeDraftCommandHandler((command) => {
      if (command === "send") {
        requestSend(false);
      } else if (command === "send-later") {
        openSendLater();
      } else if (command === "remind-me") {
        openReminder();
      } else if (command === "attach") {
        attachmentPickerRef.current?.openFilePicker();
      } else if (command === "insert-image") {
        attachmentPickerRef.current?.openImagePicker();
      } else {
        requestSend(Boolean(onSendAndMarkDoneLocal));
      }
    }),
  );
  const replySummary = visibleReplyRecipients(
    toRecipients,
    ccRecipients,
    bccRecipients,
  );
  const replyRecipientLabel = (email: string) => {
    const name = recipientNames?.get(email.toLowerCase());
    return name
      ? senderName(
          name,
          email,
          !mobileReply && replySummary.primary.length === 1,
        )
      : email;
  };
  const replyContact = mobileReply ? toRecipients[0] : undefined;
  const headerAddress = replyContact ?? fromValue;
  // A keyboard shortcut tip is noise where there is no keyboard or hover.
  const touchOnlyInput = useTouchOnlyInput();
  const canWriteWithAi = writeWithAiLab && Boolean(onWriteWithAi);
  useComposeViewport(composeFormRef, touchOnlyInput || mobileCompose);
  const bodyPlaceholder = isNoteToSelfDraft(
    { to: toRecipients, cc: ccRecipients, bcc: bccRecipients },
    accountEmail,
    draft.subject,
  )
    ? t("mail.compose.writeANote")
    : touchOnlyInput || mobileCompose
      ? t("mail.compose.sayHello")
      : t("mail.compose.aiHint");

  // The footer's copy depends on how much room the action pane has: the
  // reminder's "if no reply" words only fit on a wide pane, and the hover
  // clearance spells the date out once the window is compact.
  //
  // The action pane is the footer's full-width row (a plain flex child of the
  // sticky footer), so its width is the room the row has. Measuring the button
  // group inside it would measure the labels it gates instead of the space
  // they fit in, and that group is roughly constant at any window size.
  const actionPaneRef = useRef<HTMLElement | null>(null);
  const [actionPaneWidth, setActionPaneWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === "undefined" ? 0 : window.innerWidth,
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const measure = () => {
      setActionPaneWidth(
        actionPaneRef.current?.getBoundingClientRect().width ?? 0,
      );
      setViewportWidth(window.innerWidth);
    };
    measure();
    const element = actionPaneRef.current;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => measure());
    if (element && observer) observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const composeRootRef = useRef<HTMLElement | null>(null);
  function focusBody() {
    const caret = bodyRef.current;
    if (caret) {
      caret.focus();
      return;
    }
    composeRootRef.current
      ?.querySelector<HTMLElement>('[data-composer-field="body"]')
      ?.focus();
  }
  const hasAttachments = attachments.length > 0;
  useEffect(() => {
    const root = composeRootRef.current;
    const strip = root?.querySelector<HTMLElement>(".mail-compose-attachments");
    if (!root || !strip || !hasAttachments) return;
    const measure = () => {
      root.style.setProperty(
        "--mail-compose-attachments-content-height",
        `${strip.scrollHeight}px`,
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => measure());
    for (const child of Array.from(strip.children)) observer?.observe(child);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--mail-compose-attachments-content-height");
    };
  }, [hasAttachments, attachments]);

  // A reply is the one compose form where the footer's ⌘/enter handler sends
  // and marks the thread done, so that is also the form that advertises the
  // second route. `showSubject` is false exactly for replies.
  const isReplyCompose = !showSubject;
  // The one effective send-and-done decision. A press of the Send button
  // carries no modifiers, so this is both what the button does and what its
  // `+ Mark Done` adornment promises; the ⌘/enter handler reads the same
  // value, so the two advertised equivalents cannot disagree.
  const markDoneActive = composeSendMarksDone({
    isReply: isReplyCompose,
    sendAndDone: Boolean(sendAndDone),
    canMarkDone: Boolean(onSendAndMarkDoneLocal),
  });
  const submitLabel = scheduledAt
    ? t("mail.compose.schedule")
    : t("mail.compose.send");
  const submitTooltip = composeSubmitTooltip({
    sendLabel: submitLabel,
    markDoneLabel: t("mail.thread.markDoneAction"),
    isReply: isReplyCompose,
    sendAndDone: !scheduledAt && markDoneActive,
  });
  const remindSuffix =
    reminder && reminder.condition === "if-no-reply"
      ? composeRemindSuffix(actionPaneWidth, markDoneActive)
      : "none";
  const remindLabel = reminder
    ? `${t("mail.compose.remindWithDate", {
        date: formatReminderLabel(reminder.scheduledAt, locale),
      })}${
        remindSuffix === "if-no-reply"
          ? ` ${t("mail.compose.remindIfNoReply")}`
          : remindSuffix === "ellipsis"
            ? "…"
            : ""
      }`
    : t("mail.compose.remindMe");
  const shareDraftLabel = t("mail.compose.shareDraft");
  const shareDraftSplit = shareDraftLabel.indexOf(" ");
  const shareDraftPrefix =
    shareDraftSplit === -1
      ? shareDraftLabel
      : shareDraftLabel.slice(0, shareDraftSplit);
  const shareDraftSuffix =
    shareDraftSplit === -1 ? null : shareDraftLabel.slice(shareDraftSplit);
  const shareDraftSuffixVisible =
    composeShareDraftSuffixVisible(actionPaneWidth);
  const remindClearance =
    reminder && composeRemindClearanceShowsDate(viewportWidth, markDoneActive)
      ? `${formatReminderLabel(reminder.scheduledAt, locale)}${
          reminder.condition === "if-no-reply"
            ? ` ${t("mail.compose.remindIfNoReply")}`
            : ""
        }`
      : t("mail.compose.remindClearance");

  function currentRecipientSnapshot() {
    return {
      recipients: {
        to: [...toRecipients],
        cc: [...ccRecipients],
        bcc: [...bccRecipients],
      },
      managed: [...managedBccRef.current],
    };
  }

  function applyRecipientSnapshot(recipients: LocalComposeRecipients) {
    onDraftChange({ ...draft, to: recipients.to.join(", ") });
    setCc(recipients.cc.join(", "));
    setBcc(recipients.bcc.join(", "));
    onRecipientFieldsChange?.(recipients);
  }

  function updateRecipientFields(
    recipients: LocalComposeRecipients,
    managedChanges: string[] = [],
  ) {
    const history = recipientHistoryRef.current;
    history.past.push(currentRecipientSnapshot());
    if (history.past.length > 100) history.past.shift();
    history.future = [];
    for (const email of managedChanges)
      managedBccRef.current.add(email.toLowerCase());
    applyRecipientSnapshot(recipients);
  }

  function restoreRecipientHistory(direction: "undo" | "redo") {
    const history = recipientHistoryRef.current;
    const source = direction === "undo" ? history.past : history.future;
    const target = direction === "undo" ? history.future : history.past;
    const snapshot = source.pop();
    if (!snapshot) return;
    target.push(currentRecipientSnapshot());
    managedBccRef.current = new Set(snapshot.managed);
    introductionCycleRef.current = null;
    applyRecipientSnapshot(snapshot.recipients);
  }

  function moveRecipients(
    from: RecipientField,
    values: string[],
    target: RecipientField,
  ) {
    const recipients = {
      to: [...toRecipients],
      cc: [...ccRecipients],
      bcc: [...bccRecipients],
    };
    const requested = new Set(values.map((value) => value.toLowerCase()));
    values = recipients[from].filter((value) =>
      requested.has(value.toLowerCase()),
    );
    if (!values.length) return;
    const moving = new Set(values.map((value) => value.toLowerCase()));
    recipients[from] = recipients[from].filter(
      (value) => !moving.has(value.toLowerCase()),
    );
    for (const value of values) {
      if (
        !recipients[target].some(
          (existing) => existing.toLowerCase() === value.toLowerCase(),
        )
      ) {
        recipients[target].push(value);
      }
    }
    setRecipientFieldsExpanded(true);
    updateRecipientFields(
      recipients,
      from === "bcc" || target === "bcc" ? values : [],
    );
    requestAnimationFrame(() =>
      composeFormRef.current
        ?.querySelector<HTMLInputElement>(
          `input[data-composer-field="${target}"]`,
        )
        ?.focus(),
    );
  }

  useEffect(() => {
    if (waitingForDraftRecipients.current) {
      if (cc !== initialCcValue || bcc !== initialBccValue) return;
      waitingForDraftRecipients.current = false;
    }
    if (initialRecipientState.current !== null) {
      if (initialRecipientState.current === JSON.stringify([draft.to, cc, bcc]))
        return;
      initialRecipientState.current = null;
    }
    const next = applyAutoBcc(
      { to: toRecipients, cc: ccRecipients, bcc: bccRecipients },
      autoBccAddresses,
      autoBccExclusions,
      managedBccRef.current,
    );
    if (next.join(", ") !== bccRecipients.join(", ")) {
      setBcc(next.join(", "));
      onRecipientFieldsChange?.({
        to: toRecipients,
        cc: ccRecipients,
        bcc: next,
      });
    }
  }, [
    draft.to,
    cc,
    bcc,
    initialCcValue,
    initialBccValue,
    autoBccAddresses,
    autoBccExclusions,
    recipientHistoryKey,
  ]);

  function advanceIntroductionRecipients() {
    const cycle = introductionCycleRef.current ?? {
      recipients: {
        to: toRecipients,
        cc: ccRecipients,
        bcc: bccRecipients,
      },
      index: 0,
    };
    const { to, cc, bcc } = cycle.recipients;
    const eligibleCount = to.length + cc.length;
    if (to.length + cc.length + bcc.length < 2 || eligibleCount === 0) return;

    const index = introductionCycleRef.current ? cycle.index + 1 : 0;
    if (index >= eligibleCount) {
      introductionCycleRef.current = null;
      recipientFocusAfterExpandRef.current = "bcc";
      setRecipientFieldsExpanded(true);
      updateRecipientFields(cycle.recipients);
      return;
    }

    const next = introductionRecipients({ to, cc, bcc }, index);
    introductionCycleRef.current = { recipients: cycle.recipients, index };
    recipientFocusAfterExpandRef.current = "bcc";
    setRecipientFieldsExpanded(true);
    updateRecipientFields(next);
  }

  useEffect(() => {
    if (subjectExpanded && subjectFocusRef.current) {
      composeFormRef.current
        ?.querySelector<HTMLInputElement>(
          'input[data-composer-field="subject"]',
        )
        ?.focus();
      subjectFocusRef.current = false;
    }
  }, [subjectExpanded]);

  useEffect(() => {
    const handleComposeShortcut = (
      event: KeyboardEvent,
      info: KeyDispatchInfo,
    ) => {
      if (
        info.overlayOpen ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        emojiPickerOpen ||
        optionsSurface !== null ||
        pendingUndo !== null ||
        pendingEmptySubjectSend !== null ||
        pendingMissingAttachmentSend !== null ||
        pendingVariableSend !== null ||
        isSaving ||
        sendBlocked
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      const form = composeFormRef.current;
      const focusField = (field: LocalComposeField) => {
        const input = form?.querySelector<HTMLInputElement>(
          `input[data-composer-field="${field}"]`,
        );
        input?.focus();
        return Boolean(input);
      };

      if (event.shiftKey) {
        if (key === "o") {
          if (!showSubject && !replyHeaderExpanded) {
            replyFocusAfterExpandRef.current = "to";
            setReplyHeaderExpanded(true);
            if (!mobileReply) setRecipientFieldsExpanded(true);
          } else if (!focusField("to")) return;
        } else if (key === "f") {
          if (senderAliases.length) {
            if (!showSubject && !replyHeaderExpanded)
              setReplyHeaderExpanded(true);
            setRecipientFieldsExpanded(true);
            setFromOpen(true);
          } else if (onOpenFromPicker) onOpenFromPicker();
          else focusBody();
        } else if (key === "i") {
          advanceIntroductionRecipients();
        } else if (key === "?" || key === "/") {
          onWriteWithAi?.();
        } else if (key === "enter" && sendAndDone && showSubject) {
          form?.requestSubmit();
        } else if (key === "enter" && onSendAndMarkDoneLocal) {
          requestSend(true);
        } else if (key === "l" || key === "h") {
          if (key === "l" && sendInFlight) return;
          if (key === "l") {
            openSendLater();
          } else {
            openReminder();
          }
        } else if (key === "c" || key === "b") {
          const field = key === "c" ? "cc" : "bcc";
          if (!showSubject && !replyHeaderExpanded) {
            replyFocusAfterExpandRef.current = field;
            setReplyHeaderExpanded(true);
            setRecipientFieldsExpanded(true);
          } else if (recipientFieldsExpanded) {
            if (!focusField(field)) return;
          } else {
            recipientFocusAfterExpandRef.current = field;
            setRecipientFieldsExpanded(true);
          }
        } else if (key === "s") {
          if (!showSubject && !subjectExpanded) {
            if (!draft.subject && replySubject)
              onDraftChange({ ...draft, subject: replySubject });
            subjectFocusRef.current = true;
            setSubjectExpanded(true);
          } else if (!focusField("subject")) return;
        } else if (key === "u") {
          attachmentPickerRef.current?.openFilePicker();
        } else if (
          key === "," ||
          key === "<" ||
          key === "." ||
          key === ">" ||
          event.code === "Comma" ||
          event.code === "Period"
        ) {
          if (sendInFlight) return;
          onDiscard();
        } else {
          return;
        }
      } else if (key === "j") {
        if (isMailLabEnabled("writeWithAi")) onWriteWithAi?.();
      } else if (
        key === ";" &&
        onOpenSnippetPicker &&
        isMailLabEnabled("snippets")
      ) {
        onOpenSnippetPicker();
      } else if (key === "s" && shareDraft) {
        if (!shareDraft.disabled) shareDraft.onOpen();
      } else if (key === "/") {
        // The editor would otherwise swallow it; the workspace moves the draft
        // to its own window and opens search.
        requestPopOutDraftAndSearch();
      } else if (key === "o") {
        // Swallow the browser's open-file dialog while composing, but let the
        // key through: in the body it opens the text color picker.
        event.preventDefault();
        return;
      } else {
        return;
      }

      event.preventDefault();
    };

    return registerKeyHandler(handleComposeShortcut, {
      editable: true,
      priority: 10,
    });
  }, [
    advanceIntroductionRecipients,
    attachments,
    bccRecipients,
    ccRecipients,
    draft,
    focusBody,
    onDiscard,
    onOpenFromPicker,
    senderAliases.length,
    onOpenSnippetPicker,
    onSendAndMarkDoneLocal,
    onWriteWithAi,
    emojiPickerOpen,
    optionsSurface,
    pendingEmptySubjectSend,
    pendingMissingAttachmentSend,
    pendingVariableSend,
    isSaving,
    sendBlocked,
    sendInFlight,
    sendAndDone,
    showSubject,
    subjectExpanded,
    replySubject,
    replyHeaderExpanded,
    onDraftChange,
    toRecipients,
    shareDraft,
  ]);

  useEffect(() => {
    if (!closeRequestRef) return;
    closeRequestRef.current = closeDraft;
    return () => {
      closeRequestRef.current = null;
    };
  });

  useEffect(() => {
    const handleUnfocusedEscape = (
      event: KeyboardEvent,
      info: KeyDispatchInfo,
    ) => {
      if (
        info.overlayOpen ||
        event.defaultPrevented ||
        !(
          event.key === "Escape" ||
          (backtickEscape &&
            event.key === "`" &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey)
        ) ||
        event.isComposing ||
        optionsSurface !== null
      ) {
        return;
      }

      const form = composeFormRef.current;
      if (event.target instanceof Node && form?.contains(event.target)) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      // An inline reply stays open; Escape elsewhere on the page is not ours.
      if (staysOpenOnEscape && event.key === "Escape") return;

      event.preventDefault();
      closeDraft();
    };

    return registerKeyHandler(handleUnfocusedEscape);
  }, [
    attachments,
    autoBccAddresses,
    autoBccExclusions,
    backtickEscape,
    bcc,
    cc,
    draft,
    onClose,
    optionsSurface,
    isSaving,
    staysOpenOnEscape,
    windowMode,
  ]);

  useEffect(() => {
    if (replyHeaderExpanded && replyFocusAfterExpandRef.current) {
      composeFormRef.current
        ?.querySelector<HTMLInputElement>(
          `input[data-composer-field="${replyFocusAfterExpandRef.current}"]`,
        )
        ?.focus();
      replyFocusAfterExpandRef.current = null;
    }
    if (recipientFieldsExpanded) recipientFocusAfterExpandRef.current = null;
  }, [recipientFieldsExpanded, replyHeaderExpanded]);

  useEffect(() => {
    setCc(initialCcValue);
    setBcc(initialBccValue);
    if (initialCcValue || initialBccValue) setRecipientFieldsExpanded(true);
  }, [initialBccValue, initialCcValue]);

  const visibleDeferredOptions: readonly Omit<SendLaterSuggestion, "id">[] =
    optionsSurface === null
      ? []
      : (() => {
          const dates = getDeferredDates(
            locale,
            reminderTime,
            reminderDays,
            reminderWeekdaysOnly,
          );
          const deferredOptions: readonly Omit<SendLaterSuggestion, "id">[] =
            optionsSurface === "send-later"
              ? [
                  {
                    label: dates.sendLaterEarly
                      ? t("mail.compose.sendLaterThisMorning")
                      : t("mail.compose.sendLaterTomorrowMorning"),
                    date: dates.tomorrowMorning.label,
                    scheduledAt: dates.tomorrowMorning.scheduledAt,
                  },
                  {
                    label: dates.sendLaterEarly
                      ? t("mail.compose.sendLaterThisAfternoon")
                      : t("mail.compose.sendLaterTomorrowAfternoon"),
                    date: dates.tomorrowAfternoon.label,
                    scheduledAt: dates.tomorrowAfternoon.scheduledAt,
                  },
                  ...(dates.sendLaterMonday
                    ? [
                        {
                          label: t("mail.compose.sendLaterMondayMorning"),
                          date: dates.mondayMorning.label,
                          scheduledAt: dates.mondayMorning.scheduledAt,
                        },
                      ]
                    : []),
                ]
              : [
                  {
                    label:
                      reminderDays === 2 && reminderWeekdaysOnly
                        ? t("mail.compose.remindInTwoWeekdays")
                        : getComposeDateFormatter(
                            locale,
                            "long-weekday-date",
                          ).format(dates.reminderDefault.scheduledAt),
                    date: dates.reminderDefault.label,
                    scheduledAt: dates.reminderDefault.scheduledAt,
                  },
                  {
                    label: t("mail.compose.remindTomorrow"),
                    date: dates.reminderTomorrow.label,
                    scheduledAt: dates.reminderTomorrow.scheduledAt,
                  },
                  {
                    label: t("mail.compose.remindOnMonday"),
                    date: dates.reminderMonday.label,
                    scheduledAt: dates.reminderMonday.scheduledAt,
                  },
                  {
                    label: dates.reminderThisWeekend.nextWeek
                      ? getComposeDateFormatter(
                          locale,
                          "long-weekday-date",
                        ).format(dates.reminderThisWeekend.scheduledAt)
                      : t("mail.compose.remindThisWeekend"),
                    date: dates.reminderThisWeekend.label,
                    scheduledAt: dates.reminderThisWeekend.scheduledAt,
                  },
                ];

          const deferredNow = new Date();
          const laterAt = new Date(deferredNow.getTime() + 4 * 60 * 60 * 1000);
          laterAt.setMinutes(0, 0, 0);
          const laterLabel = formatReminderDateLabel(
            laterAt,
            locale,
            deferredNow,
          );
          const hiddenDeferredOptions = [
            { label: "a few hours", date: laterLabel, scheduledAt: laterAt },
            {
              label:
                laterAt.toDateString() === deferredNow.toDateString()
                  ? "later today"
                  : "later",
              date: laterLabel,
              scheduledAt: laterAt,
            },
          ];
          const typedDeferredOptions = suggestTypedTimes(reminderQuery, {
            now: deferredNow,
            locale,
            defaultTime:
              optionsSurface === "send-later" ? "08:00" : reminderTime,
            weekdaysOnly:
              optionsSurface === "send-later" ? false : reminderWeekdaysOnly,
          })
            .filter((suggestion) => !suggestion.someday)
            .map((suggestion) => ({
              label: suggestion.label,
              date: suggestion.timezoneConverted
                ? formatZonedTimeLabel(suggestion.date, locale)
                : formatReminderDateLabel(suggestion.date, locale, deferredNow),
              scheduledAt: suggestion.date,
            }));
          return mergeTimeChoices({
            query: reminderQuery,
            defaults: deferredOptions,
            hidden: hiddenDeferredOptions,
            parsed: typedDeferredOptions,
            title: (option) => option.label,
            key: (option) => String(option.scheduledAt.getTime()),
          });
        })();

  useEffect(() => {
    if (!optionsOpen || !visibleDeferredOptions.length) return;
    optionsListRef.current[highlightedOptionIndex]?.scrollIntoView?.({
      block: "nearest",
    });
  }, [optionsOpen, highlightedOptionIndex, visibleDeferredOptions.length]);

  function selectDeferredOption(suggestion: SendLaterSuggestion) {
    if (!onSelectDeferredAction || !optionsSurface) return;
    if (optionsSurface === "send-later" && sendInFlight) return;
    if (optionsSurface === "send-later" && !attachmentsAllowAction()) return;

    if (optionsSurface === "send-later" && !sendLaterRecipientsValid()) {
      setOptionsSurface(null);
      setReminderQuery("");
      return;
    }

    const { scheduledAt } = suggestion;
    if (optionsSurface === "send-later") {
      setScheduledAt(scheduledAt);
      onScheduledSendChange?.(scheduledAt);
    } else {
      onSelectDeferredAction(draft, {
        kind: "remind-me",
        scheduledAt,
        condition: replyRule,
      });
    }
    if (optionsSurface === "remind-me") {
      saveMailSetting("lastReminder", {
        label: suggestion.label,
        scheduledAt: scheduledAt.toISOString(),
        keepUntilRemoved: false,
        replyRule,
      });
    }
    setOptionsSurface(null);
    setReminderQuery("");
  }

  // Rewrites the field in place so React sees the DOM already matching state
  // and keeps the caret after the replacement.
  function applyTypedReplacement(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const field = event.currentTarget;
    const inputEvent = event.nativeEvent as InputEvent;
    const inserted = inputEvent.data;
    const caret = field.selectionStart;
    if (caret === null || inputEvent.isComposing) return field.value;
    if (caret !== field.selectionEnd) return field.value;

    const replaced = typedReplacement(field.value, caret, inserted);
    if (!replaced) return field.value;
    lastReplacementRef.current = {
      field,
      typed: { value: field.value, caret },
      replaced: replaced.value,
    };
    field.value = replaced.value;
    field.setSelectionRange(replaced.caret, replaced.caret);
    return replaced.value;
  }

  function typedReplacement(
    value: string,
    caret: number,
    inserted: string | null | undefined,
  ) {
    if (isReplacementTrigger(inserted)) {
      const replaced = replaceTypedSequence(value, caret);
      if (replaced) return replaced;
      // A trigger with no typographic rule (for example a plain period) falls
      // through to autocorrect so `teh.` can still become `the.`.
    }
    if (autocorrectEnabled && isAutocorrectBoundary(inserted))
      return findAutocorrectReplacement(value, caret, { locale });
    return null;
  }

  // The editor reports whole-body changes, so a typed character is recognized
  // as a one-character insertion just before a collapsed caret.
  function replaceTypedBodyText(previous: string, value: string, end: number) {
    const caret = bodyRef.current;
    const editor = bodyEditorRef.current;
    if (!caret || !editor || editor.view.composing) return false;
    if (end < 1 || value.length !== previous.length + 1) return false;
    const inserted = value[end - 1];
    if (
      !isReplacementTrigger(inserted) &&
      !(autocorrectEnabled && isAutocorrectBoundary(inserted))
    )
      return false;
    if (value.slice(0, end - 1) + value.slice(end) !== previous) return false;
    const replaced = typedReplacement(value, end, inserted);
    if (!replaced) return false;
    lastReplacementRef.current = {
      field: "body",
      typed: { value, caret: end },
      replaced: replaced.value,
    };
    editBody(() => {
      caret.setValue(replaced.value);
      caret.setSelectionRange(replaced.caret, replaced.caret);
    });
    return true;
  }

  function undoTypedBodyReplacement(event: ReactKeyboardEvent<HTMLElement>) {
    const last = lastReplacementRef.current;
    if (["Meta", "Alt", "Control", "Shift"].includes(event.key)) return false;
    lastReplacementRef.current = null;
    const caret = bodyRef.current;
    if (
      event.key !== "Backspace" ||
      !last ||
      last.field !== "body" ||
      !caret ||
      caret.value !== last.replaced
    )
      return false;
    event.preventDefault();
    event.stopPropagation();
    editBody(() => {
      caret.setValue(last.typed.value);
      caret.setSelectionRange(last.typed.caret, last.typed.caret);
    });
    return true;
  }

  /** Marks the editor change `apply` makes as ours so it is not read as typing. */
  function editBody(apply: () => void) {
    programmaticBodyEditRef.current = true;
    apply();
    // The editor reports its change in a microtask queued during `apply`; an
    // edit that changed nothing must not leave the mark on the next keystroke.
    queueMicrotask(() => {
      programmaticBodyEditRef.current = false;
    });
  }

  function handleRichBodyChange(next: ComposeRichBodyValue) {
    pendingSeededBodyRef.current = null;
    const previous = editorBodyRef.current ?? latestDraftRef.current.body;
    editorBodyRef.current = next.body;
    const typed = !programmaticBodyEditRef.current;
    programmaticBodyEditRef.current = false;
    const start = bodyRef.current?.selectionStart ?? next.body.length;
    const collapsed = bodyEditorRef.current?.state.selection.empty ?? true;
    if (typed && collapsed && replaceTypedBodyText(previous, next.body, start))
      return;
    if (
      onActiveDate &&
      calendarLab &&
      typed &&
      collapsed &&
      !readOnly &&
      !phoneViewport &&
      !duoCompose &&
      windowMode !== "pop-out" &&
      !bodyEditorRef.current?.view.composing &&
      next.body.length > previous.length
    ) {
      const day = composeDateAtCaret(next.body, start, new Date());
      if (day && followedDateRef.current !== day) onActiveDate(day);
      followedDateRef.current = day;
    }
    updateBody(next, start, collapsed);
  }

  // Edits go through the editor so formatting around them survives. Before
  // the editor exists the plain body is the whole draft.
  function replaceBodyText(start: number, end: number, text: string) {
    const caret = bodyRef.current;
    if (caret) {
      editBody(() => caret.replace(start, end, text));
      caret.focus();
      return;
    }
    const body = draft.body.slice(0, start) + text + draft.body.slice(end);
    updateBody({ body }, start + text.length, true);
  }

  // Backspace straight after a replacement restores the characters typed.
  function undoTypedReplacement(
    event: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const last = lastReplacementRef.current;
    if (["Meta", "Alt", "Control", "Shift"].includes(event.key)) return false;
    lastReplacementRef.current = null;
    const field = event.currentTarget;
    if (
      event.key !== "Backspace" ||
      !last ||
      last.field !== field ||
      field.value !== last.replaced
    )
      return false;
    event.preventDefault();
    // The prototype setter bypasses React's value tracker so the input event
    // is seen as a change.
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(field),
      "value",
    )?.set?.call(field, last.typed.value);
    field.setSelectionRange(last.typed.caret, last.typed.caret);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  function updateBody(
    value: ComposeRichBodyValue,
    start: number,
    collapsed: boolean,
  ) {
    const { body } = value;
    const next: LocalMailDraft = { ...latestDraftRef.current, body };
    if (value.bodyHtml === undefined) delete next.bodyHtml;
    else next.bodyHtml = value.bodyHtml;
    latestDraftRef.current = next;
    onDraftChange(next);

    const nextSnippetQuery = collapsed
      ? findSnippetTrigger(body.slice(0, start))
      : null;
    if (!sameInlineQuery(inlineSnippetQueryRef.current, nextSnippetQuery)) {
      inlineSnippetQueryRef.current = nextSnippetQuery;
      onInlineSnippetLookup?.(nextSnippetQuery);
    }

    const nextEmojiQuery = collapsed ? findInlineQuery(body, start) : null;
    if (!sameInlineQuery(emojiQueryRef.current, nextEmojiQuery)) {
      emojiQueryRef.current = nextEmojiQuery;
      setInlineEmojiQuery(nextEmojiQuery);
      setInlineEmojiIndex(0);
    }
  }

  function swapBodySignature(previous: string, next: string) {
    const body = swapComposeSignature(draft.body, composeKind, previous, next);
    if (body === draft.body) return;
    const caret = bodyRef.current;
    if (caret && draft.bodyHtml) editBody(() => caret.setValue(body));
    else onDraftChange({ ...draft, body });
  }

  function insertAtCaret(text: string) {
    const caret = bodyRef.current;
    const start = caret?.selectionStart ?? draft.body.length;
    const end = caret?.selectionEnd ?? draft.body.length;
    const prefix = start > 0 && draft.body[start - 1] !== "\n" ? "\n" : "";
    const suffix = end < draft.body.length ? "\n" : "";
    replaceBodyText(start, end, prefix + text + suffix);
  }

  // An emoji is inserted exactly where the caret is, with no surrounding
  // newlines, so it can sit inside a sentence.
  function insertEmojiAtCaret(value: string) {
    const caret = bodyRef.current;
    const start = caret?.selectionStart ?? draft.body.length;
    const end = caret?.selectionEnd ?? draft.body.length;
    replaceBodyText(start, end, value);
  }

  function selectInlineEmoji(emoji: ComposeEmoji) {
    const query = emojiQueryRef.current;
    const caret = bodyRef.current;
    if (
      !query ||
      !caret ||
      caret.selectionStart !== query.end ||
      caret.selectionEnd !== query.end ||
      draft.body.slice(query.start, query.end) !== `:${query.query}`
    )
      return;
    emojiQueryRef.current = null;
    setInlineEmojiQuery(null);
    replaceBodyText(
      query.start,
      query.end,
      applyComposeEmojiTone(emoji.value, emojiTone),
    );
  }

  useEffect(() => {
    if (!snippetToInsert) {
      lastInsertedSnippetIdRef.current = null;
      return;
    }
    if (lastInsertedSnippetIdRef.current === snippetToInsert.id) return;

    lastInsertedSnippetIdRef.current = snippetToInsert.id;
    const snippetBody = resolveSnippetVariables(snippetToInsert.body, {
      ...(toRecipients[0] !== undefined ? { recipient: toRecipients[0] } : {}),
      ...(snippetSender ? { sender: snippetSender } : {}),
    });
    const caret = bodyRef.current;
    const inlineQuery = inlineSnippetQueryRef.current;
    const replaceInlineQuery =
      inlineQuery !== null &&
      draft.body.slice(inlineQuery.start, inlineQuery.end) ===
        `;${inlineQuery.query}`;
    const start = replaceInlineQuery
      ? inlineQuery.start
      : (caret?.selectionStart ?? draft.body.length);
    const end = replaceInlineQuery
      ? inlineQuery.end
      : (caret?.selectionEnd ?? draft.body.length);
    const prefix =
      !replaceInlineQuery && start > 0 && draft.body[start - 1] !== "\n"
        ? "\n"
        : "";
    const suffix =
      !replaceInlineQuery &&
      end < draft.body.length &&
      snippetBody &&
      !snippetBody.endsWith("\n")
        ? "\n"
        : "";
    if (replaceInlineQuery) {
      inlineSnippetQueryRef.current = null;
      onInlineSnippetLookup?.(null);
    }
    replaceBodyText(start, end, prefix + snippetBody + suffix);
    onSnippetInserted?.(snippetToInsert.id);
  }, [
    draft,
    onDraftChange,
    onInlineSnippetLookup,
    onSnippetInserted,
    snippetSender,
    snippetToInsert,
    toRecipients,
  ]);

  function attachmentsAllowAction() {
    if (!attachments.length) return true;
    setAttachmentWarning(true);
    return false;
  }

  async function updateAttachments(files: File[], folders: string[] = []) {
    const existing = new Set(latestAttachmentsRef.current);
    const { accepted, blocked, empty } = classifyAttachments(
      files.filter((file) => !existing.has(file)),
    );
    const nextFiles = [
      ...files.filter((file) => existing.has(file)),
      ...accepted,
    ];
    const tooLarge = attachmentsExceedLimit(nextFiles, 25);
    let persistenceFailed = false;
    if (!tooLarge) {
      // Show the card as soon as the file is accepted. Local recovery may still
      // be opening its store, and a cache that is not ready yet must never
      // reject a supported file the composer can already send.
      latestAttachmentsRef.current = nextFiles;
      setAttachments(nextFiles);
      const persistence = attachmentPersistenceRef.current
        .catch(() => {})
        .then(async () => {
          await onAttachmentsChange?.(nextFiles);
        });
      attachmentPersistenceRef.current = persistence;
      try {
        await persistence;
      } catch {
        persistenceFailed = true;
      }
    }
    const messages: string[] = [];
    // empty file.
    if (folders.length) messages.push(t("mail.compose.attachmentFolder"));
    if (blocked.length && empty.length) {
      messages.push(
        t("mail.compose.attachmentsBlockedOrEmpty", {
          count: blocked.length + empty.length,
        }),
      );
    } else if (blocked.length) {
      const firstBlocked = blocked[0];
      messages.push(
        blocked.length === 1 && firstBlocked
          ? t("mail.compose.attachmentBlocked", { name: firstBlocked.name })
          : t("mail.compose.attachmentsBlocked", { count: blocked.length }),
      );
    } else if (empty.length) {
      const firstEmpty = empty[0];
      messages.push(
        empty.length === 1 && firstEmpty
          ? t("mail.compose.attachmentEmpty", { name: firstEmpty.name })
          : t("mail.compose.attachmentsEmpty", { count: empty.length }),
      );
    }
    if (tooLarge) {
      // Keep the inline notice when no handler is wired, so a caller that omits
      // the optional prop still surfaces the over-limit warning; the shared
      // "Sorry!" dialog replaces it when a handler is present.
      if (onAttachmentsTooLarge) onAttachmentsTooLarge();
      else messages.push(t("mail.compose.attachmentsTooLarge"));
    }
    setAttachmentRejection(
      messages.join(" ") ||
        (persistenceFailed ? t("mail.compose.attachmentUploadFailed") : null),
    );
  }

  function updateAttachmentsFromRendered(files: File[]) {
    const removed = new Set(
      attachments.filter((file) => !files.includes(file)),
    );
    const added = files.filter((file) => !attachments.includes(file));
    const latest = latestAttachmentsRef.current;
    void updateAttachments([
      ...latest.filter((file) => !removed.has(file)),
      ...added.filter((file) => !latest.includes(file)),
    ]);
  }

  function markRecipientInvalid(field: RecipientField) {
    setInvalidRecipientFields((previous) =>
      previous.has(field) ? previous : new Set(previous).add(field),
    );
  }

  function handleInvalidRecipient(field: RecipientField) {
    const input = composeFormRef.current?.querySelector<HTMLInputElement>(
      `input[data-composer-field="${field}"]`,
    );
    if (input?.value.trim()) markRecipientInvalid(field);
  }

  function handleRecipientInputChange(field: RecipientField, value: string) {
    const address = normalizeRecipientAddress(value);
    if (!value.trim() || isValidRecipientAddress(address)) {
      setInvalidRecipientFields((previous) => {
        if (!previous.has(field)) return previous;
        const next = new Set(previous);
        next.delete(field);
        return next;
      });
    }
    onPendingRecipientChange?.(field, value);
  }

  function recipientInput(field: RecipientField) {
    return composeFormRef.current?.querySelector<HTMLInputElement>(
      `input[data-composer-field="${field}"]`,
    );
  }

  function unfinishedRecipientText(field: RecipientField) {
    return recipientInput(field)?.value ?? pendingRecipients?.[field] ?? "";
  }

  function alertInvalidRecipient(field: RecipientField) {
    if (!showSubject && !replyHeaderExpanded) setReplyHeaderExpanded(true);
    if (field !== "to") setRecipientFieldsExpanded(true);
    invalidRecipientAlertFieldRef.current = field;
    setPendingRecipientAlert("invalid");
  }

  function invalidChipField(recipients: LocalComposeRecipients) {
    return (["to", "cc", "bcc"] as const).find((field) =>
      recipients[field].some(
        (address) =>
          !isValidRecipientAddress(normalizeRecipientAddress(address)),
      ),
    );
  }

  // Reads the outstanding (uncommitted) recipient inputs and returns the first field whose typed or
  // highlighted value is not a valid address, without mutating any state. Mirrors the read inside
  // `recipientsForSend` so the send-time alert and the field warning agree on what is invalid.
  function outstandingRecipientField(): RecipientField | null {
    for (const field of ["to", "cc", "bcc"] as const) {
      const input = recipientInput(field);
      const raw = unfinishedRecipientText(field).trim();
      if (!raw) continue;
      const activeId = input?.getAttribute("aria-activedescendant");
      const suggestion = activeId
        ? document
            .getElementById(activeId)
            ?.getAttribute("data-recipient-email")
        : null;
      const value = normalizeRecipientAddress(suggestion || raw).toLowerCase();
      if (!isValidRecipientAddress(value)) return field;
    }
    return null;
  }

  function recipientsForSend(): LocalComposeRecipients | null {
    const recipients = {
      to: [...toRecipients],
      cc: [...ccRecipients],
      bcc: [...bccRecipients],
    };
    for (const field of ["to", "cc", "bcc"] as const) {
      const input = recipientInput(field);
      const raw = unfinishedRecipientText(field).trim();
      if (!raw) continue;
      const activeId = input?.getAttribute("aria-activedescendant");
      const suggestion = activeId
        ? document
            .getElementById(activeId)
            ?.getAttribute("data-recipient-email")
        : null;
      const value = normalizeRecipientAddress(suggestion || raw).toLowerCase();
      if (!isValidRecipientAddress(value)) {
        markRecipientInvalid(field);
        input?.focus();
        return null;
      }
      if (
        !recipients[field].some((address) => address.toLowerCase() === value)
      ) {
        recipients[field].push(value);
      }
    }
    if (
      initialRecipientState.current === null ||
      (["to", "cc", "bcc"] as const).some((field) =>
        unfinishedRecipientText(field).trim(),
      )
    )
      recipients.bcc = applyAutoBcc(
        recipients,
        autoBccAddresses,
        autoBccExclusions,
        managedBccRef.current,
      );
    const result = sendingAsAlias
      ? { ...recipients, from: fromValue }
      : recipients;
    return managedBccRef.current.size
      ? { ...result, managedAutoBcc: [...managedBccRef.current] }
      : result;
  }

  // Escape in an inline reply or forward only moves focus back to the conversation; the
  // reply stays open until the conversation itself is left.
  function focusInlineReplyMessage() {
    const form = composeFormRef.current;
    const messages = (
      form?.closest(".mail-thread-pane") ?? form?.closest(".mail-thread-layout")
    )?.querySelectorAll<HTMLElement>("[data-thread-message-focus]");
    const message = messages?.item(messages.length - 1);
    if (!message) return false;
    message.focus();
    return true;
  }

  function closeDraft() {
    if (isSaving || sendBlocked || pendingUndo) return;
    // The editor reports a keystroke to the parent in a microtask, and the
    // parent re-renders after that. An Escape in the same beat closes before
    // the fresh draft reaches this prop, so read the live draft the editor
    // already recorded or the body typed a moment ago is discarded.
    const closingDraft = latestDraftRef.current;
    const unfinished = { to: "", cc: "", bcc: "" };
    for (const field of ["to", "cc", "bcc"] as const) {
      unfinished[field] = unfinishedRecipientText(field);
    }
    if (
      Object.values(unfinished).some(
        (value) =>
          value.trim() &&
          !isValidRecipientAddress(
            normalizeRecipientAddress(value).toLowerCase(),
          ),
      )
    ) {
      onClose?.(
        { ...closingDraft, to: toRecipients.join(", ") },
        {
          to: [...toRecipients],
          cc: [...ccRecipients],
          bcc: [...bccRecipients],
        },
        attachments,
        unfinished,
      );
      return;
    }
    const recipients = recipientsForSend();
    if (!recipients) return;
    if (attachments.length)
      onClose?.(
        { ...closingDraft, to: recipients.to.join(", ") },
        recipients,
        attachments,
      );
    else
      onClose?.({ ...closingDraft, to: recipients.to.join(", ") }, recipients);
  }

  function sendLaterRecipientsValid() {
    if (hasInvalidRecipient) return false;
    const invalidField = outstandingRecipientField();
    if (invalidField) {
      alertInvalidRecipient(invalidField);
      return false;
    }
    const recipients = recipientsForSend();
    if (!recipients) return false;
    const invalidChip = invalidChipField(recipients);
    if (invalidChip) {
      alertInvalidRecipient(invalidChip);
      return false;
    }
    if (
      !recipients.to.length &&
      !recipients.cc.length &&
      !recipients.bcc.length
    ) {
      if (!showSubject && !replyHeaderExpanded) {
        replyFocusAfterExpandRef.current = "to";
        setReplyHeaderExpanded(true);
      }
      setPendingRecipientAlert("empty");
      return false;
    }
    return true;
  }

  function openSendLater() {
    if (!sendLaterRecipientsValid()) return;
    setHighlightedOptionIndex(0);
    setOptionsSurface("send-later");
  }

  function requestSend(
    markDone = false,
    confirmed = false,
    confirmedVariable = false,
    confirmedMissingAttachment = false,
  ) {
    if (sendBlocked || pendingUndo || hasInvalidRecipient) return;
    if (sendInFlight || sendClaimRef.current) return;
    const invalidField = outstandingRecipientField();
    if (invalidField) {
      alertInvalidRecipient(invalidField);
      return;
    }
    const recipients = recipientsForSend();
    if (!recipients) return;
    const invalidChip = invalidChipField(recipients);
    if (invalidChip) {
      alertInvalidRecipient(invalidChip);
      return;
    }
    if (
      !recipients.to.length &&
      !recipients.cc.length &&
      !recipients.bcc.length
    ) {
      if (!showSubject && !replyHeaderExpanded) {
        replyFocusAfterExpandRef.current = "to";
        setReplyHeaderExpanded(true);
      }
      setPendingRecipientAlert("empty");
      return;
    }
    if (
      !confirmed &&
      hasEmptyMailSubject(draft.subject || (!showSubject && replySubject) || "")
    ) {
      setPendingEmptySubjectSend(markDone ? "done" : "send");
      return;
    }
    // Gmail's own ceiling, checked before the message leaves the composer so an
    // over-limit send names the overflow instead of failing late.
    const excessRecipients = excessRecipientCount(recipients);
    setRecipientLimitBlocked(excessRecipients > 0);
    if (excessRecipients > 0) return;

    const mention = findMissingAttachmentMention(
      draft.subject,
      draft.body,
      activeSignatureText,
      !showSubject,
    );
    if (!confirmedMissingAttachment && !attachments.length && mention) {
      setPendingMissingAttachmentSend({
        markDone,
        confirmedSubject: confirmed,
        mention,
      });
      return;
    }
    const variable = findUnreplacedVariable(
      showSubject ? draft.subject : "",
      draft.body,
    );
    if (!confirmedVariable && variable) {
      setPendingVariableSend({
        markDone,
        confirmedSubject: confirmed,
        variable,
      });
      return;
    }
    sendClaimRef.current = true;
    queueMicrotask(() => {
      sendClaimRef.current = false;
    });
    const message = withRichSignature({
      ...draft,
      to: recipients.to.join(", "),
    });
    if (scheduledAt && onSelectDeferredAction) {
      if (!attachmentsAllowAction()) return;
      const schedule = () => {
        if (scheduledAt.getTime() <= Date.now()) {
          setSendNotice(t("mail.compose.scheduledTimePassed"));
          return;
        }
        onSelectDeferredAction(message, {
          kind: "send-later",
          scheduledAt,
          recipients,
        });
      };
      if (undoSend) {
        setSendNotice(null);
        setPendingUndo({
          run: schedule,
          markDone: false,
          scheduled: true,
          deadline: createUndoSendDeadline(),
        });
      } else schedule();
      return;
    }
    const dispatch = () => {
      const { sendLocal, sendAndMarkDoneLocal } = sendHandlersRef.current;
      if (markDone && sendAndMarkDoneLocal) {
        if (attachments.length)
          sendAndMarkDoneLocal(message, recipients, attachments);
        else sendAndMarkDoneLocal(message, recipients);
      } else if (attachments.length)
        sendLocal(message, recipients, attachments);
      else sendLocal(message, recipients);
    };
    if (undoSend) {
      setSendNotice(null);
      setPendingUndo({
        run: dispatch,
        markDone,
        deadline: createUndoSendDeadline(),
      });
    } else dispatch();
  }

  const proceedAnywayLabel = scheduledAt
    ? t("mail.compose.scheduleAnyway")
    : t("mail.compose.sendAnyway");

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The Submit button is `type="submit"`, so this is the press the button's
    // label describes. Sending without the decision would leave a thread in
    // the inbox that the button said it would clear.
    requestSend(markDoneActive);
  }

  function clearFieldFocusUnlessNextField(event: FocusEvent<HTMLElement>) {
    const nextField =
      event.relatedTarget instanceof HTMLElement
        ? event.relatedTarget.dataset.composerField
        : undefined;
    if (
      nextField !== "to" &&
      nextField !== "cc" &&
      nextField !== "bcc" &&
      nextField !== "subject" &&
      nextField !== "body"
    ) {
      onFocusedFieldChange(null);
    }
  }

  const availabilityMenu = calendarLab ? (
    <ComposeAvailabilityMenuContent
      submenu={mobileCompose}
      labels={{
        createBookingPage: t("mail.compose.createBookingPage"),
        insertFreeTimes: t("mail.compose.insertFreeTimes"),
        insertFreeTimesAndLink: t("mail.compose.insertFreeTimesAndLink"),
      }}
      bookingPages={bookingPages}
      onSelectBookingPage={(page) => {
        insertAtCaret(formatBookingLinkText(bookingPageAbsoluteUrl(page.id)));
        void onMarkBookingPageUsed?.(page.id);
      }}
      onCreateBookingPage={
        onSaveBookingPage
          ? () => {
              setBookingEditorUsed(true);
              setBookingEditorOpen(true);
            }
          : undefined
      }
      onInsertFreeTimes={() => {
        onRequestAvailability?.();
        setAvailabilityMode("plainText");
        setAvailabilityOpen(true);
      }}
      onInsertFreeTimesAndLink={
        onCreateBookingLink
          ? () => {
              onRequestAvailability?.();
              setAvailabilityMode("link");
              setAvailabilityOpen(true);
            }
          : undefined
      }
    />
  ) : null;

  return (
    <>
      <form
        {...(windowMode === "inline"
          ? {}
          : { ...composeSurface, ...composeDialogPart })}
        ref={composeFormRef}
        aria-busy={isSaving}
        aria-label={
          readOnly
            ? t("mail.compose.sharedDraft")
            : showSubject
              ? t("mail.compose.title")
              : t("mail.compose.draft")
        }
        className={[
          "mail-compose-overlay",
          windowMode === "inline" && "mail-compose-overlay--inline",
          showSubject && "mail-compose-overlay--new",
          showSubject &&
            searchSurface &&
            "mail-compose-overlay--filtered-search",
        ]
          .filter(Boolean)
          .join(" ")}
        data-window-mode={windowMode}
        data-mobile-compose={mobileCompose || undefined}
        data-mobile-reply={
          mobileReply ? (replyHeaderExpanded ? "sheet" : "dock") : undefined
        }
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          if (!isSaving) event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          if (isSaving) return;
          // A dropped folder arrives as a zero-byte File, which would read as an
          // folder notice instead of "has no content".
          const folders: string[] = [];
          const files: File[] = [];
          // A real drop always carries `items`, but a partial/synthetic
          // DataTransfer may omit it; fall through to `files` instead of
          // throwing before the drop is attached.
          for (const item of Array.from(event.dataTransfer.items ?? [])) {
            const entry = item.webkitGetAsEntry?.();
            if (entry?.isDirectory) {
              folders.push(entry.name);
              continue;
            }
            const file = item.getAsFile();
            if (file) files.push(file);
          }
          updateAttachments(
            [
              ...latestAttachmentsRef.current,
              ...(files.length ? files : Array.from(event.dataTransfer.files)),
            ],
            folders,
          );
        }}
        onKeyDownCapture={(event) => {
          if (
            event.target instanceof HTMLElement &&
            event.target.closest(
              ".mail-compose-mobile-menu, [data-compose-bot]",
            )
          )
            return;
          if (
            event.key === "Escape" &&
            !event.nativeEvent.isComposing &&
            inlineEmojiQuery &&
            inlineEmojiMatches.length > 0
          ) {
            event.preventDefault();
            event.stopPropagation();
            setInlineEmojiQuery(null);
            return;
          }
          if (
            (event.metaKey || event.ctrlKey) &&
            event.shiftKey &&
            !event.altKey &&
            event.key.toLowerCase() === "a" &&
            calendarLab &&
            availabilityCalendar &&
            !isSaving &&
            !sendBlocked &&
            pendingUndo === null &&
            !event.nativeEvent.isComposing &&
            !event.repeat &&
            !event.defaultPrevented &&
            !event.nativeEvent.defaultPrevented &&
            optionsSurface === null
          ) {
            event.preventDefault();
            event.stopPropagation();
            setAvailabilityMode("plainText");
            setAvailabilityOpen(true);
            return;
          }
          // Cmd/Ctrl+J opens Write with AI from the compose body. The toolbar
          // already advertises the keycap (⌘ J); KEYS K-07 found the key itself
          // binding and stop the browser from treating it as a page shortcut.
          if (
            (event.metaKey || event.ctrlKey) &&
            !event.shiftKey &&
            !event.altKey &&
            event.key.toLowerCase() === "j" &&
            onWriteWithAi &&
            isMailLabEnabled("writeWithAi") &&
            !event.nativeEvent.isComposing &&
            !event.repeat &&
            // Something earlier in the event's path already handled this key:
            // acting on it would run the AI draft a second time.
            !event.defaultPrevented &&
            !event.nativeEvent.defaultPrevented &&
            optionsSurface === null
          ) {
            event.preventDefault();
            event.stopPropagation();
            onWriteWithAi();
            return;
          }
          if (
            event.key === "Enter" &&
            (event.metaKey || event.ctrlKey) &&
            !event.shiftKey &&
            !event.altKey &&
            !event.nativeEvent.isComposing &&
            !event.repeat &&
            optionsSurface === null
          ) {
            event.preventDefault();
            event.stopPropagation();
            if (markDoneActive) {
              requestSend(true);
            } else {
              event.currentTarget.requestSubmit();
            }
            return;
          }
          if (
            !(
              event.key === "Escape" ||
              (backtickEscape &&
                event.key === "`" &&
                !event.altKey &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.shiftKey)
            ) ||
            event.nativeEvent.isComposing ||
            optionsSurface !== null
          ) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          if (staysOpenOnEscape && focusInlineReplyMessage()) return;
          closeDraft();
        }}
        onSubmit={send}
      >
        <section
          ref={composeRootRef}
          className="mail-compose-root"
          data-passive-open={autoFocusInlineBody ? undefined : "true"}
          {...composePart}
          onMouseDown={(event) => {
            if (event.button !== 0 || event.defaultPrevented) return;
            const target = event.target as HTMLElement | null;
            if (mobileCompose && !event.currentTarget.contains(target)) return;
            if (
              target?.closest(
                "button, a, input, textarea, select, label, details, [contenteditable], [role='button'], [role='combobox'], [role='link'], [role='textbox'], .mail-compose-mobile-toolbar",
              )
            )
              return;
            const recipientField = target?.closest<HTMLElement>(
              ".mail-compose-recipient",
            );
            if (recipientField) {
              recipientField
                .querySelector<HTMLInputElement>(
                  ".mail-compose-recipient-input",
                )
                ?.focus();
              return;
            }
            focusBody();
          }}
          data-subject={
            showSubject || subjectExpanded || showReplySubject
              ? "true"
              : undefined
          }
          data-body-empty={normalizeMailBody(draft.body) ? "false" : "true"}
          data-has-attachments={attachments.length > 0 ? "true" : undefined}
          data-reply-header-expanded={
            !showSubject && replyHeaderExpanded ? "true" : undefined
          }
          data-recipient-fields-expanded={
            recipientFieldsExpanded ? "true" : undefined
          }
          data-from-shown={
            recipientFieldsExpanded && senderAliases.length > 0
              ? "true"
              : undefined
          }
        >
          {mobileCompose && (!mobileReply || replyHeaderExpanded) ? (
            <div className="mail-compose-mobile-toolbar">
              <div
                className="mail-compose-mobile-sender"
                data-reply-contact={replyContact ? "" : undefined}
              >
                {headerAddress ? (
                  <span
                    className="mail-compose-mobile-avatar"
                    aria-hidden="true"
                  >
                    <MailAccountAvatar email={headerAddress} />
                    {replyContact ? null : (
                      <IconStack2 className="mail-compose-mobile-avatar-badge" />
                    )}
                  </span>
                ) : null}
                <span className="truncate" title={headerAddress || undefined}>
                  {headerAddress || t("mail.compose.title")}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="mail-compose-mobile-close"
                aria-label={t("mail.compose.close")}
                onClick={closeDraft}
              >
                <IconX aria-hidden="true" />
              </Button>
            </div>
          ) : null}
          <fieldset
            disabled={
              isSaving || sendBlocked || pendingUndo !== null || readOnly
            }
            className="contents"
          >
            <div className="mail-compose-content">
              {readOnly && readOnlyLabel ? (
                <p
                  className="px-4 pb-2 text-[12px] text-muted-foreground"
                  role="status"
                >
                  {readOnlyLabel}
                </p>
              ) : null}
              {showSubject && showTitle && !mobileCompose ? (
                <h2 className="mail-compose-title">
                  {t("mail.compose.title")}
                </h2>
              ) : null}
              <header
                className={[
                  "mail-compose-header",
                  showSubject &&
                    recipientFieldsExpanded &&
                    "mail-compose-header--recipient-fields-expanded",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {!showSubject && !replyHeaderExpanded ? (
                  <button
                    type="button"
                    className="mail-compose-collapsed-header"
                    aria-expanded={false}
                    onClick={() => {
                      if (!mobileReply) {
                        replyFocusAfterExpandRef.current = "to";
                        setRecipientFieldsExpanded(true);
                      }
                      setReplyHeaderExpanded(true);
                    }}
                  >
                    {mobileReply ? (
                      !isHouseSkin && phoneOrDuoReply ? (
                        <span
                          className="mail-compose-reply-mode"
                          aria-hidden="true"
                        >
                          <IconArrowBackUpDouble />
                          <IconChevronDown />
                        </span>
                      ) : (
                        <IconArrowBackUpDouble aria-hidden="true" />
                      )
                    ) : (
                      <>
                        <span className="mail-compose-status">
                          {t("mail.compose.draft")}
                        </span>{" "}
                        {t("mail.compose.to").toLocaleLowerCase(locale)}{" "}
                      </>
                    )}
                    {mobileReply
                      ? replySummary.primary.map(replyRecipientLabel).join(", ")
                      : replySummary.primary.map((recipient, index) => (
                          <Fragment key={recipient}>
                            {index > 0 ? ", " : ""}
                            <span className="ContactName-collapsed">
                              {replyRecipientLabel(recipient)}
                            </span>
                          </Fragment>
                        ))}
                    {replySummary.bcc.length
                      ? `${replySummary.primary.length ? ", " : ""}Bcc: ${replySummary.bcc.map(replyRecipientLabel).join(", ")}`
                      : ""}
                    {replySummary.truncated ? "…" : ""}
                    {mobileReply ? (
                      <IconArrowsMaximize aria-hidden="true" />
                    ) : !isHouseSkin && windowMode === "inline" ? (
                      <IconChevronDown
                        aria-hidden="true"
                        className="mail-compose-recipient-expand"
                        size={16}
                      />
                    ) : null}
                  </button>
                ) : (
                  <>
                    {/* Keep auxiliary buttons out of the Tab path from recipients to the subject. */}
                    <div className="mail-compose-recipient-actions order-last">
                      <Button
                        aria-labelledby={`${composeControlId}-cc-bcc`}
                        title={
                          recipientFieldsExpanded
                            ? t("mail.compose.hideCcAndBcc")
                            : t("mail.compose.showCcAndBcc")
                        }
                        aria-expanded={recipientFieldsExpanded}
                        className="mail-compose-recipient-toggle !rounded-none"
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          recipientFocusAfterExpandRef.current =
                            recipientFieldsExpanded ? null : "cc";
                          setRecipientFieldsExpanded((expanded) => !expanded);
                        }}
                      >
                        <span id={`${composeControlId}-cc-bcc`} hidden>
                          {recipientFieldsExpanded
                            ? t("mail.compose.hideCcAndBcc")
                            : t("mail.compose.showCcAndBcc")}
                        </span>
                        <IconChevronDown
                          aria-hidden="true"
                          className={
                            recipientFieldsExpanded ? "rotate-180" : ""
                          }
                        />
                      </Button>
                      {allRecipients.length > 0 ? (
                        <Button
                          aria-label={t("mail.workspace.copyRecipients")}
                          className="mail-compose-copy-button"
                          onClick={() => {
                            void writeClipboardText(
                              allRecipients.join(", "),
                            ).then((copied) =>
                              setSendNotice(
                                t(
                                  copied
                                    ? "mail.workspace.copiedRecipients"
                                    : "mail.workspace.copyFailed",
                                ),
                              ),
                            );
                          }}
                          type="button"
                          variant="ghost"
                        >
                          {copyRecipientsIcon}
                        </Button>
                      ) : isHouse ? null : (
                        copyRecipientsIcon
                      )}
                    </div>
                    <div
                      className={[
                        "mail-compose-recipient",
                        "mail-compose-recipient--to",
                        draft.to && "mail-compose-recipient--to-filled",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {duoReply && !recipientFieldsExpanded ? (
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={t("mail.compose.to")}
                          className="mail-compose-sheet-reply-mode"
                          onClick={() => {
                            recipientFocusAfterExpandRef.current = "cc";
                            setRecipientFieldsExpanded(true);
                          }}
                        >
                          <IconArrowBackUpDouble aria-hidden="true" />
                          <IconChevronDown aria-hidden="true" />
                        </Button>
                      ) : (
                        <span
                          style={
                            recipientFieldsExpanded
                              ? undefined
                              : {
                                  color:
                                    "hsl(var(--mail-thread-subject) / 0.8)",
                                  fontFamily: "var(--ui-font-primary)",
                                  fontSize: 14,
                                  fontWeight: 700,
                                  lineHeight: "20px",
                                }
                          }
                        >
                          {t("mail.compose.to")}
                        </span>
                      )}
                      <RecipientAutocomplete
                        autoFocus={showSubject && autoFocusRecipient}
                        className="min-w-0 flex-1"
                        field="to"
                        invalidRecipient={invalidRecipientFields.has("to")}
                        initialInput={pendingRecipients?.to ?? ""}
                        onInputChange={(value) =>
                          handleRecipientInputChange("to", value)
                        }
                        onInvalidRecipient={() => handleInvalidRecipient("to")}
                        onRecipientDragStart={() =>
                          setRecipientFieldsExpanded(true)
                        }
                        onDropRecipients={(source, values) =>
                          moveRecipients(source, values, "to")
                        }
                        onUndoRecipients={() => restoreRecipientHistory("undo")}
                        onRedoRecipients={() => restoreRecipientHistory("redo")}
                        onMoveRecipients={(values, target) =>
                          moveRecipients("to", values, target)
                        }
                        inputClassName={[
                          "mail-compose-recipient-input",
                          draft.to && "mail-compose-recipient-input--filled",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        isAllowedRecipient={isValidRecipientAddress}
                        label={t("mail.compose.to")}
                        recipients={toRecipients}
                        selfSuggestion={selfRecipientSuggestion}
                        showContactNames={touchRecipientNames}
                        contactNames={
                          touchRecipientNames ||
                          (!isHouseSkin &&
                            !showSubject &&
                            windowMode === "inline")
                            ? recipientNames
                            : undefined
                        }
                        removeRecipientLabel={(email) =>
                          `${t("share.remove")} ${email}`
                        }
                        suggestions={
                          showSampleSuggestions
                            ? syntheticRecipientSuggestions
                            : recipientSuggestions
                        }
                        onBlur={clearFieldFocusUnlessNextField}
                        onFocus={() => onFocusedFieldChange("to")}
                        onRecipientsChange={(recipients) => {
                          introductionCycleRef.current = null;
                          updateRecipientFields({
                            to: recipients,
                            cc: ccRecipients,
                            bcc: bccRecipients,
                          });
                        }}
                      />
                      {externalRecipients ? (
                        <ThreadActionKeycapTooltip
                          label={t("mail.compose.externalRecipientsWarning")}
                          side="top"
                          delayDuration={200}
                        >
                          <span
                            className="mail-compose-external-alert"
                            role="img"
                            tabIndex={-1}
                            aria-label={t(
                              "mail.compose.externalRecipientsLabel",
                            )}
                          >
                            <IconShieldExclamation size={16} stroke={2} />
                          </span>
                        </ThreadActionKeycapTooltip>
                      ) : null}
                    </div>
                    {recipientFieldsExpanded ? (
                      <>
                        <div className="mail-compose-recipient mail-compose-recipient--cc">
                          <span>{t("mail.compose.cc")}</span>
                          <RecipientAutocomplete
                            autoFocus={
                              recipientFocusAfterExpandRef.current === "cc"
                            }
                            className="min-w-0 flex-1"
                            field="cc"
                            invalidRecipient={invalidRecipientFields.has("cc")}
                            initialInput={pendingRecipients?.cc ?? ""}
                            onInputChange={(value) =>
                              handleRecipientInputChange("cc", value)
                            }
                            onInvalidRecipient={() =>
                              handleInvalidRecipient("cc")
                            }
                            onRecipientDragStart={() =>
                              setRecipientFieldsExpanded(true)
                            }
                            onDropRecipients={(source, values) =>
                              moveRecipients(source, values, "cc")
                            }
                            onUndoRecipients={() =>
                              restoreRecipientHistory("undo")
                            }
                            onRedoRecipients={() =>
                              restoreRecipientHistory("redo")
                            }
                            onMoveRecipients={(values, target) =>
                              moveRecipients("cc", values, target)
                            }
                            inputClassName="mail-compose-recipient-input mail-compose-recipient-input--expanded"
                            isAllowedRecipient={isValidRecipientAddress}
                            label={t("mail.compose.cc")}
                            recipients={ccRecipients}
                            removeRecipientLabel={(email) =>
                              `${t("share.remove")} ${email}`
                            }
                            suggestions={
                              showSampleSuggestions
                                ? syntheticRecipientSuggestions
                                : recipientSuggestions
                            }
                            onBlur={clearFieldFocusUnlessNextField}
                            onFocus={() => onFocusedFieldChange("cc")}
                            onRecipientsChange={(recipients) => {
                              introductionCycleRef.current = null;
                              updateRecipientFields({
                                to: toRecipients,
                                cc: recipients,
                                bcc: bccRecipients,
                              });
                            }}
                          />
                        </div>
                        <div className="mail-compose-recipient mail-compose-recipient--bcc">
                          <span>{t("mail.compose.bcc")}</span>
                          <RecipientAutocomplete
                            autoFocus={
                              recipientFocusAfterExpandRef.current === "bcc"
                            }
                            className="min-w-0 flex-1"
                            field="bcc"
                            invalidRecipient={invalidRecipientFields.has("bcc")}
                            initialInput={pendingRecipients?.bcc ?? ""}
                            onInputChange={(value) =>
                              handleRecipientInputChange("bcc", value)
                            }
                            onInvalidRecipient={() =>
                              handleInvalidRecipient("bcc")
                            }
                            onRecipientDragStart={() =>
                              setRecipientFieldsExpanded(true)
                            }
                            onDropRecipients={(source, values) =>
                              moveRecipients(source, values, "bcc")
                            }
                            onUndoRecipients={() =>
                              restoreRecipientHistory("undo")
                            }
                            onRedoRecipients={() =>
                              restoreRecipientHistory("redo")
                            }
                            onMoveRecipients={(values, target) =>
                              moveRecipients("bcc", values, target)
                            }
                            inputClassName="mail-compose-recipient-input mail-compose-recipient-input--expanded"
                            isAllowedRecipient={isValidRecipientAddress}
                            label={t("mail.compose.bcc")}
                            recipients={bccRecipients}
                            removeRecipientLabel={(email) =>
                              `${t("share.remove")} ${email}`
                            }
                            suggestions={
                              showSampleSuggestions
                                ? syntheticRecipientSuggestions
                                : recipientSuggestions
                            }
                            onBlur={clearFieldFocusUnlessNextField}
                            onFocus={() => onFocusedFieldChange("bcc")}
                            onRecipientsChange={(recipients) => {
                              introductionCycleRef.current = null;
                              const previous = new Set(
                                bccRecipients.map((email) =>
                                  email.toLowerCase(),
                                ),
                              );
                              const next = new Set(
                                recipients.map((email) => email.toLowerCase()),
                              );
                              const changed = [...previous, ...next].filter(
                                (email) =>
                                  previous.has(email) !== next.has(email),
                              );
                              updateRecipientFields(
                                {
                                  to: toRecipients,
                                  cc: ccRecipients,
                                  bcc: recipients,
                                },
                                changed,
                              );
                            }}
                          />
                        </div>
                        {senderAliases.length ? (
                          <ComposeFromPicker
                            label={t("mail.compose.from")}
                            aliases={senderAliases}
                            value={fromValue}
                            open={fromOpen}
                            disabled={isSaving || sendBlocked}
                            onOpenChange={setFromOpen}
                            onChange={(email) => {
                              const previous = activeRichSignatureHtml
                                ? ""
                                : activeSignatureText;
                              if (onFromChange) onFromChange(email);
                              else setLocalFrom(email);
                              setFromOpen(false);
                              if (
                                !skipSignature &&
                                !initialDraftHadHtmlRef.current &&
                                accountSignature.status === "ready" &&
                                (composeKind === "new" ||
                                  includeSignatureOnReplies)
                              ) {
                                const next = senderSignature(email);
                                swapBodySignature(
                                  previous,
                                  next.html ? "" : next.text,
                                );
                              }
                            }}
                          />
                        ) : null}
                      </>
                    ) : null}
                  </>
                )}
              </header>

              {showSubject || subjectExpanded ? (
                <>
                  <span id={`${composeControlId}-subject`} hidden>
                    {t("mail.compose.subject")}
                  </span>
                  <Input
                    aria-labelledby={`${composeControlId}-subject`}
                    data-composer-field="subject"
                    maxLength={998}
                    value={draft.subject}
                    placeholder={t("mail.compose.subject")}
                    style={{
                      color: "hsl(var(--foreground))",
                      fontFamily: "var(--ui-font-primary)",
                      fontSize: 14,
                      fontWeight: 700,
                      lineHeight: "20px",
                    }}
                    onFocus={() => onFocusedFieldChange("subject")}
                    onKeyDown={(event) => {
                      if (undoTypedReplacement(event)) return;
                      if (
                        event.key === "Enter" &&
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        focusBody();
                      }
                    }}
                    onBlur={clearFieldFocusUnlessNextField}
                    onChange={(event) =>
                      onDraftChange({
                        ...draft,
                        subject: applyTypedReplacement(event).replaceAll(
                          "\u0000",
                          "",
                        ),
                      })
                    }
                    className="mail-compose-subject !rounded-none"
                  />
                </>
              ) : showReplySubject ? (
                <button
                  type="button"
                  className="mail-compose-subject mail-compose-subject-preview"
                  onClick={() => {
                    if (!draft.subject && replySubject)
                      onDraftChange({ ...draft, subject: replySubject });
                    subjectFocusRef.current = true;
                    setSubjectExpanded(true);
                  }}
                >
                  {draft.subject || replySubject}
                </button>
              ) : null}

              <Popover
                modal={false}
                open={Boolean(
                  inlineEmojiQuery && inlineEmojiMatches.length > 0,
                )}
                onOpenChange={(open) => {
                  if (!open) setInlineEmojiQuery(null);
                }}
              >
                <PopoverAnchor asChild>
                  <div
                    ref={composeBodyRef}
                    className="mail-compose-body"
                    onFocus={() => onFocusedFieldChange("body")}
                    onBlur={(event) => {
                      if (
                        event.relatedTarget instanceof Node &&
                        event.currentTarget.contains(event.relatedTarget)
                      )
                        return;
                      setInlineEmojiQuery(null);
                      clearFieldFocusUnlessNextField(event);
                    }}
                    onMouseUpCapture={(event) => {
                      const editorDom = bodyEditorRef.current?.view.dom;
                      if (
                        inlineEmojiQuery &&
                        event.target instanceof Node &&
                        editorDom?.contains(event.target) &&
                        (bodyRef.current?.selectionStart !==
                          inlineEmojiQuery.end ||
                          bodyRef.current?.selectionEnd !==
                            inlineEmojiQuery.end)
                      )
                        setInlineEmojiQuery(null);
                    }}
                    onKeyDownCapture={(event) => {
                      const editorDom = bodyEditorRef.current?.view.dom;
                      if (!(event.target instanceof Node)) return;
                      if (!editorDom?.contains(event.target)) return;
                      if (inlineEmojiQuery && !event.nativeEvent.isComposing) {
                        const caret = bodyRef.current;
                        if (
                          !caret ||
                          caret.selectionStart !== inlineEmojiQuery.end ||
                          caret.selectionEnd !== inlineEmojiQuery.end
                        ) {
                          setInlineEmojiQuery(null);
                        } else if (
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.altKey
                        ) {
                          if (inlineEmojiMatches.length > 0) {
                            if (
                              event.key === "ArrowDown" ||
                              event.key === "ArrowUp"
                            ) {
                              event.preventDefault();
                              event.stopPropagation();
                              setInlineEmojiIndex(
                                (index) =>
                                  (index +
                                    (event.key === "ArrowDown" ? 1 : -1) +
                                    inlineEmojiMatches.length) %
                                  inlineEmojiMatches.length,
                              );
                              return;
                            }
                            if (event.key === "Enter" || event.key === "Tab") {
                              const emoji =
                                inlineEmojiMatches[inlineEmojiIndex];
                              if (emoji) {
                                event.preventDefault();
                                event.stopPropagation();
                                selectInlineEmoji(emoji);
                                return;
                              }
                            }
                          }
                          if (
                            event.key === "ArrowLeft" ||
                            event.key === "ArrowRight"
                          )
                            setInlineEmojiQuery(null);
                        }
                      }
                      if (undoTypedBodyReplacement(event)) return;
                      if (
                        backtickEscape &&
                        event.key === "`" &&
                        event.altKey &&
                        event.shiftKey &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        event.stopPropagation();
                        const caret = bodyRef.current;
                        if (caret)
                          replaceBodyText(
                            caret.selectionStart,
                            caret.selectionEnd,
                            "`",
                          );
                      }
                    }}
                    onPasteCapture={(event) => {
                      const files = Array.from(event.clipboardData.files);
                      if (!files.length) return;
                      if (!event.clipboardData.getData("text/plain")) {
                        event.preventDefault();
                        event.stopPropagation();
                      }
                      void updateAttachments([
                        ...latestAttachmentsRef.current,
                        ...files,
                      ]);
                    }}
                  >
                    <DeferredComposeRichBody
                      value={
                        seededSignatureBody === draft.body
                          ? draft
                          : { ...draft, body: seededSignatureBody }
                      }
                      label={t("mail.compose.messageBody")}
                      placeholder={bodyPlaceholder}
                      disabled={
                        isSaving ||
                        sendBlocked ||
                        pendingUndo !== null ||
                        readOnly
                      }
                      onChange={handleRichBodyChange}
                      onReady={(editor) => {
                        setBotEditor(editor);
                        bodyEditorRef.current = editor;
                        bodyRef.current = richBodyCaret(editor);
                        editorBodyRef.current = null;
                        editor.on("destroy", () => {
                          if (bodyEditorRef.current !== editor) return;
                          bodyEditorRef.current = null;
                          bodyRef.current = null;
                        });
                        const editorDom = editor.view.dom;
                        editorDom.id = "mail-compose-body";
                        editorDom.dataset.composerField = "body";
                        const appendReplySuggestion = (event: Event) => {
                          if (
                            !(event instanceof CustomEvent) ||
                            typeof event.detail !== "string" ||
                            !editor.isEditable
                          )
                            return;
                          editor
                            .chain()
                            .focus("end")
                            .insertContent({
                              type: "paragraph",
                              content: [{ type: "text", text: event.detail }],
                            })
                            .run();
                        };
                        const setReplyBody = (event: Event) => {
                          if (
                            !(event instanceof CustomEvent) ||
                            !event.detail ||
                            typeof event.detail !== "object" ||
                            !editor.isEditable
                          )
                            return;
                          const detail = event.detail as {
                            body?: unknown;
                            bodyHtml?: unknown;
                          };
                          if (
                            typeof detail.bodyHtml === "string" &&
                            detail.bodyHtml.trim()
                          ) {
                            editor.commands.setContent(detail.bodyHtml, {
                              emitUpdate: true,
                            });
                            editor.commands.focus("end");
                            return;
                          }
                          if (typeof detail.body !== "string") return;
                          const paragraphs = detail.body
                            .replace(/\r\n?/g, "\n")
                            .split(/\n{2,}/)
                            .map((para) => {
                              const lines = para.split("\n");
                              const content: Array<
                                | { type: "text"; text: string }
                                | { type: "hardBreak" }
                              > = [];
                              lines.forEach((line, lineIndex) => {
                                if (lineIndex > 0)
                                  content.push({ type: "hardBreak" });
                                if (line)
                                  content.push({ type: "text", text: line });
                              });
                              return content.length
                                ? { type: "paragraph", content }
                                : { type: "paragraph" };
                            });
                          editor.commands.setContent(
                            {
                              type: "doc",
                              content: paragraphs.length
                                ? paragraphs
                                : [{ type: "paragraph" }],
                            },
                            { emitUpdate: true },
                          );
                          editor.commands.focus("end");
                        };
                        editorDom.addEventListener(
                          "mail-append-reply-suggestion",
                          appendReplySuggestion,
                        );
                        editorDom.addEventListener(
                          "mail-set-reply-body",
                          setReplyBody,
                        );
                        editor.on("destroy", () => {
                          editorDom.removeEventListener(
                            "mail-append-reply-suggestion",
                            appendReplySuggestion,
                          );
                          editorDom.removeEventListener(
                            "mail-set-reply-body",
                            setReplyBody,
                          );
                        });
                        editorDom.style.fontFamily = "var(--ui-font-primary)";
                        editorDom.style.fontSize = "14px";
                        editorDom.style.lineHeight = "24px";
                        if (
                          initialFocusBody &&
                          (showSubject || expandRecipientsOnOpen)
                        )
                          editor.view.focus();
                        if (!showSubject && !expandRecipientsOnOpen) {
                          if (autoFocusInlineBody) {
                            editor.view.focus();
                            requestAnimationFrame(() => {
                              const typed = endComposeTypeahead("body");
                              if (editor.isDestroyed) return;
                              if (typed && !editor.view.hasFocus())
                                editor.view.focus();
                              if (editor.view.hasFocus())
                                editor.commands.setTextSelection(1);
                              if (typed)
                                editor.commands.insertContent({
                                  type: "text",
                                  text: typed,
                                });
                            });
                          } else {
                            endComposeTypeahead("body");
                          }
                        } else endComposeTypeahead("body");
                      }}
                    />
                    {showRichSignature ? (
                      <div
                        className="gmail_signature mail-compose-rich-signature"
                        data-compose-signature="rich"
                        dangerouslySetInnerHTML={{
                          __html: activeRichSignatureHtml,
                        }}
                      />
                    ) : null}
                    {replyQuoteText ? (
                      <details className="mail-compose-quote">
                        <summary aria-label={t("mail.compose.quotedMessage")}>
                          …
                        </summary>
                        <blockquote>{replyQuoteText}</blockquote>
                      </details>
                    ) : null}
                  </div>
                </PopoverAnchor>
                <PopoverContent
                  portalled={false}
                  align="start"
                  onOpenAutoFocus={(event) => event.preventDefault()}
                  onCloseAutoFocus={(event) => event.preventDefault()}
                  onInteractOutside={(event) => {
                    const target = event.detail.originalEvent.target;
                    if (
                      target instanceof Node &&
                      composeBodyRef.current?.contains(target)
                    )
                      event.preventDefault();
                  }}
                  role="listbox"
                  aria-label={t("org.emoji")}
                  className="flex w-auto gap-1 p-1"
                >
                  {inlineEmojiMatches.map((emoji, index) => (
                    <button
                      key={emoji.id}
                      type="button"
                      role="option"
                      aria-label={
                        emojiCatalog?.composeEmojiName(emoji, locale) ??
                        emoji.name
                      }
                      aria-selected={index === inlineEmojiIndex}
                      tabIndex={-1}
                      className="flex size-8 items-center justify-center rounded text-lg hover:bg-muted aria-selected:bg-accent"
                      title={`:${emoji.id}:`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectInlineEmoji(emoji)}
                    >
                      {applyComposeEmojiTone(emoji.value, emojiTone)}
                      <span className="sr-only">{` :${emoji.id}:`}</span>
                    </button>
                  ))}
                </PopoverContent>
              </Popover>

              {composeBot &&
              botEditor &&
              !botEditor.isDestroyed &&
              !readOnly ? (
                <Suspense fallback={null}>
                  <ComposeBotMention
                    key={JSON.stringify([
                      composeBot.accountEmail,
                      composeKind,
                      composeBot.threadId,
                    ])}
                    editor={botEditor}
                    accountEmail={composeBot.accountEmail}
                    replyThreadId={
                      composeKind === "new" ? null : composeBot.threadId
                    }
                    subject={draft.subject || replySubject}
                  />
                </Suspense>
              ) : null}

              <ComposeAttachments
                ref={attachmentPickerRef}
                addAttachmentLabel={t("mail.compose.attachFile")}
                attachmentsLabel={t("mail.compose.attachFile")}
                className="mail-compose-attachments"
                disabled={isSaving}
                files={attachments}
                removeAttachmentLabel={(file) =>
                  `${t("share.remove")} ${file.name}`
                }
                showButton={false}
                onFilesChange={updateAttachmentsFromRendered}
                onAttachError={(rejected) => {
                  const failed = new Set(rejected);
                  void updateAttachments(
                    latestAttachmentsRef.current.filter(
                      (file) => !failed.has(file),
                    ),
                  );
                  setAttachmentRejection(
                    t("mail.compose.attachmentUploadFailed"),
                  );
                }}
              />

              <footer className="mail-compose-footer" ref={actionPaneRef}>
                {mobileCompose ? (
                  readOnly ? null : (
                    <>
                      <div className="mail-compose-mobile-actions">
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <Button
                              ref={mobileActionsButtonRef}
                              type="button"
                              variant="ghost"
                              aria-label={t("org.actions")}
                            >
                              <IconPlus aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="start"
                            side="top"
                            sideOffset={8}
                            collisionPadding={12}
                            className="mail-compose-mobile-menu"
                            onCloseAutoFocus={(event) => {
                              if (
                                document.activeElement?.closest(
                                  "[role='dialog']",
                                )
                              )
                                event.preventDefault();
                            }}
                          >
                            <DropdownMenuItem
                              onSelect={() =>
                                attachmentPickerRef.current?.openFilePicker()
                              }
                            >
                              <IconPaperclip aria-hidden="true" />
                              {t("mail.compose.attachFile")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={sendDisabled}
                              onSelect={openSendLater}
                            >
                              <IconClock aria-hidden="true" />
                              {scheduledAt
                                ? t("mail.compose.sendScheduled", {
                                    date: formatReminderLabel(
                                      scheduledAt,
                                      locale,
                                    ),
                                  })
                                : t("mail.compose.sendLater")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={openReminder}>
                              <IconBell aria-hidden="true" />
                              {remindLabel}
                            </DropdownMenuItem>
                            {shareDraft ? (
                              <DropdownMenuItem
                                disabled={Boolean(shareDraft.disabled)}
                                onSelect={shareDraft.onOpen}
                              >
                                <IconShare3 aria-hidden="true" />
                                {t("mail.compose.shareDraft")}
                              </DropdownMenuItem>
                            ) : null}
                            {calendarLab ? (
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger
                                  disabled={!availabilityCalendar}
                                >
                                  <IconCalendarPlus aria-hidden="true" />
                                  {t("mail.compose.shareAvailability")}
                                </DropdownMenuSubTrigger>
                                {availabilityMenu}
                              </DropdownMenuSub>
                            ) : null}
                            <DropdownMenuItem
                              onSelect={() => toggleEmojiPicker(true)}
                            >
                              <IconMoodSmile aria-hidden="true" />
                              {t("org.emoji")}
                            </DropdownMenuItem>
                            {snippetsLab ? (
                              <DropdownMenuItem
                                disabled={!onOpenSnippetPicker}
                                onSelect={() => onOpenSnippetPicker?.()}
                              >
                                <IconBraces aria-hidden="true" />
                                {t("mail.compose.insertSnippet")}
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={isSaving || sendInFlight || sendBlocked}
                              onSelect={onDiscard}
                            >
                              <IconTrash aria-hidden="true" />
                              {t("mail.compose.discardDraft")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={t(
                            canWriteWithAi
                              ? "mail.compose.writeWithAi"
                              : "mail.compose.messageBody",
                          )}
                          onClick={canWriteWithAi ? onWriteWithAi : focusBody}
                        >
                          {duoCompose || (phoneViewport && !isHouse) ? (
                            <IconPencilStar aria-hidden="true" />
                          ) : (
                            <IconPencil aria-hidden="true" />
                          )}
                        </Button>
                        {!isHouseSkin &&
                        (touchPhoneCompose ||
                          touchTabletCompose ||
                          (phoneViewport &&
                            mobileReply &&
                            !replyHeaderExpanded)) ? (
                          <ReplyVoiceButton
                            acceptDockRequest={mobileReply}
                            onTranscript={(text) => {
                              bodyEditorRef.current
                                ?.chain()
                                .focus("end")
                                .insertContent({ type: "text", text })
                                .run();
                            }}
                          />
                        ) : null}
                        {!isHouseSkin &&
                        !phoneViewport &&
                        mobileReply &&
                        !replyHeaderExpanded ? (
                          <Button
                            variant="ghost"
                            type="button"
                            aria-label={t("mail.compose.discardDraft")}
                            data-compose-action="discard"
                            disabled={isSaving || sendInFlight || sendBlocked}
                            onClick={onDiscard}
                          >
                            <IconTrash aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                      <Button
                        type="submit"
                        disabled={sendDisabled || pendingUndo !== null}
                        aria-label={submitLabel}
                        data-empty-recipients={
                          toRecipients.length +
                            ccRecipients.length +
                            bccRecipients.length ===
                          0
                            ? true
                            : undefined
                        }
                        className="mail-compose-send mail-compose-mobile-send"
                      >
                        {phoneViewport ? (
                          <IconSend2 aria-hidden="true" />
                        ) : (
                          <IconSend aria-hidden="true" />
                        )}
                      </Button>
                    </>
                  )
                ) : (
                  <>
                    <div className="mail-compose-text-actions">
                      {readOnly ? null : (
                        <ComposeSendButton
                          tooltip={submitTooltip}
                          disabled={sendDisabled}
                        >
                          {submitLabel}
                          {markDoneActive && !scheduledAt ? (
                            <span className="ml-0.5 inline-flex items-center">
                              {" +"}
                              <IconCheck
                                role="img"
                                aria-label={t("mail.compose.checkmark")}
                                width={14}
                                height={14}
                              />
                            </span>
                          ) : null}
                        </ComposeSendButton>
                      )}
                      <ThreadActionKeycapTooltip
                        label={t("mail.compose.sendLater")}
                        keycaps={["⌘", "shift", "L"]}
                        clearance={t("mail.compose.sendLaterClearance")}
                      >
                        <Button
                          variant="ghost"
                          type="button"
                          disabled={sendDisabled}
                          onClick={openSendLater}
                          className="mail-compose-text-action"
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: "normal",
                          }}
                        >
                          {scheduledAt
                            ? `${t("mail.compose.send")}: ${formatReminderLabel(scheduledAt, locale)}`
                            : t("mail.compose.sendLater")}
                        </Button>
                      </ThreadActionKeycapTooltip>
                      <ThreadActionKeycapTooltip
                        label={t("mail.compose.remindMe")}
                        keycaps={COMPOSE_REMIND_KEYCAPS}
                        clearance={remindClearance}
                      >
                        <Button
                          variant="ghost"
                          type="button"
                          onClick={openReminder}
                          className="mail-compose-text-action"
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: "normal",
                          }}
                        >
                          {remindLabel}
                        </Button>
                      </ThreadActionKeycapTooltip>
                      {shareDraft ? (
                        <ThreadActionKeycapTooltip
                          label={t("mail.workspace.paletteShareDraft")}
                          keycaps={["⌘", "S"]}
                          clearance={t("mail.compose.shareDraftClearance")}
                        >
                          <Button
                            variant="ghost"
                            type="button"
                            aria-disabled={shareDraft.disabled || undefined}
                            onClick={() => {
                              if (!shareDraft.disabled) shareDraft.onOpen();
                            }}
                            className="mail-compose-text-action"
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              letterSpacing: "normal",
                            }}
                          >
                            {shareDraftPrefix}
                            {shareDraftSuffix ? (
                              <span
                                className="mail-compose-share-draft-suffix"
                                style={{
                                  display: shareDraftSuffixVisible
                                    ? undefined
                                    : "none",
                                }}
                              >
                                {shareDraftSuffix}
                              </span>
                            ) : null}
                          </Button>
                        </ThreadActionKeycapTooltip>
                      ) : null}
                    </div>

                    <div className="mail-compose-icon-actions">
                      {canWriteWithAi ? (
                        <ThreadActionKeycapTooltip
                          label={t("mail.compose.writeWithAi")}
                          keycaps={["⌘", "J"]}
                        >
                          <Button
                            variant="ghost"
                            type="button"
                            aria-label={t("mail.compose.writeWithAi")}
                            data-compose-action="write-with-ai"
                            onClick={onWriteWithAi}
                            className="mail-compose-icon-action"
                          >
                            <IconPencil
                              aria-hidden="true"
                              className="size-4"
                              style={{
                                transform:
                                  "translate(-2px, 2.5px) scaleY(1.067)",
                              }}
                            />
                          </Button>
                        </ThreadActionKeycapTooltip>
                      ) : null}
                      {calendarLab ? (
                        <DropdownMenu>
                          {/* a11y-label-ok: inner Button provides aria-label for share availability */}
                          <ThreadActionKeycapTooltip
                            label={t("mail.compose.shareAvailability")}
                          >
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                type="button"
                                aria-label={t("mail.compose.shareAvailability")}
                                disabled={!availabilityCalendar}
                                className="mail-compose-icon-action"
                              >
                                <IconCalendarPlus
                                  aria-hidden="true"
                                  className="size-4"
                                  style={{
                                    transform:
                                      "translate(-2.5px, 2px) scaleX(0.933)",
                                  }}
                                />
                              </Button>
                            </DropdownMenuTrigger>
                          </ThreadActionKeycapTooltip>
                          {availabilityMenu}
                        </DropdownMenu>
                      ) : null}
                      <Button
                        ref={emojiButtonRef}
                        variant="ghost"
                        type="button"
                        aria-labelledby={`${composeControlId}-emoji`}
                        title={t("org.emoji")}
                        onClick={() => toggleEmojiPicker(true)}
                        className="mail-compose-icon-action !rounded-none"
                      >
                        <span id={`${composeControlId}-emoji`} hidden>
                          {t("org.emoji")}
                        </span>
                        <IconMoodSmile
                          aria-hidden="true"
                          className="size-4"
                          style={{
                            transform: "translate(-2px, 2px) scaleY(0.933)",
                          }}
                        />
                      </Button>
                      {snippetsLab ? (
                        <ThreadActionKeycapTooltip
                          label={t("mail.compose.snippetTooltip")}
                          keycaps={[";"]}
                        >
                          <Button
                            variant="ghost"
                            type="button"
                            aria-labelledby={`${composeControlId}-snippet`}
                            data-compose-action="snippet"
                            disabled={!onOpenSnippetPicker}
                            onClick={onOpenSnippetPicker}
                            className="mail-compose-icon-action !rounded-none"
                          >
                            <span id={`${composeControlId}-snippet`} hidden>
                              {t("mail.compose.insertSnippet")}
                            </span>
                            <IconBraces
                              aria-hidden="true"
                              className="size-4"
                              style={{
                                transform:
                                  "translate(-1.5px, 2.5px) scale(0.933, 1.231)",
                              }}
                            />
                          </Button>
                        </ThreadActionKeycapTooltip>
                      ) : null}
                      <ThreadActionKeycapTooltip
                        label={t("mail.compose.attachTooltip")}
                        keycaps={["⌘", "shift", "U"]}
                        clearance={t("mail.compose.attachDragHint")}
                      >
                        <Button
                          variant="ghost"
                          type="button"
                          aria-labelledby={`${composeControlId}-attach`}
                          data-compose-action="attach"
                          onClick={() =>
                            attachmentPickerRef.current?.openFilePicker()
                          }
                          className="mail-compose-icon-action !rounded-none"
                        >
                          <span id={`${composeControlId}-attach`} hidden>
                            {t("mail.compose.attachFile")}
                          </span>
                          <IconPaperclip
                            aria-hidden="true"
                            className="size-4"
                            style={{
                              transform: "translate(-2px, 2.5px) scaleY(1.067)",
                            }}
                          />
                        </Button>
                      </ThreadActionKeycapTooltip>
                      <ThreadActionKeycapTooltip
                        label={t("mail.compose.discardTooltip")}
                        keycaps={["⌘", "shift", ","]}
                      >
                        <Button
                          variant="ghost"
                          type="button"
                          aria-labelledby={`${composeControlId}-discard`}
                          data-compose-action="discard"
                          disabled={isSaving || sendInFlight || sendBlocked}
                          onClick={onDiscard}
                          className="mail-compose-icon-action !rounded-none"
                        >
                          <span id={`${composeControlId}-discard`} hidden>
                            {t("mail.compose.discardDraft")}
                          </span>
                          <IconTrash
                            aria-hidden="true"
                            className="size-4"
                            style={{
                              transform:
                                "translate(-1.5px, 2px) scale(1.231, 1.133)",
                            }}
                          />
                        </Button>
                      </ThreadActionKeycapTooltip>
                    </div>
                  </>
                )}
              </footer>
            </div>

            {hasInvalidRecipient ? (
              <p role="alert" className="mail-compose-alert">
                {t("mail.compose.invalidRecipient")}
              </p>
            ) : recipientLimitExcess > 0 ? (
              <p role="alert" className="mail-compose-alert">
                {`${t("mail.compose.tooManyRecipients")}\n${
                  recipientLimitExcess > 1
                    ? t("mail.compose.tooManyRecipientsRemovePlural", {
                        count: recipientLimitExcess,
                      })
                    : t("mail.compose.tooManyRecipientsRemoveOne", {
                        count: recipientLimitExcess,
                      })
                }`}
              </p>
            ) : attachmentWarning && attachments.length > 0 ? (
              <p role="alert" className="mail-compose-alert">
                {t("mail.compose.attachmentScheduleUnavailable")}
              </p>
            ) : null}
            {accountSignature.status === "error" ? (
              <p role="alert" className="mail-compose-alert">
                {t("mail.compose.signatureLoadFailed")}
              </p>
            ) : null}
            {attachmentRejection ? (
              <p role="alert" className="mail-compose-alert">
                {attachmentRejection}
              </p>
            ) : null}
            {notice || sendNotice ? (
              <p role="status" className="mail-compose-notice">
                {notice || sendNotice}
              </p>
            ) : null}
          </fieldset>
          {pendingUndo ? (
            <UndoSendNotice
              className="mail-compose-undo-send"
              isScheduled={pendingUndo.scheduled === true}
              messageLabel={t(
                pendingUndo.scheduled
                  ? "mail.compose.schedulingMessage"
                  : "mail.compose.sendingMessage",
              )}
              offlineMessageLabel={t(
                pendingUndo.scheduled
                  ? "mail.compose.sendingOfflineScheduled"
                  : showSubject
                    ? "mail.compose.sendingOffline"
                    : /^\s*fwd?:/i.test(draft.subject || replySubject)
                      ? "mail.compose.sendingOfflineForward"
                      : "mail.compose.sendingOfflineReply",
              )}
              undoLabel={t("mail.compose.undo")}
              undoingLabel={t("mail.compose.undoing")}
              undoFailedLabel={t("mail.compose.undoFailed")}
              undoFailedTitle={t("mail.compose.undoFailedTitle")}
              okLabel={t("mail.compose.ok")}
              undoneLabel={t(
                pendingUndo.scheduled
                  ? "mail.compose.schedulingUndone"
                  : pendingUndo.markDone
                    ? "mail.compose.sendingUndoneMarkDone"
                    : "mail.compose.sendingUndone",
              )}
              acceleratedLabel={t("mail.compose.sendAccelerated")}
              deadline={pendingUndo.deadline}
              onNotice={setSendNotice}
              onUndo={() => setPendingUndo(null)}
              onExpire={() => {
                if (undoSendRef.current) pendingUndo.run();
                setPendingUndo(null);
              }}
            />
          ) : null}
          {sendProgress ? (
            <p
              role="status"
              className="mail-compose-notice mail-compose-send-status"
            >
              {t(
                sendProgress === "retrying"
                  ? "mail.compose.stillSendingMessage"
                  : "mail.compose.sendingMessage",
              )}
            </p>
          ) : sendBlocked ? (
            <p
              role="alert"
              className="mail-compose-notice mail-compose-send-status"
            >
              <span>{t("mail.compose.sendStatusUnknown")}</span>
              <Button
                type="button"
                variant="ghost"
                disabled={isSaving || retryDisabled}
                onClick={onAllowRetry}
              >
                {t("mail.compose.allowSendRetry")}
              </Button>
            </p>
          ) : null}
        </section>
      </form>
      {availabilityCalendar && calendarLab ? (
        <ComposeAvailability
          open={availabilityOpen}
          mode={availabilityMode}
          calendar={availabilityCalendar}
          locale={locale}
          labels={{
            title: t("mail.compose.shareAvailability"),
            loading: t("mail.compose.shareAvailabilityLoading"),
            error: t("mail.compose.shareAvailabilityError"),
            noneFree: t("mail.compose.shareAvailabilityNoneFree"),
            recurringOmitted: t("mail.compose.shareAvailabilityRecurring"),
            intro: t("mail.compose.shareAvailabilityIntro"),
            insert: t("mail.compose.shareAvailabilityInsert"),
          }}
          onOpenChange={setAvailabilityOpen}
          onInsert={insertAtCaret}
          onCreateBookingLink={onCreateBookingLink}
        />
      ) : null}
      {calendarLab && onSaveBookingPage && bookingEditorUsed ? (
        <Suspense fallback={null}>
          <BookingPageEditorDialog
            open={bookingEditorOpen}
            onOpenChange={setBookingEditorOpen}
            onSave={async (draft) => {
              const saved = await onSaveBookingPage(draft);
              insertAtCaret(formatBookingLinkText(saved.url));
            }}
          />
        </Suspense>
      ) : null}
      <Dialog
        open={pendingEmptySubjectSend !== null}
        onOpenChange={(open) => {
          if (!open) setPendingEmptySubjectSend(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          onKeyDown={confirmDefaultAlertActionOnModEnter}
        >
          <DialogTitle>{t("mail.compose.almostThereTitle")}</DialogTitle>
          <p>{t("mail.compose.emptySubjectBody")}</p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPendingEmptySubjectSend(null)}
            >
              {t("mail.compose.cancel")}
            </Button>
            <Button
              type="button"
              autoFocus
              data-alert-default
              onClick={() => {
                const markDone = pendingEmptySubjectSend === "done";
                setPendingEmptySubjectSend(null);
                requestSend(markDone, true);
              }}
            >
              {proceedAnywayLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={pendingVariableSend !== null}
        onOpenChange={(open) => {
          if (!open) setPendingVariableSend(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          onKeyDown={confirmDefaultAlertActionOnModEnter}
        >
          <DialogTitle>{t("mail.compose.oneLastThingTitle")}</DialogTitle>
          <p>
            {t("mail.compose.variableUnreplacedBody", {
              variable: pendingVariableSend?.variable ?? "",
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPendingVariableSend(null)}
            >
              {t("mail.compose.cancel")}
            </Button>
            <Button
              type="button"
              autoFocus
              data-alert-default
              onClick={() => {
                if (!pendingVariableSend) return;
                const { markDone, confirmedSubject } = pendingVariableSend;
                setPendingVariableSend(null);
                requestSend(markDone, confirmedSubject, true, true);
              }}
            >
              {proceedAnywayLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={pendingMissingAttachmentSend !== null}
        onOpenChange={(open) => {
          if (!open) setPendingMissingAttachmentSend(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          onKeyDown={confirmDefaultAlertActionOnModEnter}
        >
          <DialogTitle>{t("mail.compose.almostThereTitle")}</DialogTitle>
          <p>
            {t("mail.compose.missingAttachmentBody", {
              mention: pendingMissingAttachmentSend?.mention ?? "",
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPendingMissingAttachmentSend(null)}
            >
              {t("mail.compose.cancel")}
            </Button>
            <Button
              type="button"
              autoFocus
              data-alert-default
              onClick={() => {
                if (!pendingMissingAttachmentSend) return;
                const { markDone, confirmedSubject } =
                  pendingMissingAttachmentSend;
                setPendingMissingAttachmentSend(null);
                requestSend(markDone, confirmedSubject, false, true);
              }}
            >
              {proceedAnywayLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={pendingRecipientAlert !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRecipientAlert(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          onKeyDown={confirmDefaultAlertActionOnModEnter}
          onCloseAutoFocus={(event) => {
            // Opened by send, not by a trigger: without this, focus falls to
            // the page and the reader cannot type the fix.
            const form = composeFormRef.current;
            const targetField = invalidRecipientAlertFieldRef.current;
            invalidRecipientAlertFieldRef.current = null;
            const field =
              (targetField
                ? form?.querySelector<HTMLInputElement>(
                    `input[data-composer-field="${targetField}"]`,
                  )
                : null) ??
              form?.querySelector<HTMLInputElement>(
                '.mail-compose-recipient-input[aria-invalid="true"]',
              ) ??
              form?.querySelector<HTMLInputElement>(
                ".mail-compose-recipient-input",
              );
            if (!field) return;
            event.preventDefault();
            field.focus();
          }}
        >
          <DialogTitle>{t("mail.compose.almostThereTitle")}</DialogTitle>
          <p>
            {t(
              pendingRecipientAlert === "empty"
                ? "mail.compose.recipientEmpty"
                : "mail.compose.recipientInvalid",
            )}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              autoFocus
              data-alert-default
              onClick={() => setPendingRecipientAlert(null)}
            >
              {t("mail.compose.sendFailureOk")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={optionsSurface === "remind-me" || optionsSurface === "send-later"}
        onOpenChange={(open) => {
          if (!open) {
            setOptionsSurface(null);
            setReminderQuery("");
          }
        }}
      >
        {optionsSurface ? (
          <DialogContent
            aria-describedby={undefined}
            className={`mail-compose-options-dialog mail-compose-options-dialog--${optionsSurface}`}
            hideClose
            motion="instant"
            onCloseAutoFocus={(event) => {
              const target = optionsPreviousFocusRef.current;
              optionsPreviousFocusRef.current = null;
              if (mobileCompose) event.preventDefault();
              if (target?.isConnected && target !== document.body) {
                event.preventDefault();
                target.focus();
              }
            }}
            onEscapeKeyDown={(event) => {
              if (reminderQuery.length > 0) {
                event.preventDefault();
                setReminderQuery("");
                setHighlightedOptionIndex(0);
              }
            }}
            overlayClassName="mail-compose-options-overlay"
          >
            <div className="mail-compose-options-heading">
              <IconClock aria-hidden="true" className="size-4" />
              <DialogTitle className="mail-compose-options-title">
                {optionsSurface === "send-later"
                  ? t("mail.compose.sendLater")
                  : t("mail.compose.remindMe")}
              </DialogTitle>
            </div>
            <div className="mail-compose-options-divider" />
            <>
              <div
                className={`mail-compose-options-query${
                  optionsSurface === "remind-me"
                    ? " mail-compose-options-query--remind-me"
                    : ""
                }`}
              >
                <Input
                  aria-activedescendant={
                    visibleDeferredOptions[highlightedOptionIndex]
                      ? `mail2-compose-option-${highlightedOptionIndex}`
                      : undefined
                  }
                  aria-controls="mail2-compose-options-list"
                  aria-label={
                    optionsSurface === "send-later"
                      ? t("mail.compose.sendLater")
                      : t("mail.compose.remindMe")
                  }
                  autoFocus
                  className="mail-compose-options-input"
                  placeholder={t("mail.compose.sendLaterHint")}
                  value={reminderQuery}
                  onChange={(event) => {
                    setReminderQuery(event.currentTarget.value);
                    setHighlightedOptionIndex(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;

                    const ctrlOnly =
                      event.ctrlKey &&
                      !event.metaKey &&
                      !event.altKey &&
                      !event.shiftKey;
                    const noModifiers =
                      !event.ctrlKey &&
                      !event.metaKey &&
                      !event.altKey &&
                      !event.shiftKey;
                    const keyLower = event.key.toLowerCase();

                    if (
                      event.key === "Escape" &&
                      noModifiers &&
                      reminderQuery.length > 0
                    ) {
                      event.preventDefault();
                      event.stopPropagation();
                      setReminderQuery("");
                      setHighlightedOptionIndex(0);
                      return;
                    }
                    if (!visibleDeferredOptions.length) return;

                    const isDown =
                      event.key === "ArrowDown" ||
                      (ctrlOnly && (keyLower === "n" || keyLower === "j"));
                    const isUp =
                      event.key === "ArrowUp" ||
                      (ctrlOnly && (keyLower === "p" || keyLower === "k"));

                    if (isDown) {
                      event.preventDefault();
                      setHighlightedOptionIndex((index) =>
                        Math.min(index + 1, visibleDeferredOptions.length - 1),
                      );
                    } else if (isUp) {
                      event.preventDefault();
                      setHighlightedOptionIndex((index) =>
                        Math.max(index - 1, 0),
                      );
                    } else if (
                      event.key === "Enter" &&
                      onSelectDeferredAction
                    ) {
                      if (event.repeat) return;
                      const option =
                        visibleDeferredOptions[highlightedOptionIndex];
                      if (!option) return;
                      event.preventDefault();
                      selectDeferredOption({
                        id: option.scheduledAt.toISOString(),
                        ...option,
                      });
                    }
                  }}
                />
                {optionsSurface === "remind-me" ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        className="mail-compose-options-condition h-auto px-0"
                      >
                        <span className="mail-compose-options-condition-label">
                          {replyRule === "if-no-reply"
                            ? t("mail.compose.remindIfNoReply")
                            : t("mail.workspace.reminderLibrary.regardless")}
                        </span>
                        <IconChevronDown
                          aria-hidden="true"
                          className="mail-compose-options-condition-icon size-4"
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuRadioGroup
                        value={replyRule}
                        onValueChange={(value) =>
                          setReplyRule(value as "if-no-reply" | "regardless")
                        }
                      >
                        {(replyRule === "regardless"
                          ? ["regardless", "if-no-reply"]
                          : ["if-no-reply", "regardless"]
                        ).map((value) => (
                          <DropdownMenuRadioItem key={value} value={value}>
                            {value === "if-no-reply"
                              ? t("mail.compose.remindIfNoReply")
                              : t("mail.workspace.reminderLibrary.regardless")}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
              <div
                id="mail2-compose-options-list"
                className="mail-compose-options-list"
                role="listbox"
              >
                {visibleDeferredOptions.length ? (
                  visibleDeferredOptions.map(
                    ({ label, date, scheduledAt }, index) => (
                      <Button
                        ref={(element) => {
                          optionsListRef.current[index] = element;
                        }}
                        key={`${scheduledAt.getTime()}-${label}-${index}`}
                        id={`mail2-compose-option-${index}`}
                        role="option"
                        aria-selected={highlightedOptionIndex === index}
                        variant="ghost"
                        type="button"
                        className="mail-compose-options-item"
                        disabled={!onSelectDeferredAction}
                        onClick={() =>
                          selectDeferredOption({
                            id: scheduledAt.toISOString(),
                            label,
                            date,
                            scheduledAt,
                          })
                        }
                        data-highlighted={
                          highlightedOptionIndex === index ? "true" : undefined
                        }
                        onFocus={() => setHighlightedOptionIndex(index)}
                        onMouseEnter={() => setHighlightedOptionIndex(index)}
                      >
                        <span>{label}</span>
                        <span className="mail-compose-options-date">
                          {date}
                        </span>
                      </Button>
                    ),
                  )
                ) : (
                  <div
                    className="mail-compose-options-item"
                    role="option"
                    aria-disabled="true"
                  >
                    <span>{t("mail.workspace.reminderLibrary.noResults")}</span>
                  </div>
                )}
              </div>
              {optionsSurface === "send-later" && scheduledAt ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setScheduledAt(null);
                    onScheduledSendChange?.(null);
                    setOptionsSurface(null);
                    setReminderQuery("");
                  }}
                >
                  {t("mail.compose.unschedule")}
                </Button>
              ) : optionsSurface === "remind-me" && onClearDeferredReminder ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    onClearDeferredReminder();
                    setOptionsSurface(null);
                    setReminderQuery("");
                  }}
                >
                  {t("mail.thread.clearReminder")}
                </Button>
              ) : null}
            </>
          </DialogContent>
        ) : null}
      </Dialog>
      {emojiPickerUsed ? (
        <Suspense fallback={null}>
          <ComposeEmojiPicker
            onOpenChange={toggleEmojiPicker}
            onSelect={(emoji) =>
              insertEmojiAtCaret(applyComposeEmojiTone(emoji.value, emojiTone))
            }
            open={emojiPickerOpen}
            returnFocusRef={
              mobileCompose ? mobileActionsButtonRef : emojiButtonRef
            }
          />
        </Suspense>
      ) : null}
    </>
  );
}

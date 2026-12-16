import { CommandMenu } from "@agent-native/toolkit/app/shared";

export type MailProductivityCommandLabel =
  | "comment"
  | "shareAvailability"
  | "attachFile"
  | "send"
  | "saveSnippet"
  | "sendLater"
  | "remindMe"
  | "removeReminder"
  | "insertImage"
  | "useSnippet"
  | "useSnippetInline"
  | "useEmoji"
  | "writeWithAi"
  | "sendAndMarkDone"
  | "instantIntro"
  | "includeOriginalAttachment"
  | "includeOriginalAttachments"
  | "popOutDraft"
  | "popInDraft"
  | "popOutDraftAndSearch"
  | "shareDraft"
  | "unshareDraft"
  | "undoSend"
  | "enableNotifications"
  | "disableNotifications"
  | "signatures"
  | "snippets"
  | "reminders";

export type MailProductivityCommandAction =
  | "open-comment"
  | "share-availability"
  | "attach-file"
  | "send-message"
  | "save-snippet"
  | "schedule-send"
  | "set-reminder"
  | "remove-reminder"
  | "insert-image"
  | "insert-snippet"
  | "insert-snippet-inline"
  | "open-emoji-picker"
  | "write-with-ai"
  | "send-and-mark-done"
  | "move-sender-to-bcc"
  | "include-original-attachments"
  | "toggle-draft-window"
  | "pop-out-draft-and-search"
  | "toggle-draft-sharing"
  | "undo-send"
  | "enable-email-notifications"
  | "disable-email-notifications"
  | "open-signature-settings"
  | "open-snippet-settings"
  | "open-reminder-settings";

export interface MailProductivityCommandContext {
  hasDraft: boolean;
  isSnippetDraft: boolean;
  canComment: boolean;
  canOpenComments?: boolean;
  canShareAvailability: boolean;
  canOpenAvailability?: boolean;
  canInsertImage?: boolean;
  canOpenEmojiPicker?: boolean;
  hasReminder: boolean;
  emailNotificationsEnabled: boolean;
  canScheduleSend?: boolean;
  canSetReminder?: boolean;
  canRemoveReminder?: boolean;
  canWriteWithAi: boolean;
  sendAndDoneEnabled: boolean;
  canSendAndMarkDone?: boolean;
  isNewThreadPane: boolean;
  originalAttachmentCount: number;
  canInsertSnippet?: boolean;
  canInsertSnippetInline?: boolean;
  canIncludeOriginalAttachments?: boolean;
  canPopOutDraft?: boolean;
  isPoppedOut: boolean;
  canShareDraft: boolean;
  isDraftShared: boolean;
  isSendingDraft: boolean;
  canUndoSend: boolean;
}

export type MailProductivityCommandLabels = Record<
  MailProductivityCommandLabel,
  string
>;

export interface MailProductivityCommandRow {
  id: string;
  label: MailProductivityCommandLabel;
  searchTerms: readonly string[];
  shortcutHint?: string | undefined;
  action: MailProductivityCommandAction;
}

type CommandRule = MailProductivityCommandRow & {
  isVisible: (context: MailProductivityCommandContext) => boolean;
  getLabel?: (
    context: MailProductivityCommandContext,
  ) => MailProductivityCommandLabel;
  getShortcutHint?: (
    context: MailProductivityCommandContext,
  ) => string | undefined;
  getAction?: (
    context: MailProductivityCommandContext,
  ) => MailProductivityCommandAction;
};

const commandRules = [
  {
    id: "compose-comment",
    label: "comment",
    searchTerms: ["team comment"],
    shortcutHint: "⌘ Shift M / ⌘ Option M",
    action: "open-comment",
    isVisible: ({ hasDraft, canComment, canOpenComments }) =>
      hasDraft && canComment && canOpenComments === true,
  },
  {
    id: "compose-share-availability",
    label: "shareAvailability",
    searchTerms: ["calendar availability"],
    shortcutHint: "⌘ Shift A",
    action: "share-availability",
    isVisible: ({
      hasDraft,
      canShareAvailability,
      canOpenAvailability,
      isSnippetDraft,
    }) =>
      hasDraft &&
      canShareAvailability &&
      canOpenAvailability === true &&
      !isSnippetDraft,
  },
  {
    id: "compose-attach-file",
    label: "attachFile",
    searchTerms: ["add attachment"],
    shortcutHint: "⌘ Shift U",
    action: "attach-file",
    isVisible: ({ hasDraft }) => hasDraft,
  },
  {
    id: "compose-send",
    label: "send",
    searchTerms: ["send", "send message", "send email", "ship it"],
    shortcutHint: "⌘ Enter",
    action: "send-message",
    isVisible: ({
      hasDraft,
      isSnippetDraft,
      sendAndDoneEnabled,
      isNewThreadPane,
    }) =>
      hasDraft && (isSnippetDraft || !sendAndDoneEnabled || isNewThreadPane),
    getLabel: ({ isSnippetDraft }) => (isSnippetDraft ? "saveSnippet" : "send"),
    getShortcutHint: ({ sendAndDoneEnabled }) =>
      sendAndDoneEnabled ? "⌘ Enter / ⌘ Shift Enter" : "⌘ Enter",
  },
  {
    id: "compose-send-later",
    label: "sendLater",
    searchTerms: [
      "schedule",
      "schedule send",
      "delayed send",
      "delay send",
      "smart send",
    ],
    shortcutHint: "⌘ Shift L",
    action: "schedule-send",
    isVisible: ({ hasDraft, isSnippetDraft, canScheduleSend }) =>
      hasDraft && canScheduleSend === true && !isSnippetDraft,
  },
  {
    id: "compose-remind-me",
    label: "remindMe",
    searchTerms: ["add reminder", "snooze"],
    shortcutHint: "⌘ Shift H",
    action: "set-reminder",
    isVisible: ({ hasDraft, isSnippetDraft, canSetReminder }) =>
      hasDraft && canSetReminder === true && !isSnippetDraft,
  },
  {
    id: "compose-remove-reminder",
    label: "removeReminder",
    searchTerms: ["clear reminder"],
    action: "remove-reminder",
    isVisible: ({ hasDraft, isSnippetDraft, hasReminder, canRemoveReminder }) =>
      hasDraft && canRemoveReminder === true && !isSnippetDraft && hasReminder,
  },
  {
    id: "compose-insert-image",
    label: "insertImage",
    searchTerms: ["attach image"],
    action: "insert-image",
    isVisible: ({ hasDraft, canInsertImage }) =>
      hasDraft && canInsertImage === true,
  },
  {
    id: "compose-use-snippet",
    label: "useSnippet",
    searchTerms: [
      "insert snippet",
      "use template",
      "insert template",
      "insert canned response",
    ],
    shortcutHint: "⌘ ;",
    action: "insert-snippet",
    isVisible: ({ hasDraft, canInsertSnippet }) =>
      hasDraft && canInsertSnippet === true,
  },
  {
    id: "compose-use-snippet-inline",
    label: "useSnippetInline",
    searchTerms: [
      "insert snippet inline",
      "use template inline",
      "insert template inline",
    ],
    shortcutHint: ";",
    action: "insert-snippet-inline",
    isVisible: ({ hasDraft, canInsertSnippetInline }) =>
      hasDraft && canInsertSnippetInline === true,
  },
  {
    id: "compose-use-emoji",
    label: "useEmoji",
    searchTerms: ["insert emoji"],
    action: "open-emoji-picker",
    isVisible: ({ hasDraft, canOpenEmojiPicker }) =>
      hasDraft && canOpenEmojiPicker === true,
  },
  {
    id: "compose-write-with-ai",
    label: "writeWithAi",
    searchTerms: ["AI writing"],
    shortcutHint: "⌘ J",
    action: "write-with-ai",
    isVisible: ({ hasDraft, canWriteWithAi }) => hasDraft && canWriteWithAi,
  },
  {
    id: "compose-send-and-mark-done",
    label: "sendAndMarkDone",
    searchTerms: ["send and mark done", "send + mark done", "send and archive"],
    shortcutHint: "⌘ Shift Enter",
    action: "send-and-mark-done",
    isVisible: ({
      hasDraft,
      isSnippetDraft,
      sendAndDoneEnabled,
      canSendAndMarkDone,
      isNewThreadPane,
    }) =>
      hasDraft &&
      canSendAndMarkDone === true &&
      !isSnippetDraft &&
      !(sendAndDoneEnabled && isNewThreadPane),
    getShortcutHint: ({ sendAndDoneEnabled }) =>
      sendAndDoneEnabled ? "⌘ Enter / ⌘ Shift Enter" : "⌘ Shift Enter",
  },
  {
    id: "compose-instant-intro",
    label: "instantIntro",
    searchTerms: [
      "to bcc",
      "instant introduction",
      "move sender to bcc",
      "move recipient to bcc",
    ],
    shortcutHint: "⌘ Shift I",
    action: "move-sender-to-bcc",
    isVisible: ({ hasDraft }) => hasDraft,
  },
  {
    id: "compose-include-original-attachments",
    label: "includeOriginalAttachments",
    searchTerms: ["keep original attachment", "keep attachments"],
    action: "include-original-attachments",
    isVisible: ({
      hasDraft,
      originalAttachmentCount,
      canIncludeOriginalAttachments,
    }) =>
      hasDraft &&
      canIncludeOriginalAttachments === true &&
      originalAttachmentCount > 0,
    getLabel: ({ originalAttachmentCount }) =>
      originalAttachmentCount === 1
        ? "includeOriginalAttachment"
        : "includeOriginalAttachments",
  },
  {
    id: "compose-toggle-draft-window",
    label: "popOutDraft",
    searchTerms: ["pop out draft", "pop in draft"],
    shortcutHint: "⌘ Shift P",
    action: "toggle-draft-window",
    isVisible: ({ hasDraft, isSnippetDraft, canPopOutDraft }) =>
      hasDraft && canPopOutDraft === true && !isSnippetDraft,
    getLabel: ({ isPoppedOut }) => (isPoppedOut ? "popInDraft" : "popOutDraft"),
  },
  {
    id: "compose-pop-out-and-search",
    label: "popOutDraftAndSearch",
    searchTerms: ["search while composing"],
    shortcutHint: "⌘ /",
    action: "pop-out-draft-and-search",
    isVisible: ({ hasDraft, isSnippetDraft, canPopOutDraft }) =>
      hasDraft && canPopOutDraft === true && !isSnippetDraft,
  },
  {
    id: "compose-toggle-draft-sharing",
    label: "shareDraft",
    searchTerms: ["share draft", "unshare draft"],
    action: "toggle-draft-sharing",
    isVisible: ({ hasDraft, canShareDraft, isSendingDraft }) =>
      hasDraft && canShareDraft && !isSendingDraft,
    getLabel: ({ isDraftShared }) =>
      isDraftShared ? "unshareDraft" : "shareDraft",
    getShortcutHint: ({ isDraftShared }) => (isDraftShared ? undefined : "⌘ S"),
  },
  {
    id: "compose-undo-send",
    label: "undoSend",
    searchTerms: ["undo send", "undo sent message", "unsend"],
    action: "undo-send",
    isVisible: ({ canUndoSend }) => canUndoSend,
  },
  {
    id: "settings-email-notifications",
    label: "disableNotifications",
    searchTerms: ["email notifications", "alerts", "notification preferences"],
    action: "disable-email-notifications",
    isVisible: () => true,
    getLabel: ({ emailNotificationsEnabled }) =>
      emailNotificationsEnabled
        ? "disableNotifications"
        : "enableNotifications",
    getAction: ({ emailNotificationsEnabled }) =>
      emailNotificationsEnabled
        ? "disable-email-notifications"
        : "enable-email-notifications",
  },
  {
    id: "settings-signatures",
    label: "signatures",
    searchTerms: ["email signature", "signature settings"],
    action: "open-signature-settings",
    isVisible: () => true,
  },
  {
    id: "settings-snippets",
    label: "snippets",
    searchTerms: ["snippet settings", "manage snippets"],
    action: "open-snippet-settings",
    isVisible: () => true,
  },
  {
    id: "settings-reminders",
    label: "reminders",
    searchTerms: ["reminder settings", "manage reminders"],
    action: "open-reminder-settings",
    isVisible: () => true,
  },
] satisfies readonly CommandRule[];

export function getMailProductivityCommandRows(
  context: MailProductivityCommandContext,
): MailProductivityCommandRow[] {
  return commandRules.flatMap((rule) => {
    if (!rule.isVisible(context)) return [];

    return [
      {
        id: rule.id,
        label: rule.getLabel?.(context) ?? rule.label,
        searchTerms: rule.searchTerms,
        shortcutHint: rule.getShortcutHint?.(context) ?? rule.shortcutHint,
        action: rule.getAction?.(context) ?? rule.action,
      },
    ];
  });
}

export function MailProductivityCommandGroup({
  context,
  labels,
  onAction,
  query = "",
}: {
  context: MailProductivityCommandContext;
  labels: MailProductivityCommandLabels;
  onAction: (action: MailProductivityCommandAction) => void;
  query?: string;
}) {
  const queryTerms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = getMailProductivityCommandRows(context).filter((row) => {
    const searchableText = [labels[row.label], ...row.searchTerms]
      .join(" ")
      .toLowerCase();
    return queryTerms.every((term) => searchableText.includes(term));
  });
  if (rows.length === 0) return null;

  return (
    <CommandMenu.Group>
      {rows.map((row) => (
        <CommandMenu.Item
          key={row.id}
          value={row.id}
          keywords={[labels[row.label], ...row.searchTerms]}
          onSelect={() => onAction(row.action)}
        >
          <span>{labels[row.label]}</span>
          {row.shortcutHint ? (
            <CommandMenu.Shortcut>{row.shortcutHint}</CommandMenu.Shortcut>
          ) : null}
        </CommandMenu.Item>
      ))}
    </CommandMenu.Group>
  );
}

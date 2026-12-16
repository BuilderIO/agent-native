import { useT } from "@agent-native/core/client/i18n";

import "../keyboard-help/keyboard-help.css";
import "./go-menu.css";

type GoMenuTarget = {
  id: string;
  labelKey: string;
  key: string;
  // Shows "Other" only while the inbox is split, and names the first row after the account's home
  // label.
  splitsOnly?: boolean;
};

// Mirrors the chords in go-to-shortcut.ts; the menu is that table made visible.
const GO_MENU_TARGETS: readonly GoMenuTarget[] = [
  // Home label: "Important" for a split inbox, "Inbox" when unified (source:
  // `name: unifiedInbox ? "Inbox": "Important"`).
  { id: "inbox", labelKey: "mail.inbox.splitImportant", key: "I" },
  { id: "starred", labelKey: "mail.workspace.folderStarred", key: "S" },
  { id: "drafts", labelKey: "mail.workspace.draftsTitle", key: "D" },
  { id: "sent", labelKey: "mail.workspace.folderSent", key: "T" },
  { id: "done", labelKey: "mail.workspace.folderDone", key: "E" },
  { id: "reminders", labelKey: "mail.workspace.folderReminders", key: "H" },
  { id: "snoozed", labelKey: "mail.workspace.folderSnoozed", key: "B" },
  { id: "snippets", labelKey: "mail.workspace.folderSnippets", key: ";" },
  {
    id: "other",
    labelKey: "mail.inbox.splitOther",
    key: "O",
    splitsOnly: true,
  },
  { id: "all", labelKey: "mail.workspace.folderAllMail", key: "A" },
  {
    id: "muted",
    labelKey: "mail.workspace.folderMuted",
    key: "M",
  },
  { id: "spam", labelKey: "mail.workspace.folderSpam", key: "!" },
  { id: "trash", labelKey: "mail.workspace.folderTrash", key: "#" },
];

export function GoMenuPanel({
  unifiedInbox = false,
  onClearSelection,
}: {
  unifiedInbox?: boolean;
  onClearSelection?: () => void;
} = {}) {
  const t = useT();
  const targets = GO_MENU_TARGETS.filter(
    (target) => !(target.splitsOnly && unifiedInbox),
  );
  const labelFor = (target: GoMenuTarget) =>
    target.id === "inbox" && unifiedInbox
      ? t("mail.workspace.folderInbox")
      : t(target.labelKey);
  // Show the go menu whenever the chord is held, at any width (the keyboard help overlay is an
  // absolute right-edge overlay), so this must not be gated to xl: below xl the panel was
  // display:none and pressing G did nothing at all.
  return (
    <aside
      aria-label={t("mail.keyboardHelp.goMenuTitle")}
      className="mail-keyboard-help mail-go-menu flex shrink-0 flex-col"
      data-mail-go-menu
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onClearSelection?.();
      }}
    >
      <header className="mail-keyboard-help-header">
        <h2 className="mail-go-menu-title">
          {t("mail.keyboardHelp.goMenuTitle")}
        </h2>
      </header>
      <div className="mail-keyboard-help-scroll">
        <div className="mail-keyboard-help-content">
          <table
            className="mail-keyboard-help-rows"
            aria-label={t("mail.keyboardHelp.goMenuTitle")}
          >
            <colgroup>
              <col className="mail-keyboard-help-col-label" />
              <col />
            </colgroup>
            <tbody>
              {targets.map((target) => (
                <tr
                  className="mail-keyboard-help-row"
                  data-mail-go-menu-row={target.id}
                  key={target.id}
                >
                  <th scope="row">
                    <span className="mail-keyboard-help-label">
                      {labelFor(target)}
                    </span>
                  </th>
                  <td className="mail-keyboard-help-keys">
                    <kbd className="mail-keyboard-help-keycap">
                      <span className="mail-keyboard-help-keycap-inner">G</span>
                    </kbd>
                    <span className="mail-go-menu-then">
                      {t("mail.keyboardHelp.goMenuThen")}
                    </span>
                    <kbd className="mail-keyboard-help-keycap">
                      <span className="mail-keyboard-help-keycap-inner">
                        {target.key}
                      </span>
                    </kbd>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </aside>
  );
}

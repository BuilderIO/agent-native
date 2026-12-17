import { useT } from "@agent-native/core/client/i18n";
import { IconX } from "@tabler/icons-react";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";

import { useMailHouseRoot } from "../../../house/mail-house";
import { useKeyContext } from "../../../lib/key-dispatcher";
import { Input } from "../../ui/input";
import { inertOutside } from "./inert-outside";
import { type KeyboardHelpGroupId } from "./keyboard-help-data";
import {
  createKeyboardHelpDisplayGroups,
  filterKeyboardHelpGroups,
  keyboardHelpPlatform,
  type KeyboardHelpAvailability,
} from "./keyboard-help-state";

import "./keyboard-help.css";

const groupLabelCopy = {
  actions: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupActions"),
  navigation: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.groupNavigation"),
  conversations: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.groupConversations"),
  labels: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupLabels"),
  messages: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.groupMessages"),
  compose: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupCompose"),
  "pop-out-compose": (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.groupPopOutCompose"),
  format: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupFormat"),
  folders: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupFolders"),
  windows: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupWindows"),
  calendar: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.groupCalendar"),
  filters: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.groupFilters"),
} satisfies Record<
  KeyboardHelpGroupId,
  (translate: ReturnType<typeof useT>) => string
>;

const rowLabelCopy = {
  actions: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsActions"),
  navigation: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.rowsNavigation"),
  conversations: (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.rowsConversations"),
  labels: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsLabels"),
  messages: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsMessages"),
  compose: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsCompose"),
  "pop-out-compose": (t: ReturnType<typeof useT>) =>
    t("mail.keyboardHelp.rowsPopOutCompose"),
  format: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsFormat"),
  folders: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsFolders"),
  windows: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsWindows"),
  calendar: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsCalendar"),
  filters: (t: ReturnType<typeof useT>) => t("mail.keyboardHelp.rowsFilters"),
} satisfies Record<
  KeyboardHelpGroupId,
  (translate: ReturnType<typeof useT>) => string
>;

export function KeyboardHelpPanel({
  onClose,
  availability,
  returnFocusRef,
}: {
  onClose: () => void;
  availability?: KeyboardHelpAvailability;
  returnFocusRef?: { current: HTMLElement | null };
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const releaseBackgroundRef = useRef<() => void>(() => {});
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const localPreviousFocusRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = returnFocusRef ?? localPreviousFocusRef;
  const restoredFocusRef = useRef(false);
  const displayGroups = useMemo(() => {
    const groupLabels = {
      actions: groupLabelCopy.actions(t),
      navigation: groupLabelCopy.navigation(t),
      conversations: groupLabelCopy.conversations(t),
      labels: groupLabelCopy.labels(t),
      messages: groupLabelCopy.messages(t),
      compose: groupLabelCopy.compose(t),
      "pop-out-compose": groupLabelCopy["pop-out-compose"](t),
      format: groupLabelCopy.format(t),
      folders: groupLabelCopy.folders(t),
      windows: groupLabelCopy.windows(t),
      calendar: groupLabelCopy.calendar(t),
      filters: groupLabelCopy.filters(t),
    } satisfies Record<KeyboardHelpGroupId, string>;
    const rowLabels = {
      actions: rowLabelCopy.actions(t),
      navigation: rowLabelCopy.navigation(t),
      conversations: rowLabelCopy.conversations(t),
      labels: rowLabelCopy.labels(t),
      messages: rowLabelCopy.messages(t),
      compose: rowLabelCopy.compose(t),
      "pop-out-compose": rowLabelCopy["pop-out-compose"](t),
      format: rowLabelCopy.format(t),
      folders: rowLabelCopy.folders(t),
      windows: rowLabelCopy.windows(t),
      calendar: rowLabelCopy.calendar(t),
      filters: rowLabelCopy.filters(t),
    } satisfies Record<KeyboardHelpGroupId, string>;

    return createKeyboardHelpDisplayGroups(
      {
        groupLabels,
        rowLabels,
        unsubscribeLabel: t("mail.commandLabels.unsubscribe"),
      },
      availability,
      keyboardHelpPlatform(),
    );
  }, [t, availability]);
  const groups = useMemo(
    () =>
      filterKeyboardHelpGroups(displayGroups, query).filter(
        (group) => group.rows.length > 0,
      ),
    [displayGroups, query],
  );

  const restorePreviousFocus = () => {
    releaseBackgroundRef.current();
    if (restoredFocusRef.current) return;
    const previous = previousFocusRef.current;
    const panel = panelRef.current;
    const active = document.activeElement;
    if (
      previous &&
      previous !== document.body &&
      previous.isConnected &&
      !panel?.contains(previous) &&
      (!active || active === document.body || panel?.contains(active))
    ) {
      restoredFocusRef.current = true;
      previous.focus();
      return;
    }
    searchRef.current?.blur();
  };

  useEffect(() => {
    if (!returnFocusRef && !previousFocusRef.current) {
      const active = document.activeElement;
      previousFocusRef.current =
        active instanceof HTMLElement &&
        active !== document.body &&
        !panelRef.current?.contains(active)
          ? active
          : null;
    }
    restoredFocusRef.current = false;
    searchRef.current?.focus();
    searchRef.current?.select();
    return () => {
      restorePreviousFocus();
    };
  }, [previousFocusRef]);

  useEffect(() => {
    if (!overlayRef.current) return;
    const release = inertOutside(overlayRef.current, [
      backdropRef.current,
      document.querySelector(".mail-command-dialog-portal"),
    ]);
    releaseBackgroundRef.current = release;
    return release;
  }, []);

  useEffect(() => {
    window.addEventListener("popstate", onClose);
    return () => window.removeEventListener("popstate", onClose);
  }, [onClose]);

  // Any press inside the panel puts the caret back in the search field with the whole query
  // selected.
  const focusSearch = (event: MouseEvent<HTMLElement>) => {
    searchRef.current?.focus();
    if (event.target !== searchRef.current) {
      searchRef.current?.select();
    }
  };

  const close = (event?: MouseEvent<HTMLElement>) => {
    event?.stopPropagation();
    restorePreviousFocus();
    onClose();
  };

  const houseRoot = useMailHouseRoot("overlay");

  useKeyContext(
    "overlay",
    true,
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "PageDown" || event.key === "PageUp") {
        const scroll = panelRef.current?.querySelector<HTMLElement>(
          "[data-mail-keyboard-help-scroll]",
        );
        if (!scroll) return;
        event.preventDefault();
        const page = Math.max(scroll.clientHeight, 0) * 0.9;
        scroll.scrollTop =
          event.key === "PageDown"
            ? scroll.scrollTop + page
            : scroll.scrollTop - page;
      } else if (event.key === "Tab") {
        const focusables = [
          ...(panelRef.current?.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ) ?? []),
        ];
        const first = focusables[0];
        const last = focusables.at(-1);
        if (!first || !last) return;
        const active = document.activeElement;
        if (
          event.shiftKey &&
          (active === first || !panelRef.current?.contains(active))
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          (active === last || !panelRef.current?.contains(active))
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    },
    { editable: true },
  );

  return (
    <>
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="mail-keyboard-help-backdrop"
        onClick={close}
      />
      <div ref={overlayRef} className="ShortcutsHelp">
        <div
          {...houseRoot}
          ref={panelRef}
          aria-label={t("mail.keyboardHelp.title")}
          aria-modal="true"
          className="mail-keyboard-help mail-shortcuts-help-inner flex max-w-[calc(100vw-40px)] shrink-0 flex-col"
          data-mail-keyboard-help
          onClick={focusSearch}
          role="dialog"
        >
          <div className="mail-keyboard-help-header mail-shortcuts-help-header">
            <div className="mail-shortcuts-help-input-container">
              <Input
                ref={searchRef}
                aria-label={t("mail.keyboardHelp.searchLabel")}
                title={t("mail.keyboardHelp.searchLabel")}
                autoComplete="off"
                className="mail-keyboard-help-search mail-shortcuts-help-input"
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder={t("mail.keyboardHelp.searchPlaceholder")}
                spellCheck={false}
                type="text"
                value={query}
              />
            </div>
            <button
              aria-label={t("mail.keyboardHelp.close")}
              className="mail-keyboard-help-close mail-shortcuts-help-close"
              onClick={close}
              type="button"
            >
              <IconX aria-hidden="true" />
            </button>
          </div>

          <div
            aria-hidden="true"
            className="mail-keyboard-help-header-gradient mail-shortcuts-help-header-gradient"
            data-show={scrolled ? "true" : "false"}
          />
          <div
            aria-label={t("mail.keyboardHelp.listLabel")}
            className="mail-keyboard-help-scroll mail-shortcuts-help-column"
            data-mail-keyboard-help-scroll
            onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
            role="region"
            tabIndex={0}
          >
            <div className="mail-keyboard-help-content">
              {groups.length === 0 ? (
                <p
                  className="mail-keyboard-help-empty"
                  data-mail-keyboard-help-empty
                  role="status"
                >
                  {t("mail.keyboardHelp.noMatchingShortcut")}
                </p>
              ) : (
                groups.map((group) => (
                  <div
                    className="mail-keyboard-help-group"
                    data-mail-keyboard-help-group={group.id}
                    key={group.id}
                  >
                    <table className="mail-keyboard-help-rows mail-shortcuts-help-subtable-table">
                      <caption className="mail-keyboard-help-heading mail-shortcuts-help-shortcut-row">
                        <span className="mail-shortcuts-help-subtable-title">
                          {group.label}
                        </span>
                      </caption>
                      <colgroup>
                        <col className="mail-keyboard-help-col-label" />
                        <col />
                      </colgroup>
                      <tbody>
                        {group.rows.map((row) => (
                          <tr
                            className="mail-keyboard-help-row mail-shortcuts-help-shortcut-row"
                            data-highlighted={
                              query.trim() !== ""
                                ? String(row.highlighted)
                                : undefined
                            }
                            key={row.id}
                          >
                            <th scope="row">
                              <span
                                className="mail-keyboard-help-label mail-shortcuts-help-shortcut-name"
                                data-scoring-mask={
                                  row.productName ? "product-name" : undefined
                                }
                              >
                                {row.label}
                              </span>
                            </th>
                            <td
                              aria-label={row.keys.join(" ")}
                              className="mail-keyboard-help-keys"
                            >
                              {row.keys.map((key, index) => (
                                <kbd
                                  className="Key Key-shortcutsPane mail-keyboard-help-keycap"
                                  key={`${key}-${index}`}
                                >
                                  <span className="Key-inner mail-keyboard-help-keycap-inner">
                                    {key}
                                  </span>
                                </kbd>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

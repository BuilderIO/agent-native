import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { IconLink, IconX } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { CalendarEventLinkIcon } from "@/components/CalendarEventLinkIcon";
import {
  forgetLink,
  type RecentLink,
  recentLinks,
  rememberLink,
  useRecentsAccount,
} from "@/components/event-recents";
import {
  EventSuggestMenu,
  HighlightedText,
  type SuggestMenuRow,
  useSuggestMenu,
} from "@/components/EventSuggestMenu";
import { Input } from "@/components/house/forms";

const SEARCH_DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 5;
const MAX_ATTACHMENTS = 25;
const MENU_WIDTH = 268;

export interface EventAttachment {
  url: string;
  title: string;
}

/** Accepts `https://…` and bare `host.tld/path` pastes; anything else is not a link. */
export function parseAttachmentLink(value: string): EventAttachment | null {
  const text = value.trim();
  if (!text || /\s/.test(text)) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i.test(text)
    ? text
    : `https://${text}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    !url.hostname.includes(".") ||
    url.username ||
    url.password
  ) {
    return null;
  }
  const path = url.pathname === "/" ? "" : url.pathname;
  return {
    url: url.href.endsWith("/") ? url.href.slice(0, -1) : url.href,
    title: `${url.hostname.replace(/^www\./, "")}${path}`,
  };
}

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function EventAttachmentsInput({
  attachments,
  onChange,
  readOnly,
  hideInput = false,
  fieldName,
  restingLabel,
}: {
  attachments: EventAttachment[];
  onChange: (attachments: EventAttachment[]) => void;
  readOnly?: boolean;
  hideInput?: boolean;
  /** Marks the links input so the editor can focus it from a chord. The
 * reference binds `e k` to "Edit docs and links"; this row is that field. */
  fieldName?: string | undefined;
  restingLabel?: string | undefined;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const discardOnBlurRef = useRef(false);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const recentsAccount = useRecentsAccount();
  const [recents, setRecents] = useState<RecentLink[]>([]);
  const query = useDebounced(value.trim(), SEARCH_DEBOUNCE_MS);
  const parsed = useMemo(() => parseAttachmentLink(value), [value]);

  const attachedUrls = useMemo(
    () =>
      new Set(
        attachments.map((attachment) => attachment.url.replace(/\/$/, "")),
      ),
    [attachments],
  );

  const add = (attachment: EventAttachment): boolean => {
    const normalizedUrl = attachment.url.replace(/\/$/, "");
    if (attachedUrls.has(normalizedUrl)) {
      sonnerToast.info(t("calendarStudio.attachmentAlreadyAdded"), {
        id: "link-already-attached",
      });
      return false;
    }
    if (attachments.length >= MAX_ATTACHMENTS) {
      sonnerToast.error(t("calendarStudio.attachmentAddFailedTitle"), {
        id: "too-many-attachments",
        description: t("calendarStudio.attachmentsLimit", {
          count: MAX_ATTACHMENTS,
        }),
      });
      return false;
    }
    onChange([...attachments, attachment]);
    rememberLink(recentsAccount, attachment);
    setRecents(recentLinks(recentsAccount));
    setValue("");
    setMenuOpen(false);
    return true;
  };

  const suggestions = useMemo<EventAttachment[]>(() => {
    if (parsed) return [parsed];
    const needle = query.toLowerCase();
    return recents
      .filter(
        (entry) =>
          !attachedUrls.has(entry.url.replace(/\/$/, "")) &&
          (!needle ||
            entry.title.toLowerCase().includes(needle) ||
            entry.url.toLowerCase().includes(needle)),
      )
      .slice(0, MAX_SUGGESTIONS);
  }, [parsed, query, recents, attachedUrls]);

  const open = menuOpen && !readOnly && suggestions.length > 0;

  const rows = useMemo<SuggestMenuRow[]>(
    () =>
      suggestions.map((attachment) => {
        const isRecent = !parsed;
        return {
          key: attachment.url,
          selectable: true,
          render: () => (
            <div className="calendar-suggest-menu-body">
              <IconLink
                className="calendar-suggest-menu-leading-icon"
                size={15}
                aria-hidden="true"
              />
              <span className="calendar-suggest-menu-text">
                <span className="calendar-suggest-menu-title">
                  <HighlightedText
                    text={attachment.title}
                    query={parsed ? value.trim() : query}
                  />
                </span>
                {attachment.title !== attachment.url ? (
                  <span className="calendar-suggest-menu-detail">
                    {attachment.url}
                  </span>
                ) : null}
              </span>
              {isRecent ? (
                <button
                  type="button"
                  className="calendar-suggest-menu-remove"
                  aria-label={t("calendarStudio.removeRecentSuggestion")}
                  onClick={(event) => {
                    event.stopPropagation();
                    forgetLink(recentsAccount, attachment.url);
                    setRecents(recentLinks(recentsAccount));
                    inputRef.current?.focus();
                  }}
                >
                  <IconX size={12} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ),
        };
      }),
    [suggestions, parsed, query, value, recentsAccount, t],
  );

  const menu = useSuggestMenu({
    rows,
    open,
    autoHighlight: Boolean(parsed),
    onSelect: (index) => {
      const attachment = suggestions[index];
      if (attachment) add(attachment);
    },
    onClose: () => setMenuOpen(false),
  });

  const commit = () => {
    if (!value.trim()) return;
    if (parsed) {
      add(parsed);
    } else {
      sonnerToast.error(t("calendarStudio.attachmentAddFailedTitle"), {
        id: "invalid-attachment-url",
        description: t("calendarStudio.attachmentInvalidLink"),
      });
    }
  };

  return (
    <>
      {attachments.map((attachment, index) => (
        <div
          className="calendar-event-popover-property calendar-event-editor-attachment"
          key={`${attachment.url}:${index}`}
        >
          <a
            href={attachment.url}
            title={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CalendarEventLinkIcon url={attachment.url} />
            <span>{attachment.title}</span>
          </a>
          {!readOnly ? (
            <button
              type="button"
              className="calendar-event-editor-attachment-remove"
              aria-label={`${t("calendarStudio.removeAttachment")} ${attachment.title}`}
              onClick={() =>
                onChange(attachments.filter((_, item) => item !== index))
              }
            >
              <IconX size={13} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ))}
      {hideInput ? null : (
        <div
          className={`calendar-event-popover-property calendar-event-editor-attachments-input${attachments.length ? " calendar-event-editor-attachments-input--iconless" : ""}`}
        >
          {attachments.length ? null : (
            <IconLink size={15} aria-hidden="true" />
          )}
          <Input
            ref={inputRef}
            data-calendar-field={fieldName}
            value={value}
            aria-autocomplete="list"
            aria-expanded={open}
            autoComplete="off"
            spellCheck={false}
            disabled={readOnly}
            /*
 * This field is the panel's links row, which is why it is named and prompted as that row
 * in both states: "Add links and attachments" at rest, "Paste link…" once focused. The
 * reference's separate meeting-notes input borrows a similar rest prompt but is its own
 * control with its own disabled-until-created rule, and we do not render it.
 * The visible prompt and the accessible name must stay the same string, so both branches
 * below use the same key.
 */
            aria-label={
              focused
                ? t("calendarStudio.linksAndAttachmentsFocusedPlaceholder")
                : (restingLabel ?? t("calendarStudio.addLinksAndAttachments"))
            }
            placeholder={
              focused
                ? t("calendarStudio.linksAndAttachmentsFocusedPlaceholder")
                : (restingLabel ?? t("calendarStudio.addLinksAndAttachments"))
            }
            onFocus={() => {
              setRecents(recentLinks(recentsAccount));
              setFocused(true);
              setMenuOpen(true);
            }}
            onClick={() => setMenuOpen(true)}
            onBlur={() => {
              setFocused(false);
              setMenuOpen(false);
              if (discardOnBlurRef.current) {
                discardOnBlurRef.current = false;
                setValue("");
                return;
              }
              if (parsed) add(parsed);
              else setValue("");
            }}
            onChange={(change) => {
              setValue(change.target.value);
              setMenuOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              if (event.key === "Escape") {
                if (open) {
                  menu.handleKeyDown(event);
                } else {
                  event.preventDefault();
                  event.stopPropagation();
                  discardOnBlurRef.current = true;
                  setValue("");
                  event.currentTarget.blur();
                }
                return;
              }
              if (open && menu.handleKeyDown(event)) return;
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
                return;
              }
              if (
                !open &&
                value &&
                ((event.key === "ArrowUp" &&
                  event.currentTarget.selectionStart === 0) ||
                  (event.key === "ArrowDown" &&
                    event.currentTarget.selectionStart === value.length))
              ) {
                event.preventDefault();
                setMenuOpen(true);
              }
            }}
          />
          <EventSuggestMenu
            open={open}
            anchorRef={inputRef}
            rows={rows}
            controller={menu}
            onSelect={(index) => {
              const attachment = suggestions[index];
              if (attachment) add(attachment);
            }}
            width={MENU_WIDTH}
            label={t("calendarStudio.suggestedLinks")}
          />
        </div>
      )}
    </>
  );
}

import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEventReminder } from "@shared/types";
import { IconBell, IconX } from "@tabler/icons-react";
import {
  type KeyboardEvent,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  EditorPopoverContent,
  FieldPopover as Popover,
  FieldAnchor as PopoverAnchor,
} from "@/components/CalendarEventEditorLayer";
import { Button, Input } from "@/components/house/forms";
import { formatReminder } from "@/lib/format-reminder";
import {
  allDayReminderSuggestions,
  MAX_EVENT_REMINDERS,
  sameReminders,
  suggestReminders,
  timedReminderSuggestions,
} from "@/lib/reminder-input";

import "./CalendarEventRemindersField.css";

// Matches the menu's CSS width.
const REMINDERS_LAYER_WIDTH = 200;

export type EventReminderSelection = {
  useDefault: boolean;
  reminders: CalendarEventReminder[];
};

const sameReminder = (a: CalendarEventReminder, b: CalendarEventReminder) =>
  a.method === b.method && a.minutes === b.minutes;

export function EventRemindersField({
  reminders,
  calendarDefaults,
  defaultsPending,
  allDay,
  readOnly,
  inputRef,
  onChange,
}: {
  reminders: CalendarEventReminder[];
  calendarDefaults: CalendarEventReminder[] | null;
  defaultsPending: boolean;
  allDay: boolean;
  readOnly: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (next: EventReminderSelection) => void;
}) {
  const t = useT();
  const baseDefaultSuggestions = allDay
    ? allDayReminderSuggestions
    : timedReminderSuggestions;
  const excludeSelected = (
    items: CalendarEventReminder[],
    selected: CalendarEventReminder[] = reminders,
  ) =>
    items.filter(
      (candidate) =>
        !selected.some((existing) => sameReminder(existing, candidate)),
    );
  const defaultSuggestions = excludeSelected(baseDefaultSuggestions);
  const [suggestions, setSuggestions] = useState(defaultSuggestions);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [inputValue, setInputValue] = useState("");
  const typedInputValue = useRef("");
  const input = useRef<HTMLInputElement | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const pointerOutside = useRef(false);
  const menuPointerMoved = useRef(false);
  const blurFrame = useRef(0);
  const selectFrame = useRef(0);
  const full = reminders.length >= MAX_EVENT_REMINDERS;
  const unresolvedDefaults = defaultsPending && reminders.length === 0;
  const visible = open && suggestions.length > 0 && !readOnly;

  useEffect(() => {
    if (full) setOpen(false);
    const trimmed = inputValue.trim();
    setSuggestions(
      trimmed
        ? excludeSelected(suggestReminders(trimmed))
        : excludeSelected(baseDefaultSuggestions),
    );
  }, [allDay, full, reminders]);

  useEffect(() => {
    return () => {
      if (blurFrame.current !== 0) cancelAnimationFrame(blurFrame.current);
      if (selectFrame.current !== 0) cancelAnimationFrame(selectFrame.current);
    };
  }, []);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      pointerOutside.current = !(
        target instanceof Node &&
        (input.current?.contains(target) || menu.current?.contains(target))
      );
    };
    const onWindowBlur = () => {
      pointerOutside.current = true;
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, []);

  const title = (reminder: CalendarEventReminder) =>
    formatReminder(reminder.minutes, t);

  const commit = (unordered: CalendarEventReminder[]) => {
    const next = [...unordered].sort(
      (a, b) => a.minutes - b.minutes || a.method.localeCompare(b.method),
    );
    onChange(
      calendarDefaults && sameReminders(next, calendarDefaults)
        ? { useDefault: true, reminders: [] }
        : { useDefault: false, reminders: next },
    );
  };

  const reset = (nextReminders: CalendarEventReminder[] = reminders) => {
    setHighlighted(-1);
    setOpen(false);
    setSuggestions(excludeSelected(baseDefaultSuggestions, nextReminders));
    typedInputValue.current = "";
    menuPointerMoved.current = false;
    setInputValue("");
  };

  const select = (item: CalendarEventReminder, keepOpen = false) => {
    const added =
      !reminders.some((reminder) => sameReminder(reminder, item)) &&
      reminders.length < MAX_EVENT_REMINDERS;
    const nextReminders = added ? [...reminders, item] : reminders;
    if (added) commit(nextReminders);
    reset(nextReminders);
    if (keepOpen && added && nextReminders.length < MAX_EVENT_REMINDERS) {
      setOpen(true);
    }
  };

  const remove = (item: CalendarEventReminder) => {
    const index = reminders.findIndex((reminder) =>
      sameReminder(reminder, item),
    );
    if (index < 0) return;
    commit(reminders.filter((_reminder, itemIndex) => itemIndex !== index));
  };

  const highlight = (index: number) => {
    setHighlighted(index);
    const item = suggestions[index];
    if (!item) return;
    setInputValue(title(item));
    if (selectFrame.current !== 0) cancelAnimationFrame(selectFrame.current);
    selectFrame.current = requestAnimationFrame(() => {
      selectFrame.current = 0;
      input.current?.select();
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      event.nativeEvent.isComposing ||
      event.keyCode === 229 ||
      event.currentTarget.readOnly ||
      event.currentTarget.disabled
    ) {
      return;
    }
    const last = suggestions.length - 1;
    if (event.key === "ArrowDown") {
      if (!visible) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      highlight(Math.min(Math.max(highlighted + 1, 0), last));
    } else if (event.key === "ArrowUp") {
      if (!visible) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      highlight(
        Math.min(
          Math.max(highlighted === -1 ? last : highlighted - 1, 0),
          last,
        ),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!visible) {
        input.current?.blur();
      } else if (event.metaKey || event.ctrlKey) {
        pointerOutside.current = true;
        input.current?.blur();
      } else {
        const item = suggestions[highlighted];
        if (item) select(item, true);
      }
    } else if (event.key === "Backspace" && !inputValue) {
      const last = reminders[reminders.length - 1];
      if (last) remove(last);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (visible) {
        reset();
      } else {
        pointerOutside.current = true;
        input.current?.blur();
      }
    }
  };

  const onInputChange = (value: string) => {
    typedInputValue.current = value;
    setInputValue(value);
    const trimmed = value.trim();
    const next = trimmed
      ? excludeSelected(suggestReminders(trimmed))
      : defaultSuggestions;
    setSuggestions(next);
    setOpen(next.length > 0);
    setHighlighted(next.length > 0 && trimmed ? 0 : -1);
  };

  const onBlur = () => {
    if (blurFrame.current !== 0) cancelAnimationFrame(blurFrame.current);
    blurFrame.current = requestAnimationFrame(() => {
      blurFrame.current = 0;
      const item = suggestions[highlighted];
      if (pointerOutside.current || !open || !item) reset();
      else select(item);
      pointerOutside.current = false;
    });
  };

  const placeholder = full
    ? t("calendarStudio.remindersLimited", { max: MAX_EVENT_REMINDERS })
    : t("calendarStudio.reminders");

  return (
    <section
      className="calendar-event-editor-reminders"
      aria-label={t("calendarStudio.reminders")}
    >
      <Popover open={visible}>
        <PopoverAnchor asChild>
          <div ref={anchor} className="calendar-event-editor-reminders-field">
            <IconBell
              className="calendar-event-editor-leading-icon"
              size={15}
              aria-hidden="true"
            />
            <Input
              ref={(node) => {
                input.current = node;
                if (typeof inputRef === "function") inputRef(node);
                else if (inputRef) inputRef.current = node;
              }}
              className="calendar-event-editor-reminders-input"
              type="text"
              role="combobox"
              aria-expanded={visible}
              aria-autocomplete="list"
              autoComplete="off"
              placeholder={placeholder}
              value={inputValue}
              readOnly={readOnly}
              disabled={full}
              onFocus={() => {
                pointerOutside.current = false;
                menuPointerMoved.current = false;
                setOpen(true);
              }}
              onBlur={onBlur}
              onChange={(change) => onInputChange(change.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
        </PopoverAnchor>
        <EditorPopoverContent
          ref={menu}
          anchorRef={anchor}
          width={REMINDERS_LAYER_WIDTH}
          className="calendar-event-editor-reminders-menu"
          role="listbox"
          aria-label={t("calendarStudio.reminders")}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          onMouseLeave={() => {
            if (!menuPointerMoved.current) return;
            setHighlighted(-1);
            setInputValue(typedInputValue.current);
          }}
        >
          {suggestions.map((item, index) => (
            <div
              key={`${item.method}-${item.minutes}`}
              role="option"
              aria-selected={highlighted === index}
              data-highlighted={highlighted === index ? "true" : undefined}
              className="calendar-event-editor-reminders-option"
              onMouseMove={() => {
                menuPointerMoved.current = true;
                if (highlighted !== index) highlight(index);
              }}
              onMouseDown={(event) => {
                event.preventDefault();
                select(item, true);
              }}
            >
              <span>{title(item)}</span>
            </div>
          ))}
        </EditorPopoverContent>
      </Popover>
      {unresolvedDefaults ? (
        <ul className="calendar-event-editor-reminders-list">
          <li className="calendar-event-editor-reminder-label calendar-event-editor-reminder-default">
            {t("calendarStudio.calendarDefaultReminders")}
          </li>
        </ul>
      ) : reminders.length > 0 ? (
        <ul className="calendar-event-editor-reminders-list">
          {reminders.map((reminder) => (
            <li
              key={`${reminder.method}-${reminder.minutes}`}
              className="calendar-event-editor-reminder-label"
              data-disabled={readOnly ? "true" : undefined}
            >
              {title(reminder)}
              <Button
                className="calendar-event-editor-reminder-remove"
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={readOnly}
                aria-label={t("calendarStudio.removeReminder", {
                  reminder: title(reminder),
                })}
                onClick={() => remove(reminder)}
              >
                <IconX size={12} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

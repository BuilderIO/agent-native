import { useT } from "@agent-native/core/client/i18n";
import { Input as HouseInput } from "@/components/ui/base-ui/input";
import { IconSearch, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";

import { Button } from "@/components/house/forms";
import { useHousePart, useIsHouseSkin } from "@/components/house/kit";
import { Input } from "@/components/ui/input";
import { calendarSearchExitHref } from "@/lib/calendar-search-navigation";

export function useCalendarSearchFocus({
  pathname,
  search,
  inputText,
  navigate,
  enterSearch,
}: {
  pathname: string;
  search: string;
  inputText: string;
  navigate: (to: string, options: { replace: boolean }) => void;
  enterSearch: (query: string) => void;
}) {
  return {
    autoComplete: "off",
    autoCapitalize: "off",
    spellCheck: false,
    onFocus: () => {
      if (pathname !== "/search") enterSearch(inputText);
    },
    onBlur: () => {
      // Leaving /search remounts the studio and would take an opening dialog with it.
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (!inputText && pathname === "/search")
        navigate(calendarSearchExitHref(search), { replace: true });
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (pathname === "/search") event.preventDefault();
      event.currentTarget.blur();
    },
  };
}

export function CalendarSearchInput({
  inputRef,
  value,
  focusHandlers,
  onChange,
  onClear,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  focusHandlers: ReturnType<typeof useCalendarSearchFocus>;
  onChange: (value: string) => void;
  onClear: () => void;
}) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  // The typed text stays in this leaf so a keystroke re-renders the input alone; the parent only
  // hears the settled query, which keeps the calendar grid out of the typing path.
  const [text, setText] = useState(value);
  const commitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const reportedValue = useRef(value);
  const commit = (next: string) => {
    commitTimer.current = undefined;
    reportedValue.current = next;
    onChange(next);
  };
  const settle = (next: string) => {
    clearTimeout(commitTimer.current);
    if (!next) {
      commit(next);
      return;
    }
    commitTimer.current = setTimeout(() => commit(next), 250);
  };
  useEffect(() => {
    // The grid can finish rendering our previous query after the next keystroke.
    // Only an external navigation should replace the text and cancel its timer.
    if (value === reportedValue.current) return;
    reportedValue.current = value;
    setText(value);
    clearTimeout(commitTimer.current);
    commitTimer.current = undefined;
  }, [value]);
  useEffect(() => () => clearTimeout(commitTimer.current), []);
  const houseSearch = useHousePart("search.bar");
  const isHouse = useIsHouseSkin();
  const SearchField = isHouse ? HouseInput : Input;
  const houseInput = useHousePart("control.input");
  return (
    <label
      className="calendar-search calendar-right-search"
      {...houseSearch}
      data-focused={focused}
    >
      <IconSearch
        className="calendar-search-icon"
        size={18}
        stroke={1.5}
        aria-hidden="true"
      />
      <SearchField
        {...(isHouse ? { variant: "ghost" as const } : {})}
        ref={inputRef}
        value={text}
        type="text"
        role="searchbox"
        {...houseInput}
        maxLength={500}
        size="sm"
        placeholder={t("calendarStudio.searchPlaceholder")}
        aria-label={t("calendarStudio.searchPlaceholder")}
        {...focusHandlers}
        onFocus={() => {
          setFocused(true);
          focusHandlers.onFocus();
        }}
        onBlur={() => {
          setFocused(false);
          focusHandlers.onBlur();
        }}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          settle(next);
        }}
      />
      {text ? (
        <Button
          className="calendar-icon-button calendar-search-clear"
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            clearTimeout(commitTimer.current);
            commitTimer.current = undefined;
            reportedValue.current = "";
            setText("");
            onClear();
            inputRef.current?.focus();
          }}
          aria-label={t("calendarStudio.clearSearch")}
        >
          <IconX size={14} style={{ width: 14, height: 14 }} />
        </Button>
      ) : null}
    </label>
  );
}

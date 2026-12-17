import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@/components/ui/base-ui/button";
import { Input } from "@/components/ui/base-ui/input";
import { IconDice5, IconTrash } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";

import { CalendarChoice } from "@/components/house/CalendarChoice";
import { useIsHouseSkin } from "@/components/house/kit";
import {
  applyCalendarEmojiSkinTone,
  CALENDAR_EMOJI_SKIN_TONES,
  groupCalendarEmojis,
  isCalendarEmojiSkinTone,
  randomCalendarEmoji,
  type CalendarEmojiSkinTone,
} from "@/lib/calendar-emoji";

import "./CalendarEmojiPicker.css";

export type CalendarEmojiPickerProps = {
  /** Called with the chosen emoji, including the active skin tone. */
  onSelect: (emoji: string) => void;
  /** Optional remove action (e.g. clear an emoji prefix). */
  onRemove?: () => void;
  showRemove?: boolean;
  initialSkinTone?: CalendarEmojiSkinTone;
  onSkinToneChange?: (tone: CalendarEmojiSkinTone) => void;
  /** Injectable source so random selection stays deterministic in tests. */
  random?: () => number;
  className?: string;
};

const DEFAULT_TONE: CalendarEmojiSkinTone = "default";

export function CalendarEmojiPicker({
  onSelect,
  onRemove,
  showRemove = false,
  initialSkinTone = DEFAULT_TONE,
  onSkinToneChange,
  random,
  className,
}: CalendarEmojiPickerProps) {
  const t = useT();
  const house = useIsHouseSkin();
  const Search = house ? Input : "input";
  const Tool = house ? IconButton : "button";
  const toolProps = house
    ? ({ variant: "ghost", color: "gray", size: "md" } as const)
    : { className: "calendar-emoji-picker-tool" };
  const [query, setQuery] = useState("");
  const [skinTone, setSkinTone] =
    useState<CalendarEmojiSkinTone>(initialSkinTone);
  useEffect(() => {
    setSkinTone(initialSkinTone);
  }, [initialSkinTone]);
  const groups = useMemo(
    () => groupCalendarEmojis(query, skinTone),
    [query, skinTone],
  );
  const hasResults = groups.length > 0;

  const selectTone = (tone: CalendarEmojiSkinTone) => {
    setSkinTone(tone);
    onSkinToneChange?.(tone);
  };

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.currentTarget.value);
  };

  const chooseRandom = () => {
    const chosen = randomCalendarEmoji(random);
    onSelect(
      chosen.skinTone
        ? applyCalendarEmojiSkinTone(chosen.emoji, skinTone)
        : chosen.emoji,
    );
  };

  return (
    <div
      className={`calendar-emoji-picker${className ? ` ${className}` : ""}`}
      role="dialog"
      aria-label={t("calendarStudio.emojiPicker.dialogLabel")}
    >
      <div className="calendar-emoji-picker-toolbar">
        <Search
          type="search"
          className={house ? undefined : "calendar-emoji-picker-search"}
          aria-label={t("calendarStudio.emojiPicker.searchLabel")}
          placeholder={t("calendarStudio.emojiPicker.searchPlaceholder")}
          value={query}
          onChange={handleQueryChange}
          onKeyDown={(event) => {
            if (
              event.key === "Escape" &&
              (event.nativeEvent.isComposing || event.keyCode === 229)
            ) {
              event.stopPropagation();
            }
          }}
        />
        <Tool
          type="button"
          {...toolProps}
          onClick={chooseRandom}
          aria-label={t("calendarStudio.emojiPicker.randomLabel")}
          title={t("calendarStudio.emojiPicker.randomLabel")}
        >
          {house ? (
            <IconDice5 size={16} aria-hidden="true" />
          ) : (
            <span aria-hidden="true">🎲</span>
          )}
        </Tool>
        <EmojiToneChoice skinTone={skinTone} onChange={selectTone} />
        {showRemove && (
          <Tool
            type="button"
            {...toolProps}
            onClick={onRemove}
            aria-label={t("calendarStudio.emojiPicker.removeLabel")}
          >
            {house ? (
              <IconTrash size={16} aria-hidden="true" />
            ) : (
              t("calendarStudio.emojiPicker.remove")
            )}
          </Tool>
        )}
      </div>

      <div className="calendar-emoji-picker-body">
        {hasResults ? (
          groups.map((group) => (
            <section
              key={group.category.id}
              className="calendar-emoji-picker-section"
              aria-label={t(group.category.labelKey)}
            >
              <h3 className="calendar-emoji-picker-section-title">
                {t(group.category.labelKey)}
              </h3>
              <div className="calendar-emoji-picker-grid">
                {group.entries.map((entry) => (
                  <button
                    key={`${group.category.id}-${entry.name}`}
                    type="button"
                    className="calendar-emoji-picker-emoji"
                    aria-label={entry.name}
                    title={entry.name}
                    onClick={() => onSelect(entry.emoji)}
                  >
                    <span aria-hidden="true">{entry.emoji}</span>
                  </button>
                ))}
              </div>
            </section>
          ))
        ) : (
          <p
            className="calendar-emoji-picker-empty"
            role="status"
            data-query={query}
          >
            {t("calendarStudio.emojiPicker.noResults", { query })}
          </p>
        )}
      </div>
    </div>
  );
}

function EmojiToneChoice({
  skinTone,
  onChange,
}: {
  skinTone: CalendarEmojiSkinTone;
  onChange: (value: CalendarEmojiSkinTone) => void;
}) {
  const t = useT();
  const toneLabel = t("calendarStudio.emojiPicker.skinToneLabel");
  const tones = CALENDAR_EMOJI_SKIN_TONES.map((tone) => ({
    value: tone,
    label: t(`calendarStudio.emojiPicker.skinTone.${tone}`, {
      defaultValue: tone,
    }),
  }));

  const changeTone = (next: string) => {
    if (isCalendarEmojiSkinTone(next)) onChange(next);
  };
  if (useIsHouseSkin())
    return (
      <CalendarChoice
        label={toneLabel}
        value={skinTone}
        items={tones}
        onValueChange={changeTone}
      />
    );
  return (
    <label className="calendar-emoji-picker-tone">
      <span className="calendar-emoji-picker-tone-label">{toneLabel}</span>
      <select
        aria-label={toneLabel}
        value={skinTone}
        onChange={(event) => changeTone(event.currentTarget.value)}
      >
        {tones.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

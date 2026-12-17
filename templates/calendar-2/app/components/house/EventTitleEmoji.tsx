import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@/components/ui/base-ui/button";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@/components/ui/base-ui/popover";
import { EVENT_TITLE_MAX_LENGTH } from "@shared/event-title";
import { IconMoodSmile } from "@tabler/icons-react";
import { useState } from "react";

import { CalendarEmojiPicker } from "@/components/calendars/CalendarEmojiPicker";
import {
  removeCalendarTitleEmoji,
  setCalendarTitleEmoji,
  splitLeadingEmoji,
} from "@/lib/calendar-emoji";

import { useCalendarHouseSurface } from "./kit";

export function EventTitleEmoji({
  title,
  onChange,
}: {
  title: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const surface = useCalendarHouseSurface("popover", "popover.surface");
  const { emoji, rest } = splitLeadingEmoji(title);
  const label = t("calendarStudio.emojiPicker.dialogLabel");
  const apply = (next: string) => {
    if (next && next.length <= EVENT_TITLE_MAX_LENGTH) onChange(next);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <IconButton
            type="button"
            className="calendar-title-emoji"
            aria-label={label}
            size="lg"
            color="gray"
            variant="ghost"
          />
        }
      >
        <IconMoodSmile size={16} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverPopup
        {...surface}
        data-app-theme="design"
        className="calendar-title-emoji-popup"
        width="min(344px, calc(100vw - 24px))"
        padding="1"
        align="end"
        role="presentation"
      >
        <CalendarEmojiPicker
          onSelect={(value) => apply(setCalendarTitleEmoji(title, value))}
          onRemove={() => apply(removeCalendarTitleEmoji(title))}
          showRemove={!!emoji && !!rest}
        />
      </PopoverPopup>
    </Popover>
  );
}

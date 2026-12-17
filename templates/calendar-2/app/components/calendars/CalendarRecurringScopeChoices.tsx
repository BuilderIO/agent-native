import { useT } from "@agent-native/core/client/i18n";
import {
  RadioGroup as Group,
  Radio,
} from "@/components/ui/base-ui/radio-group";

import { useIsHouseSkin } from "@/components/house/kit";
import {
  RadioGroup as ReferenceGroup,
  RadioGroupItem as ReferenceItem,
} from "@/components/ui/radio-group";

import "./CalendarRecurringScopeChoices.css";

export type CalendarRecurrenceScope = "single" | "all" | "following";

export function CalendarRecurringScopeChoices({
  value,
  onChange,
  single = true,
  all = true,
  following = false,
}: {
  value: CalendarRecurrenceScope;
  onChange: (value: CalendarRecurrenceScope) => void;
  single?: boolean;
  all?: boolean;
  following?: boolean;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const RadioGroup = house ? Group : ReferenceGroup;
  const RadioGroupItem = house ? Radio : ReferenceItem;
  return (
    <RadioGroup
      className="calendar-recurring-scope-choices"
      value={value}
      onValueChange={(next: unknown) => {
        if (next === "single" || next === "all" || next === "following")
          onChange(next);
      }}
    >
      {single ? (
        <label>
          <RadioGroupItem value="single" /> {t("calendarStudio.moveOccurrence")}
        </label>
      ) : null}
      {following ? (
        <label>
          <RadioGroupItem value="following" />{" "}
          {t("calendarStudio.moveFollowingOccurrences")}
        </label>
      ) : null}
      {all ? (
        <label>
          <RadioGroupItem value="all" />{" "}
          {t("calendarStudio.moveAllOccurrences")}
        </label>
      ) : null}
    </RadioGroup>
  );
}

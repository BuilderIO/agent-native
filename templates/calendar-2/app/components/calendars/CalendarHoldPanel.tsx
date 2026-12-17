import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type { CalendarEvent } from "@shared/types";
import { IconClock } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { useCalendarHoldGroups } from "@/components/calendars/use-calendar-hold-groups";
import { BookingWindowDurationInput } from "@/components/scheduling/BookingWindowDurationInput";
import { HOLD_DURATION_INPUT_CLASS } from "@/lib/calendar-hold-events";

import "./CalendarHoldPanel.css";

const durationSuggestions = [15, 20, 30, 45, 60] as const;

/**
 * The rail's panel for a selected availability hold: its title and the meeting duration every
 * slot booked from it uses. The edit is optimistic and rolls back if the write is refused.
 */
export function CalendarHoldPanel({ event }: { event: CalendarEvent }) {
  const t = useT();
  const { groups, update } = useCalendarHoldGroups();
  const group = groups.find((candidate) => candidate.id === event.holdGroupId);
  const saved = group?.durationMinutes ?? null;
  const [optimistic, setOptimistic] = useState<number | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const groupId = group?.id ?? null;
  useEffect(() => {
    requestSeqRef.current += 1;
    setOptimistic(null);
  }, [groupId]);
  useEffect(() => setOptimistic(null), [saved]);
  const minutes = optimistic ?? saved;

  return (
    <div className="calendar-hold-panel">
      <h2 className="calendar-hold-panel-title">
        {group?.title ?? event.title}
      </h2>
      {group ? (
        <div className="calendar-hold-panel-duration">
          <IconClock size={12} aria-hidden="true" />
          <BookingWindowDurationInput
            allowEmpty={false}
            ariaLabel={t("calendarStudio.holdPanel.durationPlaceholder")}
            defaultUnit="minutes"
            emptyValueLabel={t("calendarStudio.holdPanel.durationDetail")}
            formatValue={(value) =>
              value === null
                ? ""
                : t("calendarStudio.durationMinutes", { minutes: value })
            }
            inputClassName={HOLD_DURATION_INPUT_CLASS}
            isValid={(value) =>
              value !== null &&
              Number.isInteger(value) &&
              value >= 5 &&
              value <= 240
            }
            normalizeOnCommit
            onChange={(value) => {
              if (value === null) return;
              const requestId = requestSeqRef.current + 1;
              requestSeqRef.current = requestId;
              setOptimistic(value);
              update({ id: group.id, durationMinutes: value }).catch(() => {
                if (!mountedRef.current || requestSeqRef.current !== requestId)
                  return;
                setOptimistic(null);
                sonnerToast.error(
                  t("calendarStudio.availabilityUpdateFailed"),
                  {
                    description: t(
                      "calendarStudio.holdUpdateFailedDescription",
                    ),
                  },
                );
              });
            }}
            placeholder={t("calendarStudio.holdPanel.durationPlaceholder")}
            suggestions={durationSuggestions}
            units={["minutes", "hours"]}
            valueMinutes={minutes}
          />
          {minutes === null ? null : (
            <span>{t("calendarStudio.holdPanel.durationDetail")}</span>
          )}
        </div>
      ) : null}
    </div>
  );
}

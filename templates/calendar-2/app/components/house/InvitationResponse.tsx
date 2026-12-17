import { useT } from "@agent-native/core/client/i18n";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/base-ui/segmented-control";

type Response = "accepted" | "declined" | "tentative";

/** One choice, with no default until the guest has responded. */
export function InvitationResponse({
  value,
  disabled,
  onRespond,
}: {
  value: string | undefined;
  disabled?: boolean;
  onRespond: (response: Response) => void;
}) {
  const t = useT();
  const choices = [
    ["accepted", t("calendarStudio.rsvpYes")],
    ["declined", t("calendarStudio.rsvpNo")],
    ["tentative", t("calendarStudio.rsvpMaybe")],
  ] as const;
  return (
    <SegmentedControl
      className="calendar-invitation-response"
      size="md"
      aria-label={t("calendarStudio.respondToInvitation")}
      disabled={!!disabled}
      value={choices.find(([id]) => value === id)?.[0] ?? null}
      allowReselect
      onValueChange={(next) => {
        const choice = choices.find(([id]) => next === id);
        if (choice) onRespond(choice[0]);
      }}
    >
      {choices.map(([id, label]) => (
        <SegmentedControlItem
          key={id}
          type="button"
          value={id}
          tabIndex={disabled ? -1 : 0}
        >
          {label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

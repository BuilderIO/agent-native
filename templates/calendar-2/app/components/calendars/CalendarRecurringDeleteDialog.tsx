import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

import { AlternateEventAction } from "@/components/house/AlternateEventAction";
import { useConfirmation } from "@/components/house/dialogs";
import { useIsHouseSkin } from "@/components/house/kit";

import { calendarDeleteDialogCopy } from "./calendar-delete-dialog-copy";
import type { EventDeletionNotice } from "./calendar-event-deletion-copy";
import { CalendarRecurringScopeChoices } from "./CalendarRecurringScopeChoices";

export type DeleteDialogParticipant = {
  email: string;
  name?: string | undefined;
};

export function CalendarRecurringDeleteDialog({
  open,
  sendUpdates,
  canDeleteOccurrence,
  canDeleteFollowing = false,
  recurring = true,
  eventTitle,
  hasGuests = false,
  participants = [],
  eventCount = 1,
  asParticipant = false,
  seriesRecord = true,
  pending = false,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  sendUpdates?: EventDeletionNotice | undefined;
  canDeleteOccurrence: boolean;
  canDeleteFollowing?: boolean;
  recurring?: boolean;
  eventTitle?: string;
  hasGuests?: boolean;
  participants?: DeleteDialogParticipant[];
  eventCount?: number;
  asParticipant?: boolean;
  seriesRecord?: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (
    scope: "single" | "all" | "following",
    notifyGuests: boolean,
  ) => void;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  const [scope, setScope] = useState<"single" | "all" | "following">("single");
  useEffect(() => {
    if (open) setScope("single");
  }, [open]);
  const selected =
    scope === "following" && canDeleteFollowing
      ? "following"
      : canDeleteOccurrence
        ? scope === "all"
          ? "all"
          : "single"
        : "all";
  const noticeByDefault = sendUpdates !== "externalOnly";
  const copy = calendarDeleteDialogCopy({
    recurring,
    canDeleteOccurrence,
    hasGuests,
    notifyGuests: noticeByDefault,
    eventTitle,
    eventCount,
    asParticipant,
    seriesRecord,
    t,
  });
  const alternateCopy = calendarDeleteDialogCopy({
    recurring,
    canDeleteOccurrence,
    hasGuests,
    notifyGuests: !noticeByDefault,
    eventTitle,
    eventCount,
    asParticipant,
    seriesRecord,
    t,
  });
  const notifyFromEvent = (event: {
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
  }) => !((event.metaKey || event.ctrlKey) && event.shiftKey);
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogContent
        {...(copy.description ? {} : { "aria-describedby": undefined })}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          {copy.description ? (
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {recurring ? (
          <CalendarRecurringScopeChoices
            value={selected}
            single={canDeleteOccurrence}
            following={canDeleteFollowing}
            onChange={(next) => {
              setScope(next);
            }}
          />
        ) : null}
        {hasGuests && participants.length > 0 ? (
          <ul
            data-testid="calendar-delete-participants"
            className="max-h-[30vh] overflow-y-auto rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm"
          >
            {participants.map((person) => (
              <li
                key={person.email}
                className="flex items-baseline justify-between gap-2"
              >
                <span className="min-w-0 truncate">
                  {person.name ?? person.email}
                </span>
                {person.name ? (
                  <span
                    className="min-w-0 max-w-[60%] truncate text-xs text-muted-foreground"
                    title={person.email}
                  >
                    {person.email}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("calendarStudio.cancel")}
          </AlertDialogCancel>
          {hasGuests ? (
            <div className="calendar-guest-updates-send-group">
              <AlertDialogAction
                {...(house ? { variant: "destructive" as const } : {})}
                className="calendar-guest-updates-send-primary rounded-r-none"
                title={copy.actionHint}
                disabled={pending}
                onClick={(event) => {
                  if (pending) return;
                  onConfirm(
                    selected,
                    noticeByDefault && notifyFromEvent(event),
                  );
                }}
              >
                {noticeByDefault
                  ? copy.confirmLabel
                  : copy.confirmWithoutEmailLabel}
              </AlertDialogAction>
              <AlternateEventAction
                label={t("calendarStudio.moreEventActions")}
                destructive
                disabled={pending}
                onSelect={() => {
                  if (pending) return;
                  onConfirm(selected, !noticeByDefault);
                }}
                hint={alternateCopy.actionHint}
              >
                {noticeByDefault
                  ? alternateCopy.confirmWithoutEmailLabel
                  : alternateCopy.confirmLabel}
              </AlternateEventAction>
            </div>
          ) : (
            <AlertDialogAction
              {...(house ? { variant: "destructive" as const } : {})}
              title={copy.actionHint}
              disabled={pending}
              onClick={() => {
                if (pending) return;
                onConfirm(selected, true);
              }}
            >
              {copy.confirmLabel}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

import { AlternateEventAction } from "@/components/house/AlternateEventAction";
import { Button } from "@/components/house/forms";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  calendarGuestUpdatesDialogCopy,
  resolveGuestUpdatesDialogMode,
  type GuestUpdatesDialogMode,
} from "./calendar-guest-updates-copy";
import type { PendingChangeRow } from "./calendar-pending-changes";
import { defaultRecurringScope } from "./calendar-recurring-scope";
import { CalendarPendingChanges } from "./CalendarPendingChanges";
import {
  CalendarRecurringScopeChoices,
  type CalendarRecurrenceScope,
} from "./CalendarRecurringScopeChoices";

export type GuestUpdateParticipantChange = {
  email: string;
  name?: string | undefined;
  change: "added" | "removed" | "optional" | "required";
};

const PARTICIPANT_CHANGE_KEYS = {
  added: "calendarStudio.addedParticipant",
  removed: "calendarStudio.removedParticipant",
  optional: "calendarStudio.markedParticipantOptional",
  required: "calendarStudio.markedParticipantRequired",
} as const;

export function CalendarGuestUpdatesDialog({
  open,
  pending,
  error,
  mode = "update",
  eventTitle,
  changes = [],
  changesTitle,
  changesAddedLabel,
  participantChanges = [],
  seriesRemovalDescriptionKey,
  isCancellation = false,
  recurringScope = false,
  repeatEditTitle,
  canSaveSingle = true,
  canSaveFollowing = false,
  canSaveAll = true,
  onSaveWithoutEmail,
  onOpenChange,
  onDiscard,
  onSave,
}: {
  open: boolean;
  pending: boolean;
  error?: string | null;
  mode?: GuestUpdatesDialogMode;
  eventTitle?: string | undefined;
  changes?: PendingChangeRow[];
  changesTitle?: string | undefined;
  changesAddedLabel?: string | undefined;
  participantChanges?: GuestUpdateParticipantChange[];
  /**
 * Series-removal warning. When present it replaces the generic confirmation sentence: committing
 * the save deletes every event in the series except the selected one.
 */
  seriesRemovalDescriptionKey?: string | undefined;
  /** A cancellation labels the passive button "Cancel" instead of "Continue editing". */
  isCancellation?: boolean;
  recurringScope?: boolean;
  /** Heads the dialog "Edit repeat event “title”" and always lists the This and following choice. */
  repeatEditTitle?: string | undefined;
  canSaveSingle?: boolean;
  canSaveFollowing?: boolean;
  canSaveAll?: boolean;
  onSaveWithoutEmail?: ((scope: CalendarRecurrenceScope) => void) | undefined;
  onOpenChange: (open: boolean) => void;
  /** Throw the pending change away and close. Defaults to the close behaviour. */
  onDiscard?: () => void;
  onSave: (
    sendUpdates: "all" | "externalOnly",
    scope?: CalendarRecurrenceScope,
  ) => void;
}) {
  const t = useT();
  const initialScope = defaultRecurringScope({
    single: canSaveSingle,
    all: canSaveAll,
    following: canSaveFollowing,
  });
  const [scope, setScope] = useState<CalendarRecurrenceScope>(initialScope);
  useEffect(() => {
    if (open) setScope(initialScope);
  }, [open, eventTitle, initialScope]);
  const offered: Record<CalendarRecurrenceScope, boolean> = {
    single: canSaveSingle,
    all: canSaveAll,
    following: canSaveFollowing,
  };
  const selectedScope = offered[scope] ? scope : initialScope;
  const save = (sendUpdates: "all" | "externalOnly") => {
    if (recurringScope) onSave(sendUpdates, selectedScope);
    else onSave(sendUpdates);
  };
  const resolvedMode = resolveGuestUpdatesDialogMode({
    mode,
    participantChanges,
    hasFieldChanges: changes.length > 0,
  });
  const copy = calendarGuestUpdatesDialogCopy({ mode: resolvedMode });
  const copyText = (
    field: Exclude<keyof typeof copy, "defaultValues">,
    params?: Record<string, string | number>,
  ) => {
    const defaultValue = copy.defaultValues?.[field];
    return t(copy[field], {
      ...params,
      ...(defaultValue !== undefined ? { defaultValue } : {}),
    });
  };
  const discard = () => {
    if (onDiscard) onDiscard();
    else onOpenChange(false);
  };
  const sendWithModifier = (event: {
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
  }) =>
    (event.metaKey || event.ctrlKey) && event.shiftKey ? "externalOnly" : "all";
  // A repeat event's dialog has no body sentence; only a recurrence removal brings one back.
  const description = seriesRemovalDescriptionKey
    ? t(seriesRemovalDescriptionKey)
    : recurringScope
      ? null
      : copyText("descriptionKey", { title: eventTitle ?? "" });
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogContent
        {...(description === null ? { "aria-describedby": undefined } : {})}
        onEscapeKeyDown={() => {
          if (!pending) discard();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {recurringScope
              ? repeatEditTitle?.trim()
                ? t("calendarStudio.editRepeatEventWithTitle", {
                    title: repeatEditTitle,
                  })
                : t("calendarStudio.editRepeatEvent")
              : copyText("titleKey")}
          </AlertDialogTitle>
          {description === null ? null : (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {recurringScope ? (
          <CalendarRecurringScopeChoices
            value={selectedScope}
            onChange={setScope}
            single={canSaveSingle}
            all={canSaveAll}
            following={canSaveFollowing}
          />
        ) : null}
        {changes.length > 0 && changesTitle ? (
          <CalendarPendingChanges
            rows={changes}
            title={changesTitle}
            addedLabel={changesAddedLabel ?? changesTitle}
          />
        ) : null}
        {participantChanges.length > 0 ? (
          <ul
            data-testid="calendar-pending-participants"
            className="max-h-[30vh] overflow-y-auto rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm"
          >
            {participantChanges.map((item) => (
              <li
                key={`${item.email}:${item.change}`}
                className="flex items-baseline justify-between gap-2"
              >
                <span className="min-w-0 truncate">
                  {item.name ?? item.email}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t(PARTICIPANT_CHANGE_KEYS[item.change])}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <Button
            type="button"
            variant="ghost"
            className="mr-auto text-destructive hover:text-destructive"
            onClick={discard}
            disabled={pending}
          >
            {copyText("discardKey", { count: Math.max(changes.length, 1) })}
          </Button>
          {/* Radix only moves focus into an alert dialog to its Cancel part, so the passive button is it. */}
          <AlertDialogCancel asChild>
            <Button
              type="button"
              variant="ghost"
              className="calendar-guest-updates-continue"
              disabled={pending}
            >
              {t(
                isCancellation
                  ? "calendarStudio.cancelEdit"
                  : "calendarStudio.continueEditing",
              )}
            </Button>
          </AlertDialogCancel>
          <div className="calendar-guest-updates-send-group">
            <AlertDialogAction
              className={
                onSaveWithoutEmail
                  ? "calendar-guest-updates-send-primary"
                  : "calendar-guest-updates-send-primary rounded-r-none"
              }
              onClick={(event) => {
                event.preventDefault();
                if (pending) return;
                if (onSaveWithoutEmail) onSaveWithoutEmail(selectedScope);
                else save(sendWithModifier(event));
              }}
              disabled={pending}
              aria-busy={pending}
              title={copyText("primaryHintKey")}
            >
              {onSaveWithoutEmail
                ? t("calendarStudio.saveMove")
                : copyText("primaryKey")}
            </AlertDialogAction>
            {onSaveWithoutEmail ? null : (
              <AlternateEventAction
                label={copyText("secondaryKey")}
                disabled={pending}
                onSelect={() => {
                  if (pending) return;
                  save("externalOnly");
                }}
                hint={copyText("secondaryHintKey")}
              >
                {copyText("secondaryKey")}
              </AlternateEventAction>
            )}
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

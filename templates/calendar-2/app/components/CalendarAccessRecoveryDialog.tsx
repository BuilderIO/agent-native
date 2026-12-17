import { useT } from "@agent-native/core/client/i18n";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { useFormDialog } from "@/components/house/dialogs";
import { Button } from "@/components/house/forms";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";

export function CalendarAccessRecoveryDialog({
  open,
  accountEmail,
  onResolve,
  onOpenChange,
}: {
  open: boolean;
  accountEmail?: string | null;
  onResolve: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } = useFormDialog();
  const t = useT();
  // Shown once per session for the same account: a person who has seen it and is mid-task
  // should not have it reappear on every re-render of the connection query.
  const [acknowledgedFor, setAcknowledgedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    if (accountEmail && acknowledgedFor === accountEmail) onOpenChange(false);
  }, [accountEmail, acknowledgedFor, onOpenChange, open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && accountEmail) setAcknowledgedFor(accountEmail);
        onOpenChange(next);
      }}
    >
      <DialogContent className="calendar-access-recovery-dialog">
        <DialogHeader>
          <DialogTitle>
            {t("calendarStudio.blockingPermissionsTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("calendarStudio.blockingPermissionsDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="calendar-access-recovery-row">
          <span className="calendar-access-recovery-icon" aria-hidden="true">
            <IconAlertTriangle size={18} strokeWidth={1.5} />
          </span>
          <span className="calendar-access-recovery-account">
            {accountEmail ? (
              <span className="calendar-access-recovery-email">
                {accountEmail}
              </span>
            ) : null}
            <span className="calendar-access-recovery-missing">
              {t("calendarStudio.blockingPermissionsMissingLabel")}
            </span>
          </span>
        </div>
        <DialogFooter className="calendar-access-recovery-actions">
          <a
            className="calendar-settings-action-link"
            href={CALENDAR_HELP_LINKS.connectCalendar}
            rel="noreferrer"
            target="_blank"
          >
            {t("calendarStudio.blockingPermissionsLearnMore", {
              defaultValue: "Learn more",
            })}
          </a>
          <Button
            type="button"
            onClick={() => {
              if (accountEmail) setAcknowledgedFor(accountEmail);
              onResolve();
              onOpenChange(false);
            }}
          >
            {t("calendarStudio.blockingPermissionsResolve")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

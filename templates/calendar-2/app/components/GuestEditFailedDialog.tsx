import { useT } from "@agent-native/core/client/i18n";
import { IconExternalLink } from "@tabler/icons-react";

import { useFormDialog } from "@/components/house/dialogs";
import { Button } from "@/components/house/forms";

export function GuestEditFailedDialog({
  eventUrl,
  open,
  onOpenChange,
  onRestoreFocus,
}: {
  eventUrl: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestoreFocus: (() => void) | undefined;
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!onRestoreFocus) return;
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("calendarStudio.guestEditFailedTitle")}</DialogTitle>
          <DialogDescription>
            {t("calendarStudio.guestEditFailedBody")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("calendarStudio.guestEditFailedCancel")}
          </Button>
          <Button
            disabled={!eventUrl}
            onClick={() => {
              if (eventUrl)
                window.open(eventUrl, "_blank", "noopener,noreferrer");
              onOpenChange(false);
            }}
          >
            {t("calendarStudio.guestEditFailedOpenInGoogle")}
            <IconExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

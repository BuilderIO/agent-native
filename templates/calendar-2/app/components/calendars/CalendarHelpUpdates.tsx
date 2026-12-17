import { useT } from "@agent-native/core/client/i18n";
import { ChangelogSettingsCard } from "@agent-native/toolkit/app/changelog";

import { useFormDialog } from "@/components/house/dialogs";

import markdown from "../../../CHANGELOG.md?raw";

export default function CalendarHelpUpdates({
  open,
  onOpenChange,
  onReturnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReturnFocus: () => void;
}) {
  const { Dialog, DialogContent, DialogHeader, DialogTitle } = useFormDialog();
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
        className="max-h-[80vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>
            {t("agentChat.settingsShell.page.whatsNew")}
          </DialogTitle>
        </DialogHeader>
        <ChangelogSettingsCard markdown={markdown} hideTitle />
      </DialogContent>
    </Dialog>
  );
}

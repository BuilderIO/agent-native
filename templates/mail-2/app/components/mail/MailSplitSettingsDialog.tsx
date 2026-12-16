import type { ReactNode } from "react";

import { Dialog, DialogContent } from "../ui/dialog";
import { DialogTitleRow } from "../ui/dialog-title-row";

export function MailSplitSettingsDialog({
  open,
  onOpenChange,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="mail-split-settings-dialog font-[family-name:var(--ui-font-primary)] top-[16vh] max-h-[calc(100vh-16vh-16px)] translate-y-0 gap-5 overflow-y-auto rounded-[4px] px-8 py-5 sm:max-w-[550px]"
        hideClose
        overlayClassName="mail-settings-dialog-overlay"
      >
        <DialogTitleRow closeLabel={closeLabel}>{title}</DialogTitleRow>
        {children}
      </DialogContent>
    </Dialog>
  );
}

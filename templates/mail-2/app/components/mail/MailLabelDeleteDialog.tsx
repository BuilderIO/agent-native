import { useT } from "@agent-native/core/client/i18n";
import { useRef, useState } from "react";

import { useMailHouseButton } from "../../house/mail-house";
import {
  actionErrorMessage,
  useActionMutation,
} from "../../lib/mail-action-hooks";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";

export function MailLabelDeleteDialog({
  accountEmail,
  label,
  onClose,
  onDeleted,
  onError,
}: {
  accountEmail: string | null;
  label: { id: string; name: string };
  onClose: () => void;
  onDeleted: () => void;
  onError: (message: string) => void;
}) {
  const t = useT();
  const deleteLabel = useActionMutation("delete-gmail-label");
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const danger = useMailHouseButton("destructive");
  const pending = deleting || deleteLabel.isPending;

  async function confirmDelete() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteLabel.mutateAsync({
        ...(accountEmail ? { accountEmail } : {}),
        labelId: label.id,
      });
      onDeleted();
      onClose();
    } catch (error) {
      onError(actionErrorMessage(error) || t("mail.thread.deleteLabelFailed"));
      onClose();
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  return (
    <AlertDialog
      onOpenChange={(open) => {
        if (!open && !deletingRef.current) onClose();
      }}
      open
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("mail.thread.deleteLabelTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("mail.thread.deleteLabelPrompt", { name: label.name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            {...danger}
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              void confirmDelete();
            }}
          >
            {t("mail.thread.deleteLabelConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

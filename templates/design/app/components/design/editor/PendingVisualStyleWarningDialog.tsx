import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";

export function PendingVisualStyleWarningDialog({
  open,
  pendingVisualEditCount,
  onStay,
  onDiscardAndNavigate,
}: {
  open: boolean;
  pendingVisualEditCount: number;
  onStay: () => void;
  onDiscardAndNavigate: () => void;
}) {
  const t = useT();
  return (
    <AlertDialog open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("designEditor.pendingVisualStyles.leaveTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              pendingVisualEditCount === 1
                ? "designEditor.pendingVisualStyles.leaveDescriptionOne"
                : "designEditor.pendingVisualStyles.leaveDescriptionOther",
              { count: pendingVisualEditCount },
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onStay}>
            {t("designEditor.pendingVisualStyles.stay")}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="solid"
            color="danger"
            onClick={onDiscardAndNavigate}
          >
            {t("designEditor.pendingVisualStyles.leave")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";

import { useReportAnStudioLimit } from "@/lib/an-studio-limit";

export function PendingChangesSwitchDialog({
  open,
  designId,
  count,
  beforeTurn = false,
  onStay,
  onDiscard,
  onBuilt,
}: {
  open: boolean;
  designId: string;
  count: number;
  beforeTurn?: boolean;
  onStay: () => void;
  onDiscard: () => void;
  onBuilt: () => void;
}) {
  const t = useT();
  const reportLimit = useReportAnStudioLimit();
  const build = useActionMutation("build-frame-changes");
  return (
    <AlertDialog open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(
              beforeTurn
                ? "designEditor.build.turnTitle"
                : "designEditor.build.switchTitle",
            )}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              beforeTurn
                ? "designEditor.build.turnDescription"
                : "designEditor.build.switchDescription",
              { count },
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={build.isPending} onClick={onStay}>
            {t(
              beforeTurn
                ? "designEditor.build.cancel"
                : "designEditor.build.stay",
            )}
          </AlertDialogCancel>
          <Button
            variant="outline"
            color="gray"
            disabled={build.isPending}
            onClick={onDiscard}
          >
            {t("designEditor.build.discard")}
          </Button>
          <Button
            loading={build.isPending}
            onClick={() =>
              build.mutate(
                { designId },
                {
                  onSuccess: onBuilt,
                  onError: (error) => {
                    if (!reportLimit(error))
                      toast.add({ type: "error", title: error.message });
                  },
                },
              )
            }
          >
            {t("designEditor.build.run")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

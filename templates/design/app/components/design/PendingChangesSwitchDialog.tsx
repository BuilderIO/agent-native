import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
      <AlertDialogContent>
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
            disabled={build.isPending}
            onClick={onDiscard}
          >
            {t("designEditor.build.discard")}
          </Button>
          <Button
            disabled={build.isPending}
            onClick={() =>
              build.mutate(
                { designId },
                {
                  onSuccess: onBuilt,
                  onError: (error) => {
                    if (!reportLimit(error)) toast.error(error.message);
                  },
                },
              )
            }
          >
            {build.isPending ? <Spinner /> : null}
            {t("designEditor.build.run")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

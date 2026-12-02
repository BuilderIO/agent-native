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

export function PendingChangesSwitchDialog({
  open,
  designId,
  count,
  onStay,
  onDiscard,
  onBuilt,
}: {
  open: boolean;
  designId: string;
  count: number;
  onStay: () => void;
  onDiscard: () => void;
  onBuilt: () => void;
}) {
  const t = useT();
  const build = useActionMutation("build-frame-changes");
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("designEditor.build.switchTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("designEditor.build.switchDescription", { count })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={build.isPending} onClick={onStay}>
            {t("designEditor.build.stay")}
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
                  onError: (error) => toast.error(error.message),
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

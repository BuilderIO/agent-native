import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { useDemoMode } from "./DemoModeProvider";

export function DemoModeIndicator() {
  const t = useT();
  const { change } = useDemoMode();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <button
        type="button"
        data-demo-mode-indicator
        className="fixed top-[max(4px,env(safe-area-inset-top))] left-1/2 z-40 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground max-sm:top-[calc(env(safe-area-inset-top)+20px)] max-sm:left-16 max-sm:translate-x-0 max-sm:py-1 focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => setConfirming(true)}
      >
        {t("mail.demoMode.title")}
      </button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("mail.demoMode.confirmOff")}</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("mail.demoMode.keepOn")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void change({ enabled: false })}>
              {t("mail.demoMode.turnOff")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

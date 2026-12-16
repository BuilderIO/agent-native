import { lazy, Suspense, useEffect, useState } from "react";

import { useMailHouseSurface } from "../../house/mail-house";
import { OPEN_FEEDBACK_EVENT } from "./mail-workflow-keyboard";

const ReportProblemDialog = lazy(() =>
  import("@agent-native/toolkit/app/feedback/ReportProblemDialog").then(
    (module) => ({ default: module.ReportProblemDialog }),
  ),
);

/**
 * The workspace's one feedback dialog. The footer Help menu and the command
 * palette both open it by dispatching `OPEN_FEEDBACK_EVENT`.
 */
export function MailFeedbackDialog() {
  const [open, setOpen] = useState(false);
  const surface = useMailHouseSurface("dialog");
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_FEEDBACK_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, onOpen);
  }, []);
  const surfaceKey = JSON.stringify(surface);
  useEffect(() => {
    if (!open || surfaceKey === "{}") return;
    const attributes = Object.entries(
      JSON.parse(surfaceKey) as Record<string, string>,
    );
    const tag = () => {
      for (const element of document.querySelectorAll(
        '[role="dialog"]:not([data-house-mail])',
      )) {
        for (const [name, value] of attributes)
          element.setAttribute(name, value);
      }
      for (const button of document.querySelectorAll<HTMLElement>(
        '[role="dialog"][data-house-mail] button:not([data-variant]):not([aria-label])',
      )) {
        const filled = button.className.includes("bg-primary");
        button.setAttribute("data-variant", filled ? "solid" : "outline");
        button.setAttribute("data-color", filled ? "accent" : "gray");
      }
    };
    tag();
    const observer = new MutationObserver(tag);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open, surfaceKey]);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <ReportProblemDialog open={open} onOpenChange={setOpen} />
    </Suspense>
  );
}

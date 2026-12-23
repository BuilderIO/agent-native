import { useStarterMod } from "@agent-native/core/client/hooks";
import { useEffect, useState } from "react";

import { CanvasMenuItem } from "./context-menu-item";

export function usePreviewCheckItems({
  screenId,
  open,
  labels,
}: {
  screenId: string | undefined;
  open: boolean;
  labels: { stress: string; targets: string } | undefined;
}) {
  const stress = useStarterMod("design-stress-text");
  const targets = useStarterMod("design-check-tap-zones");
  const [active, setActive] = useState({ stress: false, targets: false });
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  useEffect(() => {
    if (!open || !screenId || !(stress || targets)) return;
    setFrame(
      document.querySelector<HTMLIFrameElement>(
        'iframe[data-design-preview-iframe][data-design-source-type="inline"][data-screen-iframe-id="' +
          CSS.escape(screenId) +
          '"]',
      ),
    );
  }, [open, screenId, stress, targets]);
  useEffect(() => {
    setActive({ stress: false, targets: false });
  }, [screenId, frame]);
  useEffect(() => {
    setActive((previous) => ({
      stress: previous.stress && stress,
      targets: previous.targets && targets,
    }));
  }, [stress, targets]);
  useEffect(() => {
    const guest = frame?.contentWindow;
    if (
      !frame ||
      !guest ||
      frame.dataset.screenIframeId !== screenId ||
      !(active.stress || active.targets)
    )
      return;
    const send = (stress: boolean, targets: boolean) =>
      guest.postMessage(
        { type: "agent-native:preview-checks", stress, targets },
        "*",
      );
    send(stress && active.stress, targets && active.targets);
    const stop = () => setActive({ stress: false, targets: false });
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      stop();
    };
    const ended = (event: MessageEvent) => {
      if (
        event.source === guest &&
        event.data?.type === "agent-native:preview-checks-ended"
      )
        stop();
    };
    window.addEventListener("keydown", escape, true);
    window.addEventListener("message", ended);
    frame.addEventListener("load", stop);
    return () => {
      send(false, false);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("message", ended);
      frame.removeEventListener("load", stop);
    };
  }, [active, frame, screenId, stress, targets]);
  if (!labels || !frame || frame.dataset.screenIframeId !== screenId)
    return null;
  return (
    <>
      {(["stress", "targets"] as const).map((key) => (
        <CanvasMenuItem
          key={key}
          hidden={key === "stress" ? !stress : !targets}
          label={labels[key]}
          {...(active[key] ? { shortcut: "Esc" } : {})}
          onSelect={() => setActive({ ...active, [key]: !active[key] })}
        />
      ))}
    </>
  );
}

import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import { LoadingScreen } from "@agent-native/toolkit/ui/base-ui/loading-screen";
import { useCallback, useEffect } from "react";

const REVEAL_MS = 200;
let serverRevealStartedAt: number | null = (() => {
  if (typeof document === "undefined") return null;
  const server = document.querySelector("[data-design-loading-server]");
  if (!server || !("getAnimations" in server)) return null;
  const animation = server
    .getAnimations()
    .find((candidate) => candidate.effect?.getTiming().delay !== undefined);
  return typeof animation?.startTime === "number" ? animation.startTime : null;
})();

let mounted = 0;

export function DesignEditorLoading({
  label,
  value,
  server = false,
}: {
  label: string;
  value?: number | undefined;
  server?: boolean;
}) {
  const continueClock = useCallback((element: HTMLDivElement | null) => {
    if (element && serverRevealStartedAt !== null) {
      element.style.setProperty(
        "--loading-screen-delay",
        `${REVEAL_MS - Math.round(performance.now() - serverRevealStartedAt)}ms`,
      );
    }
  }, []);
  useEffect(() => {
    mounted += 1;
    return () => {
      mounted -= 1;
      window.setTimeout(() => {
        if (mounted === 0) serverRevealStartedAt = null;
      }, 100);
    };
  }, []);
  return (
    <div ref={continueClock} className="contents">
      <LoadingScreen
        label={label}
        {...(value === undefined ? {} : { value })}
        {...(server ? { "data-design-loading-server": "" } : {})}
      >
        <AgentNativeIcon size={40} />
      </LoadingScreen>
    </div>
  );
}

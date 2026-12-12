import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconGauge, IconGaugeFilled } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

const HOLD_MS = 1000;

export function InsaneModeButton({
  enabled,
  disabled,
  onChange,
}: {
  enabled: boolean;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const t = useT();
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(false);
  const timer = useRef<number | null>(null);
  const startedOn = useRef(false);
  const action = useRef(onChange);
  useEffect(() => {
    action.current = onChange;
  }, [onChange]);

  function cancel() {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  }

  useEffect(() => {
    if (disabled) {
      cancel();
      setHint(false);
    }
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [disabled]);

  useEffect(() => {
    if (!hint) return;
    const id = window.setTimeout(() => setHint(false), 2400);
    return () => window.clearTimeout(id);
  }, [hint]);

  function start() {
    if (disabled || timer.current !== null) return;
    setHint(false);
    startedOn.current = enabled;
    if (enabled) return;
    const startTime = performance.now();
    setProgress(1);
    timer.current = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      if (elapsed < HOLD_MS) {
        setProgress((elapsed * 100) / HOLD_MS);
        return;
      }
      cancel();
      action.current(true);
    }, 20);
  }

  const title = t("promptDialog.experiment");
  const help = t(
    enabled ? "promptDialog.insaneOff" : "promptDialog.experimentHint",
  );
  return (
    <Tooltip open={hint} onOpenChange={setHint}>
      <TooltipTrigger
        render={
          <IconButton
            type="button"
            size="md"
            color={enabled || progress ? "accent" : "gray"}
            variant={enabled ? "soft" : "ghost"}
            className="relative touch-manipulation select-none"
            aria-label={title}
            aria-description={help}
            aria-pressed={enabled}
            disabled={disabled}
            onPointerDown={(event) => {
              if (event.button !== 0 || !event.isPrimary) return;
              start();
            }}
            onPointerUp={cancel}
            onPointerLeave={cancel}
            onPointerMove={(event) => {
              if (
                timer.current === null ||
                !event.currentTarget.hasPointerCapture(event.pointerId)
              )
                return;
              const { left, top, right, bottom } =
                event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < left ||
                event.clientX > right ||
                event.clientY < top ||
                event.clientY > bottom
              )
                cancel();
            }}
            onPointerCancel={cancel}
            onLostPointerCapture={cancel}
            onBlur={cancel}
            onContextMenu={(event) => {
              if (timer.current !== null) event.preventDefault();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                cancel();
                return;
              }
              if (event.key !== " " && event.key !== "Enter") return;
              event.preventDefault();
              event.stopPropagation();
              if (event.repeat) return;
              if (enabled) onChange(false);
              else start();
            }}
            onKeyUp={(event) => {
              if (event.key !== " " && event.key !== "Enter") return;
              event.preventDefault();
              cancel();
            }}
            onClick={(event) => {
              // Virtual clicks from assistive technology have no matching press.
              if (event.detail === 0) onChange(!enabled);
              else if (enabled && startedOn.current) onChange(false);
              else if (!enabled) setHint(true);
            }}
          />
        }
      >
        {enabled ? (
          <IconGaugeFilled aria-hidden="true" />
        ) : (
          <IconGauge aria-hidden="true" />
        )}
        {(enabled || progress > 0) && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(currentColor ${enabled ? 100 : progress}%, transparent 0)`,
              maskImage:
                "radial-gradient(closest-side, transparent 78%, black 82%)",
            }}
          />
        )}
      </TooltipTrigger>
      <TooltipPopup>
        <strong>{title}</strong> · {help}
      </TooltipPopup>
    </Tooltip>
  );
}

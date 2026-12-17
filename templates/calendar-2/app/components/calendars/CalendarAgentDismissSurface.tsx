import { useEffect, useRef, type ReactNode } from "react";

export function CalendarAgentDismissSurface({
  onClose,
  children,
  className,
  ariaLabel,
}: {
  onClose?: (() => void) | undefined;
  children: ReactNode;
  className: string;
  ariaLabel?: string | undefined;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const closedRef = useRef(false);

  useEffect(() => {
    if (!onClose) return;
    closedRef.current = false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.keyCode === 229)
        return;
      if (
        event.defaultPrevented &&
        !(
          event.target instanceof Node &&
          surfaceRef.current?.contains(event.target)
        )
      ) {
        return;
      }
      event.stopPropagation();
      if (closedRef.current) return;
      closedRef.current = true;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div ref={surfaceRef} aria-label={ariaLabel} className={className}>
      {children}
    </div>
  );
}

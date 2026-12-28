import { type ReactNode, useEffect, useRef, useState } from "react";

// Both grid cells stretch to the height of this row only. The taller child
// has no travel within its cell. The shorter one can stick if it fits below
// the 64px header, the section bar and a small gap. Keep phone order intact.
const top = 130;

export function EditorialColumn({
  children,
  className = "",
  contentClass = "",
  enabled = true,
}: {
  children: ReactNode;
  className?: string;
  contentClass?: string;
  enabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const update = () => setFits(el.scrollHeight + top <= window.innerHeight);
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [enabled]);

  return (
    <div className={"min-w-0 lg:self-stretch " + className}>
      <div
        ref={ref}
        className={contentClass + (enabled && fits ? " lg:sticky" : "")}
        style={{ top }}
      >
        {children}
      </div>
    </div>
  );
}

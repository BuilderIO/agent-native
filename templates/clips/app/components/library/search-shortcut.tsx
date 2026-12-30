import { useEffect, type RefObject } from "react";

import { Kbd } from "@/components/ui/kbd";

const SEARCH_KEY = "/";

export function SearchShortcut({
  inputRef,
  showHint,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  showHint: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== SEARCH_KEY ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [role='textbox']"))
      ) {
        return;
      }

      const input = inputRef.current;
      if (!input) return;
      event.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inputRef]);

  if (!showHint) return null;
  return (
    <Kbd
      aria-hidden="true"
      className="absolute end-1.5 top-1/2 h-5 -translate-y-1/2 px-1 font-mono text-[10px]"
    >
      {SEARCH_KEY}
    </Kbd>
  );
}

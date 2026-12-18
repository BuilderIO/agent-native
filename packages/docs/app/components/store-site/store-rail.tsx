import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";
const control =
  "grid size-10 cursor-pointer place-items-center rounded-full border border-solid border-[var(--b-border-default)] bg-transparent text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] disabled:cursor-default disabled:opacity-30";

/** Horizontally browsable snap row with previous/next controls. */
export function Rail({
  children,
  itemClass = "w-[92%] min-w-0 shrink-0 md:w-[calc(50%-0.5rem)]",
}: {
  children: ReactNode;
  itemClass?: string;
}) {
  const t = useT();
  const rail = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const node = rail.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const offset = Math.abs(node.scrollLeft);
      setAtStart(offset < 1);
      setAtEnd(offset + node.clientWidth >= node.scrollWidth - 1);
    };
    update();
    const resize = new ResizeObserver(update);
    resize.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, [Children.count(children)]);
  const move = (direction: number) => {
    const node = rail.current;
    if (!node) return;
    node.scrollBy({
      left:
        direction *
        (getComputedStyle(node).direction === "rtl" ? -1 : 1) *
        ((node.firstElementChild?.clientWidth ?? node.clientWidth) + 16),
    });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ul
        ref={rail}
        className="m-0 flex list-none snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain p-0 py-1 motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (child) => (
          <li className={`snap-start ${itemClass}`}>{child}</li>
        ))}
      </ul>
      {!(atStart && atEnd) && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className={control}
            aria-label={t("docs.previous")}
            disabled={atStart}
            onClick={() => move(-1)}
          >
            <IconChevronLeft className="rtl:rotate-180" size={20} aria-hidden />
          </button>
          <button
            type="button"
            className={control}
            aria-label={t("docs.next")}
            disabled={atEnd}
            onClick={() => move(1)}
          >
            <IconChevronRight
              className="rtl:rotate-180"
              size={20}
              aria-hidden
            />
          </button>
        </div>
      )}
    </div>
  );
}

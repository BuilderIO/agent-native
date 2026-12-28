import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { type ReactNode, type CSSProperties, useRef, useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "../ui/dialog";
import { PictureCredit } from "./store-picture-credit";

const step =
  "flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80";

export function PictureLink({
  href,
  alt,
  className,
  style,
  children,
  caption,
  move,
}: {
  href: string;
  alt: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
  caption?: ReactNode;
  move?: ((by: number) => void) | undefined;
}) {
  const opener = useRef<HTMLAnchorElement>(null);
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <a
        ref={opener}
        href={href}
        className={className}
        style={style}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          event.preventDefault();
          setExpanded(true);
        }}
      >
        {children}
      </a>
      {expanded && (
        <PictureDialog
          src={href}
          alt={alt}
          opener={opener.current}
          close={() => setExpanded(false)}
          move={move}
          caption={
            caption ?? (
              <>
                <div>{alt}</div>
                <PictureCredit src={href} />
              </>
            )
          }
        />
      )}
    </>
  );
}

export function PictureDialog({
  src,
  alt,
  caption,
  move,
  close,
  opener,
}: {
  src: string;
  alt: string;
  caption: ReactNode;
  move: ((by: number) => void) | undefined;
  close: () => void;
  opener: HTMLElement | null;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        aria-describedby={undefined}
        className="grid h-[calc(100dvh-24px)] max-w-[1440px]! grid-rows-[44px_minmax(0,1fr)] gap-3 text-white"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move?.(-1);
          if (event.key === "ArrowRight") move?.(1);
        }}
      >
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <div className="flex justify-end gap-2" dir="ltr">
          {move && (
            <>
              <button
                type="button"
                className={step}
                aria-label={t("docs.previous")}
                onClick={() => move(-1)}
              >
                <IconChevronLeft size={20} aria-hidden />
              </button>
              <button
                type="button"
                className={step}
                aria-label={t("docs.next")}
                onClick={() => move(1)}
              >
                <IconChevronRight size={20} aria-hidden />
              </button>
            </>
          )}
          <DialogClose className={step} aria-label={t("search.close")}>
            <IconX size={20} aria-hidden />
          </DialogClose>
        </div>
        <div
          className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-3"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <img
            key={src}
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="min-h-0 max-h-full min-w-0 max-w-full place-self-center rounded-lg object-contain"
          />
          <div
            aria-live="polite"
            className="mx-auto max-h-[25dvh] max-w-full shrink-0 min-w-0 overflow-auto rounded-lg bg-black/80 px-4 py-2 text-center text-sm [overflow-wrap:anywhere] [--b-text-primary:#fff] [--b-text-secondary:#fff] [--b-text-tertiary:#fff]"
          >
            {caption}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

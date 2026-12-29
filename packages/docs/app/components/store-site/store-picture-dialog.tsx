import { useT } from "@agent-native/core/client/i18n";
import {
  IconZoomIn,
  IconChevronLeft,
  IconChevronRight,
  IconX,
} from "@tabler/icons-react";
import { type ReactNode, type CSSProperties, useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "../ui/dialog";
import { ClipCredit, PictureCredit } from "./store-picture-credit";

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
  const [opener, setOpener] = useState<HTMLAnchorElement | null>(null);
  return (
    <>
      <a
        href={href}
        className={className}
        style={style}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          event.preventDefault();
          setOpener(event.currentTarget);
        }}
      >
        {children}
      </a>
      {opener && (
        <PictureDialog
          src={href}
          alt={alt}
          opener={opener}
          close={() => setOpener(null)}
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

export function ListingZoom({
  src,
  alt,
  video,
}: {
  src: string;
  alt: string;
  video?: string | undefined;
}) {
  const [opener, setOpener] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        aria-label={alt}
        aria-haspopup="dialog"
        onClick={(event) => setOpener(event.currentTarget)}
        className="pointer-events-auto absolute end-2 bottom-2 z-20 grid size-8 cursor-zoom-in place-items-center rounded-full bg-black/75 text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <IconZoomIn size={18} aria-hidden />
      </button>
      {opener && (
        <PictureDialog
          src={src}
          video={video}
          alt={alt}
          opener={opener}
          close={() => setOpener(null)}
          move={undefined}
          caption={
            <>
              {alt}
              {video ? <ClipCredit src={video} /> : <PictureCredit src={src} />}
            </>
          }
        />
      )}
    </>
  );
}

export function PictureDialog({
  video,
  src,
  alt,
  caption,
  move,
  close,
  opener,
}: {
  video?: string | undefined;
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
          {video ? (
            <video
              aria-label={alt}
              src={video}
              poster={src}
              playsInline
              autoPlay={
                !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
              }
              muted
              loop
              controls
              className="min-h-0 max-h-full max-w-full rounded-lg object-contain"
            />
          ) : (
            <img
              key={src}
              src={src}
              alt={alt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="min-h-0 max-h-full min-w-0 max-w-full place-self-center rounded-lg object-contain"
            />
          )}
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

import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { useRef, useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "../ui/dialog";
import { pictureCredit } from "./guides/picture-credits";
import type { StudyClip } from "./guides/types";
import { EditorLabel } from "./store-editor-label";
import { PictureCredit } from "./store-picture-credit";
import { StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

// i18n-ignore: English editorial guides only.
const copy = {
  close: "Close",
  previous: "Previous picture",
  next: "Next picture",
};

export type RowImage = {
  clip?: StudyClip;
  label: string;
  detail?: string | undefined;
  src: string;
  alt: string;
  width?: number | undefined;
  height?: number | undefined;
};

const columns: Record<number, string> = {
  1: "",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};
const step =
  "flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80";

export function ImageRow({
  images,
  wide = false,
  pairs = false,
  beside = false,
}: {
  images: RowImage[];
  wide?: boolean | undefined;
  pairs?: boolean | undefined;
  /** Two thirds of the page, beside its text, so two pictures fit in a row. */
  beside?: boolean | undefined;
}) {
  const t = useT();
  function imageLabel(label: string) {
    const [, app, mod] = /^(.+) with the (.+) mod$/.exec(label) ?? [];
    return app && mod
      ? t("guideSections.appWithMod", { app, mod, defaultValue: label })
      : label;
  }
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  // Phones stack these, because half a phone is too small to read a screenshot.
  const two = pairs || (beside && images.length > 1);
  const across = two ? 2 : images.length > 4 ? 3 : images.length;
  const sizes = `(min-width: 1280px) ${Math.round((beside ? 800 : 1220) / across)}px, ${two ? "(min-width: 640px) 46vw, 92vw" : `${Math.round(92 / (images.length > 3 ? 2 : across))}vw`}`;
  const shown = open === null ? undefined : images.at(open);
  const move = (by: number) =>
    setOpen((i) => (i === null ? i : (i + by + images.length) % images.length));
  return (
    <>
      <div
        className={
          "grid gap-2 sm:gap-4 " +
          (two
            ? "gap-y-4 sm:grid-cols-2"
            : (columns[images.length] ?? "grid-cols-2 sm:grid-cols-3"))
        }
      >
        {images.map(({ label, detail, src, alt, width, height, clip }, i) => (
          <figure key={src} className="m-0 grid min-w-0 content-end gap-2">
            <figcaption className="flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs font-medium sm:text-sm">
              <EditorLabel name={imageLabel(label)} /> {detail}
              <PictureCredit src={src} />
            </figcaption>
            {clip ? (
              <div className="rounded-lg">
                <StoreVideo
                  clip={clip}
                  poster={clip.poster}
                  alt={alt}
                  sizes={sizes}
                  zoom
                />
              </div>
            ) : (
              <a
                href={src}
                className="cursor-zoom-in"
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  opener.current = event.currentTarget;
                  setOpen(i);
                }}
              >
                <StoreScreenshot
                  hero={false}
                  sizes={sizes}
                  src={src}
                  alt={alt}
                  width={width}
                  height={height}
                  className={
                    "block w-full rounded-lg object-cover " +
                    (wide ? "aspect-[2/1] object-bottom" : "h-auto")
                  }
                />
              </a>
            )}
          </figure>
        ))}
      </div>
      <Dialog
        open={shown !== undefined}
        onOpenChange={(value) => !value && setOpen(null)}
      >
        {shown && (
          <DialogContent
            aria-describedby={undefined}
            className="flex max-h-[calc(100dvh-32px)] w-max max-w-[min(calc(100vw-16px),1440px)] flex-col gap-3"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              opener.current?.focus();
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") move(-1);
              if (event.key === "ArrowRight") move(1);
            }}
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <DialogTitle className="m-0 flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-medium text-white! sm:text-base">
                <EditorLabel name={imageLabel(shown.label)} /> {shown.detail}
              </DialogTitle>
              <div className="flex shrink-0 gap-2">
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className={step}
                      aria-label={copy.previous}
                      onClick={() => move(-1)}
                    >
                      <IconChevronLeft size={20} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={step}
                      aria-label={copy.next}
                      onClick={() => move(1)}
                    >
                      <IconChevronRight size={20} aria-hidden />
                    </button>
                  </>
                )}
                <DialogClose className={step} aria-label={copy.close}>
                  <IconX size={20} aria-hidden />
                </DialogClose>
              </div>
            </div>
            {pictureCredit(shown.src) && (
              <div className="text-center [--b-text-tertiary:#fff]">
                <PictureCredit src={shown.src} />
              </div>
            )}
            <img
              src={shown.src}
              alt={shown.alt}
              loading="lazy"
              decoding="async"
              className={
                "min-h-0 max-w-full self-center rounded-lg object-contain " +
                (pictureCredit(shown.src)
                  ? "max-h-[calc(100dvh-136px)]"
                  : "max-h-[calc(100dvh-96px)]")
              }
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "../ui/dialog";
import { EditorLabel } from "./store-editor-label";
import { StoreScreenshot } from "./store-tiles";

// i18n-ignore: English editorial guides only.
const copy = {
  close: "Close",
  previous: "Previous picture",
  next: "Next picture",
};

export type RowImage = {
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
  3: "grid-cols-2 sm:grid-cols-3 max-sm:*:first:col-span-2",
  4: "grid-cols-2 sm:grid-cols-4",
};
const step =
  "flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80";

/** Pictures in one row on desktop. A click shows one full size, with its neighbors a step away. `wide` crops the thumbnails to a short strip. */
export function ImageRow({
  images,
  wide = false,
}: {
  images: RowImage[];
  wide?: boolean | undefined;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = open === null ? undefined : images.at(open);
  const move = (by: number) =>
    setOpen((i) => (i === null ? i : (i + by + images.length) % images.length));
  return (
    <>
      <div
        className={
          "grid gap-2 sm:gap-4 " +
          (wide && images.length === 3
            ? "grid-cols-3"
            : (columns[images.length] ?? ""))
        }
      >
        {images.map(({ label, detail, src, alt, width, height }, i) => (
          <figure key={src} className="m-0 grid min-w-0 content-end gap-2">
            <figcaption className="flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs font-medium sm:text-sm">
              <EditorLabel name={label} /> {detail}
            </figcaption>
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="cursor-zoom-in"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                setOpen(i);
              }}
            >
              <StoreScreenshot
                hero={false}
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
            className="flex max-h-[calc(100dvh-32px)] w-fit max-w-[min(calc(100vw-32px),1440px)] flex-col gap-3"
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") move(-1);
              if (event.key === "ArrowRight") move(1);
            }}
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <DialogTitle className="m-0 flex items-center gap-1.5 text-base font-medium">
                <EditorLabel name={shown.label} /> {shown.detail}
              </DialogTitle>
              <div className="flex gap-2">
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
            <img
              src={shown.src}
              alt={shown.alt}
              decoding="async"
              className="min-h-0 max-w-full rounded-lg object-contain"
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

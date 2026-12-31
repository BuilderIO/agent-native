import { useT } from "@agent-native/core/client/i18n";
import { useRef, useState } from "react";

import { pictureCredit } from "./guides/picture-credits";
import type { StudyClip } from "./guides/types";
import { EditorLabel } from "./store-editor-label";
import { useEvidenceLabel } from "./store-evidence-labels";
import { PictureCredit } from "./store-picture-credit";
import { PictureDialog } from "./store-picture-dialog";
import { StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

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
  const translate = useEvidenceLabel();
  function imageLabel(label: string) {
    const [, app, mod] = /^(.+) with the (.+) mod$/.exec(label) ?? [];
    return app && mod
      ? t("guideSections.appWithMod", { app, mod, defaultValue: label })
      : translate(label);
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
            <div className="flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs font-medium sm:text-sm">
              <EditorLabel name={label} label={imageLabel(label)} /> {detail}
            </div>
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
            {pictureCredit(src) && (
              <figcaption>
                <PictureCredit src={src} />
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {shown && (
        <PictureDialog
          src={shown.src}
          alt={shown.alt}
          opener={opener.current}
          close={() => setOpen(null)}
          move={images.length > 1 ? move : undefined}
          caption={
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <EditorLabel
                  name={shown.label}
                  label={imageLabel(shown.label)}
                />{" "}
                {shown.detail}
              </div>
              {pictureCredit(shown.src) && <PictureCredit src={shown.src} />}
            </>
          }
        />
      )}
    </>
  );
}

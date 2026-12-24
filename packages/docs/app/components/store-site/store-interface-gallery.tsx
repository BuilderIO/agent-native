import { IconPlayerPlayFilled } from "@tabler/icons-react";
import { useState } from "react";

import { pictureCredit } from "./guides/picture-credits";
import { pictureFrame } from "./guides/picture-frames";
import type { Credit, StudyClip } from "./guides/types";
import { CreditLine } from "./store-guide-parts";
import { Highlights } from "./store-highlights";
import { PictureCredit } from "./store-picture-credit";
import { StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

export const publisherScreenshot = "Publisher image"; // i18n-ignore: English comparison articles only.

export function InterfaceGallery({
  slides,
  name,
  hero = Boolean(name),
}: {
  name?: string;
  /** The gallery opens the page, so its first picture loads at once. */
  hero?: boolean;
  slides: {
    src: string;
    alt: string;
    caption?: string | undefined;
    source?: string | undefined;
    credit?: Credit | undefined;
    width?: number | undefined;
    height?: number | undefined;
    /** Plays in place of the picture. `src` is then its poster. */
    clip?: Omit<StudyClip, "caption"> | undefined;
  }[];
}) {
  const [selected, setSelected] = useState(0);
  const slide = slides.at(selected) ?? slides.at(0);
  if (!slide) return null;
  const { clip } = slide;
  // A clip's credit is filed under its MP4 without the `?v=` version.
  const credited = clip?.src.split("?")[0] ?? slide.src;
  const attribution = pictureCredit(credited);
  const { width, height, border } = pictureFrame(slide);
  return (
    <figure className="m-0 min-w-0">
      {clip ? (
        <div className="rounded-xl">
          <StoreVideo
            key={clip.src}
            clip={clip}
            poster={clip.poster}
            alt={slide.alt}
            hero={hero}
            zoom={false}
          />
        </div>
      ) : (
        <a href={slide.src} className="block cursor-zoom-in">
          <StoreScreenshot
            src={slide.src}
            hero={hero}
            referrerPolicy="no-referrer"
            alt={slide.alt}
            width={width}
            height={height}
            className={
              "w-full rounded-xl object-contain " +
              (width ? "h-auto" : "aspect-[8/5]") +
              (border ? " border border-[var(--b-border-subtle)]" : "") +
              (attribution?.lightBackground ? " bg-white" : "")
            }
          />
        </a>
      )}
      {slides.length > 1 && (
        <div className="mt-3 flex gap-2">
          {slides.map((item, i) => (
            <button
              key={item.src}
              type="button"
              aria-label={item.alt}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
              className={
                "min-w-0 cursor-pointer rounded-md opacity-65 transition-opacity hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-[var(--b-text-primary)] aria-pressed:ring-offset-2 aria-pressed:ring-offset-[var(--b-bg-page)]" +
                (item.clip ? " relative" : "")
              }
            >
              <StoreScreenshot
                src={item.src}
                alt=""
                hero={false}
                referrerPolicy="no-referrer"
                className="aspect-[5/3] w-16 max-w-full rounded-md object-contain"
              />
              {item.clip && (
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-5 place-items-center rounded-full bg-black/75 text-white">
                    <IconPlayerPlayFilled size={10} aria-hidden />
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <figcaption
        aria-live="polite"
        className={
          "mt-3 leading-relaxed text-[var(--b-text-secondary)] empty:hidden" +
          (name ? " text-sm" : "")
        }
      >
        {name && (
          <span className="mb-1 block font-medium text-[var(--b-text-primary)]">
            {name}
          </span>
        )}
        {slide.caption && <Highlights text={slide.caption} />}
        {slide.credit && (
          <span className="mt-1 block text-sm [&_a]:underline! [&_a]:underline-offset-4">
            <CreditLine {...slide.credit} />
          </span>
        )}
        {attribution && attribution.href !== slide.credit?.href ? (
          <span className="mt-1 block">
            <PictureCredit src={credited} />
          </span>
        ) : (
          slide.source &&
          !slide.credit && (
            <>
              {" "}
              <a className="underline! underline-offset-4" href={slide.source}>
                {publisherScreenshot}
              </a>
            </>
          )
        )}
      </figcaption>
    </figure>
  );
}

import { useT } from "@agent-native/core/client/i18n";
import { IconPlayerPlayFilled } from "@tabler/icons-react";
import { type CSSProperties, useEffect, useState } from "react";

import { lightBackground, slideCredits } from "./guides/picture-credits";
import { pictureFrame } from "./guides/picture-frames";
import { InlineText } from "./guides/studies";
import type { Credit, Inline, StudyClip } from "./guides/types";
import { Highlights } from "./store-highlights";
import { pictureCopies } from "./store-picture-copies";
import { CreditLine, creditText } from "./store-picture-credit";
import { StoreScreenshot } from "./store-tiles";
import { pictureSizes, StoreVideo } from "./store-video";

/**
 * True only while the measured box, plus the 64px header, 54px section bar
 * and a gap below them, fits the window height. Re-measures on resize and on
 * box size changes (wrapped previews, switched slides), so a gallery that
 * grows too tall goes back to normal flow instead of sticking clipped.
 */
export function useMeasuredFit<T extends HTMLElement>(offset = 130) {
  const [el, setEl] = useState<T | null>(null);
  const [fits, setFits] = useState(false);
  useEffect(() => {
    if (!el) {
      setFits(false);
      return;
    }
    const measure = () => el.scrollHeight + offset <= window.innerHeight;
    const update = () => setFits(measure());
    // A taller slide mid-scroll must not unstick and jump the picture away:
    // size changes only latch on, window resizes recompute.
    const latch = () => setFits((prev) => prev || measure());
    update();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(latch);
      observer.observe(el);
    }
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [el, offset]);
  return { ref: setEl, fits };
}

/**
 * No caption stays visible beside its picture. A license lives in `credit`.
 * Write a caption only when the picture would mislead without it, in a few
 * words such as "Example data." Only the pictures named here show theirs.
 */
export const visibleCaptions = new Set([
  "dashboard-umami",
  "funnel-umami",
  "sources-umami",
  "funnel-posthog",
  "dashboard-posthog",
  "opensky-mac-demo",
  "handy-dictation-clip",
]);

export function captionBasename(src: string) {
  return src
    .replace(/\?.*$/, "")
    .replace(/^.*\//, "")
    .replace(/\.(webp|png|jpe?g|mp4)$/, "");
}

/** Fetches the picture a preview opens as someone reaches for it. */
function warm(
  slide: Parameters<typeof pictureFrame>[0] & { clip?: StudyClip | undefined },
) {
  const { src } = slide;
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  image.sizes = pictureSizes;
  image.srcset =
    pictureCopies(src, slide.clip?.width ?? pictureFrame(slide).width) ?? "";
  image.src = src;
}

export function InterfaceGallery({
  slides,
  shownAbove,
  name,
  hero = Boolean(name),
  side = false,
  largeThumbs = false,
}: {
  name?: string;
  /** The gallery opens the page, so its first picture loads at once. */
  hero?: boolean;
  /** Puts larger previews beside the picture when a 960px one leaves room for them. */
  side?: boolean;
  /** Comparison pages only: 80px previews under the picture. Reviews and Store keep their own sizes. */
  largeThumbs?: boolean;
  shownAbove?: { src: string; poster?: string } | undefined;
  slides: {
    src: string;
    alt: string;
    lead?: boolean;
    caption?: string | undefined;
    source?: string | undefined;
    credit?: Credit | Credit[] | undefined;
    credits?: Inline[] | undefined;
    width?: number | undefined;
    height?: number | undefined;
    /** Plays in place of the picture. `src` is then its poster. */
    clip?: Omit<StudyClip, "caption"> | undefined;
  }[];
}) {
  const t = useT();
  const [selected, setSelected] = useState(() => {
    if (slides.length < 2 || (!shownAbove && !largeThumbs)) return 0;
    const path = (src: string) => src.split(/[?#]/)[0];
    const picture = shownAbove && path(shownAbove.poster ?? shownAbove.src);
    const movie = shownAbove && path(shownAbove.src);
    if (largeThumbs && !slides.at(0)?.lead) {
      const moving = slides.findIndex(
        ({ src, clip }) =>
          clip && path(src) !== picture && path(clip.src) !== movie,
      );
      if (moving >= 0) return moving;
    }
    const distinct = slides.findIndex(
      ({ src, clip }) =>
        path(src) !== picture && (!clip || path(clip.src) !== movie),
    );
    return Math.max(0, distinct);
  });
  const slide = slides.at(selected) ?? slides.at(0);
  if (!slide) return null;
  const { clip } = slide;
  const { credits, note } = slideCredits(slide);
  const { width, height, border } = pictureFrame(slide);
  // Four or more previews get narrower, so the column ends near the bottom of an 8:5 picture.
  const previewWidth = Math.floor(
    ((600 - 12 * (slides.length - 1)) / slides.length) * 1.6,
  );
  const figure = (
    <figure
      className={
        "m-0 min-w-0" +
        (side
          ? " max-w-[960px] @min-[1160px]:grid @min-[1160px]:max-w-none @min-[1160px]:grid-cols-[960px_minmax(0,1fr)] @min-[1160px]:grid-rows-[auto_1fr] @min-[1160px]:gap-x-6"
          : "")
      }
    >
      {clip ? (
        <div
          style={
            {
              width: `min(100%, ${clip.width}px)`,
              "--clip-aspect": `${clip.width / clip.height}`,
            } as CSSProperties
          }
          className={
            "mx-auto rounded-xl" +
            (largeThumbs && !side
              ? " lg:max-w-[calc(max(340px,calc(100dvh-330px))*var(--clip-aspect))]"
              : "")
          }
        >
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
        <a
          href={slide.src}
          className="mx-auto block cursor-zoom-in"
          style={{ maxWidth: width }}
        >
          <StoreScreenshot
            src={slide.src}
            hero={hero}
            referrerPolicy="no-referrer"
            alt={slide.alt}
            width={width}
            height={height}
            style={
              largeThumbs && !side
                ? ({
                    "--pic-aspect":
                      width && height ? `${width / height}` : "1.6",
                  } as CSSProperties)
                : undefined
            }
            className={
              "rounded-xl object-contain " +
              (width ? "h-auto w-full" : "mx-auto w-auto max-w-full") +
              (border ? " border border-[var(--b-border-subtle)]" : "") +
              (lightBackground(slide.src) ? " bg-white" : "") +
              (largeThumbs && !side
                ? " mx-auto lg:max-w-[calc(max(340px,calc(100dvh-330px))*var(--pic-aspect))]"
                : "")
            }
          />
        </a>
      )}
      {slides.length > 1 && (
        <div
          style={
            side
              ? ({ "--preview": `${previewWidth}px` } as CSSProperties)
              : undefined
          }
          className={
            "mt-3 flex flex-wrap gap-2" +
            (side
              ? " @min-[1160px]:flex-nowrap @min-[1160px]:col-start-2 @min-[1160px]:row-span-2 @min-[1160px]:row-start-1 @min-[1160px]:mt-0 @min-[1160px]:w-(--preview) @min-[1160px]:max-w-full @min-[1160px]:flex-col @min-[1160px]:gap-3"
              : "")
          }
        >
          {slides.map((item, i) => (
            <button
              key={item.src}
              type="button"
              aria-label={item.alt}
              aria-pressed={selected === i}
              onPointerEnter={() => warm(item)}
              onFocus={() => warm(item)}
              onClick={() => setSelected(i)}
              className={
                (side
                  ? "w-[calc((100%-1rem)/3)] max-w-24 sm:max-w-28 @min-[1160px]:w-full @min-[1160px]:max-w-none "
                  : "opacity-65 transition-opacity hover:opacity-100 aria-pressed:opacity-100 ") +
                "min-w-0 cursor-pointer rounded-md aria-pressed:ring-2 aria-pressed:ring-[var(--b-text-primary)] aria-pressed:ring-offset-2 aria-pressed:ring-offset-[var(--b-bg-page)]" +
                (item.clip ? " relative" : "") +
                (largeThumbs && !side ? " shrink-0" : "")
              }
            >
              <StoreScreenshot
                src={item.src}
                width={item.width ?? 1200}
                height={item.height ?? 720}
                sizes={
                  side
                    ? `(min-width: 1160px) ${previewWidth}px, 112px`
                    : largeThumbs
                      ? "80px"
                      : "(min-width: 640px) 96px, 72px"
                }
                alt=""
                hero={false}
                referrerPolicy="no-referrer"
                className={
                  "max-w-full rounded-md object-contain " +
                  (side
                    ? "aspect-[8/5] w-full border border-[var(--b-border-default)]"
                    : largeThumbs
                      ? "aspect-[5/3] w-20 shrink-0"
                      : "aspect-[5/3] w-18 sm:w-24")
                }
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
      {!side && (
        <figcaption
          aria-live="polite"
          className={
            "mt-2 leading-relaxed text-[var(--b-text-secondary)] empty:hidden" +
            (name ? " text-sm" : "")
          }
        >
          {name && (
            <span className="mb-1 block font-medium text-[var(--b-text-primary)]">
              {name}
            </span>
          )}
          {slide.caption &&
            (visibleCaptions.has(captionBasename(slide.src)) ? (
              <Highlights text={slide.caption} />
            ) : (
              <span className="sr-only">
                <Highlights text={slide.caption} />
              </span>
            ))}
          {(credits.length > 0 || note) && (
            <span className={"mt-1 block " + creditText}>
              {note && (
                <span
                  className={
                    note === "store.modDetail.spedUp" ? "sr-only" : undefined
                  }
                >
                  {t(note) + " "}
                </span>
              )}
              <CreditLine credits={credits} />
            </span>
          )}
          {slide.credits && slide.credits.length > 0 && (
            <span className={"mt-1 block " + creditText}>
              <InlineText parts={slide.credits} />
            </span>
          )}
          {!credits.length &&
            !slide.credits?.length &&
            !note &&
            slide.source && (
              <span className={"mt-1 block " + creditText}>
                <a href={slide.source}>{t("guideSections.publisherImage")}</a>
              </span>
            )}
        </figcaption>
      )}
    </figure>
  );
  return side ? <div className="@container">{figure}</div> : figure;
}

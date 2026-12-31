import { useT } from "@agent-native/core/client/i18n";
import { IconPlayerPlayFilled } from "@tabler/icons-react";
import { type CSSProperties, useState } from "react";

import { lightBackground, slideCredits } from "./guides/picture-credits";
import { pictureFrame } from "./guides/picture-frames";
import { InlineText } from "./guides/studies";
import type { Credit, Inline, StudyClip } from "./guides/types";
import { useEvidenceLabel } from "./store-evidence-labels";
import { Highlights } from "./store-highlights";
import { pictureCopies } from "./store-picture-copies";
import { CreditLine, creditText } from "./store-picture-credit";
import { PictureLink } from "./store-picture-dialog";
import { StoreScreenshot } from "./store-tiles";
import { pictureSizes, StoreVideo } from "./store-video";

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
  /** Puts larger previews beside the picture when the main picture has room beside it. */
  side?: boolean;
  /** Comparison pages only: 80px previews under the picture. Reviews and Store keep their own sizes. */
  largeThumbs?: boolean;
  shownAbove?: { src: string; poster?: string } | undefined;
  slides: {
    src: string;
    alt: string;
    lead?: boolean;
    caption?: string | undefined;
    modLabel?: string | undefined;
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
  const translate = useEvidenceLabel();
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
  const attribution = (
    <>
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
      {!credits.length && !slide.credits?.length && !note && slide.source && (
        <span className={"mt-1 block " + creditText}>
          <a href={slide.source}>{t("guideSections.publisherImage")}</a>
        </span>
      )}
    </>
  );
  const figure = (
    <figure
      className={
        "m-0 min-w-0" +
        (side
          ? " max-w-[960px] @min-[900px]:grid @min-[900px]:max-w-none @min-[900px]:grid-cols-[minmax(0,min(78%,960px))_minmax(0,1fr)] @min-[900px]:grid-rows-[auto_1fr] @min-[900px]:gap-x-6"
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
        <PictureLink
          href={slide.src}
          alt={slide.alt}
          move={
            slides.filter((item) => !item.clip).length > 1
              ? (by) =>
                  setSelected((i) => {
                    let next = i;
                    do {
                      next = (next + by + slides.length) % slides.length;
                    } while (slides[next]?.clip);
                    return next;
                  })
              : undefined
          }
          caption={
            <>
              <Highlights text={translate(slide.caption || slide.alt)} />
              {attribution}
            </>
          }
          className="mx-auto block min-w-0 w-full cursor-zoom-in"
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
                ? " mx-auto lg:max-w-[min(100%,calc(max(340px,calc(100dvh-330px))*var(--pic-aspect)))]"
                : "")
            }
          />
        </PictureLink>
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
              ? " @min-[900px]:flex-nowrap @min-[900px]:col-start-2 @min-[900px]:row-span-2 @min-[900px]:row-start-1 @min-[900px]:mt-0 @min-[900px]:w-(--preview) @min-[900px]:max-w-full @min-[900px]:flex-col @min-[900px]:gap-3"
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
                  ? "w-[calc((100%-1rem)/3)] max-w-24 sm:max-w-28 @min-[900px]:w-full @min-[900px]:max-w-none "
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
                    ? `(min-width: 900px) ${previewWidth}px, 112px`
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
      {side && slide.modLabel && (
        <figcaption
          aria-live="polite"
          className="mt-2 text-sm text-[var(--b-text-secondary)]"
        >
          {slide.modLabel}
        </figcaption>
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
          {slide.modLabel}
          {slide.caption &&
            (visibleCaptions.has(captionBasename(slide.src)) ? (
              <Highlights text={translate(slide.caption)} />
            ) : (
              <span className="sr-only">
                <Highlights text={translate(slide.caption)} />
              </span>
            ))}
          {attribution}
        </figcaption>
      )}
    </figure>
  );
  return side ? <div className="@container mb-3">{figure}</div> : figure;
}

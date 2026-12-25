import { IconPlayerPlayFilled } from "@tabler/icons-react";
import { type CSSProperties, useEffect, useState } from "react";

import { pictureCredit } from "./guides/picture-credits";
import { pictureFrame } from "./guides/picture-frames";
import type { Credit, StudyClip } from "./guides/types";
import { CreditLine } from "./store-guide-parts";
import { Highlights } from "./store-highlights";
import { PictureCredit } from "./store-picture-credit";
import { StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

export const publisherScreenshot = "Publisher image"; // i18n-ignore: English comparison articles only.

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
 * Captions that must stay visible beside their picture: edition or build
 * lines, misleading-without-a-line pictures, demo-data lines, trademark
 * sentences and the altered-picture line (gallery audit, 2026-12-24).
 * Licence lines that lived only in a caption now live in `credit` instead.
 * Every other caption leaves the visible page and stays offstage below.
 */
export const visibleCaptions = new Set([
  "ableton-live-main",
  "agent-openslide",
  "audio-filmcraft",
  "bear-midjourney",
  "calendar-focus-blocks-agent-native-calendar",
  "calendar-thunderbird",
  "camera-baking-texturecraft",
  "camera-render-texturecraft",
  "camera-texturecraft",
  "cap-editor",
  "captions-filmcraft",
  "castle-midjourney",
  "chart-tableplus",
  "clips-copy-chapters",
  "clips-loop-selection",
  "clips-recording",
  "code-server-vertical-tabs-detail",
  "codex-change",
  "codex-session",
  "coast-walk-comment",
  "color-filmcraft",
  "comfyui-butterfly-2",
  "compare-lightcraft",
  "cover-pdfcraft",
  "dashboard-posthog",
  "dashboard-umami",
  "document-pdfcraft",
  "dropbox-files",
  "edit-pdfcraft",
  "emdash-tasks",
  "figcraft-resize-clip",
  "figcraft-sun-clip",
  "form-onlyoffice",
  "funnel-posthog",
  "funnel-umami",
  "google-calendar-conflict-check-by-google",
  "hermes-agent-routine",
  "hermes-agent-suppliers",
  "iterm2-command",
  "kettle-invokeai",
  "local-gridcraft",
  "mail-priority-inbox",
  "mail-thunderbird",
  "mail-unanswered-questions",
  "mailcraft-calendar-week",
  "mailcraft-import-pst",
  "mailcraft-inbox",
  "main-filmcraft",
  "mountain-weather-openpencil",
  "musescore-page-turns",
  "open-webui",
  "openclaw-chat",
  "openclaw-trip",
  "organize-pdfcraft",
  "page-affine",
  "page-scribus",
  "page-turns-musescore",
  "photocraft-cutout-box",
  "pivot-gridcraft",
  "share-nextcloud",
  "sheet-freecad",
  "sibelius-ultimate-main",
  "sources-umami",
  "squoosh-clip",
  "tame-sibilance-audacity",
  "tile-graph-materialcraft",
  "tile-render-materialcraft",
  "unanswered-questions-agent-native-mail",
  "vertical-filmcraft",
  "wiring-solidworks",
  "office-univer",
  "working-together-google-docs",
  "audition-spectral",
  "board-affine",
  "butterfly-pixelmator",
  "campground-selection-svgedit",
  "chat-jan",
  "curves-pixelmator-5",
  "dash-excel",
  "dash-genoffice",
  "dash-libreoffice",
  "design",
  "design-2",
  "designcraft-sun-clip",
  "designcraft-text-wrap-clip",
  "document-acrobat",
  "drawdb-clip",
  "edit-onlyoffice",
  "excalidraw-clip",
  "files-nextcloud",
  "flowchart-graphviz",
  "garden-town-midjourney",
  "genoffice-dashboard",
  "helio-main",
  "import-appflowy",
  "layers-pixelmator-5",
  "library",
  "lightcraft-grid-clip",
  "lightcraft-light-clip",
  "lightcraft-nightfall-clip",
  "lightcraft-temp-clip",
  "medieval-wall-material-maker",
  "memos-notes",
  "models-jan",
  "musescore-main",
  "owl-pixelmator-5",
  "photocraft-black-white-clip",
  "photocraft-blend-clip",
  "photocraft-brush",
  "photocraft-cutout",
  "photocraft-hue-clip",
  "photoshop-brush",
  "plan",
  "plan-dbgate",
  "riviera-photoshop",
  "rustyfiles-dual",
  "rustyfiles-gallery",
  "sheet",
  "super-productivity",
  "super-productivity-2",
  "syncthing-dec23-ignore",
  "syncthing-dec23-receive-only",
  "syncthing-dec23-recent",
  "syncthing-dec23-versions",
  "twin-vent",
  "type-pixelmator-5",
  "typing-drawdb",
  "zen",
]);

export function captionBasename(src: string) {
  return src
    .split("?")[0]
    .split("/")
    .at(-1)
    ?.replace(/\.(webp|png|jpe?g|mp4)$/, "");
}

export function InterfaceGallery({
  slides,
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
  const captionVisible = visibleCaptions.has(captionBasename(slide.src) ?? "");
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
            largeThumbs && !side && clip.width && clip.height
              ? ({
                  "--clip-aspect": `${clip.width / clip.height}`,
                } as CSSProperties)
              : undefined
          }
          className={
            "rounded-xl" +
            (largeThumbs && !side
              ? " mx-auto lg:max-w-[calc(max(340px,calc(100dvh-330px))*var(--clip-aspect))]"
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
        <a href={slide.src} className="block cursor-zoom-in">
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
              "w-full rounded-xl object-contain " +
              (width ? "h-auto" : "aspect-[8/5]") +
              (border ? " border border-[var(--b-border-subtle)]" : "") +
              (attribution?.lightBackground ? " bg-white" : "") +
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
                alt=""
                hero={false}
                referrerPolicy="no-referrer"
                className={
                  "max-w-full rounded-md object-contain " +
                  (side
                    ? "aspect-[8/5] w-full border border-[var(--b-border-default)]"
                    : largeThumbs
                      ? "aspect-[5/3] w-20 shrink-0"
                      : "aspect-[5/3] w-16")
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
            "mt-3 leading-relaxed text-[var(--b-text-secondary)] empty:hidden" +
            (name ? " text-sm" : "")
          }
        >
          {name && (
            <span className="mb-1 block font-medium text-[var(--b-text-primary)]">
              {name}
            </span>
          )}
          {slide.caption &&
            (captionVisible ? (
              <Highlights text={slide.caption} />
            ) : (
              <span className="sr-only">
                <Highlights text={slide.caption} />
              </span>
            ))}
          {slide.credit && (
            <span className="mt-1 block text-sm [&_a]:underline! [&_a]:underline-offset-4">
              <CreditLine {...slide.credit} />
            </span>
          )}
          {attribution &&
          (!slide.credit ||
            (attribution.href
              ? attribution.href !== slide.credit.href
              : attribution.maker !== slide.credit.text)) &&
          !(captionVisible && !attribution.href) ? (
            <span className="mt-1 block">
              <PictureCredit src={credited} />
            </span>
          ) : (
            slide.source &&
            !slide.credit && (
              <>
                {" "}
                <a
                  className="underline! underline-offset-4"
                  href={slide.source}
                >
                  {publisherScreenshot}
                </a>
              </>
            )
          )}
        </figcaption>
      )}
    </figure>
  );
  return side ? <div className="@container">{figure}</div> : figure;
}

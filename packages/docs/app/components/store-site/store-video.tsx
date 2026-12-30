import { useT } from "@agent-native/core/client/i18n";
import {
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  attachVideo,
  type StoreClip,
} from "../../../../mods/desktop/store/videoPlayback";
import { pictureCredit } from "./guides/picture-credits";
import { pictureCopies } from "./store-picture-copies";
import { ClipCredit } from "./store-picture-credit";
import { PictureLink } from "./store-picture-dialog";

/** Up to a full-width picture. Smaller places name their own size. */
export const pictureSizes = "(min-width: 1024px) 960px, 92vw";

// Several shelves can show the same clip at once. Share the in-flight request
// and release its object URL when the last placement leaves the page.
type SharedClip = { users: number; url: Promise<string> };
const clips = new Map<string, SharedClip>();

function sharedClip(src: string) {
  let entry = clips.get(src);
  if (!entry) {
    const url = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error("Store clip " + response.status);
      return URL.createObjectURL(await response.blob());
    });
    const next = { users: 0, url };
    entry = next;
    clips.set(src, next);
    // A later try downloads again instead of getting the same failure back.
    url.catch(() => forget(src, next));
  }
  entry.users++;
  return entry;
}

function forget(src: string, entry: SharedClip) {
  if (clips.get(src) === entry) clips.delete(src);
}

function release(src: string, entry: SharedClip) {
  if (--entry.users) return;
  forget(src, entry);
  void entry.url.then(URL.revokeObjectURL, () => {
    // A failed download has no object URL to release.
  });
}

export function StoreVideo({
  clip: { src, width, height },
  poster,
  alt: description,
  tile = false,
  hero = false,
  zoom = hero,
  fill = false,
  still = false,
  posterWidth = width,
  sizes = pictureSizes,
  decoding = "async",
}: {
  clip: StoreClip;
  poster: string;
  alt: string;
  tile?: boolean;
  hero?: boolean;
  zoom?: boolean;
  /** Fills a frame of another shape from its top edge, like the still it replaces. */
  fill?: boolean;
  /** Shows only the still, for a window behind another. Its picture stays
      loaded when the clip takes over. */
  still?: boolean;
  /** The still's own width, when it's larger than the clip. */
  posterWidth?: number | undefined;
  /** How wide the still is on the page. */
  sizes?: string | undefined;
  /** "sync" swaps in a sharper still without a blank frame. */
  decoding?: "async" | "sync";
}) {
  const t = useT();
  const alt = description && (promoAlt(poster, t) ?? description);
  const speedNote =
    pictureCredit(src)?.note === "store.modDetail.spedUp"
      ? t("store.modDetail.spedUp")
      : undefined;
  const video = useRef<HTMLVideoElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(true);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element || !button.current) return;
    let clip: SharedClip | undefined;
    const detach = attachVideo(
      element,
      () => {
        const last = clip;
        clip = sharedClip(src);
        if (last) release(src, last);
        return clip.url;
      },
      button.current,
      (next) => {
        setPaused(next);
        if (next) {
          setCovered(false);
        }
        // "playing" can fire before a frame is on screen. Hiding the still
        // then would flash the page behind it.
        else if ("requestVideoFrameCallback" in element)
          element.requestVideoFrameCallback(() => setCovered(!element.paused));
      },
      true,
    );
    return () => {
      detach?.();
      if (clip) release(src, clip);
      setPaused(true);
      setCovered(false);
    };
  }, [src, still]);
  const srcSet = pictureCopies(poster, posterWidth);
  // Result stills can be taller than the recording. Keep all of the result visible.
  const crop = fill ? "object-top" : "";
  // The player drops data-playing before React hears of the pause, so the
  // still depends on both and is back in the frame the video disappears.
  const image = (
    <img
      srcSet={srcSet}
      sizes={srcSet && sizes}
      src={poster}
      alt={alt}
      loading={hero ? "eager" : "lazy"}
      fetchPriority={hero && !still ? "high" : undefined}
      decoding={decoding}
      className={`absolute inset-0 size-full rounded-[inherit] ${fill ? "object-cover object-top" : "object-contain"} ${covered ? "group-has-data-playing/clip:opacity-0" : ""}`}
    />
  );
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <span
      style={fill ? undefined : { aspectRatio: width / height }}
      className={`group/clip block rounded-[inherit] ${fill ? "absolute inset-0" : "relative w-full"}`}
    >
      {zoom && !still ? (
        <PictureLink
          alt={alt}
          caption={
            <>
              {alt}
              <ClipCredit src={src} />
            </>
          }
          href={poster}
          className="absolute inset-0 cursor-zoom-in rounded-[inherit]"
        >
          {image}
        </PictureLink>
      ) : (
        image
      )}
      {!still && (
        <>
          {/* Browsers can round a video down to a whole pixel. It reaches past the
          frame, which clips it, so no edge or corner is left uncovered. */}
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            {/* React leaves muted out of server HTML; attachVideo sets it before playing. */}
            <video
              ref={video}
              aria-hidden="true"
              muted
              suppressHydrationWarning
              playsInline
              loop
              preload="none"
              disablePictureInPicture
              onEmptied={() => {
                setCovered(false);
              }}
              className={`absolute -inset-px size-[calc(100%+2px)] max-w-none object-cover opacity-0 data-playing:opacity-100 ${crop}`}
            />
          </span>
          <button
            ref={button}
            title={speedNote}
            aria-description={speedNote}
            hidden
            type="button"
            aria-label={t(
              paused ? "desktopHome.playFilm" : "desktopHome.pauseFilm",
            )}
            className={`pointer-events-auto absolute end-2 top-2 z-20 grid size-8 cursor-pointer place-items-center rounded-full bg-black/75 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${tile ? "opacity-0 [@media(hover:none)]:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 data-limited:opacity-100" : ""}`}
          >
            <Icon size={15} aria-hidden />
          </button>
        </>
      )}
    </span>
  );
}

function promoAlt(poster: string, t: ReturnType<typeof useT>) {
  switch (poster.split("?")[0]) {
    case "/store-preview/apps/photocraft-clip.webp":
      return t("store.photocraftPromoAlt");
    case "/store-preview/apps/figcraft-clip.webp":
      return t("store.figcraftPromoAlt");
    case "/store-preview/apps/t3-clip.webp":
      return t("store.t3PromoAlt");
    case "/store-preview/apps/hyperframes-clip.webp":
      return t("store.hyperframesPromoAlt");
    case "/store-preview/apps/code-server-clip.webp":
      return t("store.codeServerPromoAlt");
    case "/store-preview/apps/opencode-clip.webp":
      return t("store.opencodePromoAlt");
  }
}

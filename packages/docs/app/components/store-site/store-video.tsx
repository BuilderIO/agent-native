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

// Several shelves can show the same clip at once. Share the in-flight request
// and release its object URL when the last placement leaves the page.
const clips = new Map<string, { users: number; url: Promise<string> }>();

function sharedClip(src: string) {
  let entry = clips.get(src);
  if (!entry) {
    const url = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error("Store clip " + response.status);
      return URL.createObjectURL(await response.blob());
    });
    entry = { users: 0, url };
    clips.set(src, entry);
  }
  entry.users++;
  return entry;
}

export function StoreVideo({
  clip: { src, width, height },
  poster,
  alt,
  tile = false,
  hero = false,
  zoom = hero,
}: {
  clip: StoreClip;
  poster: string;
  alt: string;
  tile?: boolean;
  hero?: boolean;
  zoom?: boolean;
}) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(true);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element || !button.current) return;
    let clip: ReturnType<typeof sharedClip> | undefined;
    const detach = attachVideo(
      element,
      () => (clip ??= sharedClip(src)).url,
      button.current,
      (next) => {
        setPaused(next);
        if (next) setCovered(false);
        // "playing" can fire before a frame is on screen. Hiding the still
        // then would flash the page behind it.
        else if ("requestVideoFrameCallback" in element)
          element.requestVideoFrameCallback(() => setCovered(!element.paused));
      },
    );
    return () => {
      detach?.();
      if (clip && --clip.users === 0) {
        clips.delete(src);
        void clip.url.then(URL.revokeObjectURL, () => {
          // A failed download has no object URL to release.
        });
      }
    };
  }, [src]);
  // The player drops data-playing before React hears of the pause, so the
  // still depends on both and is back in the frame the video disappears.
  const image = (
    <img
      src={poster}
      alt={alt}
      loading={hero ? "eager" : "lazy"}
      decoding="async"
      className={`absolute inset-0 size-full rounded-[inherit] object-cover ${covered ? "group-has-data-playing/clip:opacity-0" : ""}`}
    />
  );
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <span
      style={{ aspectRatio: width / height }}
      className="group/clip relative block w-full rounded-[inherit]"
    >
      {zoom ? (
        <a
          href={poster}
          className="absolute inset-0 cursor-zoom-in rounded-[inherit]"
        >
          {image}
        </a>
      ) : (
        image
      )}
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
          onEmptied={() => setCovered(false)}
          className="absolute -inset-px size-[calc(100%+2px)] max-w-none object-cover opacity-0 data-playing:opacity-100"
        />
      </span>
      <button
        ref={button}
        hidden
        type="button"
        aria-label={t(
          paused ? "desktopHome.playFilm" : "desktopHome.pauseFilm",
        )}
        className={`pointer-events-auto absolute end-2 top-2 z-20 grid size-8 cursor-pointer place-items-center rounded-full bg-black/75 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${tile ? "opacity-0 [@media(hover:none)]:opacity-100 group-hover:opacity-100 focus-visible:opacity-100" : ""}`}
      >
        <Icon size={15} aria-hidden />
      </button>
    </span>
  );
}

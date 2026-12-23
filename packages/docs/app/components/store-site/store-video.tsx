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
  useEffect(() => {
    if (!video.current || !button.current) return;
    let clip: ReturnType<typeof sharedClip> | undefined;
    const detach = attachVideo(
      video.current,
      () => (clip ??= sharedClip(src)).url,
      button.current,
      setPaused,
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
  const image = (
    <img
      src={poster}
      alt={alt}
      loading={hero ? "eager" : "lazy"}
      decoding="async"
      className="absolute inset-0 size-full rounded-[inherit] object-cover"
    />
  );
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <span
      style={{ aspectRatio: width / height }}
      className="relative block w-full rounded-[inherit]"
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
        className="pointer-events-none absolute inset-0 size-full rounded-[inherit] bg-[var(--b-bg-raised)] object-contain opacity-0 data-playing:opacity-100"
      />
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

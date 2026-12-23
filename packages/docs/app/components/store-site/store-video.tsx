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

export function StoreVideo({
  clip: { src, width, height },
  poster,
  alt,
  tile = false,
}: {
  clip: StoreClip;
  poster: string;
  alt: string;
  tile?: boolean;
}) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    if (video.current && button.current)
      return attachVideo(video.current, src, button.current, setPaused);
  }, [src]);
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <span
      style={{ aspectRatio: width / height }}
      className="relative block w-full rounded-[inherit]"
    >
      <img
        src={poster}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full rounded-[inherit] object-cover"
      />
      <video
        ref={video}
        aria-hidden="true"
        muted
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

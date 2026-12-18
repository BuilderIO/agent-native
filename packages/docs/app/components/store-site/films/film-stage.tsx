import "@fontsource-variable/inter";
import { useEffect, useRef, useState } from "react";

import { FILMS } from "./catalog";
import { FilmPlayer } from "./player";
import type { Video } from "./product-videos/film";

export default function FilmStage({
  name,
  playing,
  loop = false,
  onReady,
  onEnded,
  onProgress,
}: {
  name: string;
  playing: boolean;
  loop?: boolean | undefined;
  onReady: () => void;
  onEnded?: (() => void) | undefined;
  onProgress?: ((progress: number) => void) | undefined;
}) {
  const [video, setVideo] = useState<Video | null>(null);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    if (!Object.hasOwn(FILMS, name)) return;
    const load = FILMS[name];
    let live = true;
    void Promise.all([
      load(),
      document.fonts.load('16px "Inter Variable"').catch(() => []),
    ]).then(([film]) => {
      if (live) setVideo(film);
    });
    return () => {
      live = false;
    };
  }, [name]);

  useEffect(() => {
    if (video) ready.current();
  }, [video]);

  if (!video) return null;
  return (
    <FilmPlayer
      video={video}
      playing={playing}
      loop={loop}
      onEnded={onEnded}
      onProgress={onProgress}
    />
  );
}

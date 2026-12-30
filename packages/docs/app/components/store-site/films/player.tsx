import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Film, totalFrames, type Video } from "./product-videos/film";
import { FilmClockProvider } from "./runtime";

const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;

export function FilmPlayer({
  video,
  playing,
  loop = false,
  onEnded,
  onProgress,
}: {
  video: Video;
  playing: boolean;
  loop?: boolean | undefined;
  onEnded?: (() => void) | undefined;
  onProgress?: ((progress: number) => void) | undefined;
}) {
  const frames = totalFrames(video.beats);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [frame, setFrame] = useState(0);
  const position = useRef(0);
  const ended = useRef(onEnded);
  const progress = useRef(onProgress);
  ended.current = onEnded;
  progress.current = onProgress;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const dt = Math.min(now - last, 100);
      last = now;
      let next = position.current + (dt / 1000) * FPS;
      if (next >= frames) {
        if (loop) {
          next %= frames;
        } else {
          position.current = frames - 0.001;
          setFrame(position.current);
          progress.current?.(1);
          ended.current?.();
          return;
        }
      }
      position.current = next;
      setFrame(next);
      progress.current?.(next / frames);
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, loop, frames]);

  return (
    <div
      ref={box}
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: `${WIDTH} / ${HEIGHT}`,
        overflow: "hidden",
      }}
    >
      {scale > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: WIDTH,
            height: HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
          }}
        >
          <FilmClockProvider
            value={{
              frame,
              fps: FPS,
              width: WIDTH,
              height: HEIGHT,
              durationInFrames: frames,
            }}
          >
            <Film video={video} />
          </FilmClockProvider>
        </div>
      ) : null}
    </div>
  );
}

import { useT } from "@agent-native/core/client/i18n";
import {
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

const scenes = {
  riviera: "demo",
  photocraft: "photoEdit",
  prompt: "focus",
} as const;
export function StoreDemo({
  scene = "riviera",
}: {
  scene?: keyof typeof scenes;
}) {
  const t = useT();
  const ref = useRef<HTMLVideoElement>(null);
  const pausedByUser = useRef(false);
  const [playing, setPlaying] = useState(false);
  const description = t(`store.${scenes[scene]}`);
  const photo = scene === "photocraft";
  const app = photo ? "PhotoCraft" : "FigCraft";
  const [portrait, setPortrait] = useState(false);
  const src = "/store-preview/" + scene + (photo && portrait ? "-phone" : "");

  useEffect(() => {
    if (!photo) return;
    const phone = window.matchMedia("(max-width: 639px)");
    const update = () => setPortrait(phone.matches);
    update();
    phone.addEventListener("change", update);
    return () => phone.removeEventListener("change", update);
  }, [photo]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    function sync() {
      if (!video) return;
      if (!visible || reduced.matches || pausedByUser.current) video.pause();
      else void video.play().catch(() => setPlaying(false));
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        visible =
          !!entry && entry.isIntersecting && entry.intersectionRatio >= 0.2;
        sync();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();

      reduced.removeEventListener("change", sync);
    };
  }, [src]);

  return (
    <figure className="relative m-0 w-full min-w-0 overflow-hidden rounded-xl border border-solid border-[var(--b-border-default)] shadow-[0_18px_44px_-20px_rgba(28,30,36,0.26)]">
      <video
        ref={ref}
        className={
          photo
            ? "block h-auto w-full aspect-[9/16] sm:aspect-[8/5] object-contain bg-[#252525]"
            : "block h-auto w-full"
        }
        aria-label={description}
        muted
        loop
        playsInline
        poster={src + (photo ? ".webp" : ".png")}
        src={src + ".mp4"}
        width={photo ? (portrait ? 720 : 1440) : 1280}
        height={photo ? (portrait ? 1280 : 900) : 720}
        preload={scene === "riviera" ? "metadata" : "none"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEmptied={() => setPlaying(false)}
      />
      {!photo && (
        <figcaption className="absolute bottom-3 right-3 max-w-[75%] rounded-md bg-black/75 px-2.5 py-1.5 text-xs text-white">
          {t("store.concept")}
        </figcaption>
      )}
      <button
        type="button"
        aria-label={
          playing ? t("store.pause", { app }) : t("store.play", { app })
        }
        className="absolute bottom-3 left-3 grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-black/75 text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => {
          const video = ref.current;
          if (!video) return;
          pausedByUser.current = !video.paused;
          if (video.paused) void video.play().catch(() => setPlaying(false));
          else video.pause();
        }}
      >
        {playing ? (
          <IconPlayerPauseFilled size={16} />
        ) : (
          <IconPlayerPlayFilled size={16} />
        )}
      </button>
    </figure>
  );
}

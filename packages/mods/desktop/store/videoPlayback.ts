export interface StoreClip {
  src: string;
  width: number;
  height: number;
}

type Connection = EventTarget & { saveData?: boolean };

export function attachVideo(
  video: HTMLVideoElement,
  src: string | (() => Promise<string>),
  control: HTMLButtonElement,
  update: (paused: boolean) => void,
) {
  if (!("IntersectionObserver" in window) || !("matchMedia" in window)) return;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const data = window.matchMedia("(prefers-reduced-data: reduce)");
  const connection = (navigator as Navigator & { connection?: Connection })
    .connection;
  let near = false;
  let visible = false;
  let stopped = false;
  let failed = false;
  let disposed = false;
  let loadingSource = false;

  function clear() {
    control.hidden = true;
    video.removeAttribute("data-playing");
    if (video.hasAttribute("src")) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }
  function sync() {
    if (disposed || failed) return;
    if (motion.matches || data.matches || connection?.saveData) {
      stopped = true;
      clear();
      return;
    }
    if (near && !document.hidden && !video.hasAttribute("src")) {
      video.muted = true;
      video.preload = "auto";
      if (typeof src === "string") {
        video.src = src;
        control.hidden = false;
      } else if (!loadingSource) {
        loadingSource = true;
        void src().then((url) => {
          loadingSource = false;
          if (
            disposed ||
            failed ||
            motion.matches ||
            data.matches ||
            connection?.saveData
          )
            return;
          video.src = url;
          control.hidden = false;
          sync();
        }, error);
      }
    }
    if (!visible || document.hidden || stopped || !video.hasAttribute("src")) {
      video.pause();
      return;
    }
    if (video.paused) {
      void video.play().catch(() => {
        if (!disposed && video.paused) update(true);
      });
    }
  }
  const loading = new IntersectionObserver(
    ([entry]) => {
      near = !!entry?.isIntersecting;
      sync();
    },
    { rootMargin: "180px" },
  );
  const playing = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry && entry.intersectionRatio > 0;
      sync();
    },
    { threshold: [0, 0.001] },
  );
  const toggle = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    stopped = !video.paused;
    sync();
  };
  const show = () => {
    if (video.paused || !video.hasAttribute("src")) return;
    video.setAttribute("data-playing", "");
    update(false);
  };
  const pause = () => update(true);
  const error = () => {
    failed = true;
    clear();
  };
  const changes = [motion, data, connection];
  for (const source of changes) source?.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  control.addEventListener("click", toggle);
  video.addEventListener("playing", show);
  video.addEventListener("pause", pause);
  video.addEventListener("error", error);
  loading.observe(video);
  playing.observe(video);
  sync();
  return () => {
    disposed = true;
    loading.disconnect();
    playing.disconnect();
    for (const source of changes) source?.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
    control.removeEventListener("click", toggle);
    video.removeEventListener("playing", show);
    video.removeEventListener("pause", pause);
    video.removeEventListener("error", error);
    clear();
  };
}

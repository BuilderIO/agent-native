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
  let retry: number | undefined;
  let retried = false;
  // With reduced motion or data saving on, nothing loads until someone presses
  // play, so the control stays on show.
  let limited = false;
  let chosen = false;

  function clear() {
    control.hidden = failed || !limited;
    video.removeAttribute("data-playing");
    if (video.hasAttribute("src")) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }
  function sync() {
    if (disposed || failed || retry !== undefined) return;
    if (limited && !chosen) {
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
          if (disposed || failed || (limited && !chosen)) return;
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
    if (!stopped) chosen = true;
    sync();
  };
  const show = () => {
    if (video.paused || !video.hasAttribute("src")) return;
    video.setAttribute("data-playing", "");
    update(false);
  };
  const pause = () => update(true);
  const error = () => {
    if (disposed || failed || retry !== undefined) return;
    loadingSource = false;
    failed = retried;
    clear();
    if (failed) return;
    retried = true;
    retry = window.setTimeout(() => {
      retry = undefined;
      sync();
    }, 1000);
  };
  const limit = () => {
    const next = motion.matches || data.matches || !!connection?.saveData;
    // A connection reports every change of network, not only data saving.
    if (next !== limited) {
      limited = next;
      chosen = false;
      control.toggleAttribute("data-limited", limited);
    }
    sync();
  };
  const changes = [motion, data, connection];
  for (const source of changes) source?.addEventListener("change", limit);
  document.addEventListener("visibilitychange", sync);
  control.addEventListener("click", toggle);
  video.addEventListener("playing", show);
  video.addEventListener("pause", pause);
  video.addEventListener("error", error);
  limit();
  loading.observe(video);
  playing.observe(video);
  return () => {
    disposed = true;
    window.clearTimeout(retry);
    loading.disconnect();
    playing.disconnect();
    for (const source of changes) source?.removeEventListener("change", limit);
    document.removeEventListener("visibilitychange", sync);
    control.removeEventListener("click", toggle);
    video.removeEventListener("playing", show);
    video.removeEventListener("pause", pause);
    video.removeEventListener("error", error);
    clear();
  };
}

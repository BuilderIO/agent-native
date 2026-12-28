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
  /** The browser wants a tap first. The clip's address is in `video.src`. */
  refused?: () => void,
  join?: (
    video: HTMLVideoElement,
    select: (active: boolean) => void,
  ) => { claim(): void; leave(): void },
) {
  if (!("IntersectionObserver" in window) || !("matchMedia" in window)) return;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const data = window.matchMedia("(prefers-reduced-data: reduce)");
  const connection = (navigator as Navigator & { connection?: Connection })
    .connection;
  let near = false;
  let visible = false;
  let selected = !join;
  let stopped = false;
  let failed = false;
  let disposed = false;
  let loadingSource = false;
  let retry: number | undefined;
  let settle: number | undefined;
  let retried = false;
  // With reduced motion or data saving on, nothing loads until someone presses
  // play, so the control stays on show.
  let limited = false;
  let chosen = false;
  // An iPhone or iPad in Low Power Mode plays nothing until someone touches the
  // page. The first tap or key press anywhere then starts the clips in view.
  const gestures = ["touchend", "click", "keydown"];
  const resume = ({ target }: Event) => {
    if (!(target instanceof Node && control.contains(target))) sync();
  };
  function ready() {
    for (const type of gestures) document.removeEventListener(type, resume);
  }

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
    if (
      !selected ||
      !visible ||
      document.hidden ||
      stopped ||
      !video.hasAttribute("src")
    ) {
      video.pause();
      return;
    }
    if (video.paused) {
      void video.play().catch((reason: unknown) => {
        if (disposed || !video.paused) return;
        update(true);
        // Scrolling a clip away before it starts rejects too, as an AbortError.
        if (!(reason instanceof DOMException)) return;
        if (reason.name !== "NotAllowedError") return;
        // A guide with a shared player keeps its poster until explicit play.
        if (join && !refused) {
          stopped = true;
          control.toggleAttribute("data-limited", true);
          return;
        }
        refused?.();
        for (const type of gestures) document.addEventListener(type, resume);
      });
    }
  }
  const loading = new IntersectionObserver(
    (entries) => {
      window.clearTimeout(settle);
      near = false;
      if (!entries.at(-1)?.isIntersecting) return;
      // A quick scroll past a clip shouldn't download it.
      settle = window.setTimeout(() => {
        near = true;
        sync();
      }, 200);
    },
    { rootMargin: "180px" },
  );
  const playing = new IntersectionObserver(
    (entries) => {
      visible = (entries.at(-1)?.intersectionRatio ?? 0) > 0;
      sync();
    },
    { threshold: [0, 0.001] },
  );
  const group = join?.(video, (active) => {
    selected = active;
    sync();
  });
  const toggle = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    stopped = !video.paused;
    // Pressing play skips the wait for a clip that just came into view.
    if (!stopped) {
      group?.claim();
      chosen = near = true;
    }
    sync();
  };
  const show = () => {
    if (video.paused || !video.hasAttribute("src")) return;
    ready();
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
    group?.leave();
    ready();
    window.clearTimeout(retry);
    window.clearTimeout(settle);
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

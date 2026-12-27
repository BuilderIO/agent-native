import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowUpRight,
  IconChevronLeft,
  IconChevronRight,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react";
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Link } from "react-router";

import { seededDraw, useStoreSeed } from "../../store-seed";
import { CarouselIconButton } from "../website-redesign/ds/carousel-icon-button";
import {
  selectHomeFilmOpeners,
  useHomeFilmSelection,
} from "./home-film-selection";
import { apps, canPromote, type App } from "./store-content";
import { AppIcon } from "./store-tiles";

const POSTERS = "/videos/home/";
const WIDTH = 1920;
const HEIGHT = 1080;
const XFADE_MS = 280;

const FilmStage = lazy(() => import("./films/film-stage"));

type Layer = { i: number; ready: boolean };

type PlayerKind = "change" | "mod";

const PLAYER_APP_IDS: Record<PlayerKind, readonly string[]> = {
  change: [
    "zen",
    "photocraft",
    "comfyui",
    "t3",
    "excalidraw",
    "figcraft",
    "readest",
    "stackedit",
    "zed",
    "ghostty",
    "openpencil",
    "squoosh",
  ],
  mod: [
    "photocraft",
    "zen",
    "comfyui",
    "t3",
    "excalidraw",
    "figcraft",
    "readest",
    "stackedit",
    "zed",
    "ghostty",
    "openpencil",
    "squoosh",
  ],
};

function resolvePlayerApps(ids: readonly string[]): App[] {
  return ids.filter(canPromote).map((id) => {
    const app = apps.find((entry) => entry.id === id);
    if (!app)
      throw new Error(`Homepage player app ${id} is missing from the Store`);
    return app;
  });
}

const PLAYER_APPS: Record<PlayerKind, App[]> = {
  change: resolvePlayerApps(PLAYER_APP_IDS.change),
  mod: resolvePlayerApps(PLAYER_APP_IDS.mod),
};

function useOpener(kind: PlayerKind) {
  const seed = useStoreSeed();
  return selectHomeFilmOpeners(
    PLAYER_APPS,
    seededDraw(seed, "change film"),
    seededDraw(seed, "mod film"),
  )[kind];
}

export function playerAppsFor(kind: PlayerKind): readonly App[] {
  return PLAYER_APPS[kind];
}

function appAt(kind: PlayerKind, index: number) {
  const list = PLAYER_APPS[kind];
  const app = list.at(index % list.length);
  if (!app) throw new Error(`No homepage player app at ${index}`);
  return app;
}

const shortName = (app: App) => app.name.replace(/^Agent-Native /, "");

const clip = (kind: PlayerKind, index: number) =>
  kind + "-" + appAt(kind, index).id;

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduce;
}

function useInView(ref: RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.at(0)?.isIntersecting ?? false),
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

function tabOffset(row: HTMLElement, tab: Element) {
  const box = row.getBoundingClientRect();
  const rect = tab.getBoundingClientRect();
  if (rect.right > box.right + 1) return rect.right - box.right;
  if (rect.left < box.left - 1) return rect.left - box.left;
  return 0;
}

function useScroller(
  ref: RefObject<HTMLElement | null>,
  index: number,
  reduce: boolean,
) {
  const [edges, setEdges] = useState({ start: false, end: false });
  const browsing = useRef(false);
  const placed = useRef(false);
  const reveal = useCallback(
    (tab: Element) => {
      const el = ref.current;
      if (!el) return;
      browsing.current = false;
      const left = tabOffset(el, tab);
      // The opening film's tab is put in view without sliding the strip.
      const instant = reduce || !placed.current;
      placed.current = true;
      if (left) el.scrollBy({ left, behavior: instant ? "instant" : "smooth" });
    },
    [ref, reduce],
  );

  const follow = useCallback(() => {
    const el = ref.current;
    if (!el || browsing.current) return;
    const tab =
      el.querySelector(":focus-visible") ??
      el.querySelector("[aria-selected=true]");
    if (tab) reveal(tab);
  }, [ref, reveal]);

  useEffect(follow, [index, follow]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const offset = Math.abs(el.scrollLeft);
      const start = offset > 1;
      const end = offset + el.clientWidth < el.scrollWidth - 1;
      setEdges((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };
    const onScroll = () => {
      // When someone scrolls away from the playing demo, let them browse through autoplay.
      const tab = el.querySelector("[aria-selected=true]");
      browsing.current = !!tab && tabOffset(el, tab) !== 0;
      update();
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => {
      update();
      follow();
    });
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [ref, follow]);
  const page = (step: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({
      left: step * rtl * el.clientWidth,
      behavior: reduce ? "instant" : "smooth",
    });
  };
  return { edges, page, reveal };
}

function FilmToggle({
  paused,
  onToggle,
}: {
  paused: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <button
      type="button"
      className="home-film-toggle"
      aria-label={t(paused ? "desktopHome.playFilm" : "desktopHome.pauseFilm")}
      aria-pressed={paused}
      onClick={onToggle}
    >
      <Icon size={14} aria-hidden />
    </button>
  );
}

function Film({
  name,
  load,
  playing,
  loop,
  eager,
  entering,
  hidden,
  label,
  onReady,
  onEnded,
  onProgress,
}: {
  name: string;
  load: boolean;
  playing: boolean;
  loop?: boolean | undefined;
  eager?: boolean | undefined;
  entering?: boolean | undefined;
  hidden?: boolean | undefined;
  label?: string | undefined;
  onReady: () => void;
  onEnded?: (() => void) | undefined;
  onProgress?: ((progress: number) => void) | undefined;
}) {
  const [ready, setReady] = useState(false);
  const notify = useRef(onReady);
  notify.current = onReady;
  const markReady = useCallback(() => {
    setReady(true);
    notify.current();
  }, []);
  return (
    <div
      className="home-film"
      data-entering={entering || undefined}
      aria-hidden={hidden || undefined}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <img
        className="home-video"
        src={POSTERS + name + ".jpg"}
        alt=""
        width={WIDTH}
        height={HEIGHT}
        fetchPriority={eager ? "high" : undefined}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
      />
      {load ? (
        <div
          className="home-film-stage"
          data-ready={ready || undefined}
          aria-hidden="true"
        >
          <Suspense fallback={null}>
            <FilmStage
              name={name}
              playing={playing}
              loop={loop}
              onReady={markReady}
              onEnded={onEnded}
              onProgress={onProgress}
            />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
}

function usePaused(reduce: boolean) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduce) setPaused(true);
  }, [reduce]);
  return [paused, setPaused] as const;
}

function useIdle(enabled: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const start = () => setIdle(true);
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(start, { timeout: 2000 });
      return () => cancelIdleCallback(id);
    }
    const timer = setTimeout(start, 1200);
    return () => clearTimeout(timer);
  }, [enabled]);
  return idle;
}

const noop = () => {};

export function LiveFilm({
  name,
  label,
  eager = false,
}: {
  name: string;
  label: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const reduce = useReducedMotion();
  const [paused, setPaused] = usePaused(reduce);
  const idle = useIdle(eager);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);

  return (
    <div ref={ref} className="home-film-frame" role="group" aria-label={label}>
      <Film
        name={name}
        load={eager ? idle : seen}
        playing={inView && !paused}
        loop
        eager={eager}
        onReady={noop}
      />
      <FilmToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
    </div>
  );
}

export function FeatureRow({
  copy,
  controls,
  bar,
  media,
}: {
  copy: ReactNode;
  controls?: ReactNode;
  bar?: ReactNode;
  media: ReactNode;
}) {
  return (
    <div className="home-feature">
      <div className="home-feature-head">
        <div className="home-feature-copy">{copy}</div>
        {controls ? (
          <div className="home-feature-controls">{controls}</div>
        ) : null}
      </div>
      {bar}
      <div className="home-feature-media">{media}</div>
    </div>
  );
}

export function AppPlayer({
  kind,
  label,
  intro,
  more,
}: {
  kind: PlayerKind;
  label: (app: App) => string;
  intro: ReactNode;
  more: { href: string; label: string };
}) {
  const t = useT();
  const id = useId();
  const playerApps = PLAYER_APPS[kind];
  const [layers, setLayers] = useState<Layer[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const inView = useInView(stage);
  const reduce = useReducedMotion();
  const { index, select, started } = useHomeFilmSelection(
    useOpener(kind),
    inView,
  );
  const scroller = useScroller(row, index, reduce);
  const [paused, setPaused] = usePaused(reduce);
  const app = appAt(kind, index);
  const top = layers.at(-1) ?? { i: index, ready: true };

  useEffect(() => {
    if (!started) return;
    setLayers((prev) => {
      if (prev.at(-1)?.i === index) return prev;
      const back = prev.filter((layer) => layer.ready).at(-1);
      if (!back) return [{ i: index, ready: true }];
      if (back.i === index) return [back];
      return [back, { i: index, ready: false }];
    });
  }, [started, index]);

  useEffect(() => {
    if (!top.ready || layers.length < 2) return;
    const timer = setTimeout(
      () => setLayers((prev) => prev.slice(-1)),
      reduce ? 0 : XFADE_MS,
    );
    return () => clearTimeout(timer);
  }, [top, layers.length, reduce]);

  const markReady = useCallback(
    (i: number) =>
      setLayers((prev) =>
        prev.some((layer) => layer.i === i && !layer.ready)
          ? prev.map((layer) =>
              layer.i === i ? { ...layer, ready: true } : layer,
            )
          : prev,
      ),
    [],
  );

  const setProgress = useCallback((p: number) => {
    list.current
      ?.querySelector<HTMLElement>("[aria-selected=true] .home-pick-bar")
      ?.style.setProperty("--p", String(p));
  }, []);

  const choose = (next: number) => {
    if (next !== index) setProgress(0);
    select(next);
  };

  const advance = () => {
    setProgress(0);
    select((current) =>
      current === index ? (index + 1) % playerApps.length : current,
    );
  };

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const count = playerApps.length;
    const right =
      getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const next = {
      ArrowRight: (i + right + count) % count,
      ArrowLeft: (i - right + count) % count,
      Home: 0,
      End: count - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    choose(next);
    // Home or End can target the already focused tab after a swipe.
    if (next === i) scroller.reveal(e.currentTarget);
    list.current
      ?.querySelectorAll<HTMLButtonElement>("[role=tab]")
      [next]?.focus({ preventScroll: true });
  }

  return (
    <FeatureRow
      copy={intro}
      controls={
        <>
          <CarouselIconButton
            aria-label={t("homepage.showcase.scrollLeft")}
            disabled={!scroller.edges.start}
            onClick={() => scroller.page(-1)}
          >
            <IconChevronLeft
              size={18}
              stroke={1.5}
              className="rtl:-scale-x-100"
              aria-hidden
            />
          </CarouselIconButton>
          <CarouselIconButton
            aria-label={t("homepage.showcase.scrollRight")}
            disabled={!scroller.edges.end}
            onClick={() => scroller.page(1)}
          >
            <IconChevronRight
              size={18}
              stroke={1.5}
              className="rtl:-scale-x-100"
              aria-hidden
            />
          </CarouselIconButton>
        </>
      }
      bar={
        <div
          ref={row}
          className="home-picks-row"
          data-at-start={!scroller.edges.start}
          data-at-end={!scroller.edges.end}
        >
          <div
            ref={list}
            className="home-picks"
            role="tablist"
            aria-label={t("desktopHome.appsTitle")}
          >
            {playerApps.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                id={`${id}-tab-${i}`}
                aria-controls={`${id}-panel`}
                aria-selected={i === index}
                tabIndex={i === index ? 0 : -1}
                onFocus={(e) => scroller.reveal(e.currentTarget)}
                onClick={(e) => {
                  scroller.reveal(e.currentTarget);
                  choose(i);
                  setPaused(false);
                }}
                onKeyDown={(e) => onKeyDown(e, i)}
                className="home-pick"
              >
                <AppIcon app={entry} size={28} />
                <span className="home-pick-name">{shortName(entry)}</span>
                <span className="home-pick-bar" aria-hidden="true" />
              </button>
            ))}
          </div>
          <Link
            to={more.href}
            data-an-prefetch="viewport"
            className="home-pick home-pick-more"
          >
            <IconArrowUpRight size={22} stroke={1.5} aria-hidden />
            <span className="home-pick-name">{more.label}</span>
          </Link>
        </div>
      }
      media={
        <div
          ref={stage}
          className="home-player-stage"
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-tab-${index}`}
        >
          {(layers.length ? layers : [top]).map((layer) => {
            const isTop = layer === top && layer.i === index;
            return (
              <Film
                key={layer.i}
                name={clip(kind, layer.i)}
                load={started}
                playing={isTop && inView && !paused}
                entering={!layer.ready}
                hidden={!isTop}
                label={isTop ? label(app) : undefined}
                onReady={() => markReady(layer.i)}
                onEnded={isTop ? advance : undefined}
                onProgress={isTop ? setProgress : undefined}
              />
            );
          })}
          <FilmToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
        </div>
      }
    />
  );
}

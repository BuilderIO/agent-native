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

import { CarouselIconButton } from "../website-redesign/ds/carousel-icon-button";
import { apps, type App } from "./store-content";
import { AppIcon } from "./store-tiles";

const POSTERS = "/videos/home/";
const WIDTH = 1920;
const HEIGHT = 1080;
const XFADE_MS = 280;

const FilmStage = lazy(() => import("./films/film-stage"));

type Layer = { i: number; ready: boolean };

const PLAYER_APPS = [
  "t3",
  "excalidraw",
  "figcraft",
  "readest",
  "calendar",
  "super-productivity",
  "mail",
  "stackedit",
].map((id) => {
  const app = apps.find((entry) => entry.id === id);
  if (!app)
    throw new Error(`Homepage player app ${id} is missing from the Store`);
  return app;
});

function appAt(index: number) {
  const app = PLAYER_APPS.at(index % PLAYER_APPS.length);
  if (!app) throw new Error(`No homepage player app at ${index}`);
  return app;
}

const shortName = (app: App) => app.name.replace(/^Agent-Native /, "");

const clip = (kind: "change" | "mod", index: number) =>
  kind + "-" + appAt(index).id;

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

function useScroller(ref: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const offset = Math.abs(el.scrollLeft);
      setEdges({
        start: offset > 1,
        end: offset + el.clientWidth < el.scrollWidth - 1,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [ref]);
  const page = (step: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({ left: step * rtl * el.clientWidth, behavior: "smooth" });
  };
  return { edges, page };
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
  kind: "change" | "mod";
  label: (app: App) => string;
  intro: ReactNode;
  more: { href: string; label: string };
}) {
  const t = useT();
  const id = useId();
  const [index, setIndex] = useState(0);
  const [layers, setLayers] = useState<Layer[]>([{ i: 0, ready: true }]);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const scroller = useScroller(row);
  const inView = useInView(stage);
  const reduce = useReducedMotion();
  const [paused, setPaused] = usePaused(reduce);
  const [seen, setSeen] = useState(false);
  const app = appAt(index);
  const top = layers.at(-1);

  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);

  useEffect(() => {
    const el = row.current;
    const tab = list.current?.querySelectorAll("[role=tab]")[index];
    if (!el || !tab || el.scrollWidth <= el.clientWidth) return;
    const box = el.getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    const left =
      rect.right > box.right + 1
        ? rect.right - box.right
        : rect.left < box.left - 1
          ? rect.left - box.left
          : 0;
    if (left) el.scrollBy({ left, behavior: reduce ? "auto" : "smooth" });
  }, [index, reduce]);

  useEffect(() => {
    setLayers((prev) => {
      if (prev.at(-1)?.i === index) return prev;
      const back = prev.filter((layer) => layer.ready).slice(-1);
      return [...back, { i: index, ready: false }];
    });
  }, [index]);

  useEffect(() => {
    if (!top?.ready || layers.length < 2) return;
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
    setProgress(0);
    setIndex((next + PLAYER_APPS.length) % PLAYER_APPS.length);
  };

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + PLAYER_APPS.length) % PLAYER_APPS.length;
    choose(next);
    list.current
      ?.querySelectorAll<HTMLButtonElement>("[role=tab]")
      [next]?.focus();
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
        <div ref={row} className="home-picks-row">
          <div
            ref={list}
            className="home-picks"
            role="tablist"
            aria-label={t("desktopHome.appsTitle")}
          >
            {PLAYER_APPS.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                id={`${id}-tab-${i}`}
                aria-controls={`${id}-panel`}
                aria-selected={i === index}
                tabIndex={i === index ? 0 : -1}
                onClick={() => {
                  if (i !== index) choose(i);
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
          {layers.map((layer) => {
            const isTop = layer === top;
            return (
              <Film
                key={layer.i}
                name={clip(kind, layer.i)}
                load={seen || layer.i !== 0}
                playing={isTop && inView && !paused}
                entering={!layer.ready}
                hidden={!isTop}
                label={isTop ? label(app) : undefined}
                onReady={() => markReady(layer.i)}
                onEnded={isTop ? () => choose(layer.i + 1) : undefined}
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

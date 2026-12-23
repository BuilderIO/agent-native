import { useEffect, useId, useRef } from "react";

const NIB: Master = [
  "M42 41 C42 35 38 31 31 31 C19 31 6 45 6 62 C6 71 10 76 16 76 C26 76 36 58 44 31",
  "M44 31 C44 34 43 37 43 39 C41 50 38 64 41 71 C44 81 53 73 62 54",
  "M45 6 C42 25 35 58 40 71 C44 82 53 72 62 54",
  "M8 32 C8 51 3 82 4 99 M7 64 C10 43 20 29 32 29 C41 29 44 39 44 50 C44 65 34 78 22 78 C16 78 12 74 9 69",
  "M18 12 C14 35 8 61 14 71 C19 82 30 73 43 46 M0 35 L34 30",
];
const ROUND: Master = [
  "M45 53 C45 39 38 29 26 29 C14 29 6 39 6 53 C6 66 13 76 26 76 C38 76 45 66 45 53",
  "M45 30 C45 33 45 37 45 40 C45 51 45 61 45 71 C45 74 45 76 45 76",
  "M45 8 C45 28 45 56 45 71 C45 74 45 76 45 76",
  "M6 30 C6 53 6 80 6 96 M6 53 C6 39 13 29 25 29 C37 29 45 39 45 53 C45 66 37 76 25 76 C13 76 6 66 6 53",
  "M14 14 C14 30 14 49 14 63 C14 76 21 77 28 75 M1 31 L28 31",
];
const GRID: Master = [
  "M45 53 C45 31 44 30 26 30 C8 30 7 31 7 53 C7 74 8 75 26 75 C44 75 45 74 45 53",
  "M8 39 C8 32 12 30 24 30 C42 30 44 32 44 44 C44 54 44 69 44 75",
  "M45 8 C45 32 45 60 45 68 C45 73 45 75 45 75",
  "M7 30 C7 53 7 80 7 96 M7 53 C7 31 8 30 26 30 C44 30 45 31 45 53 C45 74 44 75 26 75 C8 75 7 74 7 53",
  "M14 12 C14 38 14 56 14 63 C14 75 14 75 27 75 M2 30 L27 30",
  "M44 52 C36 52 25 52 20 52 C9 52 6 54 6 63 C6 73 9 75 22 75 C36 75 44 73 44 63",
];
type Master = readonly [string, string, string, string, string, string?];
const shape = ([bowl, a, d, p, t, lower = bowl]: Master) => [
  lower + a,
  bowl + d,
  lower + a,
  p,
  t,
];
const NUMBERS = /-?[\d.]+/g;
const MODEL = shape(ROUND);
const coords = (master: Master) =>
  shape(master).map((path) => (path.match(NUMBERS) ?? []).map(Number));
const PEN = coords(NIB);
const PLAIN = coords(ROUND);
const BLOCK = coords(GRID);
const LETTER_X = [0, 55, 110, 165, 216];

type Lettering = {
  points: number[][];
  slant: number;
  weight: number;
  outline: number;
};

const EXCALIDRAW: Lettering = {
  points: PEN,
  slant: 0.26,
  weight: 7.3,
  outline: 0,
};
const STYLES: readonly Lettering[] = [
  EXCALIDRAW,
  { points: PLAIN, slant: 0.18, weight: 6.5, outline: 0 },
  { points: BLOCK, slant: 0, weight: 7, outline: 0 },
  { points: BLOCK, slant: 0.18, weight: 10, outline: 1 },
  { points: PEN, slant: 0, weight: 9.5, outline: 0 },
  { points: PLAIN, slant: 0, weight: 9.5, outline: 0 },
  { points: PLAIN, slant: 0.23, weight: 10, outline: 1 },
  { points: BLOCK, slant: 0, weight: 9, outline: 0 },
];
const FIRST_MORPH = 740;
const MORPH = 640;
const DWELL = 1900;
const PEN_STROKE = 900;
const DIMMED = 0.18;

const styleAt = (index: number) => STYLES[index % STYLES.length] ?? EXCALIDRAW;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const outQuart = (t: number) => 1 - (1 - t * t) ** 4;
const sineInOut = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

function Letters({ id }: { id: string }) {
  return (
    <>
      <g id={id}>
        {MODEL.map((d, j) => (
          <path key={j} transform={`translate(${LETTER_X[j] ?? 0} 0)`} d={d} />
        ))}
      </g>
      <use
        href={`#${id}`}
        stroke="var(--b-bg-page)"
        strokeWidth={4}
        opacity={0}
      />
    </>
  );
}

function layerOf(svg: SVGSVGElement | null) {
  const g = svg?.querySelector("g");
  const use = svg?.querySelector("use");
  if (!svg || !g || !use) return null;
  return { svg, g, use, paths: Array.from(g.querySelectorAll("path")) };
}

type Layer = NonNullable<ReturnType<typeof layerOf>>;

export function AdaptWord({ word }: { word: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const baseRef = useRef<SVGSVGElement>(null);
  const penRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const baseLayer = layerOf(baseRef.current);
    const penLayer = layerOf(penRef.current);
    if (!baseLayer || !penLayer) return;
    const base: Layer = baseLayer;
    const pen: Layer = penLayer;
    const layers = [base, pen];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let state: Lettering = { points: PLAIN, slant: 0, weight: 8, outline: 0 };
    let index = 0;
    let visible = false;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let first = true;

    function draw(from: Lettering, to: Lettering, t: number) {
      const mix = (a: number, b: number) => a + (b - a) * t;
      const slant = mix(from.slant, to.slant);
      const weight = mix(from.weight, to.weight);
      const outline = mix(from.outline, to.outline);
      const points =
        from.points === to.points
          ? to.points
          : to.points.map((values, j) =>
              values.map((v, k) => mix(from.points[j]?.[k] ?? v, v)),
            );
      const d = MODEL.map((model, j) => {
        let n = 0;
        return model.replace(NUMBERS, () => (points[j]?.[n++] ?? 0).toFixed(2));
      });
      for (const layer of layers) {
        layer.paths.forEach((path, j) => path.setAttribute("d", d.at(j) ?? ""));
        layer.g.setAttribute(
          "transform",
          `matrix(1 0 ${-slant} 1 ${slant * 61} 0)`,
        );
        layer.svg.setAttribute("stroke-width", String(weight));
        layer.use.setAttribute("opacity", String(outline));
      }
      state = t === 1 ? to : { points, slant, weight, outline };
    }

    function write(t: number) {
      const { paths } = pen;
      const lengths = paths.map((p) => p.getTotalLength());
      const total = lengths.reduce((a, b) => a + b, 0);
      const lift = (total / lengths.length) * 0.14;
      const at = sineInOut(t) * (total + lift * (lengths.length - 1));
      let from = 0;
      paths.forEach((path, i) => {
        const length = lengths[i] ?? 0;
        const drawn = Math.max(0, Math.min(length, at - from));
        path.style.strokeDasharray = `${drawn} ${length + 1}`;
        path.style.visibility = drawn < 0.5 ? "hidden" : "";
        from += length + lift;
      });
    }

    function settle() {
      base.svg.style.transition = "none";
      base.svg.style.opacity = "";
      getComputedStyle(base.svg).opacity;
      pen.svg.style.visibility = "hidden";
      for (const path of pen.paths) {
        path.style.strokeDasharray = "";
        path.style.visibility = "";
      }
      requestAnimationFrame(() => (base.svg.style.transition = ""));
    }

    function stop() {
      clearTimeout(timer);
      timer = undefined;
      cancelAnimationFrame(frame);
    }

    const canPlay = () => visible && !document.hidden && !motion.matches;

    const turn = () => {
      stop();
      const target = styleAt(index);
      if (!canPlay()) {
        draw(state, target, 1);
        settle();
        return;
      }
      const from = state;
      const morph = first ? FIRST_MORPH : MORPH;
      const writes = !first;
      first = false;
      if (writes) {
        base.svg.style.opacity = String(DIMMED);
        pen.svg.style.visibility = "";
      }
      const begin = performance.now();
      const tick = (now: number) => {
        const elapsed = now - begin;
        draw(from, target, outQuart(clamp(elapsed / morph)));
        if (writes) write(clamp(elapsed / PEN_STROKE));
        if (elapsed < Math.max(morph, writes ? PEN_STROKE : 0)) {
          frame = requestAnimationFrame(tick);
          return;
        }
        settle();
        timer = setTimeout(() => {
          index = (index + 1) % STYLES.length;
          turn();
        }, DWELL);
      };
      frame = requestAnimationFrame(tick);
    };

    function sync() {
      stop();
      settle();
      if (canPlay()) turn();
      else draw(state, styleAt(index), 1);
    }

    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(0);
      if (!entry || visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(base.svg);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, []);

  return (
    <span className="home-adapt-word">
      {word}
      <svg
        ref={baseRef}
        viewBox="0 0 258 106"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={8}
      >
        <Letters id={`${id}-base`} />
      </svg>
      <svg
        ref={penRef}
        viewBox="0 0 258 106"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={8}
        style={{ visibility: "hidden" }}
      >
        <Letters id={`${id}-pen`} />
      </svg>
    </span>
  );
}

import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowNarrowRight,
  IconBook2,
  IconCircle,
  IconEraser,
  IconHandStop,
  IconHelpCircle,
  IconLetterA,
  IconLockOpen,
  IconMenu2,
  IconMinus,
  IconPencil,
  IconPhoto,
  IconPlus,
  IconPointerFilled,
  IconSquare,
  IconSquareRotated,
  IconCategory2,
  IconWand,
  IconRoute,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { at } from "../../kit/data";
import { EASE_IN_OUT } from "../../kit/Scene";
import { continueRender, delayRender } from "../../runtime";
import fontUrl from "./Excalifont-Regular.woff2";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Excalidraw, rebuilt from store-preview/apps/excalidraw.webp (toolbar, Library, zoom + undo, help,
// Excalifont, rough double strokes, solid fills). Prompt: add a Tidy button. The agent adds it to
// the toolbar; the person clicks it and the hand-placed board snaps into an aligned flowchart.

const HAND = '"Excalifont", "Comic Sans MS", cursive';
let fontP: Promise<void> | null = null;
function useHand() {
  const [h] = useState(() => delayRender("Excalifont"));
  useEffect(() => {
    if (!fontP)
      fontP = new FontFace("Excalifont", `url(${fontUrl}) format("woff2")`)
        .load()
        .then((f) => void document.fonts.add(f));
    fontP.then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
}

// seeded jitter, stable per element so strokes don't boil while shapes morph
function rng(seed: number) {
  let x = seed * 9301 + 49297;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280 - 0.5;
  };
}
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

type Shape = {
  kind: "rect" | "diamond" | "ellipse";
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
};
type El = {
  id: string;
  label: string;
  fill: string;
  stroke: string;
  messy: Shape;
  tidy: Shape;
  seed: number;
};

const ELS: El[] = [
  {
    id: "sketch",
    label: "Sketch",
    fill: "#a5d8ff",
    stroke: "#1971c2",
    seed: 3,
    messy: { kind: "rect", x: 30, y: 212, w: 76, h: 54, rot: -5 },
    tidy: { kind: "rect", x: 34, y: 230, w: 86, h: 46, rot: 0 },
  },
  {
    id: "proto",
    label: "Prototype",
    fill: "#d0bfff",
    stroke: "#6741d9",
    seed: 7,
    messy: { kind: "rect", x: 152, y: 250, w: 100, h: 40, rot: 4 },
    tidy: { kind: "rect", x: 156, y: 230, w: 96, h: 46, rot: 0 },
  },
  {
    id: "ready",
    label: "Ready?",
    fill: "#ffec99",
    stroke: "#f08c00",
    seed: 11,
    messy: { kind: "diamond", x: 282, y: 186, w: 104, h: 92, rot: -7 },
    tidy: { kind: "diamond", x: 286, y: 205, w: 92, h: 92, rot: 0 },
  },
  {
    id: "ship",
    label: "Ship!",
    fill: "#b2f2bb",
    stroke: "#2f9e44",
    seed: 17,
    messy: { kind: "ellipse", x: 432, y: 238, w: 78, h: 48, rot: 6 },
    tidy: { kind: "ellipse", x: 420, y: 230, w: 86, h: 46, rot: 0 },
  },
  {
    id: "fb",
    label: "Get feedback",
    fill: "#ffc9c9",
    stroke: "#e03131",
    seed: 23,
    messy: { kind: "rect", x: 300, y: 352, w: 110, h: 48, rot: -4 },
    tidy: { kind: "rect", x: 280, y: 345, w: 104, h: 46, rot: 0 },
  },
];

function shapeAt(e: El, p: number): Shape {
  const a = e.messy,
    b = e.tidy;
  return {
    kind: a.kind,
    x: lerp(a.x, b.x, p),
    y: lerp(a.y, b.y, p),
    w: lerp(a.w, b.w, p),
    h: lerp(a.h, b.h, p),
    rot: lerp(a.rot, b.rot, p),
  };
}

/** rough outline as two jittered passes through points on the outline */
function outline(sh: Shape, seed: number, pass: number) {
  const R = rng(seed * 13 + pass * 101);
  const j = 1.1;
  const pts: [number, number][] = [];
  const { x, y, w, h } = sh;
  if (sh.kind === "ellipse") {
    const cx = x + w / 2,
      cy = y + h / 2;
    const n = 26;
    const start = R() * 0.6;
    for (let i = 0; i <= n + 1; i++) {
      const a = start + (i / n) * Math.PI * 2;
      pts.push([
        cx + (w / 2) * Math.cos(a) + R() * j,
        cy + (h / 2) * Math.sin(a) + R() * j,
      ]);
    }
  } else if (sh.kind === "diamond") {
    const c: [number, number][] = [
      [x + w / 2, y],
      [x + w, y + h / 2],
      [x + w / 2, y + h],
      [x, y + h / 2],
    ];
    for (let i = 0; i <= 4; i++) {
      const [ax, ay] = at(c, i % 4),
        [bx, by] = at(c, (i + 1) % 4);
      for (let k = 0; k < 4; k++)
        pts.push([
          lerp(ax, bx, k / 4 + 0.04) + R() * j,
          lerp(ay, by, k / 4 + 0.04) + R() * j,
        ]);
    }
  } else {
    const rr = 6;
    const c: [number, number][] = [
      [x + rr, y],
      [x + w - rr, y],
      [x + w, y + rr],
      [x + w, y + h - rr],
      [x + w - rr, y + h],
      [x + rr, y + h],
      [x, y + h - rr],
      [x, y + rr],
    ];
    for (let i = 0; i <= 8; i++) {
      const [ax, ay] = at(c, i % 8);
      pts.push([ax + R() * j, ay + R() * j]);
      if (i % 2 === 0) {
        const [bx, by] = at(c, (i + 1) % 8);
        pts.push([
          lerp(ax, bx, 0.5) + R() * j,
          lerp(ay, by, 0.5) + R() * j * 1.4,
        ]);
      }
    }
  }
  // Catmull-Rom → smooth path
  const first = at(pts, 0);
  let d = `M${first[0].toFixed(2)} ${first[1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = at(pts, Math.max(0, i - 1)),
      p1 = at(pts, i),
      p2 = at(pts, i + 1),
      p3 = at(pts, Math.min(pts.length - 1, i + 2));
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

function fillPath(sh: Shape) {
  const { x, y, w, h } = sh;
  if (sh.kind === "ellipse")
    return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} />;
  if (sh.kind === "diamond")
    return (
      <path
        d={`M${x + w / 2} ${y} L${x + w} ${y + h / 2} L${x + w / 2} ${y + h} L${x} ${y + h / 2} Z`}
        strokeLinejoin="round"
        strokeWidth={6}
      />
    );
  return <rect x={x} y={y} width={w} height={h} rx={6} />;
}

function ShapeEl({ e, p, fp = 1 }: { e: El; p: number; fp?: number }) {
  const sh = shapeAt(e, p);
  const cx = sh.x + sh.w / 2,
    cy = sh.y + sh.h / 2;
  return (
    <g transform={`rotate(${sh.rot} ${cx} ${cy})`}>
      <g fill={e.fill} stroke={e.fill} opacity={fp}>
        {fillPath(sh)}
      </g>
      <path
        d={outline(sh, e.seed, 0)}
        fill="none"
        stroke={e.stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <path
        d={outline(sh, e.seed, 1)}
        fill="none"
        stroke={e.stroke}
        strokeWidth={1.1}
        strokeLinecap="round"
        opacity={0.85}
      />
      <text
        x={cx}
        y={cy + 4.5}
        textAnchor="middle"
        fontFamily={HAND}
        fontSize={e.id === "fb" ? 12.5 : 13.5}
        fill={e.stroke}
      >
        {e.label}
      </text>
    </g>
  );
}

// arrow between anchor points; `bend` (messy) bows the line, 0 when tidy
function Arrow({
  a,
  b,
  bend,
  seed,
  via,
}: {
  a: [number, number];
  b: [number, number];
  bend: number;
  seed: number;
  via?: [number, number];
}) {
  const R = rng(seed);
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L,
    ny = dx / L;
  const c: [number, number] = via ?? [mx + nx * bend, my + ny * bend];
  const d1 = `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`;
  const d2 = `M${a[0] + R()} ${a[1] + R()} Q${c[0] + R() * 2} ${c[1] + R() * 2} ${b[0] + R()} ${b[1] + R()}`;
  // head direction from control point to tip
  const hx = b[0] - c[0],
    hy = b[1] - c[1];
  const hl = Math.hypot(hx, hy) || 1;
  const ux = hx / hl,
    uy = hy / hl;
  const s = 8;
  const h1 = [b[0] - ux * s - uy * s * 0.55, b[1] - uy * s + ux * s * 0.55];
  const h2 = [b[0] - ux * s + uy * s * 0.55, b[1] - uy * s - ux * s * 0.55];
  return (
    <g
      fill="none"
      stroke="#495057"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d1} strokeWidth={1.5} />
      <path d={d2} strokeWidth={1} opacity={0.7} />
      <path
        d={`M${h1[0]} ${h1[1]} L${b[0]} ${b[1]} L${h2[0]} ${h2[1]}`}
        strokeWidth={1.5}
      />
    </g>
  );
}

// Motion paths mod: a dashed curve from Sketch over to Ship!, and a dot that travels it on a loop.
export type Motion = { draw: number; at: number; chip: number; hl: number };
const MP = [
  [77, 221],
  [150, 112],
  [390, 112],
  [463, 221],
] as const;
const bez = (u: number): [number, number] => {
  const k = 1 - u;
  const [c0, c1, c2, c3] = [k * k * k, 3 * k * k * u, 3 * k * u * u, u * u * u];
  const [m0, m1, m2, m3] = MP;
  return [
    c0 * m0[0] + c1 * m1[0] + c2 * m2[0] + c3 * m3[0],
    c0 * m0[1] + c1 * m1[1] + c2 * m2[1] + c3 * m3[1],
  ];
};
const MP_D = `M${MP[0][0]} ${MP[0][1]} C${MP[1][0]} ${MP[1][1]} ${MP[2][0]} ${MP[2][1]} ${MP[3][0]} ${MP[3][1]}`;

function MotionPath({ m }: { m: Motion }) {
  const ease = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const loop = m.at < 0 ? 0 : (m.at % 2.4) / 2.0; // 2.0s travel, 0.4s rest at the end
  const u = ease(Math.min(1, loop));
  const show = m.at >= 0;
  return (
    <g>
      <path
        d={MP_D}
        fill="none"
        stroke="#7048e8"
        strokeWidth={1.3}
        strokeDasharray="4 4"
        strokeLinecap="round"
        pathLength={100}
        strokeDashoffset={0}
        style={{ opacity: 0.85 }}
        clipPath="url(#mpclip)"
      />
      <clipPath id="mpclip">
        <rect x={0} y={0} width={77 + (463 - 77 + 20) * m.draw} height={550} />
      </clipPath>
      <circle
        cx={MP[3][0]}
        cy={MP[3][1]}
        r={2.2}
        fill="#7048e8"
        opacity={m.draw}
      />
      {show &&
        [0.09, 0.06, 0.03, 0].map((d, i) => {
          const [x, y] = bez(Math.max(0, u - d));
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={i === 3 ? 6 : 2.5 + i * 0.8}
              fill="#7048e8"
              opacity={i === 3 ? 1 : 0.12 + i * 0.1}
              stroke={i === 3 ? "#fff" : undefined}
              strokeWidth={1.4}
            />
          );
        })}
    </g>
  );
}

function Board({
  tidy,
  fills,
  motion,
}: {
  tidy: number[];
  fills?: number[] | undefined;
  motion?: Motion | undefined;
}) {
  const shapes = new Map(ELS.map((e, i) => [e.id, shapeAt(e, at(tidy, i))]));
  const shape = (k: string): Shape => {
    const found = shapes.get(k);
    if (!found) throw new RangeError(`Excalidraw film has no shape "${k}"`);
    return found;
  };
  const right = (k: string): [number, number] => {
    const s = shape(k);
    return [s.x + s.w + 6, s.y + s.h / 2];
  };
  const left = (k: string): [number, number] => {
    const s = shape(k);
    return [s.x - 6, s.y + s.h / 2];
  };
  const bottom = (k: string): [number, number] => {
    const s = shape(k);
    return [s.x + s.w / 2, s.y + s.h + 6];
  };
  const top = (k: string): [number, number] => {
    const s = shape(k);
    return [s.x + s.w / 2, s.y - 6];
  };
  const m = 1 - Math.min(...tidy); // messiness for arrow bows
  const avg = tidy.reduce((a, b) => a + b, 0) / tidy.length;
  const bow = (v: number) => v * (1 - avg);
  const fbL = left("fb");
  const pB = bottom("proto");
  return (
    <svg
      width={576}
      height={550}
      viewBox="0 0 576 550"
      style={{ position: "absolute", left: 0, top: 0, filter: DARK_CANVAS }}
    >
      <text x={40} y={126} fontFamily={HAND} fontSize={30} fill="#1e1e1e">
        How we ship
      </text>
      <path
        d="M40 140 Q120 136 200 134"
        stroke="#f08c00"
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
      <Arrow a={right("sketch")} b={left("proto")} bend={bow(9)} seed={31} />
      <Arrow a={right("proto")} b={left("ready")} bend={bow(-11)} seed={37} />
      <Arrow a={right("ready")} b={left("ship")} bend={bow(8)} seed={41} />
      <Arrow a={bottom("ready")} b={top("fb")} bend={bow(10)} seed={43} />
      <Arrow
        a={fbL}
        b={pB}
        bend={0}
        seed={47}
        via={[pB[0] - 6 + m * 10, fbL[1] + 4]}
      />
      <text
        x={(right("ready")[0] + left("ship")[0]) / 2}
        y={Math.min(right("ready")[1], left("ship")[1]) - 9}
        textAnchor="middle"
        fontFamily={HAND}
        fontSize={11}
        fill="#2f9e44"
      >
        yes
      </text>
      <text
        x={bottom("ready")[0] + 10}
        y={(bottom("ready")[1] + top("fb")[1]) / 2 + 4}
        fontFamily={HAND}
        fontSize={11}
        fill="#e03131"
      >
        no
      </text>
      {ELS.map((e, i) => (
        <ShapeEl key={e.id} e={e} p={at(tidy, i)} fp={fills?.[i] ?? 1} />
      ))}
      {motion && motion.draw > 0 && <MotionPath m={motion} />}
    </svg>
  );
}

// Excalidraw's own dark mode: the canvas is inverted, the UI uses its dark theme.
const DARK_CANVAS = "invert(93%) hue-rotate(180deg)";

const TOOLS = [
  IconLockOpen,
  null,
  IconHandStop,
  IconPointerFilled,
  IconSquare,
  IconSquareRotated,
  IconCircle,
  IconArrowNarrowRight,
  IconMinus,
  IconPencil,
  IconLetterA,
  IconPhoto,
  IconEraser,
  null,
  IconCategory2,
];

function Toolbar({
  tidyBtn,
  hl,
  press = 1,
}: {
  tidyBtn: number;
  hl: number;
  press?: number;
}) {
  const extra = 40 * tidyBtn;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: 8,
        transform: "translateX(-50%)",
        height: 25,
        display: "flex",
        alignItems: "center",
        gap: 1,
        padding: "0 4px",
        borderRadius: 7,
        background: "#232329",
        boxShadow: "0 0 0 0.5px #2e2d39, 0 1px 4px rgba(0,0,0,.4)",
      }}
    >
      {TOOLS.map((I, i) =>
        I ? (
          <div
            key={i}
            style={{
              position: "relative",
              width: 17,
              height: 17,
              borderRadius: 4,
              display: "grid",
              placeItems: "center",
              background: i === 3 ? "#403e6a" : undefined,
            }}
          >
            <I
              size={8.5}
              stroke={1.6}
              color={i === 3 ? "#e0dfff" : "#ced4da"}
            />
            {i > 2 && i < 13 && (
              <span
                style={{
                  position: "absolute",
                  right: 1,
                  bottom: 0,
                  fontSize: 3.6,
                  color: "#7a7a85",
                }}
              >
                {(i - 2) % 10}
              </span>
            )}
          </div>
        ) : (
          <div
            key={i}
            style={{
              width: 0.5,
              height: 13,
              background: "#3a3944",
              margin: "0 3px",
            }}
          />
        ),
      )}
      <div
        style={{
          width: extra,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          flex: "none",
        }}
      >
        <div
          style={{
            width: 0.5,
            height: 13,
            background: "#3a3944",
            margin: "0 3px",
            flex: "none",
          }}
        />
        <div
          style={{
            height: 17,
            display: "flex",
            alignItems: "center",
            gap: 2.5,
            padding: "0 5px",
            borderRadius: 4,
            fontSize: 6.8,
            fontWeight: 500,
            color: "#ced4da",
            whiteSpace: "nowrap",
            opacity: tidyBtn,
            transform: `scale(${(0.9 + 0.1 * tidyBtn) * press})`,
            ...ring(hl),
          }}
        >
          <IconWand size={8.5} stroke={1.6} /> Tidy
        </div>
      </div>
    </div>
  );
}

const chip = {
  position: "absolute" as const,
  height: 18,
  borderRadius: 5,
  background: "#232329",
  display: "flex",
  alignItems: "center",
  color: "#ced4da",
};

export function Excalidraw({
  tidyBtn,
  hl,
  tidy,
  press,
  fills,
  motion,
}: {
  tidyBtn: number;
  hl: number;
  tidy: number[];
  press: number;
  fills?: number[] | undefined;
  motion?: Motion | undefined;
}) {
  useHand();
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#121212",
        color: "#ced4da",
      }}
    >
      <Board tidy={tidy} fills={fills} motion={motion} />
      {motion && motion.chip > 0 && (
        <div
          style={{
            ...chip,
            left: 236,
            top: 92,
            height: 16,
            gap: 4,
            padding: "0 6px",
            fontSize: 6.4,
            color: "#d0bfff",
            background: "#2d2640",
            opacity: motion.chip,
            transform: `translateY(${(1 - motion.chip) * 3}px) scale(${0.94 + 0.06 * motion.chip})`,
            ...ring(motion.hl),
          }}
        >
          <IconRoute size={7.5} stroke={1.7} /> Motion path · 2s loop
        </div>
      )}
      <div
        style={{
          ...chip,
          left: 8,
          top: 10,
          width: 18,
          justifyContent: "center",
        }}
      >
        <IconMenu2 size={8.5} stroke={1.6} />
      </div>
      <Toolbar tidyBtn={tidyBtn} hl={hl} press={press} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 39,
          textAlign: "center",
          fontSize: 5.2,
          color: "#6b6b75",
        }}
      >
        To move canvas, hold mouse wheel or spacebar while dragging, or use the
        hand tool
      </div>
      <div
        style={{
          ...chip,
          right: 8,
          top: 10,
          gap: 3,
          padding: "0 6px",
          fontSize: 6.6,
        }}
      >
        <IconBook2 size={8} stroke={1.6} /> Library
      </div>
      <div
        style={{
          ...chip,
          left: 8,
          bottom: 9,
          gap: 9,
          padding: "0 6px",
          fontSize: 6.4,
        }}
      >
        <IconMinus size={7.5} stroke={1.6} /> 87%{" "}
        <IconPlus size={7.5} stroke={1.6} />
      </div>
      <div style={{ ...chip, left: 76, bottom: 9, gap: 7, padding: "0 6px" }}>
        <IconArrowBackUp size={7.5} stroke={1.6} />{" "}
        <IconArrowForwardUp size={7.5} stroke={1.6} />
      </div>
      <div
        style={{
          ...chip,
          right: 8,
          bottom: 9,
          width: 18,
          justifyContent: "center",
        }}
      >
        <IconHelpCircle size={8.5} stroke={1.6} />
      </div>
    </div>
  );
}

// Tidy button centre in window units: app left 424 + toolbar centre 288 + half of grown width.
const TIDY: [number, number] = [424 + 288 + 128, 30 + 20.5];

const SPEC: ClipSpec = {
  slug: "change-excalidraw",
  version: "v3",
  app: { id: "excalidraw.svg", name: "Excalidraw" },
  prompt: "Add a Tidy button that straightens my sketch into a clean diagram",
  reply:
    "Added a Tidy button to the toolbar. It lines up your shapes, evens their sizes and straightens the arrows.",
  recent: [
    { id: "excalidraw.svg", name: "Excalidraw", time: "now" },
    { id: "mail", name: "Agent-Native Mail", time: "2h" },
    { id: "t3", name: "T3 Code", time: "5h" },
    { id: "calendar", name: "Agent-Native Calendar", time: "1d" },
    { id: "figcraft", name: "FigCraft", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.1,
  extra: 1.9,
  pointer: (T) => {
    const click = T.reply + 1.15;
    return {
      path: [
        [T.reply + 0.2, 640, 330],
        [click - 0.05, TIDY[0] + 2, TIDY[1] + 2],
      ],
      show: [T.reply + 0.25, click + 1.2],
      clicks: [click],
    };
  },
  App: ({ T, r }) => {
    const click = T.reply + 1.15;
    const tidy = ELS.map((_, i) =>
      r(click + 0.12 + 0.05 * i, 650, EASE_IN_OUT),
    );
    const btn = r(T.change, 280);
    const hl = r(T.change + 0.1, 200) * (1 - r(T.change + 1.7, 260));
    const pr = 1 - 0.06 * Math.max(0, r(click - 0.12, 100) - r(click, 160));
    return <Excalidraw tidyBtn={btn} hl={hl} tidy={tidy} press={pr} />;
  },
};

export const CHANGE_EXCALIDRAW_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_EXCALIDRAW_PADDED = clip({ ...SPEC, version: "v4" }, true);

import type { ReactNode } from "react";

import { Logo } from "../ds/logo";
import { entry } from "../kit/data";
import { ms, rise } from "../kit/Scene";
import { DISPLAY, FONT } from "../kit/theme";

// Building blocks that already follow docs/taste.md, so a new video gets the rules by default.
// Use these instead of hand-rolling text slides and end cards.

export const STAGE = { dark: "#0a0a0a", light: "#f4f3ef" } as const;
export type Stage = keyof typeof STAGE;
const INK = { dark: "#faf9f5", light: "#0a0a0a" } as const;

// Headline copy never ends in a period or comma (§2.2); in-app copy keeps its punctuation.
export const headline = (s: string) => s.replace(/[.,;:]+$/u, "");

/**
 * A full text-only slide (§2.2, §2.5). Each line appears whole (never letter by letter), with a short
 * 8px rise on EASE_OUT, and stays. The beat itself is joined by hard cuts, so no fade out here.
 * A second line (the answer to a question, say) comes in `secondAt` frames later.
 */
export function TextSlide({
  f,
  lines,
  stage = "dark",
  size = 96,
  secondAt = ms(500),
}: {
  f: number;
  lines: string[];
  stage?: Stage;
  size?: number;
  secondAt?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: STAGE[stage],
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: size * 0.2,
        }}
      >
        {lines.map((l, i) => {
          const t = rise(f, i * secondAt, ms(400));
          return (
            <div
              key={i}
              style={{
                ...DISPLAY,
                color: INK[stage],
                fontSize: size,
                opacity: t,
                transform: `translateY(${(1 - t) * 8}px)`,
              }}
            >
              {headline(l)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The end card (§2.10): always the Agent-Native logo, never a sub-product logo. Optionally the product
 * name with its beta badge right next to it, and the URL plus "Free and open source" at the bottom.
 * Logo and text come in together.
 */
export function EndCard({
  f,
  product,
  beta = false,
  url,
  stage = "dark",
}: {
  f: number;
  product?: string;
  beta?: boolean;
  url?: string;
  stage?: Stage;
}) {
  const t = rise(f, 0, ms(400));
  const ink = INK[stage];
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: STAGE[stage],
        color: ink,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 36,
          opacity: t,
          transform: `scale(${0.96 + 0.04 * t})`,
        }}
      >
        <Logo width={product ? 380 : 480} height={product ? 44 : 56} />
        {product && (
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ ...DISPLAY, color: ink, fontSize: 72 }}>
              {product}
            </span>
            {beta && <Badge stage={stage}>Beta</Badge>}
          </div>
        )}
      </div>
      {url && (
        <div
          style={{
            position: "absolute",
            bottom: 90,
            textAlign: "center",
            fontFamily: FONT.sans,
            fontSize: 30,
            color: ink,
            opacity: 0.7 * t,
          }}
        >
          {url} · Free and open source
        </div>
      )}
    </div>
  );
}

function Badge({ children, stage }: { children: ReactNode; stage: Stage }) {
  return (
    <span
      style={{
        fontFamily: FONT.sans,
        fontSize: 26,
        fontWeight: 500,
        padding: "6px 14px",
        borderRadius: 999,
        border: `1.5px solid ${INK[stage]}55`,
        color: INK[stage],
      }}
    >
      {children}
    </span>
  );
}

// ---- Backdrop: a bright gradient "wallpaper" behind the app window ----
// Drawn inside the camera layer, so it zooms and pans with the window instead of leaving black edges.
// One palette per app (so clips differ); `mirror` flips it for the second clip of the same app.
type Blob = [string, number, number, number]; // color, x, y (1920×1080 stage px), radius
const PAL: Partial<Record<string, { base: [string, string]; blobs: Blob[] }>> =
  {
    hero: {
      base: ["#ff9a6b", "#7b4be0"],
      blobs: [
        ["#ffd3a8", 200, 120, 820],
        ["#ff6f61", 1750, 200, 760],
        ["#9b7bff", 1600, 1000, 900],
        ["#ffb26b", 150, 1000, 700],
      ],
    },
    agent: {
      base: ["#4f7cff", "#b06bff"],
      blobs: [
        ["#7de2ff", 180, 140, 800],
        ["#ff9ad5", 1780, 180, 760],
        ["#6a5cff", 1650, 1000, 900],
        ["#ffb38a", 160, 980, 700],
      ],
    },
    excalidraw: {
      base: ["#6d5dfc", "#c26dfb"],
      blobs: [
        ["#b4a8ff", 200, 150, 800],
        ["#ff9bd2", 1750, 160, 760],
        ["#7f6bff", 1600, 1000, 900],
        ["#f6c1ff", 180, 1000, 700],
      ],
    },
    readest: {
      base: ["#f59e0b", "#e8577a"],
      blobs: [
        ["#ffe08a", 200, 150, 800],
        ["#ff9a76", 1750, 160, 760],
        ["#d9467a", 1600, 1000, 900],
        ["#ffd0a0", 180, 1000, 700],
      ],
    },
    calendar: {
      base: ["#2f7cf6", "#22b8d9"],
      blobs: [
        ["#9ad8ff", 200, 150, 800],
        ["#7aa2ff", 1750, 160, 760],
        ["#36e0c8", 1600, 1000, 900],
        ["#c3d6ff", 180, 1000, 700],
      ],
    },
    t3: {
      base: ["#10a37f", "#3b82f6"],
      blobs: [
        ["#8ef0c6", 200, 150, 800],
        ["#6ee7f9", 1750, 160, 760],
        ["#2563eb", 1600, 1000, 900],
        ["#c7f9a8", 180, 1000, 700],
      ],
    },
    figcraft: {
      base: ["#ec4899", "#f97316"],
      blobs: [
        ["#ffb3d9", 200, 150, 800],
        ["#ffc56b", 1750, 160, 760],
        ["#c026d3", 1600, 1000, 900],
        ["#ff8fa3", 180, 1000, 700],
      ],
    },
    superprod: {
      base: ["#4f46e5", "#0ea5e9"],
      blobs: [
        ["#a5b4fc", 200, 150, 800],
        ["#7dd3fc", 1750, 160, 760],
        ["#8b5cf6", 1600, 1000, 900],
        ["#bae6fd", 180, 1000, 700],
      ],
    },
    mail: {
      base: ["#f2665e", "#f59e7a"],
      blobs: [
        ["#ffc2a8", 200, 150, 800],
        ["#ff7a8a", 1750, 160, 760],
        ["#c2417a", 1600, 1000, 900],
        ["#ffe1b0", 180, 1000, 700],
      ],
    },
    stackedit: {
      base: ["#0d9488", "#6366f1"],
      blobs: [
        ["#99f6e4", 200, 150, 800],
        ["#a5b4fc", 1750, 160, 760],
        ["#14b8a6", 1600, 1000, 900],
        ["#c7d2fe", 180, 1000, 700],
      ],
    },
    zen: {
      base: ["#e87054", "#4c54c8"],
      blobs: [
        ["#ffb68e", 200, 140, 820],
        ["#ff7b6b", 1740, 170, 760],
        ["#6a76ee", 1600, 1000, 900],
        ["#ffd2a6", 180, 990, 720],
      ],
    },
    photocraft: {
      base: ["#1d68b8", "#0e9aa7"],
      blobs: [
        ["#7cc6fe", 200, 140, 820],
        ["#f2c97d", 1750, 170, 740],
        ["#1e40af", 1600, 1000, 900],
        ["#5ce1e6", 180, 1000, 720],
      ],
    },
    comfyui: {
      base: ["#6d28d9", "#0891b2"],
      blobs: [
        ["#c084fc", 200, 140, 800],
        ["#38bdf8", 1750, 170, 760],
        ["#a21caf", 1600, 1000, 900],
        ["#818cf8", 180, 1000, 720],
      ],
    },
    zed: {
      base: ["#1d4ed8", "#0f766e"],
      blobs: [
        ["#60a5fa", 200, 140, 820],
        ["#5eead4", 1750, 170, 760],
        ["#2563eb", 1600, 1000, 900],
        ["#93c5fd", 180, 1000, 720],
      ],
    },
    ghostty: {
      base: ["#1e3a8a", "#6d28d9"],
      blobs: [
        ["#38bdf8", 200, 140, 800],
        ["#a78bfa", 1750, 170, 760],
        ["#312e81", 1600, 1000, 900],
        ["#67e8f9", 180, 1000, 720],
      ],
    },
    openpencil: {
      base: ["#2563eb", "#7c3aed"],
      blobs: [
        ["#93c5fd", 200, 140, 820],
        ["#c4b5fd", 1750, 170, 760],
        ["#4f46e5", 1600, 1000, 900],
        ["#6ee7b7", 180, 1000, 720],
      ],
    },
    squoosh: {
      base: ["#ec4899", "#2563eb"],
      blobs: [
        ["#fbcfe8", 200, 140, 820],
        ["#93c5fd", 1750, 170, 760],
        ["#db2777", 1600, 1000, 900],
        ["#fde68a", 180, 1000, 720],
      ],
    },
  };
export function paletteFor(id: string) {
  const k = [
    "excal",
    "read",
    "cal",
    "t3",
    "fig",
    "super",
    "mail",
    "stack",
    "zen",
    "photo",
    "comfy",
    "zed",
    "ghostty",
    "openpencil",
    "squoosh",
  ].find((p) => id.includes(p));
  return (
    (
      {
        excal: "excalidraw",
        read: "readest",
        cal: "calendar",
        t3: "t3",
        fig: "figcraft",
        super: "superprod",
        mail: "mail",
        stack: "stackedit",
        zen: "zen",
        photo: "photocraft",
        comfy: "comfyui",
        zed: "zed",
        ghostty: "ghostty",
        openpencil: "openpencil",
        squoosh: "squoosh",
      } as Record<string, string>
    )[k ?? ""] ?? "hero"
  );
}
export const backdropBase = (k: string) => PAL[k]?.base[1] ?? "#0a0a0a";
export function Backdrop({
  t,
  k,
  mirror = false,
}: {
  t: number;
  k: string;
  mirror?: boolean;
}) {
  const p = PAL[k] ?? entry(PAL, "hero");
  const PAD_X = 960,
    PAD_Y = 540; // oversized so camera moves never reach an edge
  const layers = p.blobs.map(([c, x, y, r], i) => {
    const dx = Math.sin(t / 110 + i * 1.7) * 36,
      dy = Math.cos(t / 130 + i * 2.3) * 28; // slow frame-driven drift
    const X = (mirror ? 1920 - x : x) + dx + PAD_X,
      Y = y + dy + PAD_Y;
    return `radial-gradient(${r}px ${r * 0.82}px at ${X}px ${Y}px, ${c} 0%, ${c}00 72%)`;
  });
  const bg = [
    ...layers,
    `linear-gradient(${mirror ? 225 : 135}deg, ${p.base[0]} 0%, ${p.base[1]} 100%)`,
  ].join(", ");
  return (
    <div
      style={{
        position: "absolute",
        left: -PAD_X,
        top: -PAD_Y,
        width: 1920 + 2 * PAD_X,
        height: 1080 + 2 * PAD_Y,
        background: bg,
      }}
    />
  );
}

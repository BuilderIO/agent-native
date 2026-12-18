import type { CSSProperties, ReactNode } from "react";

import {
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "../runtime";
import { clamp } from "./motion";
import { DISPLAY } from "./theme";

// Emil Kowalski's motion tokens (emilkowalski/skills · improve-animations/AUDIT.md).
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1); // entering / exiting
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1); // moving on screen
export const ms = (n: number) => Math.round((n / 1000) * 30);

// Timelines are written in 30fps "scene frames". A video can render at 60fps
// for smoother large moves; this returns the (fractional) scene frame either way.
export function useSceneFrame() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (f * 30) / fps;
}
// A gentle in-out for big moves (3D tilts, long camera travel). The strong
// ease-in-out above suits short UI moves; on a large move it packs the
// motion into a few frames and lurches.
export const GENTLE = Easing.bezier(0.65, 0, 0.35, 1);

export function rise(f: number, at: number, dur: number, easing = EASE_OUT) {
  return interpolate(f, [at, at + dur], [0, 1], { ...clamp, easing });
}

// Typed text at a steady rate; the caller decides when it starts.
export function typedAt(text: string, f: number, at: number, cps: number) {
  return text.slice(0, Math.max(0, Math.floor(((f - at) / 30) * cps)));
}

export function Caret({
  f,
  height = "1em",
  color = "currentColor",
}: {
  f: number;
  height?: number | string;
  color?: string;
}) {
  return (
    <span
      style={{
        display: "inline-block",
        width: 2,
        height,
        marginLeft: 2,
        verticalAlign: "-0.15em",
        background: color,
        opacity: Math.floor(f / 14) % 2 ? 0 : 1,
      }}
    />
  );
}

// The one heading a video has: appears whole, stays.
export function SceneHeading({
  text,
  size = 64,
  instant = false,
}: {
  text: string;
  size?: number;
  instant?: boolean;
}) {
  const f = useCurrentFrame();
  const p = instant ? 1 : rise(f, 4, ms(400));
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 96,
        textAlign: "center",
        ...DISPLAY,
        fontSize: size,
        opacity: p,
        filter: p < 1 ? `blur(${(1 - p) * 2}px)` : undefined,
        transform: `translateY(${(1 - p) * 8}px)`,
        zIndex: 30,
      }}
    >
      {text}
    </div>
  );
}

// Modal-style entrance for the scene's product surface.
export function Entrance({
  at = 0,
  children,
  style,
}: {
  at?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const f = useCurrentFrame();
  const p = rise(f, at, ms(400));
  return (
    <div
      style={{
        opacity: p,
        transform: `scale(${0.97 + 0.03 * p})`,
        transformOrigin: "50% 50%",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// An element that appears inside the scene (row, chip, card): ease-out 250ms.
export function Appear({
  f,
  at,
  from = "bottom",
  children,
  style,
}: {
  f: number;
  at: number;
  from?: "bottom" | "left" | "right" | "top";
  children: ReactNode;
  style?: CSSProperties;
}) {
  if (f < at) return null;
  const p = rise(f, at, ms(250));
  const d = (1 - p) * 6;
  const t =
    from === "bottom"
      ? `translateY(${d}px)`
      : from === "top"
        ? `translateY(${-d}px)`
        : from === "left"
          ? `translateX(${-d}px)`
          : `translateX(${d}px)`;
  return (
    <div
      style={{
        opacity: p,
        transform: `${t} scale(${0.97 + 0.03 * p})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// Cursor path between waypoints with on-screen easing.
export function path(f: number, keys: [number, number, number][]) {
  const fs = keys.map((k) => k[0]);
  const ease = { ...clamp, easing: EASE_IN_OUT };
  return {
    x: interpolate(
      f,
      fs,
      keys.map((k) => k[1]),
      ease,
    ),
    y: interpolate(
      f,
      fs,
      keys.map((k) => k[2]),
      ease,
    ),
  };
}

// Keyframed camera: [frame, focusX, focusY, zoom] in frame pixels. Between keys
// it moves with on-screen easing. At zoom 1 it is the identity; as zoom grows
// the focus point is brought to the center, so pans at zoom > 1.4 frame the
// focus exactly.
export function Camera({
  f,
  keys,
  w = 1920,
  h = 1080,
  children,
}: {
  f: number;
  keys: [number, number, number, number][];
  w?: number;
  h?: number;
  children: ReactNode;
}) {
  const fs = keys.map((k) => k[0]);
  const e = {
    extrapolateLeft: "clamp" as const,
    extrapolateRight: "clamp" as const,
    easing: EASE_IN_OUT,
  };
  const fx = interpolate(
    f,
    fs,
    keys.map((k) => k[1]),
    e,
  );
  const fy = interpolate(
    f,
    fs,
    keys.map((k) => k[2]),
    e,
  );
  const z = interpolate(
    f,
    fs,
    keys.map((k) => k[3]),
    e,
  );
  const k = Math.min(1, Math.max(0, (z - 1) / 0.4));
  const sx = fx + (w / 2 - fx) * k;
  const sy = fy + (h / 2 - fy) * k;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: w,
        height: h,
        transformOrigin: "0 0",
        transform: `translate(${sx - fx * z}px, ${sy - fy * z}px) scale(${z})`,
      }}
    >
      {children}
    </div>
  );
}

// ─── text band + framed camera ─────────────────────────────────────────────
// For videos that walk through several ideas: one line of text at the top
// that changes with each chapter. The camera frames only the area below the
// band, so the app never covers the text.
export const BAND_H = 190;

// Lines crossfade masked with a 2px blur (Emil Kowalski · RECIPES "Masking a
// crossfade"): the outgoing line exits faster (150ms) than the incoming one
// enters (250ms ease-out, 8px rise). The first line is on screen from frame 0.
export function TextBand({
  lines,
  size = 58,
}: {
  lines: { at: number; text: ReactNode }[];
  size?: number;
}) {
  const f = useSceneFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: BAND_H,
        zIndex: 40,
        pointerEvents: "none",
      }}
    >
      {lines.map((c, i) => {
        const next = lines[i + 1];
        const inP = c.at <= 0 ? 1 : rise(f, c.at + ms(80), ms(250));
        const outP = i + 1 < lines.length ? rise(f, next.at, ms(150)) : 0;
        if (inP <= 0 || outP >= 1) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: (BAND_H - size * 1.05) / 2 + 8,
              textAlign: "center",
              ...DISPLAY,
              fontSize: size,
              whiteSpace: "nowrap",
              opacity: inP * (1 - outP),
              filter:
                inP < 1 || outP > 0
                  ? `blur(${(1 - inP) * 2 + outP * 2}px)`
                  : undefined,
              transform: `translateY(${(1 - inP) * 8 - outP * 4}px)`,
            }}
          >
            {c.text}
          </div>
        );
      })}
    </div>
  );
}

// Keyframed camera that puts the focus point at the center of the viewport
// below the band: [frame, focusX, focusY, zoom] in scene px, ease-in-out
// between keys. The scene fades out under the band instead of hard-clipping.
export function FramedCamera({
  f,
  keys,
  children,
}: {
  f: number;
  keys: [number, number, number, number][];
  children: ReactNode;
}) {
  const fs = keys.map((k) => k[0]);
  const e = {
    extrapolateLeft: "clamp" as const,
    extrapolateRight: "clamp" as const,
    easing: EASE_IN_OUT,
  };
  const fx = interpolate(
    f,
    fs,
    keys.map((k) => k[1]),
    e,
  );
  const fy = interpolate(
    f,
    fs,
    keys.map((k) => k[2]),
    e,
  );
  const z = interpolate(
    f,
    fs,
    keys.map((k) => k[3]),
    e,
  );
  const cx = 1920 / 2;
  const cy = BAND_H + (1080 - BAND_H) / 2;
  const mask = `linear-gradient(to bottom, transparent ${BAND_H - 40}px, #000 ${BAND_H + 24}px)`;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        WebkitMaskImage: mask,
        maskImage: mask,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: "0 0",
          transform: `translate(${cx - fx * z}px, ${cy - fy * z}px) scale(${z})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// The agent's edits are actions, not typing: the old text crossfades to the
// new one, masked with a 2px blur (Emil Kowalski · "Masking a crossfade").
export function CrossfadeText({
  f,
  at,
  from,
  to,
}: {
  f: number;
  at: number;
  from: ReactNode;
  to: ReactNode;
}) {
  const p = rise(f, at, ms(250));
  const blur = p > 0 && p < 1 ? 2 * Math.sin(Math.PI * p) : 0;
  return (
    <span style={{ display: "grid" }}>
      <span
        style={{
          gridArea: "1 / 1",
          opacity: 1 - p,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      >
        {from}
      </span>
      <span
        style={{
          gridArea: "1 / 1",
          opacity: p,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      >
        {to}
      </span>
    </span>
  );
}

// ─── cursors and presses (shared by every video) ───────────────────────────
// Emil Kowalski · press: scale(0.97), down on mousedown, back over 160ms
// ease-out on release. `at` is the release, where the click lands.
export const press = (f: number, at: number) =>
  1 - 0.03 * Math.max(0, rise(f, at - ms(130), ms(100)) - rise(f, at, ms(160)));

// Cursor travel: each move starts `dur` before it arrives and holds after.
// Short hops use the strong in-out; long trips the gentle curve so they don't
// streak. `jump` repositions a hidden cursor.
export type Move = {
  at: number;
  x: number;
  y: number;
  dur?: number;
  jump?: boolean;
};
export function glide(f: number, x0: number, y0: number, moves: Move[]) {
  let x = x0;
  let y = y0;
  for (const m of moves) {
    if (m.jump) {
      if (f < m.at) return { x, y };
      x = m.x;
      y = m.y;
      continue;
    }
    const d = Math.hypot(m.x - x, m.y - y);
    const dur = m.dur ?? Math.round(Math.min(24, Math.max(8, 6 + d / 32)));
    if (f <= m.at - dur) return { x, y };
    if (f < m.at) {
      const t = interpolate(f, [m.at - dur, m.at], [0, 1], {
        ...clamp,
        easing: d > 450 ? GENTLE : EASE_IN_OUT,
      });
      return { x: x + (m.x - x) * t, y: y + (m.y - y) * t };
    }
    x = m.x;
    y = m.y;
  }
  return { x, y };
}
// Opacity over visible windows: in 200ms ease-out, out faster (150ms).
export const shown = (f: number, wins: [number, number][]) =>
  Math.min(
    1,
    wins.reduce(
      (a, [i, o]) => a + rise(f, i, ms(200)) * (1 - rise(f, o, ms(150))),
      0,
    ),
  );

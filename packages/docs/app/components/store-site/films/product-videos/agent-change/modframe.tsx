import { IconCheck, IconSearch, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { at } from "../../kit/data";
import { GENTLE, ms, press, rise } from "../../kit/Scene";
import type { Beat, Video } from "../film";
import {
  C0,
  cam,
  DRAWER,
  OX,
  OY,
  pointer,
  px,
  s,
  SCALE,
  vis,
} from "../hero-desktop/index";
import type { Key, P } from "../hero-desktop/index";
import {
  AppIcon,
  CHAT_W,
  ClaudePane,
  D,
  Pointer,
  Sidebar,
  SIDEBAR_W,
  Spinner,
  TabBar,
  TABBAR_H,
  WIN,
  Window,
} from "../hero-desktop/ui";
import type { RecentRow } from "../hero-desktop/ui";
import { Backdrop, paletteFor } from "../kit";

// "Install mods from the community": one short clip per app, same shape every time.
// Wide establish (Claude in the corner, empty) → the person opens Mods from the tab bar → camera
// moves in on the drawer while it slides in → three community mods with bylines → hover, Get →
// spinner → Added → the drawer closes as the camera settles on the app → the mod shows up in place,
// its new control ringed briefly (thin Claude orange) → hold. Pointer = the person.

export type ModRow = {
  name: string;
  summary: string;
  Icon: (p: { size: number; stroke: number; color?: string }) => ReactNode;
  by: string;
  color?: string;
};

export type ModTimes = {
  open: number;
  drawerIn: number;
  get: number;
  added: number;
  close: number;
  land: number;
  change: number;
  end: number;
};
export const MT: ModTimes = {
  open: 1.15,
  drawerIn: 1.2,
  get: 3.45,
  added: 4.05,
  close: 4.55,
  land: 5.3,
  change: 5.35,
  end: 8.1,
};

export type ModSpec = {
  slug: string;
  version: string;
  app: { id: string; name: string };
  recent: RecentRow[];
  mods: ModRow[];
  /** row(s) to install, in order */
  pick: number | number[];
  /** camera frame on the app once the drawer closes */
  frame: [number, number, number];
  end?: number;
  App: (p: {
    t: number;
    T: ModTimes;
    r: (at: number, d?: number, e?: (x: number) => number) => number;
  }) => ReactNode;
};

const DRAWER_W = 262;
const ROW0 = 104;
const PITCH = 62; // room for a two-line summary + byline
const GET_U = 1000 - 14 - 23;
const getV = (i: number) => TABBAR_H + ROW0 + i * PITCH + 14;
const PUZZLE: [number, number] = [936, 15];

function ModsPanel({
  f,
  p,
  app,
  mods,
  rows,
  states,
  presses,
  hovers,
}: {
  f: number;
  p: number;
  app: { id: string; name: string };
  mods: ModRow[];
  rows: number[];
  states: (0 | 1 | 2)[];
  presses: number[];
  hovers: number[];
}) {
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: DRAWER_W,
        background: "#202020",
        borderLeft: "0.5px solid #383838",
        boxShadow: "-18px 0 40px rgba(0,0,0,.4)",
        transform: `translateX(${(1 - p) * 100}%)`,
        color: D.text,
        zIndex: 20,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          top: 14,
          display: "flex",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>Mods</span>
        <div style={{ flex: 1 }} />
        <IconX size={11} stroke={1.6} color={D.muted} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 14,
          top: 33,
          fontSize: 9,
          color: D.muted,
        }}
      >
        Changes other people made and shared.
      </div>
      <div
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          top: 50,
          height: 22,
          borderRadius: 6,
          border: `0.5px solid ${D.controlBorder}`,
          background: D.control,
          display: "flex",
          alignItems: "center",
          gap: 5,
          padding: "0 8px",
          fontSize: 9.5,
          color: D.faint,
        }}
      >
        <IconSearch size={10} stroke={1.6} /> Search mods
      </div>
      <div
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          top: 84,
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        <AppIcon id={app.id} size={12} radius={3} /> {app.name}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 8.5, fontWeight: 400, color: D.muted }}>
          Community
        </span>
      </div>
      {mods.map((m, i) => {
        const e = rows[i] ?? 1;
        const st = states[i] ?? 0;
        const hv = hovers[i] ?? 0;
        return (
          <div
            key={m.name}
            style={{
              position: "absolute",
              left: 8,
              right: 8,
              top: ROW0 - 6 + i * PITCH,
              height: PITCH - 4,
              borderRadius: 8,
              background: `rgba(255,255,255,${0.045 * hv})`,
              opacity: e,
              transform: `translateY(${(1 - e) * 8}px)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 6,
                top: 6,
                width: 28,
                height: 28,
                borderRadius: 7,
                background: "#2d2d2d",
                border: "0.5px solid #3a3a3a",
                display: "grid",
                placeItems: "center",
              }}
            >
              <m.Icon size={14} stroke={1.6} color={m.color ?? "#e8e8e8"} />
            </div>
            <div style={{ position: "absolute", left: 43, right: 62, top: 5 }}>
              <div style={{ fontSize: 10, fontWeight: 600 }}>{m.name}</div>
              <div
                style={{
                  marginTop: 2,
                  fontSize: 8.5,
                  lineHeight: 1.35,
                  color: "#a8a8a8",
                }}
              >
                {m.summary}
              </div>
              <div
                style={{
                  marginTop: 3,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 7.6,
                  color: D.faint,
                }}
              >
                {m.by === "Agent-Native" ? (
                  <svg width="9" height="6" viewBox="0 0 114 66">
                    <path
                      d="M24.55 65.77H0L15.09 39.46 37.71 0l22.78 39.46H39.64L24.55 65.77Z"
                      fill="#cfcfcf"
                    />
                    <path
                      d="M89.45 0H114L76.29 65.77H51.74L89.45 0Z"
                      fill="#cfcfcf"
                    />
                  </svg>
                ) : (
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 99,
                      background: m.color ?? "#f1be9b",
                      color: "#2a2018",
                      fontSize: 5.4,
                      fontWeight: 700,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    {m.by[0]}
                  </span>
                )}
                By {m.by}
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                right: 6,
                top: 9,
                height: 18,
                minWidth: 46,
                padding: "0 9px",
                borderRadius: 99,
                background: st === 2 ? "#2f2f2f" : D.getBg,
                color: st === 2 ? D.text : D.getText,
                fontSize: 9,
                fontWeight: 600,
                display: "grid",
                placeItems: "center",
                boxSizing: "border-box",
                transform: `scale(${presses[i] ?? 1})`,
              }}
            >
              {st === 1 ? (
                <Spinner f={f} size={9} color="#333" />
              ) : st === 2 ? (
                <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
                  <IconCheck size={9} stroke={2.2} /> Added
                </span>
              ) : (
                "Get"
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function modClip(spec: ModSpec, pad = false): Video {
  const picks = Array.isArray(spec.pick) ? spec.pick : [spec.pick];
  const GAP = 1.05; // a second install follows the first
  const shift = (picks.length - 1) * GAP;
  const T: ModTimes = {
    ...MT,
    close: MT.close + shift,
    land: MT.land + shift,
    change: MT.change + shift,
    end: (spec.end ?? MT.end) + shift,
  };
  const gets = picks.map((_, k) => MT.get + k * GAP);
  const addeds = gets.map((g) => g + (MT.added - MT.get));
  // app area exactly (u 424..1000), tab bar at the top edge
  const DRAWER_KEY: [number, number, number] = [712, 162, 1.9];
  const KEYS: Key[] = [
    [0, ...C0, 1.0],
    [1.25, ...C0, 1.0],
    [2.05, ...DRAWER_KEY, GENTLE],
    [4.45 + shift, ...DRAWER_KEY],
    [T.land, ...spec.frame, GENTLE],
  ];
  const gv = getV(at(picks, 0));
  const path: P[] = [
    [0.4, 560, 330],
    [1.1, ...PUZZLE],
    [2.7, 880, gv + 2],
    [3.35, GET_U, gv],
    ...picks
      .slice(1)
      .map((pk, k): P => [at(gets, k + 1) - 0.1, GET_U, getV(pk)]),
  ];
  const clicks = [T.open, ...gets];

  function Scene({ t }: { t: number }) {
    const r = (sec: number, d = 280, e?: (x: number) => number) =>
      rise(t, s(sec), ms(d), e);
    const drawer =
      rise(t, s(T.drawerIn), ms(420), DRAWER) *
      (1 - rise(t, s(T.close), ms(300), DRAWER));
    const rows = spec.mods.map((_, i) => r(T.drawerIn + 0.15 + i * 0.04, 260));
    const states = spec.mods.map((_, i): 0 | 1 | 2 => {
      const k = picks.indexOf(i);
      if (k < 0) return 0;
      return t >= s(at(addeds, k)) ? 2 : t >= s(at(gets, k) + 0.05) ? 1 : 0;
    });
    const presses = spec.mods.map((_, i) =>
      picks.includes(i) ? press(t, s(at(gets, picks.indexOf(i)))) : 1,
    );
    const hovers = spec.mods.map((_, i) => {
      const k = picks.indexOf(i);
      if (k < 0) return 0;
      const from = k === 0 ? 2.45 : at(gets, k) - 0.4;
      const to = k < picks.length - 1 ? at(gets, k + 1) - 0.4 : T.close;
      return r(from, 200) * (1 - r(to, 150));
    });
    const { fu, fv, z } = cam(t, KEYS, pad);
    const [fx, fy] = px(fu, fv);
    const pp = pointer(t, path);
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "#0a0a0a",
          overflow: "hidden",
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
            transform: `translate(${960 - fx * z}px, ${540 - fy * z}px) scale(${z})`,
          }}
        >
          <Backdrop t={t} k={paletteFor(spec.app.id)} mirror />
          <div
            style={{
              position: "absolute",
              left: OX,
              top: OY,
              width: WIN.w,
              height: WIN.h,
              transformOrigin: "0 0",
              transform: `scale(${SCALE})`,
            }}
          >
            <Window>
              <Sidebar nav="none" recent={spec.recent} />
              <ClaudePane f={t} chat={{ typed: "" }} />
              <div
                style={{
                  position: "absolute",
                  left: SIDEBAR_W + CHAT_W,
                  top: 0,
                  right: 0,
                  bottom: 0,
                  background: "#141414",
                  overflow: "hidden",
                }}
              >
                <TabBar
                  tabs={[spec.app]}
                  active={spec.app.id}
                  modsPress={press(t, s(T.open))}
                  modsOn={drawer > 0.02}
                />
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: TABBAR_H,
                    bottom: 0,
                    overflow: "hidden",
                  }}
                >
                  {spec.App({ t, T, r })}
                  <ModsPanel
                    f={t}
                    p={drawer}
                    app={spec.app}
                    mods={spec.mods}
                    rows={rows}
                    states={states}
                    presses={presses}
                    hovers={hovers}
                  />
                </div>
              </div>
              <Pointer
                x={pp.x}
                y={pp.y}
                o={vis(t, 0.3, T.close - 0.05)}
                press={clicks.reduce((a, c) => a * press(t, s(c)), 1)}
              />
            </Window>
          </div>
        </div>
      </div>
    );
  }

  const SPLITS: [string, number, number][] = [
    ["browse", 0, T.close],
    ["mod", T.close, T.end],
  ];
  const beats: Beat[] = SPLITS.map(([name, a, b]) => ({
    name,
    len: s(b) - s(a),
    C: ({ f }: { f: number }) => <Scene t={f + s(a)} />,
  }));
  return {
    slug: spec.slug,
    version: spec.version,
    beats,
    background: "#0a0a0a",
  };
}

import type { ReactNode } from "react";

import { GENTLE, ms, press, rise } from "../../kit/Scene";
import type { Beat, Video } from "../film";
import {
  C0,
  cam,
  OX,
  OY,
  pointer,
  px,
  s,
  SCALE,
  typed,
  vis,
} from "../hero-desktop/index";
import type { Key, P } from "../hero-desktop/index";
import {
  CHAT_W,
  ClaudePane,
  Pointer,
  Sidebar,
  SIDEBAR_W,
  TabBar,
  TABBAR_H,
  WIN,
  Window,
} from "../hero-desktop/ui";
import type { RecentRow } from "../hero-desktop/ui";
import { Backdrop, paletteFor } from "../kit";

// "Ask your agent for a change": one short clip per app, same shape every time.
// Wide establish → close-up on the Claude composer while the prompt types → ~0.9s hold to read it →
// one move out to the chat + app frame, which holds → the agent works, the app changes in place, the
// new control rings up briefly (thin Claude-orange, as in one-agent v6) → reply → optional human
// click on the new control (pointer = the person) → hold.

export const TYPE_KEY: [number, number, number] = [300, 452, 2.0];
const CPS = 34; // typing speed, chars per second

export type Times = {
  send: number;
  land: number;
  work: number;
  change: number;
  reply: number;
  end: number;
  typeEnd: number;
};

export type ClipSpec = {
  slug: string;
  version: string;
  app: { id: string; name: string };
  prompt: string;
  reply: string;
  recent: RecentRow[];
  work: [number, number, number]; // chat + app frame
  /** seconds the agent works before the change lands (default 1.0) */
  workFor?: number;
  /** extra seconds after the reply, e.g. for a human click (default 0) */
  extra?: number;
  /** pointer path + clicks, given the timeline */
  pointer?: (T: Times) => {
    path: P[];
    show: [number, number];
    clicks: number[];
  };
  /** extra camera keys after the reply, given the timeline */
  keysAfter?: (T: Times) => Key[];
  /** the app, drawn in the 576×550 area under the tab bar */
  App: (p: {
    t: number;
    T: Times;
    r: (at: number, d?: number, e?: (x: number) => number) => number;
  }) => ReactNode;
};

export function timeline(spec: ClipSpec): Times {
  const typeEnd = 1.15 + Math.max(1.2, spec.prompt.length / CPS);
  const send = typeEnd + 0.9;
  const land = send + 0.65;
  const work = land + 0.15;
  const change = work + (spec.workFor ?? 1.0);
  const reply = change + 0.9;
  const end = reply + 2.0 + (spec.extra ?? 0);
  return { send, land, work, change, reply, end, typeEnd };
}

/** Thin orange ring on the new control, in and out. */
export const ring = (p: number) =>
  p > 0
    ? {
        boxShadow: `0 0 0 0.8px rgba(217,119,87,${0.95 * p})`,
        background: `rgba(217,119,87,${0.1 * p})`,
      }
    : {};

export function clip(spec: ClipSpec, pad = false): Video {
  const T = timeline(spec);
  const KEYS: Key[] = [
    [0, ...C0, 1.0],
    [0.5, ...C0, 1.0],
    [1.1, ...TYPE_KEY, GENTLE],
    [T.send, ...TYPE_KEY],
    [T.land, ...spec.work, GENTLE],
    ...(spec.keysAfter ? spec.keysAfter(T) : []),
  ];
  const ptr = spec.pointer?.(T);

  function Scene({ t }: { t: number }) {
    const r = (at: number, d = 280, e?: (x: number) => number) =>
      rise(t, s(at), ms(d), e);
    const chat = {
      typed: t < s(T.send) ? typed(spec.prompt, t, [1.15, T.typeEnd]) : "",
      sent: spec.prompt,
      sentP: r(T.land - 0.1, 300),
      working: t >= s(T.work) ? 1 : 0,
      reply: spec.reply,
      replyP: r(T.reply, 300),
    };
    const { fu, fv, z } = cam(t, KEYS, pad);
    const [fx, fy] = px(fu, fv);
    const pp = ptr ? pointer(t, ptr.path) : null;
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
          <Backdrop t={t} k={paletteFor(spec.app.id)} />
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
              <ClaudePane f={t} chat={chat} />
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
                <TabBar tabs={[spec.app]} active={spec.app.id} />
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
                </div>
              </div>
              {ptr && pp && (
                <Pointer
                  x={pp.x}
                  y={pp.y}
                  o={vis(t, ptr.show[0], ptr.show[1])}
                  press={ptr.clicks.reduce((a, c) => a * press(t, s(c)), 1)}
                />
              )}
            </Window>
          </div>
        </div>
      </div>
    );
  }

  const cut = T.land - 0.3;
  const SPLITS: [string, number, number][] = [
    ["prompt", 0, cut],
    ["change", cut, T.end],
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

export const WIN_W = WIN.w;

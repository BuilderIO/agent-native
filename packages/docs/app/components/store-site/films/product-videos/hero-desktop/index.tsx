import { at } from "../../kit/data";
import { EASE_IN_OUT, GENTLE, ms, press, rise } from "../../kit/Scene";
import { Easing, interpolate } from "../../runtime";
import type { Beat, Video } from "../film";
import { FigCraft, T3Code } from "./apps";
import {
  CHAT_W,
  Calendar,
  ChatPane,
  Mail,
  ModsDrawer,
  Onboarding,
  Pointer,
  Sidebar,
  SIDEBAR_W,
  Store,
  TabBar,
  TABBAR_H,
  WIN,
  Window,
} from "./ui";
import type { ChatState, RecentRow, StoreApp } from "./ui";

// The homepage hero loop. One continuous scene; beats only split it for review stills.
// Timeline in seconds (global); s() converts to 30fps scene frames. See BRIEF.md.
export const s = (sec: number) => ms(sec * 1000);
export const DRAWER = Easing.bezier(0.32, 0.72, 0, 1); // Emil · iOS-like drawer curve

// The window: 1000×580 units at 1.75× on the 1920×1080 stage.
export const SCALE = 1.75;
export const OX = (1920 - WIN.w * SCALE) / 2;
export const OY = (1080 - WIN.h * SCALE) / 2;
export const px = (u: number, v: number): [number, number] => [
  OX + u * SCALE,
  OY + v * SCALE,
];

// ─── camera ─────────────────────────────────────────────────────────────────
// Keys: [second, focusU, focusV, zoom, easing for the move INTO this key]. The focus point is
// brought to the frame center; at zoom 1 use the window center (500, 290).
export type Key = [number, number, number, number, ((t: number) => number)?];
// Padded framing (homepage re-renders, 12-18): every stop zooms out ~10% so the wide shot has
// gradient on all four sides, and each stop keeps the window edges nearest its focus at least
// EDGE px inside the frame, so a push-in always shows the gradient on the side it leans toward.
const WIDE_ZOOM = 0.9;
const PUSH_ZOOM = 0.95;
const EDGE = 64;
const padded = new WeakMap<Key[], Key[]>();
function padKey([sec, u, v, z0, e]: Key): Key {
  const [x0, y0] = px(0, 0);
  const [x1, y1] = px(WIN.w, WIN.h);
  const [ox, oy] = px(u, v);
  const wide = z0 <= 1.05;
  let z = wide ? WIDE_ZOOM : z0 * PUSH_ZOOM;
  let fx = ox;
  let fy = oy;
  for (let i = 0; i < 16; i++) {
    const hx = (960 - EDGE) / z;
    const hy = (540 - EDGE) / z;
    fx = wide
      ? (x0 + x1) / 2
      : u < WIN.w / 2
        ? Math.min(ox, x0 + hx)
        : Math.max(ox, x1 - hx);
    fy = wide
      ? (y0 + y1) / 2
      : v < WIN.h / 2
        ? Math.min(oy, y0 + hy)
        : Math.max(oy, y1 - hy);
    const sx = 960 + (ox - fx) * z;
    const sy = 540 + (oy - fy) * z;
    if (
      sx > 2 * EDGE &&
      sx < 1920 - 2 * EDGE &&
      sy > 2 * EDGE &&
      sy < 1080 - 2 * EDGE
    )
      break;
    z *= 0.96;
  }
  const fu = (fx - OX) / SCALE;
  const fv = (fy - OY) / SCALE;
  return e ? [sec, fu, fv, z, e] : [sec, fu, fv, z];
}
export function padKeys(keys: Key[]): Key[] {
  const hit = padded.get(keys);
  if (hit) return hit;
  const out = keys.map(padKey);
  padded.set(keys, out);
  return out;
}
export function cam(t: number, rawKeys: Key[], pad = false) {
  const keys = pad ? padKeys(rawKeys) : rawKeys;
  let i = 0;
  while (i < keys.length - 1 && t >= s(at(keys, i + 1)[0])) i++;
  const a = at(keys, i);
  const b = at(keys, Math.min(i + 1, keys.length - 1));
  if (a === b || t <= s(a[0])) return { fu: a[1], fv: a[2], z: a[3] };
  // A move starts at its previous key's time, so holds are written as two keys.
  const p = interpolate(t, [s(a[0]), s(b[0])], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: b[4] ?? EASE_IN_OUT,
  });
  return {
    fu: a[1] + (b[1] - a[1]) * p,
    fv: a[2] + (b[2] - a[2]) * p,
    z: a[3] + (b[3] - a[3]) * p,
  };
}
export const C0 = [500, 290] as const;
const KEYS: Key[] = [
  // connect: open pushed in on the provider rows, pull back as the Store arrives
  [0, 500, 312, 1.32],
  [2.05, 500, 312, 1.32],
  [2.65, ...C0, 1.0, GENTLE],
  // store: push to the row grid before the Get click
  [3.0, ...C0, 1.0],
  [3.75, 610, 470, 1.45, GENTLE],
  [5.42, 610, 470, 1.45],
  [6.0, ...C0, 1.0, GENTLE],
  // prompt: hold wide, push in on the composer, pan to the top band, pull back
  [6.75, ...C0, 1.0],
  [7.35, 330, 470, 1.75, GENTLE],
  [8.8, 330, 470, 1.75],
  [9.45, 545, 150, 1.5, GENTLE],
  [11.8, 545, 150, 1.5],
  // mods: back out, click Mods, push to the drawer, back out for the layout change
  [12.45, 640, 258, 1.12, GENTLE],
  [13.35, 640, 258, 1.12],
  [14.0, 840, 200, 1.5, GENTLE],
  [15.75, 840, 200, 1.5],
  [16.4, 690, 290, 1.12, GENTLE],
  // calendar: wide for the switch, composer, pan to the 9–11am band, end wide
  [17.55, 690, 290, 1.12],
  [18.0, ...C0, 1.0, GENTLE],
  [18.65, ...C0, 1.0],
  [19.25, 330, 470, 1.75, GENTLE],
  [20.75, 330, 470, 1.75],
  [21.5, 690, 160, 1.4, GENTLE],
  [22.6, 690, 160, 1.4],
  [23.3, ...C0, 1.0, GENTLE],
];

// ─── timeline ───────────────────────────────────────────────────────────────
const T = {
  rowClick: 0.7,
  connected: 1.45,
  contClick: 2.0,
  toStore: 2.55,
  getClick: 4.0,
  gotIt: 5.0,
  openClick: 5.4,
  toWork: 5.98,
  mailRecent: 6.15,
  type1: [7.4, 8.65] as const,
  send1: 8.8,
  sent1: 9.4,
  working1: 9.55,
  needsTab: 10.15,
  needsActive: 10.45,
  filter: 10.65,
  reply1: 11.1,
  modsClick: 12.95,
  drawerIn: 13.0,
  splitClick: 14.55,
  splitAdded: 15.3,
  drawerOut: 15.7,
  split: 16.5,
  calClick: 18.15,
  toCal: 18.25,
  type2: [19.35, 20.55] as const,
  send2: 20.7,
  focus: 21.6,
  reply2: 23.05,
  end: 24.0,
};
const PROMPT1 = "Add a tab for emails I still need to reply to";
const REPLY1 =
  "Added a Needs reply tab. It shows threads where someone is waiting on you.";
const PROMPT2 = "Block focus time every weekday morning before 11";
const REPLY2 =
  "Done. Focus time is on your calendar from 9 to 11, Monday to Friday.";

// Typing speeds up as it goes (taste §2.4).
export const typed = (
  text: string,
  t: number,
  [a, b]: readonly [number, number],
) => {
  if (t < s(a)) return "";
  const p = Math.min(1, (t - s(a)) / (s(b) - s(a)));
  return text.slice(0, Math.round(text.length * Math.pow(p, 1.45)));
};

// Pointer path in window units: [second it arrives, u, v]. Travel uses the kit's glide durations.
export type P = [number, number, number];
export function pointer(t: number, path: P[]) {
  const start = at(path, 0);
  let x = start[1];
  let y = start[2];
  for (const [arrive, u, v] of path) {
    const d = Math.hypot(u - x, v - y);
    const dur = Math.round(Math.min(20, Math.max(9, 7 + d / 22)));
    const end = s(arrive);
    if (t <= end - dur) break;
    const p = interpolate(t, [end - dur, end], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: d > 260 ? GENTLE : EASE_IN_OUT,
    });
    x += (u - x) * p;
    y += (v - y) * p;
    if (t < end) break;
  }
  return { x, y };
}
export const vis = (t: number, a: number, b: number) =>
  rise(t, s(a), ms(180)) * (1 - rise(t, s(b), ms(150)));

const RECENT: RecentRow[] = [
  { id: "hyperframes", name: "HyperFrames", time: "now" },
  { id: "opencode", name: "OpenCode", time: "1m" },
  { id: "calendar", name: "Agent-Native Calendar", time: "2h" },
  { id: "merge", name: "Agent-Native Merge", time: "5h" },
  { id: "photocraft", name: "PhotoCraft", time: "23h" },
  { id: "tasks", name: "Agent-Native Tasks", time: "1d" },
];

function Scene({ t }: { t: number }) {
  // Connect
  const setup = rise(t, s(T.rowClick + 0.05), ms(250));
  const connected = rise(t, s(T.connected), ms(250));
  const storeP = rise(t, s(T.toStore), ms(220));
  // Store
  const mailGet: 0 | 1 | 2 = t < s(T.getClick) ? 0 : t < s(T.gotIt) ? 1 : 2;
  const workP = rise(t, s(T.toWork), ms(240));
  const mailRow = rise(t, s(T.mailRecent), ms(300));
  // Mail
  const sent1 = rise(t, s(T.sent1), ms(300));
  const mail = {
    needsTab: rise(t, s(T.needsTab), ms(260)),
    needsActive: rise(t, s(T.needsActive), ms(300), EASE_IN_OUT),
    filter: rise(t, s(T.filter), ms(480), EASE_IN_OUT),
    split: rise(t, s(T.split), ms(450)),
  };
  const drawer =
    rise(t, s(T.drawerIn), ms(420), DRAWER) *
    (1 - rise(t, s(T.drawerOut), ms(300), DRAWER));
  const rows = [0, 1, 2].map((i) =>
    rise(t, s(T.drawerIn + 0.15) + ms(40) * i, ms(260)),
  );
  const splitGet: 0 | 1 | 2 =
    t < s(T.splitClick) ? 0 : t < s(T.splitAdded) ? 1 : 2;
  // Calendar
  const calP = rise(t, s(T.toCal), ms(260));
  const calTab = rise(t, s(T.calClick + 0.05), ms(260));
  const focus = [0, 1, 2, 3, 4].map((d) =>
    rise(t, s(T.focus) + ms(60) * d, ms(300)),
  );

  const chatMail: ChatState = {
    typed: t < s(T.send1) ? typed(PROMPT1, t, T.type1) : "",
    sent: PROMPT1,
    sentP: sent1,
    working: t >= s(T.working1) ? 1 : 0,
    reply: REPLY1,
    replyP: rise(t, s(T.reply1), ms(300)),
  };
  const chatCal: ChatState = {
    typed: t < s(T.send2) ? typed(PROMPT2, t, T.type2) : "",
    sent: PROMPT2,
    sentP: rise(t, s(T.send2 + 0.35), ms(300)),
    working: t >= s(T.send2 + 0.5) ? 1 : 0,
    reply: REPLY2,
    replyP: rise(t, s(T.reply2), ms(300)),
  };

  const recent: RecentRow[] =
    t < s(T.mailRecent)
      ? RECENT
      : [
          {
            id: "mail",
            name: "Agent-Native Mail",
            time: "now",
            enter: mailRow,
          },
          ...RECENT,
        ];
  const calRowY = 169 + 25.8 * (mailRow + 2);

  // Pointer
  const pPath: P[] = [
    [0, 590, 372],
    [0.6, 566, 347],
    [1.9, 614, 346],
    [3.4, 600, 430],
    [3.95, 682, 524],
    [5.35, 682, 524],
    [12.3, 820, 120],
    [12.9, 936, 15],
    [14.45, 963, 224],
    [17.7, 300, 300],
    [18.1, 80, calRowY],
  ];
  const ptr = pointer(t, pPath);
  const ptrO = Math.max(
    vis(t, -1, 2.45),
    vis(t, 2.85, 6.0),
    vis(t, 12.25, 15.85),
    vis(t, 17.65, 18.45),
  );
  const clicks = [
    T.rowClick,
    T.contClick,
    T.getClick,
    T.openClick,
    T.modsClick,
    T.splitClick,
    T.calClick,
  ];
  const ptrPress = clicks.reduce((a, c) => a * press(t, s(c)), 1);

  const { fu, fv, z } = cam(t, KEYS);
  const [fx, fy] = px(fu, fv);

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
            {storeP < 1 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 1 - storeP,
                  filter:
                    storeP > 0
                      ? `blur(${2 * Math.sin(Math.PI * storeP)}px)`
                      : undefined,
                  zIndex: 2,
                }}
              >
                <Onboarding
                  f={t}
                  setup={setup}
                  connected={connected}
                  rowPress={press(t, s(T.rowClick))}
                  contPress={press(t, s(T.contClick))}
                />
              </div>
            )}
            {storeP > 0 && (
              <div style={{ position: "absolute", inset: 0, opacity: storeP }}>
                <Sidebar
                  nav={workP < 0.5 ? "store" : "none"}
                  recent={recent}
                  hover={
                    t > s(T.calClick - 0.25) && t < s(T.calClick + 0.3)
                      ? "calendar"
                      : undefined
                  }
                />
                {workP < 1 && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      left: 0,
                      opacity: 1 - workP,
                    }}
                  >
                    <Store
                      f={t}
                      mail={mailGet}
                      getPress={press(t, s(T.getClick))}
                      openPress={press(t, s(T.openClick))}
                    />
                  </div>
                )}
                {workP > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      left: SIDEBAR_W,
                      top: 0,
                      right: 0,
                      bottom: 0,
                      opacity: workP,
                      transform: `scale(${0.985 + 0.015 * workP})`,
                      transformOrigin: "50% 40%",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        left: -SIDEBAR_W,
                        top: 0,
                        width: WIN.w,
                        height: WIN.h,
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          opacity: 1 - calP,
                        }}
                      >
                        <ChatPane f={t} chat={chatMail} appName="Mail" />
                      </div>
                      {calP > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: calP,
                          }}
                        >
                          <ChatPane f={t} chat={chatCal} appName="Calendar" />
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        left: CHAT_W,
                        top: 0,
                        right: 0,
                        bottom: 0,
                        background: "#fff",
                        overflow: "hidden",
                      }}
                    >
                      <TabBar
                        tabs={[
                          { id: "mail", name: "Mail" },
                          ...(t > s(T.calClick)
                            ? [
                                {
                                  id: "calendar",
                                  name: "Calendar",
                                  enter: calTab,
                                },
                              ]
                            : []),
                        ]}
                        active={calP > 0.5 ? "calendar" : "mail"}
                        modsPress={press(t, s(T.modsClick))}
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
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: 1 - calP,
                          }}
                        >
                          <Mail m={mail} f={t} />
                          <ModsDrawer
                            f={t}
                            p={drawer}
                            rows={rows}
                            split={splitGet}
                            getPress={press(t, s(T.splitClick))}
                          />
                        </div>
                        {calP > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: calP,
                              filter:
                                calP < 1
                                  ? `blur(${2 * Math.sin(Math.PI * calP)}px)`
                                  : undefined,
                            }}
                          >
                            <Calendar focus={focus} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            <Pointer x={ptr.x} y={ptr.y} o={ptrO} press={ptrPress} />
          </Window>
        </div>
      </div>
    </div>
  );
}

// Beats share one timeline: each draws the scene at its global time.
const SPLITS: [string, number, number][] = [
  ["connect", 0, 2.4],
  ["store", 2.4, 6.2],
  ["prompt", 6.2, 12.0],
  ["mods", 12.0, 17.6],
  ["calendar", 17.6, T.end],
];
const BEATS: Beat[] = SPLITS.map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene t={f + s(a)} />,
}));

export const V1: Video = {
  slug: "hero-desktop",
  version: "v1",
  beats: BEATS,
  background: "#0a0a0a",
};

// ═══ v2 ═════════════════════════════════════════════════════════════════════
// Three different kinds of app, as on the live hero: a design tool (FigCraft, prompt), an email
// client (Mail, mod), a coding agent (T3 Code, prompt). Each opens as a tab from Recent.
const KEYS2: Key[] = [
  [0, 500, 312, 1.32],
  [2.05, 500, 312, 1.32],
  [2.65, ...C0, 1.0, GENTLE],
  [3.0, ...C0, 1.0],
  [3.75, 610, 470, 1.45, GENTLE],
  [5.42, 610, 470, 1.45],
  [6.0, ...C0, 1.0, GENTLE],
  // FigCraft: composer, then the top of the app where Export PNG lands
  [6.6, ...C0, 1.0],
  [7.15, 330, 470, 1.75, GENTLE],
  [8.55, 330, 470, 1.75],
  [9.2, 712, 190, 1.9, GENTLE],
  [10.95, 712, 190, 1.9],
  [11.55, ...C0, 1.0, GENTLE],
  // Mail: wide for the switch, Mods, drawer, layout change
  [12.55, ...C0, 1.0],
  [13.2, 640, 258, 1.12, GENTLE],
  [14.1, 640, 258, 1.12],
  [14.75, 840, 200, 1.5, GENTLE],
  [16.5, 840, 200, 1.5],
  [17.15, 690, 290, 1.12, GENTLE],
  [17.95, 690, 290, 1.12],
  [18.45, ...C0, 1.0, GENTLE],
  // T3 Code: composer, then the thread list beside the reply
  [19.4, ...C0, 1.0],
  [19.95, 330, 470, 1.75, GENTLE],
  [21.35, 330, 470, 1.75],
  [22.0, 470, 165, 1.9, GENTLE],
  [24.6, 470, 165, 1.9],
  [25.2, ...C0, 1.0, GENTLE],
];

const T2 = {
  rowClick: 0.7,
  connected: 1.45,
  contClick: 2.0,
  toStore: 2.55,
  getClick: 4.0,
  gotIt: 5.0,
  openClick: 5.4,
  toWork: 5.98,
  figRecent: 6.15,
  type1: [7.15, 8.35] as const,
  send1: 8.5,
  sent1: 8.75,
  working1: 8.95,
  exportIn: 9.75,
  reply1: 10.35,
  mailClick: 12.15,
  toMail: 12.25,
  modsClick: 13.75,
  drawerIn: 13.8,
  splitClick: 15.3,
  splitAdded: 16.05,
  drawerOut: 16.45,
  split: 17.25,
  t3Click: 18.85,
  toT3: 18.95,
  type2: [19.95, 21.15] as const,
  send2: 21.3,
  sent2: 21.55,
  working2: 21.75,
  diff: 22.85,
  reply2: 23.55,
  end: 26.0,
};
const F_PROMPT = "Add a one-click PNG export button next to Share";
const F_REPLY =
  "Export PNG is now beside Share. It exports your selection at 2×.";
const T_PROMPT = "Show lines added and removed on each thread in the sidebar";
const T_REPLY =
  "Each thread now shows its diff in the sidebar, like +412 −96 on billing-api.";
const FIGCRAFT: StoreApp = {
  id: "figcraft",
  name: "FigCraft",
  desc: "Design interfaces and interactive prototypes.",
};

const RECENT2: RecentRow[] = [
  { id: "mail", name: "Agent-Native Mail", time: "2h" },
  { id: "t3", name: "T3 Code", time: "5h" },
  { id: "hyperframes", name: "HyperFrames", time: "1d" },
  { id: "calendar", name: "Agent-Native Calendar", time: "1d" },
  { id: "photocraft", name: "PhotoCraft", time: "2d" },
];

function Scene2({ t }: { t: number }) {
  const setup = rise(t, s(T2.rowClick + 0.05), ms(250));
  const connected = rise(t, s(T2.connected), ms(250));
  const storeP = rise(t, s(T2.toStore), ms(220));
  const getState: 0 | 1 | 2 = t < s(T2.getClick) ? 0 : t < s(T2.gotIt) ? 1 : 2;
  const workP = rise(t, s(T2.toWork), ms(240));
  const figRow = rise(t, s(T2.figRecent), ms(300));
  const mailP = rise(t, s(T2.toMail), ms(260));
  const t3P = rise(t, s(T2.toT3), ms(260));

  const exportP = rise(t, s(T2.exportIn), ms(380));
  const mail = {
    needsTab: 0,
    needsActive: 0,
    filter: 0,
    split: rise(t, s(T2.split), ms(450)),
  };
  const drawer =
    rise(t, s(T2.drawerIn), ms(420), DRAWER) *
    (1 - rise(t, s(T2.drawerOut), ms(300), DRAWER));
  const rows = [0, 1, 2].map((i) =>
    rise(t, s(T2.drawerIn + 0.15) + ms(40) * i, ms(260)),
  );
  const splitGet: 0 | 1 | 2 =
    t < s(T2.splitClick) ? 0 : t < s(T2.splitAdded) ? 1 : 2;
  const diff = [0, 1, 2].map((i) => rise(t, s(T2.diff) + ms(60) * i, ms(300)));

  const chatFig: ChatState = {
    typed: t < s(T2.send1) ? typed(F_PROMPT, t, T2.type1) : "",
    sent: F_PROMPT,
    sentP: rise(t, s(T2.sent1), ms(300)),
    working: t >= s(T2.working1) ? 1 : 0,
    reply: F_REPLY,
    replyP: rise(t, s(T2.reply1), ms(300)),
  };
  const chatMail: ChatState = { typed: "" };
  const chatT3: ChatState = {
    typed: t < s(T2.send2) ? typed(T_PROMPT, t, T2.type2) : "",
    sent: T_PROMPT,
    sentP: rise(t, s(T2.sent2), ms(300)),
    working: t >= s(T2.working2) ? 1 : 0,
    reply: T_REPLY,
    replyP: rise(t, s(T2.reply2), ms(300)),
  };

  const recent: RecentRow[] =
    t < s(T2.figRecent)
      ? RECENT2
      : [
          { id: "figcraft", name: "FigCraft", time: "now", enter: figRow },
          ...RECENT2,
        ];
  const rowY = (i: number) => 169 + 25.8 * (i + figRow);
  const tabs = [
    { id: "figcraft", name: "FigCraft" },
    ...(t > s(T2.mailClick)
      ? [
          {
            id: "mail",
            name: "Mail",
            enter: rise(t, s(T2.mailClick + 0.05), ms(260)),
          },
        ]
      : []),
    ...(t > s(T2.t3Click)
      ? [
          {
            id: "t3",
            name: "T3 Code",
            enter: rise(t, s(T2.t3Click + 0.05), ms(260)),
          },
        ]
      : []),
  ];
  const active = t3P > 0.5 ? "t3" : mailP > 0.5 ? "mail" : "figcraft";
  const hover =
    t > s(T2.mailClick - 0.25) && t < s(T2.mailClick + 0.3)
      ? "mail"
      : t > s(T2.t3Click - 0.25) && t < s(T2.t3Click + 0.3)
        ? "t3"
        : undefined;

  const pPath: P[] = [
    [0, 590, 372],
    [0.6, 566, 347],
    [1.9, 614, 346],
    [3.4, 600, 430],
    [3.95, 682, 524],
    [5.35, 682, 524],
    [11.6, 300, 330],
    [12.1, 80, rowY(0)],
    [13.7, 936, 15],
    [15.25, 963, 224],
    [18.3, 300, 330],
    [18.8, 80, rowY(1)],
  ];
  const ptr = pointer(t, pPath);
  const ptrO = Math.max(
    vis(t, -1, 2.45),
    vis(t, 2.85, 6.0),
    vis(t, 11.45, 16.6),
    vis(t, 18.15, 19.25),
  );
  const clicks = [
    T2.rowClick,
    T2.contClick,
    T2.getClick,
    T2.openClick,
    T2.mailClick,
    T2.modsClick,
    T2.splitClick,
    T2.t3Click,
  ];
  const ptrPress = clicks.reduce((a, c) => a * press(t, s(c)), 1);

  const { fu, fv, z } = cam(t, KEYS2);
  const [fx, fy] = px(fu, fv);
  const blur = (p: number) =>
    p > 0 && p < 1 ? `blur(${2 * Math.sin(Math.PI * p)}px)` : undefined;
  const oFig = 1 - mailP;
  const oMail = mailP * (1 - t3P);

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
            {storeP < 1 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 1 - storeP,
                  filter: blur(storeP),
                  zIndex: 2,
                }}
              >
                <Onboarding
                  f={t}
                  setup={setup}
                  connected={connected}
                  rowPress={press(t, s(T2.rowClick))}
                  contPress={press(t, s(T2.contClick))}
                />
              </div>
            )}
            {storeP > 0 && (
              <div style={{ position: "absolute", inset: 0, opacity: storeP }}>
                <Sidebar
                  nav={workP < 0.5 ? "store" : "none"}
                  recent={recent}
                  hover={hover}
                />
                {workP < 1 && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      opacity: 1 - workP,
                    }}
                  >
                    <Store
                      f={t}
                      mail={getState}
                      app={FIGCRAFT}
                      getPress={press(t, s(T2.getClick))}
                      openPress={press(t, s(T2.openClick))}
                    />
                  </div>
                )}
                {workP > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      left: SIDEBAR_W,
                      top: 0,
                      right: 0,
                      bottom: 0,
                      opacity: workP,
                      transform: `scale(${0.985 + 0.015 * workP})`,
                      transformOrigin: "50% 40%",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        left: -SIDEBAR_W,
                        top: 0,
                        width: WIN.w,
                        height: WIN.h,
                      }}
                    >
                      {oFig > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: oFig,
                          }}
                        >
                          <ChatPane f={t} chat={chatFig} appName="FigCraft" />
                        </div>
                      )}
                      {oMail > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: oMail,
                          }}
                        >
                          <ChatPane f={t} chat={chatMail} appName="Mail" />
                        </div>
                      )}
                      {t3P > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: t3P,
                          }}
                        >
                          <ChatPane f={t} chat={chatT3} appName="T3 Code" />
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        left: CHAT_W,
                        top: 0,
                        right: 0,
                        bottom: 0,
                        background: "#1e1e1e",
                        overflow: "hidden",
                      }}
                    >
                      <TabBar
                        tabs={tabs}
                        active={active}
                        modsPress={press(t, s(T2.modsClick))}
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
                        {oFig > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: oFig,
                              filter: blur(mailP),
                            }}
                          >
                            <FigCraft exportP={exportP} />
                          </div>
                        )}
                        {oMail > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: oMail,
                              filter: blur(mailP < 1 ? mailP : t3P),
                              background: "#fff",
                            }}
                          >
                            <Mail m={mail} f={t} />
                            <ModsDrawer
                              f={t}
                              p={drawer}
                              rows={rows}
                              split={splitGet}
                              getPress={press(t, s(T2.splitClick))}
                            />
                          </div>
                        )}
                        {t3P > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: t3P,
                              filter: blur(t3P),
                            }}
                          >
                            <T3Code f={t} diff={diff} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            <Pointer x={ptr.x} y={ptr.y} o={ptrO} press={ptrPress} />
          </Window>
        </div>
      </div>
    </div>
  );
}

const SPLITS2: [string, number, number][] = [
  ["connect", 0, 2.4],
  ["store", 2.4, 6.2],
  ["figcraft", 6.2, 11.8],
  ["mail", 11.8, 18.2],
  ["t3code", 18.2, T2.end],
];
const BEATS2: Beat[] = SPLITS2.map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene2 t={f + s(a)} />,
}));

export const V2: Video = {
  slug: "hero-desktop",
  version: "v2",
  beats: BEATS2,
  background: "#0a0a0a",
};

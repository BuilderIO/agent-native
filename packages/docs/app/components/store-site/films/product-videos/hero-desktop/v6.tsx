// v6 (feedback on v5): prompts type slower and hold ~0.9s before send so they can be read; the
// Docked Compose draft docks the moment the mod installs (no separate compose click); the T3 board
// frame shows the top bar; List/Board pill gets proper inner padding.
// v5: hero v4 + an Emil motion pass on the two app changes.
// FigCraft: the Accessibility tab swaps its content in place (fade + 6px rise + blur, 260ms ease-out)
// instead of sliding a whole panel across; then header → issue cards (70ms stagger) → the "Show on
// canvas" toggle flips → the canvas flags land (70ms stagger), so cause comes before effect.
// T3 Code: one pill slides List→Board (ease-in-out), the empty state exits fast with blur (180ms),
// columns rise 60ms apart, cards follow per column, and the breadcrumb crossfades.

import { EASE_IN_OUT, GENTLE, ms, press, rise } from "../../kit/Scene";
import type { Beat, Video } from "../film";
import { Backdrop } from "../kit";
import { FigCraft, FigTile, MailDark, ModsDrawer3, T3Board } from "./apps";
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
  typed,
  vis,
} from "./index";
import type { Key, P } from "./index";
import {
  CHAT_W,
  ClaudePane,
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
import type { ChatState, RecentRow } from "./ui";

// v3 (2026-12-17 feedback on v2): FigCraft as the big Featured tile; a bigger, clearly visible
// change in each app — FigCraft gets an Accessibility checker, Mail (dark) gets Priority Inbox and
// Docked Compose one after the other, T3 Code gets a Board view.
const KEYS: Key[] = [
  [0, 500, 312, 1.32],
  [2.05, 500, 312, 1.32],
  [2.65, ...C0, 1.0, GENTLE],
  // store: push to the Featured tile
  [3.0, ...C0, 1.0],
  [3.65, 590, 245, 1.3, GENTLE],
  [5.45, 590, 245, 1.3],
  [6.0, ...C0, 1.0, GENTLE],
  // FigCraft: composer (slower typing + a read hold), then canvas + panel where the checker lands
  [6.6, ...C0, 1.0],
  [7.15, 330, 470, 1.75, GENTLE],
  [9.7, 330, 470, 1.75],
  [10.35, 700, 225, 1.75, GENTLE],
  [13.05, 700, 225, 1.75],
  [13.65, ...C0, 1.0, GENTLE],
  // Mail: wide for the switch, Mods, one framing for both Gets; then straight down to the compose
  [14.65, ...C0, 1.0],
  [15.25, 640, 258, 1.12, GENTLE],
  [15.8, 640, 258, 1.12],
  [16.4, 790, 225, 1.4, GENTLE],
  [19.6, 790, 225, 1.4],
  [20.15, 790, 360, 1.4, GENTLE],
  [21.45, 790, 360, 1.4],
  [22.0, ...C0, 1.0, GENTLE],
  // T3 Code: composer (slower typing + hold), then the whole chat beside the board, top bar in frame
  [23.0, ...C0, 1.0],
  [23.55, 330, 470, 1.75, GENTLE],
  [25.9, 330, 470, 1.75],
  [26.55, 587, 220, 1.3, GENTLE],
  [29.45, 587, 220, 1.3],
  [30.05, ...C0, 1.0, GENTLE],
];

const T = {
  rowClick: 0.7,
  connected: 1.45,
  contClick: 2.0,
  toStore: 2.55,
  getClick: 4.1,
  gotIt: 5.0,
  openClick: 5.4,
  toWork: 5.98,
  figRecent: 6.15,
  type1: [7.15, 8.75] as const, // 1.6s, then ~0.9s to read before send
  send1: 9.65,
  sent1: 9.9,
  working1: 10.1,
  a11yTab: 10.75,
  a11yPanel: 11.0,
  a11yCards: 11.17,
  toggle: 11.57,
  flags: 11.75,
  reply1: 12.15,
  mailClick: 14.25,
  toMail: 14.35,
  modsClick: 15.75,
  drawerIn: 15.8,
  prioClick: 16.95,
  prioAdded: 17.6,
  regroup: 17.75,
  dockClick: 18.95,
  dockAdded: 19.6,
  drawerOut: 19.62, // drawer closes and the draft docks the moment the mod installs
  composeIn: 19.7,
  t3Click: 22.4,
  toT3: 22.5,
  type2: [23.55, 24.95] as const, // 1.4s, then ~0.9s to read before send
  send2: 25.85,
  sent2: 26.1,
  working2: 26.3,
  seg: 26.85,
  pill: 27.2,
  board: 27.35,
  reply2: 28.15,
  end: 30.85,
};
const F_PROMPT = "Add an accessibility check that flags text with low contrast";
const F_REPLY =
  "Added an Accessibility tab. It found 3 text layers under 4.5 : 1 and marks them on the canvas.";
const T_PROMPT = "Add a board view that groups my threads by status";
const T_REPLY =
  "Added a Board view. Threads sort into Running, Needs review and Merged, with their diffs.";

const RECENT: RecentRow[] = [
  { id: "mail", name: "Agent-Native Mail", time: "2h" },
  { id: "t3", name: "T3 Code", time: "5h" },
  { id: "hyperframes", name: "HyperFrames", time: "1d" },
  { id: "calendar", name: "Agent-Native Calendar", time: "1d" },
  { id: "photocraft", name: "PhotoCraft", time: "2d" },
];

const blur = (p: number) =>
  p > 0 && p < 1 ? `blur(${2 * Math.sin(Math.PI * p)}px)` : undefined;
const st = (t: number, click: number, done: number): 0 | 1 | 2 =>
  t < s(click) ? 0 : t < s(done) ? 1 : 2;

function Scene({ t, pad = false }: { t: number; pad?: boolean }) {
  const setup = rise(t, s(T.rowClick + 0.05), ms(250));
  const connected = rise(t, s(T.connected), ms(250));
  const storeP = rise(t, s(T.toStore), ms(220));
  const workP = rise(t, s(T.toWork), ms(240));
  const figRow = rise(t, s(T.figRecent), ms(300));
  const mailP = rise(t, s(T.toMail), ms(260));
  const t3P = rise(t, s(T.toT3), ms(260));

  const a11y = {
    tab: rise(t, s(T.a11yTab), ms(260)),
    panel: rise(t, s(T.a11yPanel), ms(260)),
    flags: [0, 1, 2].map((i) => rise(t, s(T.flags) + ms(70) * i, ms(280))),
    m: {
      head: rise(t, s(T.a11yPanel + 0.06), ms(240)),
      cards: [0, 1, 2].map((i) =>
        rise(t, s(T.a11yCards) + ms(70) * i, ms(300)),
      ),
      toggle: rise(t, s(T.toggle), ms(200), EASE_IN_OUT),
    },
  };
  const drawer =
    rise(t, s(T.drawerIn), ms(420), DRAWER) *
    (1 - rise(t, s(T.drawerOut), ms(300), DRAWER));
  const rows = [0, 1, 2].map((i) =>
    rise(t, s(T.drawerIn + 0.15) + ms(40) * i, ms(260)),
  );
  const prio = rise(t, s(T.regroup), ms(650), EASE_IN_OUT);
  const compose = rise(t, s(T.composeIn), ms(420), DRAWER);
  const seg = rise(t, s(T.seg), ms(320));
  const t3m = {
    pill: rise(t, s(T.pill), ms(260), EASE_IN_OUT),
    out: rise(t, s(T.board), ms(180)),
    cols: [0, 1, 2].map((i) =>
      rise(t, s(T.board + 0.04) + ms(60) * i, ms(300)),
    ),
  };
  // cards follow their column: [col, index in column]
  const slots: [number, number][] = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
    [2, 0],
  ];
  const cards = slots.map(([c, k]) =>
    rise(t, s(T.board + 0.12) + ms(60) * c + ms(60) * k, ms(300)),
  );

  const chatFig: ChatState = {
    typed: t < s(T.send1) ? typed(F_PROMPT, t, T.type1) : "",
    sent: F_PROMPT,
    sentP: rise(t, s(T.sent1), ms(300)),
    working: t >= s(T.working1) ? 1 : 0,
    reply: F_REPLY,
    replyP: rise(t, s(T.reply1), ms(300)),
  };
  const chatT3: ChatState = {
    typed: t < s(T.send2) ? typed(T_PROMPT, t, T.type2) : "",
    sent: T_PROMPT,
    sentP: rise(t, s(T.sent2), ms(300)),
    working: t >= s(T.working2) ? 1 : 0,
    reply: T_REPLY,
    replyP: rise(t, s(T.reply2), ms(300)),
  };

  const recent: RecentRow[] =
    t < s(T.figRecent)
      ? RECENT
      : [
          { id: "figcraft", name: "FigCraft", time: "now", enter: figRow },
          ...RECENT,
        ];
  const rowY = (i: number) => 169 + 25.8 * (i + figRow);
  const tabs = [
    { id: "figcraft", name: "FigCraft" },
    ...(t > s(T.mailClick)
      ? [
          {
            id: "mail",
            name: "Mail",
            enter: rise(t, s(T.mailClick + 0.05), ms(260)),
          },
        ]
      : []),
    ...(t > s(T.t3Click)
      ? [
          {
            id: "t3",
            name: "T3 Code",
            enter: rise(t, s(T.t3Click + 0.05), ms(260)),
          },
        ]
      : []),
  ];
  const active = t3P > 0.5 ? "t3" : mailP > 0.5 ? "mail" : "figcraft";
  const near = (c: number) => t > s(c - 0.25) && t < s(c + 0.3);
  const hover = near(T.mailClick) ? "mail" : near(T.t3Click) ? "t3" : undefined;

  const pPath: P[] = [
    [0, 590, 372],
    [0.6, 566, 347],
    [1.9, 614, 346],
    [3.5, 420, 300],
    [4.05, 260, 260],
    [5.35, 260, 260],
    [13.75, 300, 330],
    [14.2, 80, rowY(0)],
    [15.7, 936, 15],
    [16.9, 963, 171],
    [18.9, 963, 277],
    [21.9, 300, 330],
    [22.35, 80, rowY(1)],
  ];
  const ptr = pointer(t, pPath);
  const ptrO = Math.max(
    vis(t, -1, 2.45),
    vis(t, 2.85, 6.0),
    vis(t, 13.65, 19.9),
    vis(t, 21.8, 22.85),
  );
  const clicks = [
    T.rowClick,
    T.contClick,
    T.getClick,
    T.openClick,
    T.mailClick,
    T.modsClick,
    T.prioClick,
    T.dockClick,
    T.t3Click,
  ];
  const ptrPress = clicks.reduce((a, c) => a * press(t, s(c)), 1);

  const { fu, fv, z } = cam(t, KEYS, pad);
  const [fx, fy] = px(fu, fv);
  const oFig = 1 - mailP;
  const oMail = mailP * (1 - t3P);
  const getState = st(t, T.getClick, T.gotIt);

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
        <Backdrop t={t} k={"hero"} />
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
                      mail={2}
                      getPress={1}
                      openPress={1}
                      featured={
                        <FigTile
                          f={t}
                          state={getState}
                          press={press(
                            t,
                            s(getState === 2 ? T.openClick : T.getClick),
                          )}
                        />
                      }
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
                          <ClaudePane f={t} chat={chatFig} />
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
                          <ClaudePane f={t} chat={{ typed: "" }} />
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
                          <ClaudePane f={t} chat={chatT3} />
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
                        background: "#1a1a1a",
                        overflow: "hidden",
                      }}
                    >
                      <TabBar
                        tabs={tabs}
                        active={active}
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
                        {oFig > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: oFig,
                              filter: blur(mailP),
                            }}
                          >
                            <FigCraft a11y={a11y} />
                          </div>
                        )}
                        {oMail > 0 && (
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              opacity: oMail,
                              filter: blur(mailP < 1 ? mailP : t3P),
                            }}
                          >
                            <MailDark prio={prio} compose={compose} />
                            <ModsDrawer3
                              f={t}
                              p={drawer}
                              rows={rows}
                              state={[
                                st(t, T.prioClick, T.prioAdded),
                                0,
                                st(t, T.dockClick, T.dockAdded),
                              ]}
                              press={[
                                press(t, s(T.prioClick)),
                                1,
                                press(t, s(T.dockClick)),
                              ]}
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
                            <T3Board
                              f={t}
                              seg={seg}
                              board={t3m.out}
                              cards={cards}
                              m={t3m}
                            />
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

const SPLITS: [string, number, number][] = [
  ["connect", 0, 2.4],
  ["store", 2.4, 6.2],
  ["figcraft", 6.2, 13.95],
  ["mail", 13.95, 22.1],
  ["t3code", 22.1, T.end],
];
const BEATS: Beat[] = SPLITS.map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene t={f + s(a)} />,
}));
// Start the homepage at the first customization with FigCraft already open.
const PADDED_BEATS: Beat[] = SPLITS.filter(
  ([name]) => name !== "connect" && name !== "store",
).map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene t={f + s(a)} pad />,
}));

export const V6: Video = {
  slug: "hero-desktop",
  version: "v7",
  beats: BEATS,
  background: "#0a0a0a",
};
// Same film with padded framing: the app always sits inside the gradient (12-18).
export const V8: Video = {
  slug: "hero-desktop",
  version: "v8",
  beats: PADDED_BEATS,
  background: "#0a0a0a",
};

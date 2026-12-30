import { GENTLE, ms, rise } from "../../kit/Scene";
import type { Beat, Video } from "../film";
import { C0, cam, OX, OY, px, s, SCALE, typed } from "../hero-desktop/index";
import type { Key } from "../hero-desktop/index";
import {
  CHAT_W,
  Sidebar,
  SIDEBAR_W,
  TabBar,
  TABBAR_H,
  WIN,
  Window,
} from "../hero-desktop/ui";
import type { RecentRow } from "../hero-desktop/ui";
import { Backdrop } from "../kit";
import { CalendarApp, ClaudeChat, Docs, Tasks } from "./real";

// v6: v5 with the prompt typed in a close-up on the composer (as v4), then one move out to the
// chat + app frame, which holds for the rest. Highlight stroke thinned to HL_W (0.8).
const TYPE: [number, number, number] = [300, 452, 2.0]; // close-up on the composer
const WORK: [number, number, number] = [587, 232, 1.33]; // chat + app, tabs through the 2 PM event
const KEYS: Key[] = [
  [0, ...C0, 1.0],
  [0.5, ...C0, 1.0],
  [1.1, ...TYPE, GENTLE],
  [2.9, ...TYPE],
  [3.6, ...WORK, GENTLE],
];

const T = {
  type: [1.15, 2.7] as const,
  send: 2.85,
  sent: 3.6,
  work: 3.7,
  docs: 4.0,
  docsOk: 4.3,
  docsOut: 5.6,
  tasksTab: 5.85,
  task: [6.15, 6.4, 6.65] as const,
  tasksOut: 8.0,
  calTab: 8.2,
  cal: 8.5,
  event: 8.7,
  calOut: 10.2,
  reply: 10.45,
  end: 13.2,
};
const PROMPT =
  "Turn the follow-ups in my Orbit launch notes into tasks and put the review on my calendar";
const REPLY =
  "Done. I added 3 tasks from your Orbit launch notes and booked the feedback review for today at 2 PM.";
const TABS = [
  { id: "docs", name: "Docs" },
  { id: "tasks", name: "Tasks" },
  { id: "calendar", name: "Calendar" },
];
const RECENT: RecentRow[] = [
  { id: "docs", name: "Agent-Native Docs", time: "now" },
  { id: "tasks", name: "Agent-Native Tasks", time: "now" },
  { id: "calendar", name: "Agent-Native Calendar", time: "now" },
  { id: "mail", name: "Agent-Native Mail", time: "3h" },
  { id: "t3", name: "T3 Code", time: "5h" },
  { id: "figcraft", name: "FigCraft", time: "1d" },
];

const blur = (p: number) =>
  p > 0 && p < 1 ? `blur(${2 * Math.sin(Math.PI * p)}px)` : undefined;

function Scene({ t, pad = false }: { t: number; pad?: boolean }) {
  const r = (a: number, d = 280) => rise(t, s(a), ms(d));
  const tasksP = r(T.tasksTab, 260);
  const calP = r(T.calTab, 260);
  const add = T.task.map((a) => r(a + 0.05, 340));
  const hl = (a: number, b: number) => r(a, 200) * (1 - r(b, 250));
  const hDocs = hl(T.docsOk, T.docsOut);
  const hTasks = hl(T.tasksTab, T.tasksOut);
  const hCal = hl(T.calTab, T.calOut);
  const tabHl =
    hCal > 0
      ? { id: "calendar", p: hCal }
      : hTasks > 0
        ? { id: "tasks", p: hTasks }
        : { id: "docs", p: hDocs };
  const rows = [
    {
      app: "docs",
      title: "Docs · Got content page",
      outcome: t >= s(T.docsOk) ? "Read only" : undefined,
      p: r(T.docs),
      hl: hl(T.docs, T.docsOut),
    },
    ...T.task.map((a) => ({
      app: "tasks",
      title: "Tasks · Created task",
      p: r(a),
      hl: hl(a, T.tasksOut),
    })),
    {
      app: "calendar",
      title: "Calendar · Created event",
      p: r(T.cal),
      hl: hl(T.cal, T.calOut),
    },
  ];
  const used = [
    { id: "docs", name: "Docs", p: r(T.docs) },
    { id: "tasks", name: "Tasks", p: r(T.task[0]) },
    { id: "calendar", name: "Calendar", p: r(T.cal) },
  ];
  const active = calP > 0.5 ? "calendar" : tasksP > 0.5 ? "tasks" : "docs";
  const replyP = r(T.reply, 320);
  const timer = Math.max(
    1,
    Math.floor((Math.min(t, s(T.reply)) - s(T.work)) / 30) + 1,
  );

  const { fu, fv, z } = cam(t, KEYS, pad);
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
        <Backdrop t={t} k={"agent"} />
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
            <Sidebar nav="none" recent={RECENT} />
            <ClaudeChat
              f={t}
              typed={t < s(T.send) ? typed(PROMPT, t, T.type) : ""}
              sent={PROMPT}
              sentP={r(T.sent, 300)}
              used={used}
              rows={rows}
              working={r(T.work, 260)}
              timer={timer}
              reply={REPLY}
              replyP={replyP}
              hero={r(T.send, 220)}
            />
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
              <TabBar tabs={TABS} active={active} hl={tabHl} />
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
                {tasksP < 1 && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      opacity: 1 - tasksP,
                    }}
                  >
                    <Docs
                      review="Feedback review with the beta group, Thursday 2 PM"
                      hl={hl(T.docsOk + 0.05, T.docsOut)}
                    />
                  </div>
                )}
                {tasksP > 0 && calP < 1 && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      opacity: tasksP * (1 - calP),
                      filter: blur(tasksP < 1 ? tasksP : calP),
                    }}
                  >
                    <Tasks
                      add={add}
                      reviewDue="Today"
                      hl={hl(T.task[0] + 0.05, T.tasksOut)}
                    />
                  </div>
                )}
                {calP > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      opacity: calP,
                      filter: blur(calP),
                    }}
                  >
                    <CalendarApp
                      p={r(T.event, 440)}
                      day={4}
                      hl={hl(T.event + 0.15, T.calOut)}
                    />
                  </div>
                )}
              </div>
            </div>
          </Window>
        </div>
      </div>
    </div>
  );
}

const SPLITS: [string, number, number][] = [
  ["prompt", 0, 3.6],
  ["docs", 3.6, 5.75],
  ["tasks", 5.75, 8.1],
  ["calendar", 8.1, 10.4],
  ["done", 10.4, T.end],
];
const BEATS: Beat[] = SPLITS.map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene t={f + s(a)} />,
}));
const PADDED_BEATS: Beat[] = SPLITS.map(([name, a, b]) => ({
  name,
  len: s(b) - s(a),
  C: ({ f }: { f: number }) => <Scene t={f + s(a)} pad />,
}));

export const V6: Video = {
  slug: "one-agent",
  version: "v8",
  beats: BEATS,
  background: "#0a0a0a",
};
// Same film with padded framing: the app always sits inside the gradient (12-18).
export const V9: Video = {
  slug: "one-agent",
  version: "v9",
  beats: PADDED_BEATS,
  background: "#0a0a0a",
};

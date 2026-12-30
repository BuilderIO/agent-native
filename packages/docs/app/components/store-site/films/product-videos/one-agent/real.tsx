import {
  IconArrowUp,
  IconBooks,
  IconCalendar,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconFileText,
  IconHammer,
  IconHome,
  IconInbox,
  IconLayoutGrid,
  IconLayoutSidebar,
  IconListCheck,
  IconLock,
  IconMessageCircle,
  IconMicrophone,
  IconPaperclip,
  IconPencil,
  IconPlug,
  IconPlus,
  IconSearch,
  IconSettings,
  IconStar,
  IconX,
} from "@tabler/icons-react";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import {
  AppIcon,
  CHAT_W,
  ClaudeMark,
  HL_W,
  hlStyle,
  SIDEBAR_W,
  Spinner,
  TABBAR_H,
} from "../hero-desktop/ui";

// v3: matched to agent-native-desktop main (2026-12-17).
// Chat skin: sidebarAppearance.css [data-sidebar-style="claude"] (dark). Tool rows: describeAppTool
// titles ("{App} · {Action}") in a work log under "Working for …". App chips above the sent message:
// MessageAppChips (apps the agent used). Apps: Agent-Native Docs, Tasks, Calendar.

const C = {
  bg: "#191919",
  card: "#303030",
  fg: "#eeeeee",
  muted: "#aaa9a6",
  border: "#424240",
  bubble: "#30302f",
  action: "#d97757",
  secondary: "#2c2c2b",
};

export type Row = {
  app: string;
  title: string;
  outcome?: string | undefined;
  p: number;
  hl?: number | undefined;
};

function AppTag({ id, name, p = 1 }: { id: string; name: string; p?: number }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 16,
        padding: "0 5px 0 2.5px",
        borderRadius: 4.5,
        background: C.secondary,
        border: `0.5px solid ${C.border}`,
        fontSize: 8.4,
        fontWeight: 550,
        color: C.fg,
        whiteSpace: "nowrap",
        opacity: p,
        transform: `scale(${0.85 + 0.15 * p})`,
      }}
    >
      <span style={{ marginRight: 3, display: "flex" }}>
        <AppIcon id={id} size={10} radius={2.5} />
      </span>
      {name}
    </span>
  );
}

/** Launcher chat, Claude style. `hero` 0→1 fades the empty state out once a message is sent. */
export function ClaudeChat({
  f,
  typed,
  sent,
  sentP,
  used,
  rows,
  working,
  timer,
  reply,
  replyP,
  hero,
}: {
  f: number;
  timer: number;
  typed: string;
  sent: string;
  sentP: number;
  used: { id: string; name: string; p: number }[];
  rows: Row[];
  working: number;
  reply: string;
  replyP: number;
  hero: number;
}) {
  const shown = rows.filter((r) => r.p > 0);
  return (
    <div
      style={{
        position: "absolute",
        left: SIDEBAR_W,
        top: 0,
        width: CHAT_W,
        bottom: 0,
        background: C.bg,
        borderRight: "0.5px solid #2e2e2d",
        color: C.fg,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: TABBAR_H,
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "0 10px",
        }}
      >
        <ClaudeMark size={12} />
        <span style={{ fontSize: 11, fontWeight: 600 }}>Claude</span>
        <div style={{ flex: 1 }} />
        <IconPencil size={11} stroke={1.6} color={C.muted} />
        <IconX
          size={11}
          stroke={1.6}
          color={C.muted}
          style={{ marginLeft: 6 }}
        />
      </div>
      {hero < 1 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 190,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: 1 - hero,
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 17,
          }}
        >
          <ClaudeMark size={20} /> What can I help with?
        </div>
      )}
      {sentP > 0 && (
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 40,
            width: 204,
            opacity: sentP,
            transform: `translateY(${(1 - sentP) * 8}px)`,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 3,
              height: 16,
              marginBottom: 4,
            }}
          >
            {used.map((u) =>
              u.p > 0 ? (
                <AppTag key={u.id} id={u.id} name={u.name} p={u.p} />
              ) : null,
            )}
          </div>
          <div
            style={{
              padding: "7px 10px",
              borderRadius: 13,
              background: C.bubble,
              fontSize: 10,
              lineHeight: 1.4,
            }}
          >
            {sent}
          </div>
        </div>
      )}
      {working > 0 && (
        <div
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            top: 124,
            opacity: working,
          }}
        >
          <div
            style={{
              height: 18,
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 9,
              color: C.muted,
              borderBottom: `0.5px solid ${C.border}`,
              paddingBottom: 4,
            }}
          >
            {replyP < 1 ? <Spinner f={f} size={8} color={C.muted} /> : null}
            {replyP < 1 ? `Working for ${timer}s` : `Worked for ${timer}s`}
          </div>
          {shown.map((r, i) => (
            <div
              key={i}
              style={{
                position: "relative",
                marginTop: 6,
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                opacity: r.p,
                transform: `translateY(${(1 - r.p) * 5}px)`,
              }}
            >
              {(r.hl ?? 0) > 0 && (
                <span
                  style={{
                    position: "absolute",
                    inset: "-1.5px -5px",
                    borderRadius: 5,
                    ...hlStyle(r.hl ?? 0),
                  }}
                />
              )}
              <IconHammer
                size={9}
                stroke={2}
                color={C.muted}
                style={{ marginTop: 1.5, flex: "none" }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 9.2, color: C.fg, lineHeight: 1.35 }}>
                  {r.title}
                </div>
                {r.outcome && (
                  <div style={{ fontSize: 8, color: C.muted, marginTop: 1 }}>
                    {r.outcome}
                  </div>
                )}
              </div>
              <span
                style={{
                  fontSize: 7.4,
                  color: "#7d7c79",
                  flex: "none",
                  marginTop: 1.5,
                }}
              >
                9:42 AM
              </span>
            </div>
          ))}
        </div>
      )}
      {replyP > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 16,
            top: 262,
            fontSize: 10,
            lineHeight: 1.5,
            opacity: replyP,
            transform: `translateY(${(1 - replyP) * 6}px)`,
          }}
        >
          {reply}
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 10,
          bottom: 10,
          height: 70,
          borderRadius: 13,
          background: C.card,
          border: `0.5px solid ${C.border}`,
          boxShadow: "0 2px 5px rgba(32,31,26,.05)",
          padding: "9px 11px",
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            lineHeight: 1.4,
            color: typed ? C.fg : "#8a8986",
            height: 30,
            overflow: "hidden",
          }}
        >
          {typed || "Ask anything"}
          {typed && (
            <span
              style={{
                display: "inline-block",
                width: 1.2,
                height: 11,
                marginLeft: 1,
                verticalAlign: "-2px",
                background: C.fg,
                opacity: Math.floor(f / 14) % 2 ? 0 : 1,
              }}
            />
          )}
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 8,
            bottom: 7,
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: C.muted,
          }}
        >
          <IconPaperclip size={11} stroke={1.6} />
          <div style={{ flex: 1 }} />
          <IconMicrophone size={11} stroke={1.6} />
          <div
            style={{
              width: 21,
              height: 21,
              borderRadius: 6.5,
              background: C.action,
              opacity: typed ? 1 : 0.45,
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconArrowUp size={11} stroke={2.4} color="#fff" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Agent-Native Docs (gallery/content-2-1.webp) ───────────────────────────

const L = {
  side: "#1a1a19",
  line: "#2a2a28",
  text: "#ebebea",
  sub: "#9b9a95",
  faint: "#6f6e69",
  sel: "#1e2a40",
};

function Nav({
  y,
  icon,
  label,
  sel,
}: {
  y: number;
  icon: ReactNode;
  label: string;
  sel?: boolean;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 6,
        right: 6,
        top: y,
        height: 15,
        borderRadius: 4,
        background: sel ? L.sel : undefined,
        display: "flex",
        alignItems: "center",
        gap: 5,
        paddingLeft: 5,
        fontSize: 7,
        color: sel ? "#8fb2f5" : L.text,
      }}
    >
      {icon}
      {label}
    </div>
  );
}
const head = (y: number, t: string) => (
  <div
    style={{
      position: "absolute",
      left: 11,
      top: y,
      fontSize: 5.6,
      letterSpacing: "0.06em",
      fontWeight: 600,
      color: L.faint,
    }}
  >
    {t}
  </div>
);

export function Docs({
  review = "Feedback review with the beta group, Friday 2 PM",
  hl = 0,
}: { review?: string; hl?: number } = {}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#141414",
        color: L.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 128,
          background: L.side,
          borderRight: `0.5px solid ${L.line}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 7,
            top: 8,
            width: 82,
            height: 15,
            borderRadius: 4,
            background: "#262624",
            display: "flex",
            alignItems: "center",
            gap: 3,
            padding: "0 5px",
            fontSize: 6.4,
            color: L.sub,
          }}
        >
          <IconSearch size={6.5} /> Search or …{" "}
          <span style={{ marginLeft: "auto", fontSize: 5.4 }}>⌘K</span>
        </div>
        <IconInbox
          size={8}
          color={L.sub}
          style={{ position: "absolute", left: 96, top: 11.5 }}
        />
        <IconLayoutSidebar
          size={8}
          color={L.sub}
          style={{ position: "absolute", left: 111, top: 11.5 }}
        />
        <div
          style={{
            position: "absolute",
            left: 7,
            top: 30,
            display: "flex",
            gap: 2,
            padding: 2,
            borderRadius: 5,
            background: "#262624",
          }}
        >
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 3,
              background: "#2e2e2c",
              borderRadius: 3.5,
              padding: "2px 5px",
              fontSize: 6.6,
            }}
          >
            <IconHome size={6.5} /> Home
          </span>
          <span style={{ padding: "2px 4px", display: "flex" }}>
            <IconMessageCircle size={6.5} color={L.sub} />
          </span>
          <span style={{ padding: "2px 4px", display: "flex" }}>
            <IconCalendar size={6.5} color={L.sub} />
          </span>
        </div>
        <Nav y={52} icon={<IconPlus size={7} />} label="New note" />
        <Nav y={67} icon={<IconMessageCircle size={7} />} label="New chat" />
        <Nav y={82} icon={<IconBooks size={7} />} label="Library" />
        <Nav y={97} icon={<IconPlug size={7} />} label="Connections" />
        {head(120, "RECENTS")}
        <Nav
          y={130}
          icon={<IconFileText size={7} color="#8fb2f5" />}
          label="Orbit launch notes"
          sel
        />
        <Nav
          y={145}
          icon={<IconFileText size={7} color={L.sub} />}
          label="Weekly sync"
        />
        {head(168, "FAVORITES")}
        {head(186, "TEAMSPACES")}
        <Nav
          y={196}
          icon={<IconFileText size={7} color={L.sub} />}
          label="Launch plan"
        />
        <Nav
          y={211}
          icon={<IconFileText size={7} color={L.sub} />}
          label="Beta program"
        />
        {head(234, "PRIVATE")}
        {[
          "Planning notes 24",
          "Planning notes 23",
          "Reading list",
          "Interview notes",
        ].map((t, i) => (
          <Nav
            key={t}
            y={244 + i * 15}
            icon={<IconFileText size={7} color={L.sub} />}
            label={t}
          />
        ))}
        <div
          style={{
            position: "absolute",
            left: 12,
            bottom: 12,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 7,
            color: L.text,
          }}
        >
          <IconPlus size={7} /> New page
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 128,
          right: 0,
          top: 0,
          height: 24,
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "0 10px",
          fontSize: 7,
          color: L.text,
        }}
      >
        Orbit launch notes
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            color: L.sub,
          }}
        >
          <IconLock size={6.5} /> Private <IconChevronDown size={5.5} />
        </span>
        <div style={{ flex: 1 }} />
        <span style={{ color: L.faint, fontSize: 6.4 }}>Edited yesterday</span>
        <span style={{ color: L.sub }}>Share</span>
        <IconStar size={7.5} color={L.sub} />
      </div>
      <div style={{ position: "absolute", left: 172, right: 44, top: 58 }}>
        <div
          style={{ fontSize: 21, fontWeight: 600, letterSpacing: "-0.02em" }}
        >
          Orbit launch notes
        </div>
        <div style={{ marginTop: 18, fontSize: 11.5, fontWeight: 600 }}>
          Decisions
        </div>
        <div style={{ marginTop: 7, fontSize: 8.6, lineHeight: 1.6 }}>
          We launch on January 12 with the guided product tour. Beta pricing
          stays until the end of February, and partners get early access the
          week before launch.
        </div>
        <div style={{ position: "relative" }}>
          {hl > 0 && (
            <span
              style={{
                position: "absolute",
                left: -7,
                right: -4,
                top: -5,
                bottom: -6,
                borderRadius: 6,
                ...hlStyle(hl),
              }}
            />
          )}
          <div
            style={{
              position: "relative",
              marginTop: 16,
              fontSize: 11.5,
              fontWeight: 600,
            }}
          >
            Follow-ups
          </div>
          {[
            "Send the launch invitations today",
            "Share the product tour with partners by Friday",
            review,
          ].map((t) => (
            <div
              key={t}
              style={{ marginTop: 6, display: "flex", gap: 7, fontSize: 8.6 }}
            >
              <span style={{ color: L.sub }}>•</span>
              {t}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16, fontSize: 11.5, fontWeight: 600 }}>
          Open questions
        </div>
        <div
          style={{ marginTop: 7, fontSize: 8.6, lineHeight: 1.6, color: L.sub }}
        >
          Do we record the tour or run it live for the first cohort?
        </div>
      </div>
    </div>
  );
}

// ─── Agent-Native Tasks (templates/tasks, en-US strings) ────────────────────

type Task = { title: string; due: string; red?: boolean };
const OLD: Task[] = [
  { title: "Draft the launch blog post", due: "Dec 21" },
  { title: "Update pricing page for beta", due: "Dec 22" },
  { title: "Record the onboarding video", due: "Jan 6" },
];
const NEW: Task[] = [
  { title: "Send the launch invitations", due: "Today", red: true },
  { title: "Share the product tour with partners", due: "Fri, Dec 18" },
  { title: "Feedback review with the beta group", due: "Fri, Dec 18" },
];
const TR = 23;

/** `add[i]` 0→1: task i the agent creates. */
export function Tasks({
  add,
  reviewDue,
  hl = 0,
}: {
  add: number[];
  reviewDue?: string;
  hl?: number;
}) {
  const n = add.reduce((a, p) => a + p, 0);
  const line = (t: Task, y: number, e: number, fresh: boolean) => (
    <div
      key={t.title}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        height: TR,
        borderBottom: `0.5px solid ${L.line}`,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 8px",
        fontSize: 8.2,
        background: fresh
          ? `rgba(96,140,230,${0.07 * (1 - e) + 0.03})`
          : undefined,
        opacity: fresh ? e : 1,
        transform: fresh ? `translateY(${(1 - e) * -6}px)` : undefined,
      }}
    >
      <span
        style={{
          width: 9,
          height: 9,
          borderRadius: 99,
          border: "0.8px solid #5a5955",
          flex: "none",
        }}
      />
      <span style={{ flex: 1 }}>{t.title}</span>
      <span
        style={{ width: 70, fontSize: 7.6, color: t.red ? "#ff9b73" : L.sub }}
      >
        {t.due}
      </span>
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#141414",
        color: L.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 112,
          background: L.side,
          borderRight: `0.5px solid ${L.line}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 10,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 8,
            fontWeight: 600,
          }}
        >
          <AppIcon id="tasks" size={11} radius={3} /> Tasks
        </div>
        <Nav y={32} icon={<IconSearch size={7} />} label="Search" />
        <Nav y={50} icon={<IconInbox size={7} />} label="Inbox" />
        <Nav y={65} icon={<IconListCheck size={7} />} label="Tasks" sel />
        <Nav y={80} icon={<IconLayoutGrid size={7} />} label="Fields" />
        <Nav y={550 - 26} icon={<IconSettings size={7} />} label="Settings" />
      </div>
      <div
        style={{ position: "absolute", left: 112, right: 0, top: 0, bottom: 0 }}
      >
        <div
          style={{
            position: "absolute",
            left: 22,
            top: 22,
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: "-0.02em",
          }}
        >
          Tasks
        </div>
        <div
          style={{
            position: "absolute",
            left: 22,
            top: 44,
            fontSize: 7.6,
            color: L.sub,
          }}
        >
          Manage your task list, drag to reorder, or ask chat to add reminders.
        </div>
        <div
          style={{
            position: "absolute",
            left: 22,
            right: 22,
            top: 64,
            height: 20,
            borderRadius: 5,
            border: `0.5px solid ${L.line}`,
            display: "flex",
            alignItems: "center",
            gap: 5,
            padding: "0 7px",
            fontSize: 7.8,
            color: L.faint,
          }}
        >
          <IconPlus size={7.5} /> Add a task...
          <div style={{ flex: 1 }} />
          <span
            style={{
              fontSize: 7,
              color: L.sub,
              display: "flex",
              alignItems: "center",
              gap: 3,
            }}
          >
            Show all{" "}
            <span
              style={{
                width: 13,
                height: 7.5,
                borderRadius: 99,
                background: "#3a3a38",
                position: "relative",
              }}
            >
              <i
                style={{
                  position: "absolute",
                  left: 1,
                  top: 1,
                  width: 5.5,
                  height: 5.5,
                  borderRadius: 9,
                  background: "#fff",
                }}
              />
            </span>
          </span>
        </div>
        <div style={{ position: "absolute", left: 22, right: 22, top: 94 }}>
          <div
            style={{
              height: 16,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "0 8px",
              fontSize: 6.8,
              color: L.faint,
              borderBottom: `0.5px solid ${L.line}`,
            }}
          >
            <span style={{ width: 9 }} />
            <span style={{ flex: 1 }}>Task</span>
            <span style={{ width: 70 }}>Due date</span>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 16 }}>
            {hl > 0 && n > 0 && (
              <span
                style={{
                  position: "absolute",
                  left: -3,
                  right: -3,
                  top: 0,
                  height: n * TR,
                  borderRadius: 4,
                  zIndex: 2,
                  pointerEvents: "none",
                  boxShadow: hlStyle(hl).boxShadow,
                }}
              />
            )}
            {NEW.map((t0, i) => {
              const t =
                i === 2 && reviewDue
                  ? { ...t0, due: reviewDue, red: reviewDue === "Today" }
                  : t0;
              const before = add.slice(0, i).reduce((a, p) => a + p, 0);
              const added = add[i] ?? 0;
              return added > 0 ? line(t, before * TR, added, true) : null;
            })}
            {OLD.map((t, i) => line(t, (n + i) * TR, 1, false))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Agent-Native Calendar (gallery/calendar-2-1.webp) ──────────────────────

const DAYS = [
  "Sun 13",
  "Mon 14",
  "Tue 15",
  "Wed 16",
  "Thu 17",
  "Fri 18",
  "Sat 19",
];
const EV: [number, number, number, string, string][] = [
  [1, 9, 9.5, "Studio standup", "9 AM"],
  [1, 11, 12, "Materials review", "11 AM – 12 PM"],
  [2, 10, 10.75, "Print proof review", "10 – 10:45 AM"],
  [2, 13.5, 14.5, "Showroom walk", "1:30 – 2:30 PM"],
  [3, 9.5, 10, "Supplier check-in", "9:30 AM"],
  [3, 11, 12, "Prototype review", "11 AM – 12 PM"],
  [4, 9, 10, "Company All-Hands", "9 – 10 AM"],
  [4, 10, 11.5, "Studio critique", "10 – 11:30 AM"],
  [5, 9, 9.75, "Pilot readiness", "9 – 9:45 AM"],
  [5, 12, 13, "Friday studio lunch", "12 – 1 PM"],
];
const HOUR = 46;
const TOP = 62;
const START = 8;
const GUT = 34;

/** `p` 0→1: the event the agent creates, 2–3 PM on column `day` (5 = Fri, 4 = Thu/today). */
export function CalendarApp({
  p,
  day = 5,
  hl = 0,
}: {
  p: number;
  day?: number;
  hl?: number;
}) {
  const colW = (576 - GUT - 6) / 7;
  const y = (h: number) => TOP + (h - START) * HOUR;
  const block = (
    d: number,
    a: number,
    b: number,
    t: string,
    sub: string,
    extra?: CSSProperties,
  ) => (
    <div
      key={t}
      style={{
        position: "absolute",
        left: GUT + d * colW + 2,
        width: colW - 5,
        top: y(a) + 1,
        height: (b - a) * HOUR - 2,
        background: "#1b3048",
        borderLeft: "2px solid #4a90e2",
        borderRadius: 3,
        padding: "2px 4px",
        fontSize: 6.8,
        lineHeight: 1.25,
        color: "#cfe2fb",
        overflow: "hidden",
        ...extra,
      }}
    >
      <div
        style={{
          fontWeight: 500,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {t}
      </div>
      <div style={{ fontSize: 6, opacity: 0.7 }}>{sub}</div>
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#141414",
        color: "#ececec",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 6,
          top: 22,
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: "-0.02em",
        }}
      >
        December 2026
      </div>
      <div
        style={{
          position: "absolute",
          right: 10,
          top: 8,
          display: "flex",
          gap: 6,
          alignItems: "center",
          fontSize: 7.4,
          color: "#b5b5b5",
        }}
      >
        <IconMessageCircle size={8} />
        <span
          style={{
            border: "0.5px solid #333336",
            borderRadius: 3,
            padding: "2px 5px",
            display: "flex",
            alignItems: "center",
            gap: 2,
          }}
        >
          Week <IconChevronDown size={6} />
        </span>
        <span
          style={{
            border: "0.5px solid #333336",
            borderRadius: 3,
            padding: "2px 5px",
          }}
        >
          Today
        </span>
        <IconChevronLeft size={8} />
        <IconChevronRight size={8} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: TOP - 18,
          height: 18,
          borderBottom: "0.5px solid #262628",
          display: "flex",
          paddingLeft: GUT,
          fontSize: 7.4,
          color: "#a8a8a8",
        }}
      >
        {DAYS.map((d, i) => (
          <div
            key={d}
            style={{ width: colW, textAlign: "center", lineHeight: "18px" }}
          >
            {i === 4 ? (
              <>
                Thu{" "}
                <span
                  style={{
                    background: "#e5484d",
                    color: "#fff",
                    borderRadius: 99,
                    padding: "1px 3.5px",
                    fontSize: 6.6,
                  }}
                >
                  17
                </span>
              </>
            ) : (
              d
            )}
          </div>
        ))}
      </div>
      {Array.from({ length: 11 }, (_, k) => START + k).map((h) => (
        <Fragment key={h}>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: GUT - 5,
              top: y(h) - 4,
              textAlign: "right",
              fontSize: 6.2,
              color: "#777",
            }}
          >
            {h <= 11 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
          </div>
          <div
            style={{
              position: "absolute",
              left: GUT,
              right: 6,
              top: y(h),
              height: 0.5,
              background: "#1f1f21",
            }}
          />
        </Fragment>
      ))}
      <div
        style={{
          position: "absolute",
          left: GUT,
          right: 6,
          top: y(8.55),
          height: 0.8,
          background: "#e5484d",
          opacity: 0.7,
        }}
      />
      {EV.map(([d, a, b, t, sub]) => block(d, a, b, t, sub))}
      {p > 0 &&
        block(day, 14, 15, "Orbit feedback review", "2 – 3 PM", {
          opacity: p,
          transform: `translateY(${(1 - p) * -8}px) scale(${0.95 + 0.05 * p})`,
          background: "#24406a",
          boxShadow:
            hl > 0
              ? `0 0 0 ${HL_W}px rgba(217,119,87,${0.95 * hl})`
              : `0 0 0 ${1.5 * p}px rgba(74,144,226,${0.5 * (1 - p) + 0.15})`,
        })}
    </div>
  );
}

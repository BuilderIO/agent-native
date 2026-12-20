import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconLayoutSidebarRight,
  IconMail,
  IconMessageCircle,
  IconSearch,
  IconWorld,
} from "@tabler/icons-react";
import { Fragment } from "react";

import { at } from "../../kit/data";
import { EASE_IN_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Agent-Native Calendar, rebuilt from store-preview/apps/calendar.webp: week of Dec 6–12 2026, today
// Tue 8, PST gutter, 8:00 AM now-line, the crowded Tuesday 11 AM stack, Monday faded as past, right
// panel with Upcoming event + Useful shortcuts. Prompt: hide weekends. Sat/Sun collapse, Mon–Fri
// widen, and the Tuesday stack becomes readable; a Weekends switch appears next to the Week menu.

const PANEL = 142;
const GRID_W = 576 - PANEL;
const GUT = 36;
const TOP = 84;
const HOUR = 54;
const START = 8;
const DAYS = ["Sun 6", "Mon 7", "Tue 8", "Wed 9", "Thu 10", "Fri 11", "Sat 12"];
const y = (h: number) => TOP + (h - START) * HOUR;

// [day, start, end, title, time, lane, lanes, past?, tentative?]
type Ev = [
  number,
  number,
  number,
  string,
  string,
  number?,
  number?,
  boolean?,
  boolean?,
];
const EV: Ev[] = [
  [1, 9, 9.5, "Studio standup", "9 AM", 0, 1, true],
  [1, 11, 12, "Materials review", "11 AM – 12 PM", 0, 1, true],
  [1, 14, 15.5, "Field guide writing", "2 – 3:30 PM", 0, 1, true],
  [2, 10, 10.75, "Print proof review", "10 – 10:45 AM"],
  [2, 11, 12, "Kickoff", "11 AM – 12 PM", 0, 2],
  [2, 11, 12, "Sync", "11 AM – 12 PM", 1, 2],
  [2, 13.5, 14.5, "Showroom walk", "1:30 – 2:30 PM"],
  [3, 9.5, 10, "Supplier check-in", "9:30 AM"],
  [3, 11, 12, "Prototype review", "11 AM – 12 PM"],
  [3, 15, 16, "Cost sheet pass", "3 – 4 PM"],
  [4, 9, 10, "Company All-Hands", "9 – 10 AM", 0, 1, false, true],
  [4, 10, 11.5, "Studio critique", "10 – 11:30 AM"],
  [4, 14, 14.5, "Warehouse handoff", "2 – 2:30 PM"],
  [5, 9, 9.75, "Pilot readiness", "9 – 9:45 AM"],
  [5, 12, 13, "Friday studio lunch", "12 – 1 PM"],
];

const KIND: Record<string, "team" | "ext"> = {
  "Studio standup": "team",
  "Studio critique": "team",
  "Friday studio lunch": "team",
  "Pilot readiness": "team",
  "Print proof review": "ext",
  "Supplier check-in": "ext",
  "Warehouse handoff": "ext",
  "Showroom walk": "ext",
};
const KC = {
  team: ["#173a26", "#3fbf72", "#bdeccf"],
  ext: ["#3d2410", "#ef8f45", "#ffd6b3"],
} as const;
const mixc = (a: string, b: string, p: number) =>
  p <= 0
    ? a
    : p >= 1
      ? b
      : `color-mix(in srgb, ${b} ${(p * 100).toFixed(1)}%, ${a})`;

export function Week({
  wk,
  sw,
  hl,
  cp = () => 0,
  legend = 0,
  lhl = 0,
  tz = 0,
  thl = 0,
}: {
  wk: number;
  sw: number;
  hl: number;
  cp?: (i: number) => number;
  legend?: number;
  lhl?: number;
  tz?: number;
  thl?: number;
}) {
  // Time zones mod: a second gutter column for the London team (PST + 8h)
  const TZW = 25;
  const gut = GUT + TZW * tz;
  const inner = GRID_W - gut - 4;
  const base = inner / 7;
  const wkW = base * (1 - wk);
  const dW = (inner - 2 * wkW) / 5;
  const widths = DAYS.map((_, i) => (i === 0 || i === 6 ? wkW : dW));
  const lefts = widths.map(
    (_, i) => gut + widths.slice(0, i).reduce((a, b) => a + b, 0),
  );
  const now = y(8);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: GRID_W,
        bottom: 0,
        background: "#111112",
        color: "#ececec",
        overflow: "hidden",
        borderRight: "0.5px solid #262628",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: 8,
          top: 8,
          display: "flex",
          gap: 5,
          alignItems: "center",
          fontSize: 6.8,
          color: "#b5b5b5",
        }}
      >
        {tz > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 3,
              padding: "2px 5px",
              borderRadius: 4,
              border: "0.5px solid #333336",
              opacity: tz,
              transform: `translateY(${(1 - tz) * 3}px) scale(${0.94 + 0.06 * tz})`,
              ...ring(thl),
            }}
          >
            <IconWorld size={7} stroke={1.6} color="#b69cf0" /> London · 4:00 PM
          </span>
        )}
        {legend > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "2px 5px",
              borderRadius: 4,
              border: "0.5px solid #333336",
              opacity: legend,
              transform: `translateY(${(1 - legend) * 3}px) scale(${0.94 + 0.06 * legend})`,
              ...ring(lhl),
            }}
          >
            {[
              ["#4a90e2", "Focus"],
              [KC.team[1], "Team"],
              [KC.ext[1], "External"],
            ].map(([c, l]) => (
              <span
                key={l}
                style={{ display: "flex", alignItems: "center", gap: 2 }}
              >
                <i
                  style={{
                    width: 4.5,
                    height: 4.5,
                    borderRadius: 1.2,
                    background: c,
                  }}
                />
                {l}
              </span>
            ))}
          </span>
        )}
        {sw > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              padding: "2px 5px",
              borderRadius: 4,
              border: "0.5px solid #333336",
              opacity: sw,
              transform: `translateY(${(1 - sw) * 3}px) scale(${0.94 + 0.06 * sw})`,
              ...ring(hl),
            }}
          >
            Weekends
            <span
              style={{
                width: 13,
                height: 7.5,
                borderRadius: 99,
                background: `color-mix(in srgb, #3b82f6 ${(1 - wk) * 100}%, #3a3a3d)`,
                position: "relative",
              }}
            >
              <i
                style={{
                  position: "absolute",
                  left: 1 + 5.5 * (1 - wk),
                  top: 1,
                  width: 5.5,
                  height: 5.5,
                  borderRadius: 9,
                  background: "#fff",
                }}
              />
            </span>
          </span>
        )}
        <IconMessageCircle size={8} stroke={1.6} />
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 99,
            background: "#2a2a2d",
            display: "grid",
            placeItems: "center",
            fontSize: 5.6,
            fontWeight: 600,
          }}
        >
          D
        </span>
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
          left: 4,
          top: 26,
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: "-0.02em",
        }}
      >
        December 2026
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 46,
          height: 16,
          borderBottom: "0.5px solid #262628",
          fontSize: 6.6,
          color: "#a8a8a8",
        }}
      >
        <span
          style={{
            position: "absolute",
            left: 14 + TZW * tz,
            top: 4.5,
            fontSize: 5.2,
            color: "#7d7d7d",
          }}
        >
          PST
        </span>
        {tz > 0 && (
          <span
            style={{
              position: "absolute",
              left: 4,
              top: 4.5,
              fontSize: 5.2,
              color: "#b69cf0",
              opacity: tz,
            }}
          >
            GMT
          </span>
        )}
        {DAYS.map((d, i) => (
          <div
            key={d}
            style={{
              position: "absolute",
              left: lefts[i],
              width: widths[i],
              top: 3.5,
              textAlign: "center",
              whiteSpace: "nowrap",
              overflow: "hidden",
              opacity: i === 0 || i === 6 ? 1 - wk : 1,
            }}
          >
            {i === 2 ? (
              <>
                Tue{" "}
                <span
                  style={{
                    background: "#e5484d",
                    color: "#fff",
                    borderRadius: 99,
                    padding: "0.5px 3px",
                    fontSize: 5.8,
                  }}
                >
                  8
                </span>
              </>
            ) : (
              d
            )}
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: 4,
          top: 64,
          fontSize: 5.4,
          color: "#8a8a8a",
          border: "0.5px solid #2e2e31",
          borderRadius: 2,
          padding: "1px 3px",
        }}
      >
        All-day
      </div>
      {Array.from({ length: 9 }, (_, k) => START + k).map((h) => (
        <Fragment key={h}>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: gut - 6,
              top: y(h) - 3.5,
              textAlign: "right",
              fontSize: 5.6,
              color: "#777",
            }}
          >
            {h === 8
              ? ""
              : h <= 11
                ? `${h} AM`
                : h === 12
                  ? "12 PM"
                  : `${h - 12} PM`}
          </div>
          {tz > 0 && h !== 8 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                width: TZW - 2,
                top: y(h) - 3.5,
                textAlign: "right",
                fontSize: 5.4,
                color: "#b69cf0",
                opacity: tz,
              }}
            >
              {(h + 8) % 12 || 12} {h + 8 >= 12 && h + 8 < 24 ? "PM" : "AM"}
            </div>
          )}
          <div
            style={{
              position: "absolute",
              left: gut,
              right: 0,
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
          left: gut,
          right: 0,
          top: now,
          height: 0.6,
          background: "rgba(229,72,77,.35)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: lefts[2],
          width: widths[2],
          top: now - 0.4,
          height: 1.4,
          background: "#e5484d",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: at(lefts, 2) - 2.5,
          top: now - 2.5,
          width: 5,
          height: 5,
          borderRadius: 9,
          background: "#e5484d",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 3,
          top: now - 4.5,
          fontSize: 5.2,
          fontWeight: 600,
          color: "#fff",
          background: "#e5484d",
          borderRadius: 2,
          padding: "1px 2.5px",
        }}
      >
        8:00 AM
      </div>
      {EV.map(([d, a, b, title, time, lane = 0, lanes = 1, past, tent], ei) => {
        const kind = Object.hasOwn(KIND, title) ? KIND[title] : undefined;
        const k = kind ? cp(ei) : 0;
        const w = at(widths, d);
        const lw = (w - 5) / lanes;
        const step = lw;
        return (
          <div
            key={title}
            style={{
              position: "absolute",
              left: at(lefts, d) + 2 + lane * step,
              width: lw - 1.5,
              top: y(a) + 1,
              height: (b - a) * HOUR - 2,
              background: tent
                ? "#111112"
                : kind
                  ? mixc("#1b3048", KC[kind][0], k)
                  : "#1b3048",
              border: tent ? "0.6px dashed #4a90e2" : undefined,
              borderLeft: tent
                ? undefined
                : `2px solid ${kind ? mixc("#4a90e2", KC[kind][1], k) : "#4a90e2"}`,
              borderRadius: 2.5,
              padding: "2px 3.5px",
              fontSize: 6.2,
              lineHeight: 1.25,
              color: kind
                ? mixc(past ? "#8ea4bd" : "#cfe2fb", KC[kind][2], k)
                : past
                  ? "#8ea4bd"
                  : "#cfe2fb",
              overflow: "hidden",
              opacity: past ? 0.7 : 1,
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
              {title}
            </div>
            <div
              style={{
                fontSize: 5.4,
                opacity: 0.75,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {time}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Panel() {
  const row = (t: string, k: string[], bold = false) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 6,
        fontSize: 6.4,
        color: bold ? "#e5e5e5" : "#9a9a9a",
      }}
    >
      {t}
      <span style={{ display: "flex", gap: 2 }}>
        {k.map((x) => (
          <span
            key={x}
            style={{
              minWidth: 7,
              height: 7,
              padding: "0 1.5px",
              borderRadius: 1.5,
              background: "#26262a",
              fontSize: 5,
              display: "grid",
              placeItems: "center",
              color: "#b0b0b0",
            }}
          >
            {x}
          </span>
        ))}
      </span>
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        width: PANEL,
        bottom: 0,
        background: "#111112",
        color: "#ececec",
        padding: "0 8px",
      }}
    >
      <div
        style={{
          marginTop: 6,
          height: 14,
          borderRadius: 4,
          background: "#1f1f22",
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "0 6px",
          fontSize: 6.6,
          color: "#8a8a8a",
          marginRight: 16,
        }}
      >
        <IconSearch size={7} stroke={1.6} /> Search events
      </div>
      <IconLayoutSidebarRight
        size={8}
        stroke={1.6}
        color="#9a9a9a"
        style={{ position: "absolute", right: 7, top: 9 }}
      />
      <div style={{ marginTop: 8, fontSize: 7.4, fontWeight: 500 }}>
        Upcoming event
      </div>
      <div
        style={{
          marginTop: 12,
          fontSize: 6.8,
          fontWeight: 500,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        Print proof review <IconMail size={7.5} stroke={1.6} color="#9a9a9a" />
      </div>
      <div
        style={{ marginTop: 4, fontSize: 6, color: "#9a9a9a", lineHeight: 1.5 }}
      >
        10 – 10:45 AM 45min
        <br />
        Juniper Press
      </div>
      <div
        style={{ margin: "9px -8px 0", height: 0.5, background: "#262628" }}
      />
      <div style={{ marginTop: 9, fontSize: 7.4, fontWeight: 500 }}>
        Useful shortcuts
      </div>
      {row("Command menu", ["⌘", "K"])}
      {row("Toggle sidebar", ["`"])}
      {row("Show teammate calendar", ["P"])}
      {row("Go to date", ["."])}
      {row("All keyboard shortcuts", ["?"], true)}
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-calendar",
  version: "v3",
  app: { id: "calendar", name: "Calendar" },
  prompt: "Hide weekends in week view so my work days get more room",
  reply:
    "Week view now shows Monday to Friday. Turn weekends back on with the new Weekends switch.",
  recent: [
    { id: "calendar", name: "Agent-Native Calendar", time: "now" },
    { id: "mail", name: "Agent-Native Mail", time: "1h" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "3h" },
    { id: "t3", name: "T3 Code", time: "5h" },
    { id: "figcraft", name: "FigCraft", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.4,
  App: ({ T, r }) => {
    const sw = r(T.change, 260);
    const wk = r(T.change + 0.35, 650, EASE_IN_OUT);
    const hl = r(T.change + 0.05, 200) * (1 - r(T.change + 1.9, 260));
    return (
      <div style={{ position: "absolute", inset: 0, background: "#111112" }}>
        <Week wk={wk} sw={sw} hl={hl} />
        <Panel />
      </div>
    );
  },
};

export const CHANGE_CALENDAR_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_CALENDAR_PADDED = clip({ ...SPEC, version: "v4" }, true);

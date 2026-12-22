import {
  IconAdjustmentsHorizontal,
  IconBook,
  IconCalendarEvent,
  IconChevronLeft,
  IconChevronsUp,
  IconChevronUp,
  IconClock,
  IconDotsVertical,
  IconFlag,
  IconFocus2,
  IconHeart,
  IconHelp,
  IconHistory,
  IconHourglass,
  IconInbox,
  IconLayoutGrid,
  IconMessage,
  IconPalette,
  IconPlayerPlayFilled,
  IconPlus,
  IconRocket,
  IconSearch,
  IconSettings,
  IconSortAscending,
  IconSun,
  IconWebhook,
  IconClockPause,
} from "@tabler/icons-react";

import { at } from "../../kit/data";
import { EASE_IN_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Super Productivity, rebuilt from store-preview/apps/super-productivity.webp: Today list with
// estimates, projects (Field Guide / Exhibition Launch / Home Studio), priority and due flags.
// Prompt: show the quickest tasks first. A "Shortest first" sort chip appears next to the title and
// the rows glide into order by estimate (stable, so equal estimates keep their order).

type Proj = "fg" | "ex" | "hs";
const PROJ: Record<Proj, [string, typeof IconBook, string]> = {
  fg: ["Field Guide", IconBook, "#3b7be0"],
  ex: ["Exhibition Launch", IconRocket, "#8b4fe0"],
  hs: ["Home Studio", IconPalette, "#1aa39a"],
};
// title, project, minutes, flag
const TASKS: [string, Proj, number, "prio" | "today" | ""][] = [
  ["Send the print proofs to press", "fg", 45, "prio"],
  ["Review sponsor contract", "fg", 30, "today"],
  ["Finalize coastal trail route map", "ex", 60, "prio"],
  ["Sign off gallery press release", "ex", 30, "today"],
  ["Proofread the species index", "fg", 30, ""],
  ["Pair each plant with an illustration", "hs", 45, ""],
  ["Order archival packing sleeves", "hs", 15, ""],
];
const SORTED = TASKS.map((_, i) => i).sort(
  (a, b) => at(TASKS, a)[2] - at(TASKS, b)[2] || a - b,
);
const RANK = TASKS.map((_, i) => SORTED.indexOf(i));
const est = (m: number) => (m >= 60 ? `${m / 60}h` : `${m}m`);

const SIDE = 106;
const ROW_H = 23;
const LIST_TOP = 62;
const LIST_L = SIDE + 40;
const LIST_R = 24;

function Nav({
  I,
  label,
  n,
  sel,
  y,
}: {
  I: typeof IconSun;
  label: string;
  n?: number;
  sel?: boolean;
  y: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 3,
        right: 3,
        top: y,
        height: 15,
        borderRadius: 3,
        background: sel ? "#22324d" : undefined,
        display: "flex",
        alignItems: "center",
        gap: 9,
        padding: "0 6px",
        fontSize: 6.4,
        color: "#e8e8e8",
      }}
    >
      <I size={7.5} stroke={1.5} />
      <span style={{ flex: 1 }}>{label}</span>
      {n != null && (
        <span style={{ fontSize: 5.4, color: "#8f8f8f" }}>{n}</span>
      )}
    </div>
  );
}

export function SuperProd({
  chip,
  hl,
  sort,
  timer = 0,
  secs = 0,
  thl = 0,
}: {
  chip: number;
  hl: number;
  sort: (i: number) => number;
  timer?: number;
  secs?: number;
  thl?: number;
}) {
  const left = 25 * 60 - Math.floor(secs);
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#131314",
        color: "#e8e8e8",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: SIDE,
          borderRight: "0.5px solid #2a2a2d",
          background: "#1b1b1d",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: 6,
            top: 4,
            width: 13,
            height: 13,
            borderRadius: 3,
            border: "0.5px solid #3a3a3d",
            display: "grid",
            placeItems: "center",
            background: "#232326",
          }}
        >
          <IconChevronLeft size={7} stroke={1.6} />
        </div>
        <Nav I={IconSun} label="Today" n={7} sel y={21} />
        <Nav I={IconInbox} label="Inbox" n={2} y={37} />
        <Nav I={IconCalendarEvent} label="Planner" y={53} />
        <Nav I={IconClock} label="Schedule" y={69} />
        <Nav I={IconHeart} label="Habits" y={85} />
        <div
          style={{
            position: "absolute",
            left: 7,
            right: 7,
            top: 105,
            height: 0.5,
            background: "#2a2a2d",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 9,
            right: 8,
            top: 113,
            fontSize: 6.2,
            display: "flex",
            gap: 9,
            alignItems: "center",
            color: "#d0d0d0",
          }}
        >
          <IconChevronUp size={6.5} stroke={1.6} />{" "}
          <span style={{ flex: 1 }}>Views</span>{" "}
          <IconPlus size={6.5} stroke={1.4} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 16,
            top: 129,
            fontSize: 6.2,
            display: "flex",
            gap: 8,
            alignItems: "center",
            color: "#d0d0d0",
          }}
        >
          <IconLayoutGrid size={7} stroke={1.5} /> Eisenhower Matrix
        </div>
        <div
          style={{
            position: "absolute",
            left: 9,
            right: 8,
            top: 150,
            fontSize: 6.2,
            display: "flex",
            gap: 9,
            alignItems: "center",
            color: "#d0d0d0",
          }}
        >
          <IconChevronUp size={6.5} stroke={1.6} />{" "}
          <span style={{ flex: 1 }}>Projects</span>{" "}
          <IconPlus size={6.5} stroke={1.4} />
        </div>
        {(Object.keys(PROJ) as Proj[]).map((k, i) => {
          const [name, I, c] = PROJ[k];
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: 16,
                right: 9,
                top: 166 + i * 15,
                fontSize: 6.2,
                display: "flex",
                gap: 8,
                alignItems: "center",
                color: "#d0d0d0",
              }}
            >
              <I size={7} stroke={1.5} color={c} />{" "}
              <span style={{ flex: 1 }}>{name}</span>
              <span style={{ fontSize: 5.4, color: "#8f8f8f" }}>
                {[5, 4, 4][i]}
              </span>
            </div>
          );
        })}
        <div
          style={{
            position: "absolute",
            left: 9,
            right: 8,
            top: 220,
            fontSize: 6.2,
            display: "flex",
            gap: 9,
            alignItems: "center",
            color: "#d0d0d0",
          }}
        >
          <IconChevronUp size={6.5} stroke={1.6} />{" "}
          <span style={{ flex: 1 }}>Tags</span>{" "}
          <IconPlus size={6.5} stroke={1.4} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 7,
            right: 7,
            bottom: 52,
            height: 0.5,
            background: "#2a2a2d",
          }}
        />
        {[
          [IconSearch, "Search"],
          [IconHelp, "Help"],
          [IconSettings, "Settings"],
        ].map(([I, l], i) => {
          const C = I as typeof IconSun;
          return (
            <div
              key={l as string}
              style={{
                position: "absolute",
                left: 9,
                bottom: 37 - i * 15,
                fontSize: 6.2,
                display: "flex",
                gap: 9,
                alignItems: "center",
                color: "#d0d0d0",
              }}
            >
              <C size={7.5} stroke={1.5} /> {l as string}
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: SIDE + 8,
          top: 5,
          display: "flex",
          alignItems: "center",
          gap: 7,
          color: "#e8e8e8",
        }}
      >
        <IconSun size={8.5} stroke={1.6} color="#3b7be0" />
        <span style={{ fontSize: 9, fontWeight: 600 }}>Today</span>
        <IconDotsVertical size={7.5} stroke={1.6} color="#7a7a7a" />
        <IconAdjustmentsHorizontal size={7.5} stroke={1.5} color="#8f8f8f" />
        {timer > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 3,
              fontSize: 6.2,
              padding: "2px 6px",
              borderRadius: 99,
              background: "#3a1f1c",
              color: "#ffa98a",
              fontVariantNumeric: "tabular-nums",
              opacity: timer,
              transform: `translateX(${(1 - timer) * -4}px) scale(${0.94 + 0.06 * timer})`,
              ...ring(thl),
            }}
          >
            <IconClock size={6.5} stroke={1.8} /> Focus {mmss}
          </span>
        )}
        {chip > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 3,
              fontSize: 6,
              padding: "2px 5px",
              borderRadius: 99,
              background: "#1f2c44",
              color: "#8fb4ff",
              opacity: chip,
              transform: `translateX(${(1 - chip) * -4}px) scale(${0.94 + 0.06 * chip})`,
              ...ring(hl),
            }}
          >
            <IconSortAscending size={6.5} stroke={1.7} /> Shortest first
          </span>
        )}
      </div>
      <div
        style={{
          position: "absolute",
          right: 8,
          top: 3,
          display: "flex",
          alignItems: "center",
          gap: 10,
          color: "#a5a5a5",
        }}
      >
        <span
          style={{
            width: 16,
            height: 16,
            borderRadius: 99,
            background: "#2f6fe4",
            display: "grid",
            placeItems: "center",
          }}
        >
          <IconPlayerPlayFilled size={6.5} color="#fff" />
        </span>
        <IconPlus size={8} stroke={1.6} color="#2f6fe4" />
        <IconFocus2 size={7.5} stroke={1.4} />
        <IconClockPause size={7.5} stroke={1.4} />
        <IconHistory size={7.5} stroke={1.4} />
        <IconWebhook size={7.5} stroke={1.4} />
        <IconMessage size={7.5} stroke={1.4} />
      </div>
      <div
        style={{
          position: "absolute",
          left: LIST_L,
          right: LIST_R,
          top: 30,
          display: "flex",
          justifyContent: "center",
          gap: 12,
          fontSize: 5.6,
          color: "#8f8f8f",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 2 }}>
          Estimate remaining:{" "}
          <b style={{ color: "#e8e8e8", fontWeight: 500, fontSize: 6.4 }}>
            ~4h 15m
          </b>{" "}
          <IconHourglass size={6} stroke={1.5} />
        </span>
        <span>
          Working today:{" "}
          <b style={{ color: "#e8e8e8", fontWeight: 500, fontSize: 6.4 }}>0m</b>
        </span>
        <span>
          Without break:{" "}
          <b style={{ color: "#e8e8e8", fontWeight: 500, fontSize: 6.4 }}>0m</b>
        </span>
      </div>

      <div
        style={{
          position: "absolute",
          left: LIST_L,
          right: LIST_R,
          top: LIST_TOP - 16,
          height: 0.5,
          background: "#28282b",
        }}
      />
      {TASKS.map(([title, p, m, flag], i) => {
        const [pn, PI, pc] = PROJ[p];
        const y = LIST_TOP - 16 + sort(i) * ROW_H;
        return (
          <div
            key={title}
            style={{
              position: "absolute",
              zIndex: 1 + Math.abs(at(RANK, i) - i),
              left: LIST_L,
              right: LIST_R,
              top: y,
              height: ROW_H,
              borderBottom: "0.5px solid #28282b",
              background:
                i === 0 && timer > 0
                  ? `color-mix(in srgb, #1f2c44 ${timer * 100}%, #131314)`
                  : "#131314",
              boxShadow:
                i === 0 && timer > 0
                  ? `inset 1.5px 0 0 rgba(47,111,228,${timer})`
                  : undefined,
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "0 6px",
            }}
          >
            <span
              style={{
                width: 7.5,
                height: 7.5,
                borderRadius: 2,
                border: "0.7px solid #5a5a5e",
                flex: "none",
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 6.8 }}>{title}</div>
              <div
                style={{
                  fontSize: 5.4,
                  color: "#8f8f8f",
                  display: "flex",
                  alignItems: "center",
                  gap: 2.5,
                  marginTop: 1.5,
                }}
              >
                <PI size={5.8} stroke={1.5} color={pc} /> {pn}
              </div>
            </div>
            <span
              style={{
                fontSize: 6.2,
                color: "#b8b8b8",
                width: 18,
                textAlign: "right",
              }}
            >
              {est(m)}
            </span>
            <span style={{ width: 14, display: "grid", placeItems: "center" }}>
              {flag === "prio" && (
                <IconChevronsUp size={7} stroke={1.7} color="#e5484d" />
              )}
              {flag === "today" && (
                <span
                  style={{
                    display: "grid",
                    placeItems: "center",
                    color: "#e86a9b",
                    fontSize: 4.6,
                    lineHeight: 1,
                  }}
                >
                  <IconFlag size={5.5} stroke={1.6} />
                  Today
                </span>
              )}
            </span>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: LIST_L + 4,
          top: LIST_TOP - 16 + 7 * ROW_H + 15,
          fontSize: 6,
          color: "#a5a5a5",
          display: "flex",
          alignItems: "center",
          gap: 4,
        }}
      >
        <IconChevronUp size={6} stroke={1.7} /> From previous days (7)
      </div>
      <div
        style={{
          position: "absolute",
          left: LIST_L,
          right: LIST_R,
          top: LIST_TOP - 16 + 7 * ROW_H + 30,
          height: 0.5,
          background: "#28282b",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: LIST_L,
          right: LIST_R,
          top: LIST_TOP - 16 + 7 * ROW_H + 38,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <span
          style={{
            fontSize: 6.4,
            color: "#2f6fe4",
            border: "0.5px solid #3a3a3d",
            borderRadius: 3,
            padding: "3px 8px",
            display: "flex",
            gap: 4,
            alignItems: "center",
            background: "#232326",
          }}
        >
          <IconSun size={6.5} stroke={1.6} /> Add to Today
        </span>
      </div>
      {[
        ["Call framing shop about oak samples", "hs", "12/12"],
        ["Draft trail map intro paragraph", "fg", "12/13"],
        ["File quarterly studio tax estimate", "ex", "12/13"],
        ["Sort field recording audio clips", "ex", "12/14"],
      ].map(([title, p, due], i) => {
        const [pn, PI, pc] = PROJ[p as Proj];
        return (
          <div
            key={title}
            style={{
              position: "absolute",
              left: LIST_L,
              right: LIST_R,
              top: LIST_TOP - 16 + 7 * ROW_H + 60 + i * ROW_H,
              height: ROW_H,
              borderBottom: "0.5px solid #28282b",
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "0 6px",
            }}
          >
            <span
              style={{
                width: 7.5,
                height: 7.5,
                borderRadius: 2,
                border: "0.7px solid #5a5a5e",
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 6.8 }}>{title}</div>
              <div
                style={{
                  fontSize: 5.4,
                  color: "#8f8f8f",
                  display: "flex",
                  alignItems: "center",
                  gap: 2.5,
                  marginTop: 1.5,
                }}
              >
                <PI size={5.8} stroke={1.5} color={pc} /> {pn}
              </div>
            </div>
            <span style={{ fontSize: 6.2, color: "#b8b8b8" }}>30m</span>
            <span
              style={{
                width: 14,
                display: "grid",
                placeItems: "center",
                color: "#e5484d",
                fontSize: 4.6,
                lineHeight: 1,
              }}
            >
              <IconCalendarEvent size={5.5} stroke={1.6} />
              {due}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-superprod",
  version: "v3",
  app: { id: "super-productivity", name: "Super Productivity" },
  prompt: "Show my quickest tasks first in Today",
  reply:
    "Today is now sorted shortest first, so the 15-minute task is on top. Tap Shortest first to go back to your own order.",
  recent: [
    { id: "super-productivity", name: "Super Productivity", time: "now" },
    { id: "calendar", name: "Agent-Native Calendar", time: "2h" },
    { id: "mail", name: "Agent-Native Mail", time: "3h" },
    { id: "readest", name: "Readest", time: "1d" },
    { id: "t3", name: "T3 Code", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.5,
  App: ({ T, r }) => {
    const chip = r(T.change, 260);
    const hl = r(T.change + 0.05, 200) * (1 - r(T.change + 1.9, 260));
    // rows glide to their sorted slot, 40ms stagger by destination, 700ms in-out
    const sort = (i: number) => {
      const rank = at(RANK, i);
      const p = r(T.change + 0.35 + rank * 0.04, 700, EASE_IN_OUT);
      return i + (rank - i) * p;
    };
    return <SuperProd chip={chip} hl={hl} sort={sort} />;
  },
};

export const CHANGE_SUPERPROD_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_SUPERPROD_PADDED = clip({ ...SPEC, version: "v4" }, true);

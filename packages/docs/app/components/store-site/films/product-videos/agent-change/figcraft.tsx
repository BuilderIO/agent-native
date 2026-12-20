import {
  IconBolt,
  IconBookmark,
  IconChevronDown,
  IconChevronRight,
  IconCode,
  IconCompass,
  IconFile,
  IconFrame,
  IconHash,
  IconLayoutGrid,
  IconLetterT,
  IconMessageCircle,
  IconPencil,
  IconPlayerPlay,
  IconPlus,
  IconPointerFilled,
  IconSearch,
  IconSquare,
  IconUser,
  IconVectorBezier2,
  IconActivity,
  IconVariable,
  IconLayoutSidebar,
  IconEye,
  IconMinus,
} from "@tabler/icons-react";
import { Fragment, type ReactNode } from "react";

import { EASE_OUT, GENTLE } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// FigCraft, rebuilt from store-preview/apps/figcraft.webp (dark): Ridgeline app file, layers panel,
// three phone frames (Home — Light, Trail — Light, Home — Dark), design panel, floating bottom
// toolbar. Not the hero's FigCraft scene (that was the light a11y file). Prompt: label the tools.
// The toolbar grows and each icon gets its name underneath, staggered left to right.

const F = {
  bg: "#1e1e1e",
  panel: "#252525",
  line: "#363636",
  text: "#e6e6e6",
  sub: "#9c9c9c",
  faint: "#6d6d6d",
  field: "#2e2e2e",
  sel: "#4b3a75",
  green: "#22c58b",
  purple: "#9b6cf6",
};
const RAIL = 22;
const LAYERS = 98;
const PROPS = 116;
const CANVAS_W = 576 - RAIL - LAYERS - PROPS;

function Mountains({ w, h, dusk }: { w: number; h: number; dusk?: boolean }) {
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id={dusk ? "skyD" : "skyL"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dusk ? "#6b3fa0" : "#8fb4e6"} />
          <stop offset="1" stopColor={dusk ? "#e28a7a" : "#cfe0f3"} />
        </linearGradient>
      </defs>
      <rect width="100" height="60" fill={`url(#${dusk ? "skyD" : "skyL"})`} />
      <circle
        cx={dusk ? 58 : 66}
        cy={dusk ? 22 : 20}
        r={dusk ? 9 : 6}
        fill={dusk ? "#f6a15b" : "#f3c75a"}
      />
      <path
        d="M0 44 L18 26 L30 36 L46 18 L62 34 L76 24 L100 40 V60 H0Z"
        fill={dusk ? "#5b3d8a" : "#9aa6c9"}
      />
      <path
        d="M0 50 L22 38 L40 46 L58 34 L80 46 L100 42 V60 H0Z"
        fill={dusk ? "#3c2a66" : "#5f9c84"}
      />
      <path
        d="M0 56 L30 48 L60 54 L100 49 V60 H0Z"
        fill={dusk ? "#2a1d4d" : "#3f7c64"}
      />
    </svg>
  );
}

function Phone({
  x,
  y,
  w,
  dark,
  label,
  badge,
  selected,
  trail,
}: {
  x: number;
  y: number;
  w: number;
  dark?: boolean;
  label: string;
  badge?: string;
  selected?: boolean;
  trail?: boolean;
}) {
  const h = w * 2.17;
  const bg = dark ? "#111827" : "#f4f6f8";
  const card = dark ? "#1c2433" : "#fff";
  const ink = dark ? "#f2f4f7" : "#14181f";
  const sub = dark ? "#97a0b0" : "#6b7280";
  const k = w / 100;
  const t = (n: number) => n * k;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w }}>
      <div
        style={{
          fontSize: 5.4,
          color: F.sub,
          marginBottom: 3,
          display: "flex",
          alignItems: "center",
          gap: 3,
          whiteSpace: "nowrap",
        }}
      >
        {label}
        {badge && (
          <span
            style={{
              fontSize: 4.6,
              background: "#1d7d55",
              color: "#d9ffe9",
              borderRadius: 2,
              padding: "0.5px 2.5px",
            }}
          >
            {badge}
          </span>
        )}
      </div>
      <div
        style={{
          position: "relative",
          width: w,
          height: h,
          background: bg,
          overflow: "hidden",
          color: ink,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: t(7),
            right: t(7),
            top: t(4),
            display: "flex",
            justifyContent: "space-between",
            fontSize: t(4.6),
            fontWeight: 600,
          }}
        >
          <span>9:41</span>
          <span
            style={{
              width: t(9),
              height: t(3.5),
              borderRadius: 1,
              border: `0.5px solid ${ink}`,
            }}
          />
        </div>
        {trail ? (
          <>
            <div style={{ position: "absolute", left: 0, top: 0 }}>
              <Mountains w={w} h={t(80)} dusk />
            </div>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: t(76),
                bottom: 0,
                background: "#fff",
                borderRadius: `${t(6)}px ${t(6)}px 0 0`,
                padding: t(7),
                color: "#14181f",
              }}
            >
              <div style={{ display: "flex", gap: t(2) }}>
                {["Moderate", "Loop", "Larches"].map((c) => (
                  <span
                    key={c}
                    style={{
                      fontSize: t(3.4),
                      background: "#dff5ea",
                      color: "#1d7d55",
                      borderRadius: t(2),
                      padding: `${t(0.8)}px ${t(2)}px`,
                    }}
                  >
                    {c}
                  </span>
                ))}
              </div>
              <div
                style={{ fontSize: t(7.4), fontWeight: 600, marginTop: t(4) }}
              >
                Larch Valley Loop
              </div>
              <div
                style={{ fontSize: t(3.6), color: "#6b7280", marginTop: t(1) }}
              >
                Banff National Park, Alberta
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  border: "0.5px solid #e5e7eb",
                  borderRadius: t(3),
                  padding: t(3),
                  marginTop: t(4),
                }}
              >
                {[
                  ["8.6 km", "Distance"],
                  ["535 m", "Elevation"],
                  ["3h 10m", "Duration"],
                ].map(([a, b]) => (
                  <div key={b}>
                    <div style={{ fontSize: t(4.4), fontWeight: 600 }}>{a}</div>
                    <div style={{ fontSize: t(3), color: "#6b7280" }}>{b}</div>
                  </div>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: t(4.2),
                  fontWeight: 600,
                  marginTop: t(5),
                }}
              >
                Elevation profile{" "}
                <span
                  style={{
                    color: "#e2683c",
                    fontSize: t(3.4),
                    fontWeight: 400,
                  }}
                >
                  Peak 2,475 m
                </span>
              </div>
              <svg
                width={w - t(14)}
                height={t(22)}
                viewBox="0 0 100 30"
                preserveAspectRatio="none"
                style={{ marginTop: t(2) }}
              >
                <path
                  d="M0 26 C20 24 30 14 50 6 C64 12 76 22 100 25 V30 H0Z"
                  fill="#dff5ea"
                />
                <path
                  d="M0 26 C20 24 30 14 50 6 C64 12 76 22 100 25"
                  fill="none"
                  stroke="#1d7d55"
                  strokeWidth="1.2"
                />
              </svg>
              <div
                style={{
                  position: "absolute",
                  left: t(7),
                  right: t(7),
                  bottom: t(12),
                  height: t(11),
                  borderRadius: t(3),
                  background: "#1d7d55",
                  color: "#fff",
                  fontSize: t(4.2),
                  display: "grid",
                  placeItems: "center",
                }}
              >
                Start hike
              </div>
            </div>
          </>
        ) : (
          <div
            style={{
              position: "absolute",
              left: t(6),
              right: t(6),
              top: t(15),
            }}
          >
            <div style={{ fontSize: t(3.8), color: sub }}>
              Good morning, Maya
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ fontSize: t(8), fontWeight: 600 }}>
                Where to today?
              </div>
              <span
                style={{
                  width: t(11),
                  height: t(11),
                  borderRadius: 99,
                  background: "linear-gradient(135deg,#f08a5d,#e5484d)",
                  color: "#fff",
                  fontSize: t(3.6),
                  display: "grid",
                  placeItems: "center",
                }}
              >
                MC
              </span>
            </div>
            <div
              style={{
                marginTop: t(5),
                height: t(12),
                borderRadius: t(3),
                background: card,
                border: dark ? undefined : "0.5px solid #e5e7eb",
                display: "flex",
                alignItems: "center",
                gap: t(2),
                padding: `0 ${t(4)}px`,
                fontSize: t(3.8),
                color: sub,
              }}
            >
              <IconSearch size={t(4.5)} stroke={1.6} /> Search trails, peaks,
              lakes
            </div>
            <div style={{ display: "flex", gap: t(2), marginTop: t(5) }}>
              {["All trails", "Hikes", "Lakes", "Summits"].map((c, i) => (
                <span
                  key={c}
                  style={{
                    fontSize: t(3.6),
                    padding: `${t(1.8)}px ${t(3.6)}px`,
                    borderRadius: 99,
                    background: i === 0 ? "#1d7d55" : card,
                    color: i === 0 ? "#fff" : ink,
                    border: i || dark ? undefined : "0.5px solid #e5e7eb",
                  }}
                >
                  {c}
                </span>
              ))}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: t(4.6),
                fontWeight: 600,
                marginTop: t(6),
              }}
            >
              Featured trail{" "}
              <span
                style={{ fontSize: t(3.4), color: "#1d9d6a", fontWeight: 400 }}
              >
                See all
              </span>
            </div>
            <div
              style={{
                position: "relative",
                marginTop: t(3),
                borderRadius: t(3.5),
                overflow: "visible",
                background: card,
              }}
            >
              <div
                style={{
                  borderRadius: `${t(3.5)}px ${t(3.5)}px 0 0`,
                  overflow: "hidden",
                }}
              >
                <Mountains w={w - t(12)} h={t(40)} />
              </div>
              <div style={{ padding: t(3.5) }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: t(4.4),
                    fontWeight: 600,
                  }}
                >
                  Larch Valley Loop{" "}
                  <span style={{ fontSize: t(3.6) }}>★ 4.9</span>
                </div>
                <div style={{ fontSize: t(3.2), color: sub, marginTop: t(1) }}>
                  Banff, AB · 8.6 km · 3h 10m
                </div>
              </div>
              {selected && (
                <div
                  style={{
                    position: "absolute",
                    inset: -0.8,
                    border: `0.8px solid ${F.purple}`,
                    borderRadius: t(3.5),
                  }}
                />
              )}
              {selected && (
                <span
                  style={{
                    position: "absolute",
                    left: "50%",
                    bottom: -t(9),
                    transform: "translateX(-50%)",
                    fontSize: 4.6,
                    background: F.purple,
                    color: "#fff",
                    borderRadius: 2,
                    padding: "0.5px 3px",
                    whiteSpace: "nowrap",
                  }}
                >
                  353 × 256.3
                </span>
              )}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: t(4.6),
                fontWeight: 600,
                marginTop: t(11),
              }}
            >
              Nearby{" "}
              <span
                style={{ fontSize: t(3.4), color: "#1d9d6a", fontWeight: 400 }}
              >
                Map view
              </span>
            </div>
            {[
              ["Lake Agnes Teahouse", "Lake Louise, AB · 7.4 km"],
              ["Sulphur Ridge Lookout", "Banff, AB · 5.5 km"],
            ].map(([a, b], i) => (
              <div
                key={a}
                style={{
                  display: "flex",
                  gap: t(3),
                  alignItems: "center",
                  marginTop: t(3),
                  padding: t(2.5),
                  borderRadius: t(3),
                  background: card,
                }}
              >
                <div
                  style={{
                    width: t(14),
                    height: t(11),
                    borderRadius: t(2),
                    overflow: "hidden",
                    flex: "none",
                  }}
                >
                  <Mountains w={t(14)} h={t(11)} dusk={i === 1} />
                </div>
                <div>
                  <div style={{ fontSize: t(4), fontWeight: 600 }}>{a}</div>
                  <div style={{ fontSize: t(3.2), color: sub }}>{b}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!trail && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: t(17),
              background: card,
              display: "flex",
              justifyContent: "space-around",
              alignItems: "center",
              fontSize: t(3),
              color: sub,
            }}
          >
            {[
              [IconCompass, "Explore"],
              [IconBookmark, "Saved"],
              [IconActivity, "Activity"],
              [IconUser, "Profile"],
            ].map(([I, l], i) => {
              const C = I as typeof IconCompass;
              return (
                <span
                  key={l as string}
                  style={{
                    display: "grid",
                    justifyItems: "center",
                    gap: t(1),
                    color: i === 0 ? "#1d9d6a" : sub,
                  }}
                >
                  <C size={t(5)} stroke={1.6} />
                  {l as string}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Layer({
  d,
  icon,
  label,
  sel,
  open,
}: {
  d: number;
  icon: "frame" | "auto" | "comp" | "folder";
  label: string;
  sel?: boolean;
  open?: boolean;
}) {
  const I =
    icon === "frame"
      ? IconHash
      : icon === "comp"
        ? IconSquare
        : icon === "folder"
          ? IconFile
          : IconLayoutGrid;
  return (
    <div
      style={{
        height: 15,
        display: "flex",
        alignItems: "center",
        gap: 4,
        paddingLeft: 6 + d * 7,
        fontSize: 5.8,
        color: icon === "comp" ? "#c4a8ff" : F.text,
        background: sel ? F.sel : undefined,
        borderRadius: 2,
        margin: "0 3px",
      }}
    >
      {open ? (
        <IconChevronDown size={5.5} color={F.sub} />
      ) : (
        <IconChevronRight size={5.5} color={F.sub} />
      )}
      <I
        size={6.5}
        stroke={1.6}
        style={{
          transform: icon === "comp" ? "rotate(45deg) scale(.8)" : undefined,
        }}
      />
      {label}
    </div>
  );
}

function Field({ children, w }: { children: ReactNode; w?: number | string }) {
  return (
    <div
      style={{
        height: 12,
        width: w ?? "100%",
        background: F.field,
        borderRadius: 2.5,
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "0 4px",
        fontSize: 5.6,
        color: F.text,
        boxSizing: "border-box",
      }}
    >
      {children}
    </div>
  );
}
const Sec = ({
  title,
  children,
  right,
}: {
  title: string;
  children?: ReactNode;
  right?: ReactNode;
}) => (
  <div style={{ padding: "7px 8px", borderBottom: `0.5px solid ${F.line}` }}>
    <div
      style={{
        fontSize: 6,
        color: F.text,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: children ? 5 : 0,
      }}
    >
      {title}
      {right}
    </div>
    {children}
  </div>
);

const TOOLS: [typeof IconHash, string, boolean?][] = [
  [IconPointerFilled, "Move", true],
  [IconHash, "Frame"],
  [IconSquare, "Shape"],
  [IconVectorBezier2, "Pen"],
  [IconLetterT, "Text"],
  [IconMessageCircle, "Comment"],
  [IconBolt, "Actions"],
];
const MODES: [typeof IconHash, string, boolean?][] = [
  [IconPencil, "Draw"],
  [IconFrame, "Design", true],
  [IconCode, "Dev"],
];

function Toolbar({ lab }: { lab: (i: number) => number }) {
  const all = lab(0);
  const btn = (
    [I, name, on]: [typeof IconHash, string, boolean?],
    i: number,
    mode: boolean,
  ) => {
    const p = lab(i);
    const w = 16 + 7 * p;
    return (
      <div
        key={name}
        style={{
          width: w,
          display: "grid",
          justifyItems: "center",
          alignContent: "center",
          gap: 1.5 * p,
        }}
      >
        <span
          style={{
            width: 15,
            height: 15,
            borderRadius: 3,
            display: "grid",
            placeItems: "center",
            background: on ? (mode ? "#3a3a3a" : F.green) : undefined,
            color: on && !mode ? "#0c2a1d" : F.text,
          }}
        >
          <I size={7.5} stroke={1.7} />
        </span>
        <span
          style={{
            fontSize: 4.4 * Math.max(p, 0.001),
            height: 6 * p,
            lineHeight: 1,
            color: on && !mode ? F.green : F.sub,
            opacity: p,
            transform: `translateY(${(1 - p) * 2}px)`,
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          {name}
        </span>
      </div>
    );
  };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        padding: "3px 4px",
        borderRadius: 6,
        background: "#2a2a2a",
        border: `0.5px solid ${F.line}`,
        boxShadow: "0 4px 14px rgba(0,0,0,.45)",
        height: 21 + 8 * all,
        boxSizing: "border-box",
      }}
    >
      {TOOLS.map((t, i) => btn(t, i, false))}
      <span
        style={{
          width: 0.5,
          alignSelf: "stretch",
          background: F.line,
          margin: "2px 3px",
        }}
      />
      {MODES.map((t, i) => btn(t, TOOLS.length + i, true))}
    </div>
  );
}

export function FigCraft({
  lab,
  hl,
  guides = () => 0,
  ghl = 0,
  gpanel = 0,
}: {
  lab: (i: number) => number;
  hl: number;
  guides?: (i: number) => number;
  ghl?: number;
  gpanel?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: F.bg,
        color: F.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: RAIL,
          background: F.panel,
          borderRight: `0.5px solid ${F.line}`,
          display: "grid",
          justifyItems: "center",
          alignContent: "start",
          gap: 11,
          paddingTop: 8,
          fontSize: 4.4,
          color: F.sub,
        }}
      >
        <span style={{ fontWeight: 700, color: F.text, fontSize: 8 }}>@</span>
        {[
          [IconFile, "File", true],
          [IconLayoutGrid, "Assets"],
          [IconVariable, "Variables"],
        ].map(([I, l, on]) => {
          const C = I as typeof IconFile;
          return (
            <span
              key={l as string}
              style={{ display: "grid", justifyItems: "center", gap: 2 }}
            >
              <span
                style={{
                  width: 15,
                  height: 13,
                  borderRadius: 3,
                  display: "grid",
                  placeItems: "center",
                  background: on ? "#203a2f" : undefined,
                  color: on ? F.green : F.text,
                }}
              >
                <C size={7} stroke={1.6} />
              </span>
              {l as string}
            </span>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: RAIL,
          top: 0,
          bottom: 0,
          width: LAYERS,
          background: F.panel,
          borderRight: `0.5px solid ${F.line}`,
        }}
      >
        <div
          style={{ padding: "8px 8px", borderBottom: `0.5px solid ${F.line}` }}
        >
          <div
            style={{
              fontSize: 6.6,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            Ridgeline app <IconLayoutSidebar size={6.5} color={F.sub} />
          </div>
          <div style={{ fontSize: 5.4, color: F.sub, marginTop: 2 }}>
            Drafts
          </div>
        </div>
        <div
          style={{
            padding: "7px 8px 5px",
            fontSize: 6,
            display: "flex",
            justifyContent: "space-between",
            color: F.text,
          }}
        >
          Pages
          <span style={{ display: "flex", gap: 5, color: F.sub }}>
            <IconSearch size={6} /> <IconPlus size={6} />
          </span>
        </div>
        <div
          style={{
            margin: "0 5px 6px",
            height: 14,
            borderRadius: 2.5,
            background: "#323232",
            fontSize: 5.8,
            display: "flex",
            alignItems: "center",
            paddingLeft: 5,
          }}
        >
          App
        </div>
        <div
          style={{
            borderTop: `0.5px solid ${F.line}`,
            padding: "7px 8px 4px",
            fontSize: 6,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          Layers <IconSearch size={6} color={F.sub} />
        </div>
        <Layer d={0} icon="frame" label="Trail — Light" />
        <Layer d={0} icon="frame" label="Home — Dark" />
        <Layer d={0} icon="frame" label="Home — Light" open />
        <Layer d={1} icon="auto" label="Tab bar" />
        <Layer d={1} icon="auto" label="Content" open />
        <Layer d={2} icon="comp" label="Trail row" />
        <Layer d={2} icon="comp" label="Trail row" />
        <Layer d={2} icon="auto" label="Section/Nearby" />
        <Layer d={2} icon="comp" label="Featured" sel />
        <Layer d={2} icon="auto" label="Section/Feature…" />
        <Layer d={2} icon="auto" label="Filters" />
        <Layer d={2} icon="auto" label="Search" />
        <Layer d={2} icon="auto" label="Header" />
        <Layer d={1} icon="auto" label="Status bar" />
        <Layer d={0} icon="folder" label="Components" />
      </div>

      <div
        style={{
          position: "absolute",
          left: RAIL + LAYERS,
          top: 0,
          bottom: 0,
          width: CANVAS_W,
          overflow: "hidden",
        }}
      >
        {[6, 118, 230].map((x, i) => {
          const g = guides(i);
          if (g <= 0) return null;
          const top = 151;
          const h = 104 * 2.17;
          const line = (l: number, w: number, c: string, dash?: boolean) => (
            <div
              style={{
                position: "absolute",
                left: x + l,
                top: top,
                width: w ? w : 0,
                height: w ? 0 : h * g,
                borderLeft: w
                  ? undefined
                  : `0.6px ${dash ? "dashed" : "solid"} ${c}`,
                zIndex: 3,
              }}
            />
          );
          return (
            <Fragment key={x}>
              {line(8, 0, "rgba(244,63,94,.85)")}
              {line(104 - 8, 0, "rgba(244,63,94,.85)")}
              {line(52, 0, "rgba(56,189,248,.8)", true)}
              {[0.33, 0.5, 0.8].map((fy) => (
                <div
                  key={fy}
                  style={{
                    position: "absolute",
                    left: x,
                    top: top + h * fy,
                    width: 104 * g,
                    height: 0,
                    borderTop: "0.5px dashed rgba(244,63,94,.5)",
                    zIndex: 3,
                  }}
                />
              ))}
            </Fragment>
          );
        })}
        <Phone
          x={6}
          y={140}
          w={104}
          label="Home — Light"
          badge="Ready for dev"
          selected
        />
        <Phone x={118} y={140} w={104} label="Trail — Light" trail />
        <Phone x={230} y={140} w={104} label="Home — Dark" dark />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 24,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div style={{ borderRadius: 7, ...ring(hl) }}>
            <Toolbar lab={lab} />
          </div>
        </div>
        <span
          style={{
            position: "absolute",
            right: 8,
            bottom: 16,
            width: 13,
            height: 13,
            borderRadius: 99,
            background: "#2a2a2a",
            fontSize: 6,
            display: "grid",
            placeItems: "center",
            color: F.sub,
          }}
        >
          ?
        </span>
      </div>

      <div
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: PROPS,
          background: F.panel,
          borderLeft: `0.5px solid ${F.line}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "6px 8px",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 2 }}>
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 99,
                background: "#1d9d6a",
                fontSize: 4.6,
                display: "grid",
                placeItems: "center",
              }}
            >
              MC
            </span>
            <IconChevronDown size={5} color={F.sub} />
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <IconPlayerPlay size={7.5} stroke={1.6} />
            <span
              style={{
                fontSize: 5.8,
                background: F.green,
                color: "#062016",
                borderRadius: 3,
                padding: "2.5px 6px",
              }}
            >
              Share
            </span>
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "3px 6px 6px",
            borderBottom: `0.5px solid ${F.line}`,
            fontSize: 5.8,
          }}
        >
          <span
            style={{
              background: "#333",
              borderRadius: 2.5,
              padding: "2px 5px",
            }}
          >
            Design
          </span>
          <span style={{ color: F.sub }}>Prototype</span>
          <span style={{ flex: 1 }} />
          <span>62%</span>
          <IconChevronDown size={5} color={F.sub} />
        </div>
        {gpanel > 0 && (
          <div
            style={{
              opacity: gpanel,
              transform: `translateY(${(1 - gpanel) * -3}px)`,
              margin: 3,
              borderRadius: 4,
              ...ring(ghl),
            }}
          >
            <Sec
              title="Layout guides"
              right={
                <span
                  style={{
                    width: 13,
                    height: 7.5,
                    borderRadius: 99,
                    background: F.green,
                    position: "relative",
                    display: "inline-block",
                  }}
                >
                  <i
                    style={{
                      position: "absolute",
                      left: 6.5,
                      top: 1,
                      width: 5.5,
                      height: 5.5,
                      borderRadius: 9,
                      background: "#fff",
                    }}
                  />
                </span>
              }
            >
              <div style={{ display: "flex", gap: 4 }}>
                <Field>Columns 2</Field>
                <Field>Margin 16</Field>
              </div>
            </Sec>
          </div>
        )}
        <Sec title="Rotation">
          <div style={{ display: "flex", gap: 4 }}>
            <Field w={52}>∠ 0°</Field>
          </div>
        </Sec>
        <Sec title="Auto layout">
          <div style={{ fontSize: 5, color: F.sub, marginBottom: 3 }}>
            Dimensions
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            <Field>
              <span style={{ color: F.sub }}>W</span> 353
            </Field>
            <Field>
              <span style={{ color: F.sub }}>H</span> 256.3
            </Field>
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
            <Field>↔ Fill</Field>
            <Field>↕ Hug</Field>
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
            <Field>▯ 0</Field>
            <Field>Fixed gap</Field>
          </div>
        </Sec>
        <Sec title="Appearance" right={<IconEye size={6} color={F.sub} />}>
          <div style={{ display: "flex", gap: 4 }}>
            <Field>◐ 100%</Field>
            <Field>◜ 20</Field>
          </div>
        </Sec>
        <Sec title="Variable modes">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 5.6,
            }}
          >
            Theme <Field w={58}>Auto (Light)</Field>
          </div>
        </Sec>
        <Sec title="Fill" right={<IconPlus size={6} color={F.sub} />}>
          <Field>
            <span
              style={{
                width: 6,
                height: 6,
                background: "#fff",
                borderRadius: 1,
              }}
            />{" "}
            surface <span style={{ flex: 1 }} /> 100%
          </Field>
        </Sec>
        <Sec title="Stroke" right={<IconPlus size={6} color={F.sub} />} />
        <Sec title="Effects" right={<IconPlus size={6} color={F.sub} />}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 5.6,
            }}
          >
            ☼ <Field>Drop shadow</Field> <IconMinus size={6} color={F.sub} />
          </div>
        </Sec>
      </div>
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-figcraft",
  version: "v2",
  app: { id: "figcraft", name: "FigCraft" },
  prompt: "Put the tool names under the icons in the bottom toolbar",
  reply:
    "Every tool in the bottom toolbar now has its name under the icon. Shortcuts work the same as before.",
  recent: [
    { id: "figcraft", name: "FigCraft", time: "now" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "1h" },
    { id: "t3", name: "T3 Code", time: "4h" },
    { id: "mail", name: "Agent-Native Mail", time: "1d" },
    { id: "stackedit", name: "StackEdit", time: "2d" },
  ],
  // the toolbar floats at the bottom of the canvas, so this frame keeps the full window height
  work: [500, 292, 1.07],
  workFor: 1.0,
  extra: 1.9,
  // the labels are small at full-window zoom: once the reply has been read, push in on the toolbar
  keysAfter: (T) => [
    [T.reply + 0.9, 500, 292, 1.07],
    [T.reply + 1.75, 714, 446, 2.3, GENTLE],
  ],
  App: ({ T, r }) => {
    const lab = (i: number) => r(T.change + 0.1 + i * 0.03, 320, EASE_OUT);
    const hl = r(T.change + 0.25, 200) * (1 - r(T.change + 2.0, 260));
    return <FigCraft lab={lab} hl={hl} />;
  },
};

export const CHANGE_FIGCRAFT_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_FIGCRAFT_PADDED = clip({ ...SPEC, version: "v3" }, true);

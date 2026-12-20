import {
  IconArrowRight,
  IconBoxAlignTop,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCircle,
  IconDiamond,
  IconDots,
  IconEye,
  IconFile,
  IconFrame,
  IconHandStop,
  IconLayoutAlignBottom,
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignMiddle,
  IconLayoutAlignRight,
  IconLayoutAlignTop,
  IconLayoutSidebar,
  IconLetterT,
  IconLockOpen,
  IconMessageCircle,
  IconMoon,
  IconPointer,
  IconPlayerPlay,
  IconPlus,
  IconSettings,
  IconShare,
  IconSquare,
  IconSun,
  IconVectorBezier,
  IconX,
} from "@tabler/icons-react";
import { useId, type CSSProperties } from "react";

import { GENTLE } from "../../kit/Scene";
import { FONT } from "../../kit/theme";
import { AppIcon, Pointer } from "../hero-desktop/ui";
import { clip, ring, type ClipSpec } from "./frame";
import { hlFor, recent } from "./mods/shared";

const blue = "#2265f5";
const line = "0.6px solid #dedfe4";
const panel = "#f0f1f4";
const muted = "#656873";
const row: CSSProperties = { display: "flex", alignItems: "center", gap: 5 };
const between: CSSProperties = { ...row, justifyContent: "space-between" };
const field: CSSProperties = {
  ...row,
  background: panel,
  borderRadius: 3,
  height: 18,
  padding: "0 5px",
};
const section: CSSProperties = {
  display: "grid",
  gap: 7,
  padding: 9,
  borderBottom: line,
};
const label: CSSProperties = { ...between, fontWeight: 650 };
const card: CSSProperties = {
  background: "white",
  boxShadow: "0 2px 6px #20243318,0 6px 18px #20243314",
  borderRadius: 7,
};
const mono = FONT.mono;

export const pencilApp = { id: "openpencil", name: "OpenPencil" };

// The artwork is a single editable print. Keep its silhouettes fixed while the
// sky, mountain shadows, sun and reflection change together.
function FujiPrint({ night, serif }: { night: number; serif: boolean }) {
  const id = useId();
  const mix = (day: string, dark: string) =>
    night === 0
      ? day
      : night === 1
        ? dark
        : `color-mix(in srgb, ${day} ${100 - night * 100}%, ${dark})`;
  const paper = mix("#fff1ce", "#152049");
  const ink = mix("#11324a", "#fff0c4");
  const peak = mix("#33628b", "#4053a2");
  const snow = mix("#fff2d5", "#afc4ff");
  const shade = mix("#173759", "#1a275c");
  const red = mix("#ff4c31", "#ffe7a0");
  const lake = mix("#51b1ba", "#4253b3");
  const pine = mix("#082e3c", "#090e2b");
  return (
    <svg
      viewBox="0 0 240 320"
      width="100%"
      height="100%"
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={paper} />
          <stop offset=".52" stopColor={mix("#ffe3b2", "#344b9c")} />
          <stop offset="1" stopColor={mix("#ff9668", "#bf72a1")} />
        </linearGradient>
        <linearGradient id={id + "water"} x2="0" y2="1">
          <stop stopColor={lake} />
          <stop offset="1" stopColor={mix("#007989", "#151b57")} />
        </linearGradient>
      </defs>
      <rect width="240" height="211" fill={`url(#${id})`} />
      <g fill={ink}>
        <text
          x="10"
          y="70"
          fontSize={serif ? 87 : 82}
          letterSpacing="-2"
          textLength="180"
          lengthAdjust="spacingAndGlyphs"
          fontFamily={serif ? "Georgia,serif" : FONT.product}
          fontWeight={serif ? 400 : 865}
        >
          FUJI
        </text>
        <g fontFamily={mono} fontSize="6.2" letterSpacing=".5">
          <text x="15" y="84">
            LAKE KAWAGUCHI
          </text>
          <text x="186" y="84" textAnchor="end">
            3,776 M
          </text>
        </g>
        <path d="M15 90H187" stroke={ink} strokeWidth=".7" />
      </g>
      <rect x="201" y="13" width="25" height="77" rx="1" fill={red} />
      <text
        x="213.5"
        y="34"
        textAnchor="middle"
        fontFamily="serif"
        fontWeight="bold"
        fontSize="17"
        fill={paper}
      >
        <tspan>富</tspan>
        <tspan x="213.5" dy="22">
          士
        </tspan>
        <tspan x="213.5" dy="22">
          山
        </tspan>
      </text>
      <g opacity={night} fill="#fff6ca">
        {Array.from({ length: 32 }, (_, i) => (
          <circle
            key={i}
            cx={6 + ((i * 47) % 231)}
            cy={96 + ((i * 31) % 70)}
            r={i % 4 === 1 ? 0.85 : 0.45}
          />
        ))}
        <path d="M49 104l1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM130 93l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
      </g>
      <circle cx="172" cy={145 - night * 14} r={43 - night * 12} fill={red} />
      <g stroke={paper} strokeLinecap="round" strokeWidth="2.4" opacity=".8">
        <path d="M0 132H76m-31-5h47M-4 137h38m167-7h42m-26-5h24M186 156h60m-47-5h25" />
      </g>
      <path
        fill={peak}
        d="M-6 188Q70 166 109 119L126 119Q163 164 243 184V215H-6Z"
      />
      <path
        fill={shade}
        d="M-6 188Q70 166 109 119L118 119 111 137 115 133 105 151 113 147 85 169 100 165 66 191H-6Z"
      />
      <path
        fill={snow}
        d="M71 154Q96 135 109 119l5 1 5-2 7 1q11 14 39 32l-21-9 6 7-22-15 7 12-11-10-2 8-4-13-10 15 4-12-17 16 7-12-22 17 13-14Z"
      />
      <path
        fill={shade}
        opacity=".65"
        d="M132 149l34 25-18-8 8 8-24-15Zm-9 5-9 16 12-10 7 11Z"
      />
      <path
        fill={mix("#347f8a", "#313576")}
        d="M0 161 39 168 65 181 97 178 129 190 164 180 204 164 240 157V210H0Z"
      />
      <path
        fill={pine}
        d="M0 169Q24 174 46 187T103 199L84 202H0ZM240 166 210 173 183 188 133 200 204 205 240 204Z"
      />
      <path fill={`url(#${id}water)`} d="M0 202H240V320H0Z" />
      <path
        stroke={snow}
        strokeWidth=".9"
        d="M0 203H240M113 206h99M40 207h62M70 210h70"
      />
      <g fill={red}>
        {Array.from({ length: 21 }, (_, i) => (
          <rect
            key={i}
            x={148 + i * 0.85 + Math.sin(i * 1.9) * 7}
            y={208 + i * 3.8}
            width={44 - i * 1.55}
            height={i % 3 === 0 ? 2 : 1}
          />
        ))}
      </g>
      <g fill={snow} opacity=".65">
        {Array.from({ length: 30 }, (_, i) => (
          <rect
            key={i}
            x={(i * 83) % 230}
            y={211 + ((i * 17) % 73)}
            width={8 + ((i * 7) % 25)}
            height=".65"
          />
        ))}
      </g>
      <g transform="translate(115 245)">
        <path fill={snow} d="M0 0V-32L-16 0ZM2 0V-26Q9-13 12 0Z" />
        <path fill={pine} d="M-19 2H15L9 6H-13Z" />
        <path stroke={snow} strokeWidth="1" d="M-30 8H10m-18 3h13" />
      </g>
      <g fill={pine}>
        <path d="M0 231Q26 238 46 263T103 302L170 303 240 251V320H0Z" />
        {(
          [
            [-2, 247, 101],
            [11, 253, 71],
            [24, 259, 87],
            [38, 269, 62],
            [51, 280, 46],
            [64, 289, 62],
            [80, 302, 40],
            [185, 302, 42],
            [199, 302, 61],
            [210, 282, 47],
            [223, 274, 81],
            [234, 273, 105],
            [243, 279, 61],
          ] as const
        ).map(([x, y, h]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${h / 100})`}
            d="M0-100 8-73 4-75 13-54 7-57 16-37 10-39 21-16 4-20 4 6H-4V-20L-21-16-10-39-16-37-7-57-13-54-4-75-8-73Z"
          />
        ))}
      </g>
      <path d="M14 294H226" stroke="#fff1ce" strokeWidth=".65" />
      <text
        x="14"
        y="309"
        fontFamily={mono}
        fill="#fff1ce"
        fontSize="7.4"
        letterSpacing="1"
      >
        JAPAN NATIONAL PARKS
      </text>
      <text
        x="226"
        y="309"
        textAnchor="end"
        fontFamily={mono}
        fill="#fff1ce"
        fontSize="7.4"
      >
        01 / 06
      </text>
    </svg>
  );
}

function Layers() {
  return (
    <div style={{ width: 111, borderRight: line, background: "white" }}>
      <div style={{ ...row, height: 29, padding: "0 7px", fontWeight: 600 }}>
        <AppIcon id={pencilApp.id} size={15} />
        Prints
        <IconSettings size={10} style={{ marginLeft: "auto" }} />
        <IconLayoutSidebar size={10} />
      </div>
      <div
        style={{
          ...field,
          margin: "0 6px 6px",
          padding: 2,
          textAlign: "center",
        }}
      >
        <div
          style={{
            flex: 1,
            borderRadius: 3,
            background: "white",
            lineHeight: "14px",
            boxShadow: "0 1px 3px #0001",
          }}
        >
          File
        </div>
        <div style={{ flex: 1 }}>Assets</div>
      </div>
      <div style={{ ...section, gap: 2 }}>
        <div style={{ ...label, height: 18 }}>
          Pages <IconPlus size={10} />
        </div>
        {["Posters", "Color studies", "Type specimens", "Archive"].map(
          (name, i) => (
            <div
              key={name}
              style={{
                ...row,
                height: 19,
                paddingLeft: 5,
                margin: "0 -4px",
                background: i === 0 ? panel : undefined,
                borderRadius: 3,
              }}
            >
              <IconFile size={10} />
              {name}
            </div>
          ),
        )}
      </div>
      <div style={{ padding: 6 }}>
        <div style={{ ...label, height: 23, padding: "0 3px" }}>
          Layers <IconDots size={11} />
        </div>
        {[
          "Kyoto",
          "Nara",
          "Fuji",
          "Title",
          "Seal",
          "Elevation",
          "Sun",
          "Summit",
          "Snow",
          "Foothills",
          "Lake",
          "Sailboat",
          "Pines",
          "Caption",
          "Background",
        ].map((name, i) => {
          const Layer =
            i < 3
              ? IconFrame
              : [3, 5, 13].includes(i)
                ? IconLetterT
                : i === 6
                  ? IconCircle
                  : i === 14
                    ? IconSquare
                    : IconVectorBezier;
          return (
            <div
              key={name}
              style={{
                ...row,
                height: 20,
                gap: 4,
                borderRadius: 3,
                padding: "0 4px",
                paddingLeft: i > 2 ? 23 : 2,
                background: i === 2 ? "#dceaff" : undefined,
                fontWeight: i < 3 ? 600 : 400,
              }}
            >
              {i === 2 ? (
                <IconChevronDown size={8} />
              ) : i < 2 ? (
                <IconChevronRight size={8} />
              ) : null}
              <Layer size={10} color={muted} />
              {name}
              {i === 2 && (
                <>
                  <IconLockOpen size={9} style={{ marginLeft: "auto" }} />
                  <IconEye size={10} />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Inspector({ night, serif }: { night: number; serif: boolean }) {
  return (
    <div style={{ width: 125, background: "white", borderLeft: line }}>
      <div style={{ ...row, padding: "0 6px", height: 29, borderBottom: line }}>
        <span
          style={{
            display: "grid",
            placeItems: "center",
            borderRadius: 99,
            width: 15,
            height: 15,
            background: "#e42461",
            color: "white",
            fontSize: 7,
            fontWeight: 600,
          }}
        >
          M
        </span>
        <div
          style={{
            ...field,
            marginLeft: "auto",
            background: blue,
            color: "white",
            fontWeight: 550,
          }}
        >
          <IconShare size={10} />
          Share
        </div>
        <IconPlayerPlay size={10} />
      </div>
      <div
        style={{ ...between, padding: "0 7px", height: 27, borderBottom: line }}
      >
        <span
          style={{
            fontWeight: 650,
            borderBottom: "1.5px solid " + blue,
            lineHeight: "25px",
          }}
        >
          Design
        </span>{" "}
        Code <span>AI</span> <span>75%</span>
      </div>
      <div style={section}>
        <div style={label}>
          <span style={row}>
            <IconFrame size={11} />
            Fuji
          </span>
          <IconDiamond size={10} />
        </div>
        <div style={{ ...field, justifyContent: "space-between" }}>
          Custom <IconChevronDown size={10} />
        </div>
      </div>
      <div style={section}>
        <div style={label}>Position</div>
        <div style={between}>
          {[
            IconLayoutAlignLeft,
            IconLayoutAlignCenter,
            IconLayoutAlignRight,
            IconLayoutAlignTop,
            IconLayoutAlignMiddle,
            IconLayoutAlignBottom,
          ].map((Align, i) => (
            <Align key={i} color={muted} size={12} />
          ))}
        </div>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}
        >
          {["X  128", "Y  64", "W  320", "H  427"].map((value) => (
            <div style={{ ...field, whiteSpace: "pre" }} key={value}>
              {value}
            </div>
          ))}
        </div>
      </div>
      <div style={section}>
        <div style={label}>
          Auto layout <IconBoxAlignTop size={12} />
        </div>
        <div style={row}>
          <IconCheck
            color="white"
            style={{ background: blue, borderRadius: 2 }}
            size={10}
          />
          Clip content
        </div>
      </div>
      <div style={section}>
        <div style={label}>
          Selection fonts <IconLetterT size={11} />
        </div>
        <div style={{ ...field, justifyContent: "space-between" }}>
          {serif ? "Georgia" : "Inter"}{" "}
          <span style={{ color: muted }}>{serif ? "Regular" : "Black"}</span>
        </div>
      </div>
      <div style={section}>
        <div style={label}>
          Selection colors <IconPlus size={11} />
        </div>
        {(night > 0.5
          ? ["152049", "FFE7A0", "4053A2", "AFC4FF", "090E2B"]
          : ["FFF1CE", "FF4C31", "33628B", "51B1BA", "082E3C"]
        ).map((hex) => (
          <div
            style={{ ...row, gap: 6, fontVariantNumeric: "tabular-nums" }}
            key={hex}
          >
            <div
              style={{
                background: "#" + hex,
                width: 12,
                height: 12,
                borderRadius: 2,
                boxShadow: "inset 0 0 0 .5px #1111",
              }}
            />
            {hex}
            <span style={{ marginLeft: "auto", color: muted }}>100%</span>
          </div>
        ))}
      </div>
      {["Stroke", "Effects", "Export"].map((text) => (
        <div key={text} style={{ ...section, ...label }}>
          {text}
          <IconPlus size={11} />
        </div>
      ))}
    </div>
  );
}

function CanvasTools() {
  return (
    <>
      {[false, true].map((vertical) => (
        <div
          key={String(vertical)}
          style={{
            position: "absolute",
            left: vertical ? 0 : 13,
            top: 0,
            width: vertical ? 13 : "100%",
            height: vertical ? "100%" : 13,
            background: "#fafafa",
            color: muted,
            fontSize: 6.5,
          }}
        >
          {Array.from({ length: vertical ? 8 : 5 }, (_, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: 75,
                height: 13,
                left: vertical ? 0 : i * 75,
                top: vertical ? 75 * (i + 1) : 0,
                transformOrigin: "0 0",
                transform: vertical ? "rotate(-90deg)" : undefined,
                background:
                  "repeating-linear-gradient(90deg,#acb0ba 0 .6px,transparent .6px 7.5px) bottom/100% 3px no-repeat",
                paddingLeft: 3,
              }}
            >
              {i * 100}
            </div>
          ))}
        </div>
      ))}
      <div
        style={{
          ...card,
          ...row,
          position: "absolute",
          bottom: 14,
          left: "50%",
          transform: "translateX(-50%)",
          padding: 3,
          gap: 3,
        }}
      >
        {[
          IconPointer,
          IconFrame,
          IconSquare,
          IconVectorBezier,
          IconLetterT,
          IconHandStop,
          IconMessageCircle,
        ].map((Icon, i) => (
          <div
            key={i}
            style={{
              ...row,
              padding: 5,
              borderRadius: 5,
              background: i === 0 ? blue : undefined,
              color: i === 0 ? "white" : muted,
            }}
          >
            <Icon size={13} fill={i === 0 ? "white" : "none"} />
          </div>
        ))}
      </div>
    </>
  );
}

function Remap({
  open,
  apply,
  highlight,
}: {
  open: number;
  apply: number;
  highlight: number;
}) {
  if (open <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(11,18,33,.38)",
        opacity: open,
      }}
    >
      <div
        style={{
          ...card,
          position: "absolute",
          width: 292,
          top: 151,
          left: 142,
          fontSize: 10.5,
          transform: `translateY(${(1 - open) * 8}px)`,
        }}
      >
        <div
          style={{
            ...between,
            height: 31,
            borderBottom: line,
            padding: "0 13px",
          }}
        >
          <strong>Remap fonts</strong>
          <span style={{ ...row, color: muted }}>
            This page <IconChevronDown size={11} />
          </span>
          <IconX size={13} />
        </div>
        <div style={{ padding: 9, display: "grid", gap: 4 }}>
          {["Inter", "Regular", "Bold", "Black"].map((name, i) => (
            <div
              key={name}
              style={{ ...row, fontWeight: [600, 400, 700, 900][i] }}
            >
              <div style={{ ...row, width: 98, paddingLeft: i ? 18 : 0 }}>
                {!i && <IconLetterT size={13} />}
                {name}
              </div>
              <IconArrowRight size={13} color={muted} />
              <div
                style={{
                  ...field,
                  justifyContent: "space-between",
                  height: 18,
                  flex: 1,
                  fontWeight: 400,
                  outline: i === 0 ? "1px solid " + blue : undefined,
                }}
              >
                {["Georgia", "Regular", "Bold", "Regular"][i]}
                <IconChevronDown size={10} />
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            ...row,
            borderTop: line,
            height: 34,
            padding: "0 13px",
            gap: 13,
          }}
        >
          <span style={{ marginRight: "auto", color: muted }}>
            3 affected layers
          </span>
          Cancel
          <div
            style={{
              ...ring(highlight),
              padding: "6px 12px",
              background: blue,
              color: "white",
              borderRadius: 5,
              transform: `scale(${1 - 0.06 * apply})`,
            }}
          >
            Apply
          </div>
        </div>
      </div>
    </div>
  );
}

export function OpenPencil({
  toggle = 0,
  night = 0,
  highlight = 0,
  remap = 0,
  apply = 0,
  serif = false,
  cursor = 0,
}: {
  toggle?: number;
  night?: number;
  highlight?: number;
  remap?: number;
  apply?: number;
  serif?: boolean;
  cursor?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        color: "#191b22",
        fontSize: 8.5,
        lineHeight: 1.2,
      }}
    >
      <Layers />
      <div
        style={{
          position: "relative",
          flex: 1,
          overflow: "hidden",
          background: "#e6e7eb",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 69,
            left: 55,
            width: 240,
            height: 320,
            outline: "1px solid #3592ff",
          }}
        >
          <div
            style={{
              ...row,
              position: "absolute",
              top: -13,
              color: blue,
              fontSize: 8,
            }}
          >
            <IconFrame size={9} />
            Fuji
          </div>
          <FujiPrint night={night} serif={serif} />
          {["0", "100%"].flatMap((left) =>
            ["0", "100%"].map((top) => (
              <div
                key={left + top}
                style={{
                  position: "absolute",
                  left,
                  top,
                  width: 5,
                  height: 5,
                  transform: "translate(-50%,-50%)",
                  background: "white",
                  border: "1px solid #3592ff",
                }}
              />
            )),
          )}
          <div
            style={{
              position: "absolute",
              bottom: -19,
              left: "50%",
              transform: "translateX(-50%)",
              borderRadius: 2,
              padding: "2px 5px",
              background: "#3592ff",
              color: "white",
              fontSize: 8,
            }}
          >
            320 × 427
          </div>
        </div>
        <CanvasTools />
        {toggle > 0 && (
          <div
            style={{
              ...card,
              ...row,
              position: "absolute",
              left: 112,
              top: 24,
              width: 126,
              height: 25,
              gap: 0,
              opacity: toggle,
              transform: `translateY(${(1 - toggle) * -5}px)`,
              outline: `1px solid rgba(217,119,87,${highlight})`,
              fontSize: 10,
              fontWeight: 550,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 3 + 60 * night,
                top: 3,
                width: 60,
                height: 19,
                borderRadius: 5,
                background: blue,
              }}
            />
            {[IconSun, IconMoon].map((Icon, i) => (
              <div
                key={i}
                style={{
                  ...row,
                  justifyContent: "center",
                  width: 63,
                  position: "relative",
                  color: night > 0.5 === (i === 1) ? "white" : muted,
                }}
              >
                <Icon size={12} />
                {i ? "Night" : "Day"}
              </div>
            ))}
          </div>
        )}
      </div>
      <Inspector night={night} serif={serif} />
      <Remap open={remap} apply={apply} highlight={highlight} />
      <Pointer
        x={318 + 78 * cursor}
        y={233 + 69 * cursor}
        o={cursor * remap}
        press={1 - 0.15 * apply}
      />
    </div>
  );
}

const work: ClipSpec["work"] = [590, 221, 1.28];
const spec: ClipSpec = {
  slug: "change-openpencil",
  version: "v1",
  app: pencilApp,
  recent: recent(pencilApp.id, pencilApp.name),
  prompt: "Add a day and night switch above the poster to try both palettes",
  reply:
    "Added the switch above the print. Try Night to see the moonlit palette.",
  work,
  extra: 2.25,
  keysAfter: (T) => [
    [T.reply + 0.45, ...work],
    [T.reply + 1.25, 710, 195, 1.65, GENTLE],
    [T.reply + 2.6, 710, 195, 1.65],
    [T.reply + 3.6, ...work, GENTLE],
  ],
  pointer: (T) => ({
    path: [
      [T.reply + 0.55, 620, 215],
      [T.reply + 1.36, 739, 67],
    ],
    show: [T.reply + 0.55, T.reply + 1.98],
    clicks: [T.reply + 1.46],
  }),
  App: ({ T, r }) => (
    <OpenPencil
      toggle={r(T.change)}
      highlight={hlFor(r, T.change)}
      night={r(T.reply + 1.48, 700, GENTLE)}
    />
  ),
};
export const CHANGE_OPENPENCIL_V1 = clip(spec);
export const CHANGE_OPENPENCIL_PADDED = clip({ ...spec, version: "v2" }, true);

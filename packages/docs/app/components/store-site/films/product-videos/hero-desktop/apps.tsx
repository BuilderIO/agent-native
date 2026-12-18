import {
  IconArrowUp,
  IconBolt,
  IconChartBar,
  IconChevronDown,
  IconChevronRight,
  IconCircleDot,
  IconDeviceLaptop,
  IconDownload,
  IconEdit,
  IconFile,
  IconFolder,
  IconFrame,
  IconGitBranch,
  IconGitPullRequest,
  IconHash,
  IconLayoutBottombar,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconListDetails,
  IconLock,
  IconMessageCircle,
  IconMicrophone,
  IconPaperclip,
  IconPencil,
  IconPhoto,
  IconPlayerPlay,
  IconPlus,
  IconPointer,
  IconSearch,
  IconSettings,
  IconSquare,
  IconTypography,
  IconInfinity,
  IconLayoutKanban,
  IconMail,
  IconCalendar,
  IconX,
  IconCheck,
  IconArrowsSort,
} from "@tabler/icons-react";
import type { CSSProperties, ReactNode } from "react";

import { at } from "../../kit/data";
import { AppIcon, D, Spinner } from "./ui";

// The two apps v2 adds beside Mail, rebuilt from the Desktop gallery screenshots
// (launcher/gallery/figcraft-1.webp, t3-1.webp). Both fill the editor area under the tab bar:
// 576×550 window units.
export const APP_W = 576;
export const APP_H = 550;

// ─── FigCraft ───────────────────────────────────────────────────────────────

const F = {
  panel: "#2c2c2c",
  canvas: "#1e1e1e",
  line: "#3a3a3a",
  text: "#e8e8e8",
  sub: "#a3a3a3",
  faint: "#7a7a7a",
  field: "#383838",
  green: "#1fcf7a",
  purple: "#8b5cf6",
};
const RAIL = 26;
const LAYERS = 112;
const PROPS = 150;

function Mountains({ w, h, dark }: { w: number; h: number; dark?: boolean }) {
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 100 52"
      preserveAspectRatio="none"
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id={dark ? "skyd" : "sky"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb2e6" />
          <stop offset="1" stopColor="#c9def2" />
        </linearGradient>
      </defs>
      <rect width="100" height="52" fill={`url(#${dark ? "skyd" : "sky"})`} />
      <circle cx="73" cy="17" r="7" fill="#f6c453" />
      <path
        d="M0 40 L18 22 L30 33 L46 16 L64 34 L78 24 L100 38 L100 52 L0 52Z"
        fill="#7d7fb8"
      />
      <path
        d="M0 46 L22 34 L40 42 L60 31 L82 40 L100 35 L100 52 L0 52Z"
        fill="#3f8f6f"
      />
      <path d="M0 52 L0 48 L30 43 L58 47 L100 44 L100 52Z" fill="#2f6f57" />
    </svg>
  );
}

function Chip({ on, children }: { on?: boolean; children: string }) {
  return (
    <span
      style={{
        fontSize: 3.6,
        padding: "1.6px 4px",
        borderRadius: 99,
        background: on ? "#16a34a" : "#fff",
        color: on ? "#fff" : "#333",
        border: on ? undefined : "0.4px solid #ddd",
      }}
    >
      {children}
    </span>
  );
}

/** A failing-contrast marker drawn around a text layer: red dashed box and a ratio tag. */
function Flag({
  p,
  ratio,
  children,
  style,
  below,
}: {
  p?: number | undefined;
  ratio: string;
  children: ReactNode;
  style?: CSSProperties;
  below?: boolean;
}) {
  const e = p ?? 0;
  return (
    <span style={{ position: "relative", display: "inline-block", ...style }}>
      {children}
      {e > 0 && (
        <>
          <span
            style={{
              position: "absolute",
              inset: "-2px -2.5px",
              border: "0.8px dashed #ff4d4f",
              borderRadius: 1.5,
              background: "rgba(255,77,79,.08)",
              opacity: e,
              transform: `scale(${1.25 - 0.25 * e})`,
            }}
          />
          <span
            style={{
              position: "absolute",
              left: below ? "calc(100% + 4px)" : -2.5,
              top: below ? -0.5 : -9.5,
              fontSize: 4.2,
              fontWeight: 600,
              lineHeight: 1,
              color: "#fff",
              background: "#ff4d4f",
              borderRadius: 1.5,
              padding: "1.4px 2.4px",
              whiteSpace: "nowrap",
              opacity: e,
              transform: `translateY(${(1 - e) * 3}px)`,
            }}
          >
            {ratio}
          </span>
        </>
      )}
    </span>
  );
}

function Phone({
  x,
  label,
  badge,
  selected,
  flags,
}: {
  x: number;
  label: string;
  badge?: string;
  selected?: boolean;
  flags?: number[] | undefined;
}) {
  const w = 122;
  return (
    <div style={{ position: "absolute", left: x, top: 92 }}>
      <div
        style={{
          position: "absolute",
          top: -11,
          left: 0,
          display: "flex",
          alignItems: "center",
          gap: 4,
          fontSize: 5.4,
          color: F.sub,
          whiteSpace: "nowrap",
        }}
      >
        {label}
        {badge && (
          <span
            style={{
              fontSize: 4.6,
              color: "#0b3d22",
              background: "#3ddc84",
              borderRadius: 2,
              padding: "0.6px 2.5px",
            }}
          >
            {badge}
          </span>
        )}
      </div>
      <div
        style={{
          width: w,
          height: 262,
          background: "#fff",
          color: "#111",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "6px 8px 0",
            fontSize: 4.6,
            fontWeight: 600,
          }}
        >
          9:41 <span style={{ letterSpacing: 1 }}>▮▮▮</span>
        </div>
        <div style={{ padding: "8px 8px 0", fontSize: 3.8, color: "#666" }}>
          Good morning, Maya
        </div>
        <div
          style={{
            padding: "1px 8px 0",
            fontSize: 8,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          Where to today?
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: 99,
              background: "#ef6a5b",
              color: "#fff",
              fontSize: 3.6,
              display: "grid",
              placeItems: "center",
            }}
          >
            MC
          </span>
        </div>
        <div
          style={{
            margin: "6px 8px 0",
            height: 12,
            borderRadius: 3,
            background: "#f2f3f5",
            fontSize: 3.8,
            color: "#888",
            display: "flex",
            alignItems: "center",
            gap: 3,
            paddingLeft: 5,
          }}
        >
          <IconSearch size={4.5} stroke={2} />
          <Flag p={flags?.[0]} ratio="3.1 : 1">
            Search trails, peaks, lakes
          </Flag>
        </div>
        <div style={{ margin: "6px 8px 0", display: "flex", gap: 2.5 }}>
          <Chip on>All trails</Chip>
          <Chip>Hikes</Chip>
          <Chip>Lakes</Chip>
          <Chip>Summits</Chip>
        </div>
        <div
          style={{
            margin: "8px 8px 0",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 4.6,
            fontWeight: 600,
          }}
        >
          Featured trail
          <Flag
            p={flags?.[1]}
            ratio="3.3 : 1"
            style={{ fontSize: 3.6, color: "#16a34a", fontWeight: 400 }}
          >
            See all
          </Flag>
        </div>
        <div
          style={{
            margin: "4px 8px 0",
            borderRadius: 4,
            overflow: "hidden",
            border: "0.4px solid #e6e6e6",
            outline: selected ? `0.8px solid ${F.purple}` : undefined,
            outlineOffset: 1,
          }}
        >
          <Mountains w={w - 16} h={58} />
          <div style={{ padding: "4px 5px 5px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 4.8,
                fontWeight: 600,
              }}
            >
              Larch Valley Loop{" "}
              <span style={{ fontSize: 3.8, fontWeight: 500 }}>★ 4.9</span>
            </div>
            <div style={{ marginTop: 2, fontSize: 3.4, color: "#777" }}>
              <Flag p={flags?.[2]} ratio="4.1 : 1" below>
                Banff, AB · 8.6 km · 3h 10m
              </Flag>
            </div>
          </div>
        </div>
        <div
          style={{
            margin: "8px 8px 0",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 4.6,
            fontWeight: 600,
          }}
        >
          Nearby{" "}
          <span style={{ fontSize: 3.6, color: "#16a34a", fontWeight: 400 }}>
            Map view
          </span>
        </div>
        {[
          ["Lake Agnes Teahouse", "Lake Louise, AB · 7.4 km · Moderate"],
          ["Sulphur Ridge Lookout", "Banff, AB · 5.1 km · Easy"],
        ].map(([n, d]) => (
          <div
            key={n}
            style={{
              margin: "4px 8px 0",
              display: "flex",
              gap: 4,
              alignItems: "center",
              padding: 3,
              borderRadius: 3,
              border: "0.4px solid #eee",
            }}
          >
            <div
              style={{
                width: 13,
                height: 13,
                borderRadius: 2,
                overflow: "hidden",
              }}
            >
              <Mountains w={13} h={13} />
            </div>
            <div>
              <div style={{ fontSize: 4.2, fontWeight: 600 }}>{n}</div>
              <div style={{ fontSize: 3.2, color: "#888", marginTop: 1 }}>
                {d}
              </div>
            </div>
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 20,
            borderTop: "0.4px solid #eee",
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
            fontSize: 3.2,
            color: "#888",
          }}
        >
          {["Explore", "Saved", "Activity", "Profile"].map((t, i) => (
            <span key={t} style={{ color: i === 0 ? "#16a34a" : undefined }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      {selected && (
        <div
          style={{
            position: "absolute",
            left: 30,
            top: 186,
            fontSize: 4.6,
            color: "#fff",
            background: F.purple,
            borderRadius: 2,
            padding: "1px 3px",
          }}
        >
          106 × 86
        </div>
      )}
    </div>
  );
}

function FSection({
  y,
  title,
  children,
}: {
  y: number;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        padding: "0 9px",
      }}
    >
      <div style={{ fontSize: 6.4, fontWeight: 500, color: F.text }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function Field({
  children,
  w,
  style,
}: {
  children: ReactNode;
  w?: number | string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        height: 13,
        width: w,
        borderRadius: 3,
        background: F.field,
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "0 5px",
        fontSize: 5.6,
        color: F.text,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** `exportP` 0→1: the Export PNG button the agent adds beside Share. */
/** v5 adds `m` (Emil pass): content swaps in place instead of sliding; header, cards, toggle in sequence. */
export type A11y = {
  tab: number;
  panel: number;
  flags: number[];
  m?: { head: number; cards: number[]; toggle: number };
};

/** v3: `a11y` drives the Accessibility checker the agent adds (tab, panel, canvas flags). */
export function FigCraft({
  exportP = 0,
  exportPress = 1,
  a11y,
}: {
  exportP?: number;
  exportPress?: number;
  a11y?: A11y;
}) {
  const ew = 50 * exportP;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: F.canvas,
        color: F.text,
        overflow: "hidden",
      }}
    >
      {/* icon rail */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: RAIL,
          background: F.panel,
          borderRight: `0.5px solid ${F.line}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 13,
          paddingTop: 12,
          fontSize: 4.4,
          color: F.sub,
        }}
      >
        {[
          [IconFile, "File", true],
          [IconPhoto, "Assets", false],
          [IconHash, "Variables", false],
        ].map(([I, l, on]) => {
          const Ico = I as typeof IconFile;
          return (
            <div
              key={l as string}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
              }}
            >
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: 3,
                  display: "grid",
                  placeItems: "center",
                  background: on ? "#1f3b2c" : undefined,
                }}
              >
                <Ico size={8} stroke={1.7} color={on ? F.green : F.sub} />
              </div>
              {l as string}
            </div>
          );
        })}
      </div>
      {/* layers */}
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
          style={{
            padding: "10px 9px 8px",
            borderBottom: `0.5px solid ${F.line}`,
          }}
        >
          <div style={{ fontSize: 7, fontWeight: 500 }}>Ridgeline app</div>
          <div style={{ fontSize: 5.4, color: F.sub, marginTop: 2 }}>
            Drafts
          </div>
        </div>
        <div
          style={{
            padding: "8px 9px 0",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 6,
            color: F.text,
          }}
        >
          Pages
          <span style={{ display: "flex", gap: 5, color: F.sub }}>
            <IconSearch size={6.5} />
            <IconPlus size={6.5} />
          </span>
        </div>
        <div
          style={{
            margin: "6px 5px 0",
            padding: "4px 5px",
            borderRadius: 3,
            background: F.field,
            fontSize: 6,
          }}
        >
          App
        </div>
        <div
          style={{
            margin: "8px 0 0",
            padding: "7px 9px 0",
            borderTop: `0.5px solid ${F.line}`,
            fontSize: 6,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          Layers <IconSearch size={6.5} color={F.sub} />
        </div>
        {[
          [0, "Trail — Light", "frame"],
          [0, "Home — Dark", "frame"],
          [0, "Home — Light", "frame", true],
          [1, "Tab bar", "stack"],
          [1, "Content", "stack", true],
          [2, "Trail row", "comp"],
          [2, "Trail row", "comp"],
          [2, "Section/Nearby", "stack"],
          [2, "Featured", "comp", false, true],
          [2, "Section/Feature…", "stack"],
          [2, "Filters", "stack"],
          [2, "Search", "stack"],
          [2, "Header", "stack"],
          [1, "Status bar", "stack"],
          [0, "Components", "folder"],
        ].map(([d, n, k, open, sel], i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 4,
              right: 4,
              top: 114 + i * 15.5,
              height: 13,
              borderRadius: 3,
              paddingLeft: 4 + (d as number) * 7,
              display: "flex",
              alignItems: "center",
              gap: 3,
              fontSize: 5.6,
              color: sel ? "#d7c8ff" : k === "comp" ? "#b79cff" : F.text,
              background: sel ? "#43356b" : undefined,
            }}
          >
            {open ? (
              <IconChevronDown size={5} color={F.sub} />
            ) : (
              <IconChevronRight size={5} color={F.sub} />
            )}
            {k === "frame" ? (
              <IconFrame size={6} stroke={1.6} color={F.sub} />
            ) : k === "folder" ? (
              <IconFolder size={6} stroke={1.6} color={F.sub} />
            ) : k === "comp" ? (
              <span style={{ fontSize: 6, color: "#b79cff" }}>◇</span>
            ) : (
              <IconListDetails size={6} stroke={1.6} color={F.sub} />
            )}
            {n as string}
          </div>
        ))}
      </div>
      {/* canvas */}
      <div
        style={{
          position: "absolute",
          left: RAIL + LAYERS,
          top: 0,
          bottom: 0,
          width: APP_W - RAIL - LAYERS - PROPS,
          overflow: "hidden",
        }}
      >
        <Phone
          x={16}
          label="Home — Light"
          badge="Ready for dev"
          selected={!a11y || a11y.panel < 0.5}
          flags={a11y?.flags}
        />
        <Phone x={152} label="Home — Draft" />
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 16,
            transform: "translateX(-50%)",
            height: 22,
            padding: "0 4px",
            borderRadius: 6,
            background: F.panel,
            border: `0.5px solid ${F.line}`,
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: F.sub,
          }}
        >
          <div
            style={{
              width: 15,
              height: 15,
              borderRadius: 4,
              background: F.green,
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconPointer size={8} color="#06210f" stroke={2} />
          </div>
          <IconHash size={8} />
          <IconSquare size={8} />
          <IconPencil size={8} />
          <IconTypography size={8} />
          <IconMessageCircle size={8} />
          <IconBolt size={8} />
        </div>
      </div>
      {/* properties */}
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
            height: 30,
            display: "flex",
            alignItems: "center",
            gap: 5,
            padding: "0 8px",
            borderBottom: `0.5px solid ${F.line}`,
          }}
        >
          <span
            style={{
              width: 13,
              height: 13,
              borderRadius: 99,
              background: "#1a8f5a",
              color: "#fff",
              fontSize: 4.8,
              fontWeight: 600,
              display: "grid",
              placeItems: "center",
            }}
          >
            MC
          </span>
          <IconChevronDown size={5.5} color={F.sub} />
          <div style={{ flex: 1 }} />
          <IconPlayerPlay size={8} stroke={1.6} color={F.text} />
          <div style={{ width: ew, overflow: "hidden", flex: "none" }}>
            <div
              style={{
                width: 50,
                height: 15,
                borderRadius: 4,
                border: `0.5px solid #555`,
                background: "#333",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 2.5,
                fontSize: 5.8,
                fontWeight: 500,
                whiteSpace: "nowrap",
                opacity: exportP,
                transform: `scale(${(0.96 + 0.04 * exportP) * exportPress})`,
              }}
            >
              <IconDownload size={6.5} stroke={1.8} /> Export PNG
            </div>
          </div>
          <div
            style={{
              height: 15,
              padding: "0 7px",
              borderRadius: 4,
              background: F.green,
              color: "#06210f",
              fontSize: 5.8,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
            }}
          >
            Share
          </div>
        </div>
        <div
          style={{
            height: 24,
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "0 6px",
            borderBottom: `0.5px solid ${F.line}`,
            fontSize: 6,
          }}
        >
          <span
            style={{
              background: `rgba(56,56,56,${1 - (a11y?.panel ?? 0)})`,
              borderRadius: 3,
              padding: "3px 5px",
            }}
          >
            Design
          </span>
          <span style={{ padding: "3px 4px", color: F.text }}>Prototype</span>
          {a11y && a11y.tab > 0 && (
            <span
              style={{
                position: "relative",
                padding: "3px 5px",
                borderRadius: 3,
                background: `rgba(31,207,122,${0.16 * a11y.panel})`,
                color: a11y.panel > 0.5 ? "#7ff0b6" : F.text,
                whiteSpace: "nowrap",
                opacity: a11y.tab,
                transform: `translateY(${(1 - a11y.tab) * 4}px) scale(${0.9 + 0.1 * a11y.tab})`,
                boxShadow: `0 0 0 ${1.5 * a11y.tab}px rgba(31,207,122,${0.55 * (1 - a11y.panel)})`,
              }}
            >
              Accessibility
            </span>
          )}
          <div style={{ flex: 1 }} />
          {!a11y && <span style={{ color: F.text }}>62%</span>}
          {!a11y && <IconChevronDown size={5.5} color={F.sub} />}
        </div>
        {a11y && a11y.panel > 0 && (
          <A11yPanel p={a11y.panel} flags={a11y.flags} m={a11y.m} />
        )}
        <FSection y={64} title="Auto layout">
          <div style={{ marginTop: 6, display: "flex", gap: 4 }}>
            <Field w={64}>W 106</Field>
            <Field w={64}>H 86</Field>
          </div>
          <div style={{ marginTop: 4, display: "flex", gap: 4 }}>
            <Field w={64} style={{ justifyContent: "space-between" }}>
              Fill <IconChevronDown size={5} />
            </Field>
            <Field w={64} style={{ justifyContent: "space-between" }}>
              Hug <IconChevronDown size={5} />
            </Field>
          </div>
          <div style={{ marginTop: 4, display: "flex", gap: 4 }}>
            <Field w={64}>Gap 8</Field>
            <Field w={64}>Pad 12</Field>
          </div>
        </FSection>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 140,
            height: 0.5,
            background: F.line,
          }}
        />
        <FSection y={150} title="Appearance">
          <div style={{ marginTop: 6, display: "flex", gap: 4 }}>
            <Field w={64}>◐ 100%</Field>
            <Field w={64}>◜ 20</Field>
          </div>
        </FSection>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 190,
            height: 0.5,
            background: F.line,
          }}
        />
        <FSection y={200} title="Variable modes">
          <div
            style={{
              marginTop: 6,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 5.6,
              color: F.sub,
            }}
          >
            Theme
            <Field w={74} style={{ justifyContent: "space-between" }}>
              Auto (Light) <IconChevronDown size={5} />
            </Field>
          </div>
        </FSection>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 240,
            height: 0.5,
            background: F.line,
          }}
        />
        <FSection y={250} title="Fill">
          <div
            style={{
              marginTop: 6,
              display: "flex",
              gap: 4,
              alignItems: "center",
            }}
          >
            <Field w={86}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 1,
                  background: "#fff",
                }}
              />{" "}
              surface
            </Field>
            <span style={{ fontSize: 5.6 }}>100%</span>
          </div>
        </FSection>
        {[
          [290, "Stroke"],
          [316, "Effects"],
          [342, "Export"],
        ].map(([y, t]) => (
          <div
            key={t as string}
            style={{
              position: "absolute",
              left: 9,
              right: 9,
              top: y as number,
              display: "flex",
              justifyContent: "space-between",
              fontSize: 6.4,
              fontWeight: 500,
              borderTop: `0.5px solid ${F.line}`,
              paddingTop: 8,
            }}
          >
            {t as string} <IconPlus size={6.5} color={F.sub} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── T3 Code ────────────────────────────────────────────────────────────────

const T = {
  bg: "#000",
  line: "#1c1c1c",
  text: "#ededed",
  sub: "#9b9b9b",
  faint: "#6b6b6b",
  box: "#101010",
  boxLine: "#262626",
};
const T3_SIDE = 150;

const THREADS: {
  tag: string;
  tagC: string;
  project: string;
  title: string;
  add: number;
  del: number;
}[] = [
  {
    tag: "BA",
    tagC: "#5aa9ff",
    project: "billing-api",
    title: "Migrate invoices with paired req…",
    add: 412,
    del: 96,
  },
  {
    tag: "MS",
    tagC: "#5aa9ff",
    project: "marketing-site",
    title: "Draft pricing page copy",
    add: 38,
    del: 12,
  },
  {
    tag: "DS",
    tagC: "#5aa9ff",
    project: "docs-site",
    title: "Fix broken links in API reference",
    add: 7,
    del: 3,
  },
];

/** `diff[i]` 0→1: the lines-changed counter the agent adds to each thread. */
export function T3Code({ f, diff }: { f: number; diff: number[] }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: T.bg,
        color: T.text,
        overflow: "hidden",
      }}
    >
      {/* sidebar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: T3_SIDE,
          borderRight: `0.5px solid ${T.line}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 12,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <IconLayoutSidebar size={8.5} stroke={1.5} color={T.sub} />
          <span style={{ fontSize: 8, fontWeight: 500 }}>
            <b style={{ fontWeight: 700 }}>T3</b> Code
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            top: 38,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 7.5,
            color: T.sub,
          }}
        >
          <IconSearch size={8} stroke={1.5} />
          <span style={{ flex: 1 }}>Search</span>
          <IconFolder size={8} stroke={1.5} />
          <IconEdit size={8} stroke={1.5} style={{ marginLeft: 5 }} />
        </div>
        {THREADS.map((t, i) => {
          const d = diff[i] ?? 0;
          return (
            <div
              key={t.project}
              style={{
                position: "absolute",
                left: 10,
                right: 10,
                top: 64 + i * 49,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 6.6,
                  color: T.sub,
                }}
              >
                <span
                  style={{
                    fontSize: 4.6,
                    fontWeight: 700,
                    color: t.tagC,
                    background: "#0f2438",
                    borderRadius: 1.5,
                    padding: "1px 1.5px",
                  }}
                >
                  {t.tag}
                </span>
                <span style={{ flex: 1 }}>{t.project}</span>
                now
              </div>
              <div
                style={{
                  marginTop: 4,
                  fontSize: 7.4,
                  color: T.text,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {t.title}
              </div>
              <div
                style={{
                  marginTop: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 6.4,
                  color: T.sub,
                }}
              >
                <IconDeviceLaptop size={7} stroke={1.5} />
                <span style={{ flex: 1 }}>Mac M5</span>
                {d > 0 && (
                  <span
                    style={{
                      display: "inline-flex",
                      gap: 3,
                      fontFamily:
                        "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 6,
                      opacity: d,
                      transform: `translateY(${(1 - d) * 3}px) scale(${0.96 + 0.04 * d})`,
                      marginRight: 2,
                    }}
                  >
                    <span style={{ color: "#4ade80" }}>+{t.add}</span>
                    <span style={{ color: "#f87171" }}>−{t.del}</span>
                  </span>
                )}
                <IconInfinity size={7} stroke={1.5} />
              </div>
            </div>
          );
        })}
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            bottom: 30,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 6.8,
            color: T.sub,
          }}
        >
          Settled <span>0 ›</span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            bottom: 11,
            display: "flex",
            gap: 11,
            color: T.sub,
          }}
        >
          <IconSettings size={8} stroke={1.5} />
          <IconGitPullRequest size={8} stroke={1.5} />
          <IconCircleDot size={8} stroke={1.5} />
          <IconChartBar size={8} stroke={1.5} />
        </div>
      </div>
      {/* main */}
      <div
        style={{
          position: "absolute",
          left: T3_SIDE,
          top: 0,
          right: 0,
          bottom: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 12,
            top: 11,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 7.8,
          }}
        >
          <span
            style={{
              fontSize: 4.6,
              fontWeight: 700,
              color: "#5aa9ff",
              background: "#0f2438",
              borderRadius: 1.5,
              padding: "1px 1.5px",
            }}
          >
            MS
          </span>
          <span style={{ color: T.sub }}>marketing-site</span>
          <span style={{ color: T.faint }}>/</span>
          New thread
        </div>
        <div
          style={{
            position: "absolute",
            right: 10,
            top: 11,
            display: "flex",
            gap: 9,
            color: T.sub,
          }}
        >
          <IconListDetails size={8.5} stroke={1.5} />
          <IconLayoutBottombar size={8.5} stroke={1.5} />
          <IconLayoutSidebarRight size={8.5} stroke={1.5} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 196,
            textAlign: "center",
          }}
        >
          <div
            style={{ fontSize: 16, fontWeight: 500, letterSpacing: "-0.03em" }}
          >
            What should we build in{" "}
            <span style={{ fontWeight: 600 }}>marketing-site?</span>
          </div>
          <div style={{ marginTop: 6, fontSize: 7.6, color: T.sub }}>
            or start without a project
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 30,
            right: 30,
            top: 246,
            height: 62,
            borderRadius: 11,
            background: T.box,
            border: `0.5px solid ${T.boxLine}`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 11,
              top: 11,
              fontSize: 7.6,
              color: T.faint,
              display: "flex",
              alignItems: "center",
            }}
          >
            <span
              style={{
                width: 0.8,
                height: 9,
                background: T.text,
                marginRight: 1,
                opacity: Math.floor(f / 16) % 2 ? 0 : 1,
              }}
            />
            Ask anything. @ files, $ skills, / commands
          </div>
          <div
            style={{
              position: "absolute",
              left: 11,
              right: 8,
              bottom: 7,
              display: "flex",
              alignItems: "center",
              gap: 9,
              color: T.sub,
              fontSize: 7.6,
            }}
          >
            <IconPaperclip size={8.5} stroke={1.5} />
            <div style={{ flex: 1 }} />
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: 3,
                color: T.text,
              }}
            >
              <IconInfinity size={8} stroke={1.5} /> Default
            </span>
            <IconMicrophone size={8.5} stroke={1.5} />
            <div
              style={{
                width: 17,
                height: 17,
                borderRadius: 99,
                background: "#2a2a2a",
                display: "grid",
                placeItems: "center",
              }}
            >
              <IconArrowUp size={8.5} stroke={2} color={T.text} />
            </div>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 40,
            right: 40,
            top: 317,
            display: "flex",
            alignItems: "center",
            gap: 3,
            fontSize: 6.8,
            color: T.sub,
          }}
        >
          <IconFolder size={7} stroke={1.5} /> Current checkout
          <div style={{ flex: 1 }} />
          <IconGitBranch size={7} stroke={1.5} /> main
          <IconLock size={7} stroke={1.5} style={{ marginLeft: 8 }} />{" "}
          Supervised
        </div>
      </div>
    </div>
  );
}

// ─── v3: FigCraft Accessibility panel ───────────────────────────────────────

const ISSUES: [string, string, string, string, string][] = [
  ["Search placeholder", "Home — Light · Search", "3.1", "#888888", "#f2f3f5"],
  ["See all", "Home — Light · Featured", "3.3", "#16a34a", "#ffffff"],
  ["Trail meta", "Home — Light · Featured", "4.1", "#777777", "#ffffff"],
];

function A11yPanel({
  p,
  flags,
  m,
}: {
  p: number;
  flags: number[];
  m?: A11y["m"];
}) {
  const cardP = m ? m.cards : flags;
  const enter = (e: number, y = 5): CSSProperties => ({
    opacity: e,
    transform: `translateY(${(1 - e) * y}px)`,
  });
  const knob = m ? m.toggle : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 54,
        bottom: 0,
        zIndex: 3,
        background: F.panel,
        borderLeft: `0.5px solid ${F.line}`,
        padding: "10px 9px",
        ...(m
          ? { opacity: p, filter: p < 1 ? `blur(${2 * (1 - p)}px)` : undefined }
          : { transform: `translateX(${(1 - p) * 100}%)` }),
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          ...(m ? enter(m.head, 4) : {}),
        }}
      >
        <span style={{ fontSize: 7.4, fontWeight: 600 }}>Contrast</span>
        <span
          style={{
            fontSize: 5.4,
            fontWeight: 600,
            color: "#fff",
            background: "#ff4d4f",
            borderRadius: 99,
            padding: "1px 4px",
          }}
        >
          3 issues
        </span>
      </div>
      <div
        style={{
          marginTop: 3,
          fontSize: 5.4,
          color: F.sub,
          ...(m ? enter(m.head, 4) : {}),
        }}
      >
        WCAG AA · text needs 4.5 : 1
      </div>
      {ISSUES.map(([n, where, r, fg, bg], i) => {
        const e = cardP[i] ?? 0;
        return (
          <div
            key={n}
            style={{
              marginTop: 7,
              padding: "6px 6px",
              borderRadius: 4,
              background: "#333",
              display: "flex",
              alignItems: "center",
              gap: 6,
              opacity: e,
              transform: m
                ? `translateY(${(1 - e) * 6}px) scale(${0.97 + 0.03 * e})`
                : `translateY(${(1 - e) * 5}px)`,
            }}
          >
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: 3,
                background: bg,
                color: fg,
                fontSize: 6.4,
                fontWeight: 700,
                display: "grid",
                placeItems: "center",
                flex: "none",
              }}
            >
              Aa
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 6, fontWeight: 500 }}>{n}</div>
              <div
                style={{
                  fontSize: 4.8,
                  color: F.sub,
                  marginTop: 1.5,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {where}
              </div>
            </div>
            <span style={{ fontSize: 5.6, fontWeight: 600, color: "#ff7875" }}>
              {r} : 1
            </span>
          </div>
        );
      })}
      <div
        style={{
          marginTop: 9,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 5.8,
          color: F.text,
          ...(m ? enter(m.head, 4) : {}),
        }}
      >
        Show on canvas
        <span
          style={{
            width: 16,
            height: 9,
            borderRadius: 99,
            background:
              knob >= 1
                ? F.green
                : `color-mix(in srgb, ${F.green} ${knob * 100}%, #555)`,
            position: "relative",
          }}
        >
          <i
            style={{
              position: "absolute",
              left: 1 + 7 * knob,
              top: 1,
              width: 7,
              height: 7,
              borderRadius: 99,
              background: "#fff",
            }}
          />
        </span>
      </div>
      <div
        style={{
          marginTop: 9,
          height: 16,
          borderRadius: 4,
          background: F.green,
          color: "#06210f",
          fontSize: 6,
          fontWeight: 600,
          display: "grid",
          placeItems: "center",
          ...(m ? enter(cardP[2] ?? 0, 4) : {}),
        }}
      >
        Fix all 3
      </div>
    </div>
  );
}

// ─── v3: Store featured tile ────────────────────────────────────────────────

/** The full-width Featured tile for FigCraft. `state` 0 Get · 1 getting · 2 Open. */
export function FigTile({
  f,
  state,
  press = 1,
}: {
  f: number;
  state: 0 | 1 | 2;
  press?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 36,
        top: 122,
        width: 753,
        height: 169,
        borderRadius: 12,
        overflow: "hidden",
        background:
          "radial-gradient(120% 140% at 0% 0%, #1d6b45 0%, #0f3b27 45%, #0a1f16 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 22,
          top: 20,
          fontSize: 8,
          fontWeight: 600,
          letterSpacing: "0.08em",
          color: "#7ff0b6",
        }}
      >
        NEW IN DESIGN
      </div>
      <div
        style={{
          position: "absolute",
          left: 22,
          top: 34,
          display: "flex",
          alignItems: "center",
          gap: 9,
        }}
      >
        <AppIcon id="figcraft" size={34} radius={8} />
        <div
          style={{
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "-0.03em",
            color: "#fff",
          }}
        >
          FigCraft
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 22,
          top: 82,
          width: 200,
          fontSize: 10.5,
          lineHeight: 1.4,
          color: "rgba(255,255,255,.82)",
        }}
      >
        Design interfaces and interactive prototypes. Free and open source.
      </div>
      <div
        style={{
          position: "absolute",
          left: 22,
          bottom: 20,
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <div
          style={{
            height: 22,
            minWidth: 56,
            padding: "0 12px",
            borderRadius: 99,
            background: "#fff",
            color: "#111",
            fontSize: 10.5,
            fontWeight: 600,
            display: "grid",
            placeItems: "center",
            transform: `scale(${press})`,
          }}
        >
          {state === 0 ? (
            "Get"
          ) : state === 1 ? (
            <Spinner f={f} size={10} color="#333" />
          ) : (
            "Open"
          )}
        </div>
        <span style={{ fontSize: 9, color: "rgba(255,255,255,.6)" }}>
          Design · v0.20
        </span>
      </div>
      <img
        loading="lazy"
        decoding="async"
        src={"/films/art/figcraft-1.webp"}
        style={{
          position: "absolute",
          left: 270,
          top: 22,
          width: 470,
          height: 294,
          objectFit: "cover",
          objectPosition: "0 0",
          borderRadius: 7,
          boxShadow:
            "0 10px 30px rgba(0,0,0,.45), 0 0 0 0.5px rgba(255,255,255,.12)",
        }}
      />
    </div>
  );
}

// ─── v3: Agent-Native Mail, dark, with Priority Inbox and Docked Compose ────

const M = {
  bg: "#161616",
  card: "#1c1c1c",
  border: "#2a2a2a",
  text: "#e8e8e8",
  sub: "#9a9a9a",
  faint: "#6f6f6f",
  line: "#272727",
  dot: "#4d8df6",
};
const ROWS: [string, string, string, boolean, string][] = [
  [
    "Avery Morgan",
    "Quarterly planning review",
    "Great, I'll send a calendar hold for 2pm.",
    true,
    "9:41 AM",
  ],
  [
    "Jordan Lee",
    "Lunch on Thursday?",
    "Are you free for lunch on Thursday? The new noodle place opened.",
    true,
    "9:12 AM",
  ],
  [
    "Sam Rivera",
    "Contract draft for review",
    "Thanks Sam, I'll read it tonight.",
    false,
    "8:54 AM",
  ],
  [
    "Travel Desk",
    "Flight itinerary for Denver",
    "Your flight to Denver departs at 8:15 from gate 22.",
    false,
    "8:40 AM",
  ],
  [
    "Casey Taylor",
    "Design feedback round two",
    "I agree with most points; the spacing on step two still feels tight.",
    true,
    "8:22 AM",
  ],
  [
    "Jamie Fox",
    "Weekend hike plans",
    "Want to hike the ridge trail on Saturday morning?",
    false,
    "Yesterday",
  ],
  [
    "Robin Hale",
    "Team offsite agenda",
    "The offsite agenda is ready. Day one covers strategy, day two is team time.",
    true,
    "Yesterday",
  ],
  [
    "Alex Moreno",
    "Hiring loop for the platform role",
    "Can you join the hiring loop next Tuesday?",
    false,
    "Yesterday",
  ],
  [
    "Pat Quinn",
    "Photos from the reunion",
    "I uploaded the reunion photos to the family album.",
    false,
    "Monday",
  ],
  [
    "Finance Team",
    "Budget numbers for December",
    "December budget numbers are in the shared sheet.",
    false,
    "Monday",
  ],
  [
    "Smile Clinic",
    "Dentist appointment reminder",
    "This is a reminder of your appointment on the 18th at 10am.",
    false,
    "Monday",
  ],
  [
    "Priya Shah",
    "Launch checklist",
    "Two items left before we ship: legal copy and the pricing table.",
    true,
    "Friday",
  ],
  [
    "Maya Okafor",
    "Draft outline",
    "Here's the outline for the customer story, open to edits.",
    false,
    "Friday",
  ],
  [
    "Chris Lee",
    "Next sprint",
    "Proposed scope for next sprint is in the doc.",
    false,
    "Friday",
  ],
];
const GROUPS: [string, string, number[]][] = [
  ["High", "#ff6b6b", [0, 4, 11]],
  ["Medium", "#f5b74f", [1, 7, 6, 2]],
  ["Low", "#7a7a7a", [3, 5, 8, 9, 10, 12, 13]],
];
const RH = 21;
const HH = 19;
// Target slot of each row and each group header once Priority Inbox is on.
const SLOT: number[] = [];
const HEAD: number[] = [];
{
  let y = 0;
  for (const [, , ids] of GROUPS) {
    HEAD.push(y);
    y += HH;
    for (const id of ids) {
      SLOT[id] = y;
      y += RH;
    }
    y += 4;
  }
}

function DBadge({ children }: { children: string }) {
  return (
    <span
      style={{
        flex: "none",
        fontSize: 6.5,
        color: "#9a9a9a",
        border: "0.5px solid #3a3a3a",
        borderRadius: 2,
        padding: "0.5px 2.5px",
        background: "#242424",
      }}
    >
      {children}
    </span>
  );
}

/** `prio` 0→1 regroups the list into High / Medium / Low. `compose` 0→1 docks a draft lower-right. */
export function MailDark({
  prio,
  compose,
  composePress = 1,
}: {
  prio: number;
  compose: number;
  composePress?: number;
}) {
  const tabs: [string, string][] = [
    ["All", "17"],
    ["Important", "11"],
    ["Other", "5"],
    ["Project Updates", "1"],
  ];
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: M.bg,
        color: M.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 30,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 12,
          gap: 14,
          color: "#8a8a8a",
        }}
      >
        <IconMail size={11} stroke={1.7} />
        <div style={{ flex: 1 }} />
        <IconMessageCircle size={10} stroke={1.6} />
        <IconCalendar size={10} stroke={1.6} />
        <IconSettings size={10} stroke={1.6} />
        <IconLayoutSidebar
          size={10}
          stroke={1.6}
          color={M.dot}
          style={{ marginBottom: 12 }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: 32,
          top: 6,
          right: 6,
          bottom: 6,
          background: M.card,
          borderRadius: 7,
          border: `0.5px solid ${M.border}`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: 28,
            borderBottom: `0.5px solid ${M.line}`,
            fontSize: 8.5,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 10,
              top: 0,
              height: 28,
              display: "flex",
              alignItems: "center",
            }}
          >
            {tabs.map(([t, n], i) => (
              <span
                key={t}
                style={{
                  padding: "3px 7px",
                  borderRadius: 4,
                  background: i === 1 ? "#2c2c2c" : undefined,
                  color: i === 1 ? M.text : M.sub,
                  whiteSpace: "nowrap",
                }}
              >
                {t} <span style={{ color: M.faint, fontSize: 7.5 }}>{n}</span>
              </span>
            ))}
          </div>
          <div
            style={{
              position: "absolute",
              right: 10,
              top: 0,
              height: 28,
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#9a9a9a",
            }}
          >
            <span
              style={{
                fontSize: 8.5,
                display: "flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <IconPlus size={8} stroke={1.6} /> Add Split
            </span>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 14,
                height: 14,
                borderRadius: 4,
                background: compose > 0 ? "#2f2f2f" : undefined,
                transform: `scale(${composePress})`,
              }}
            >
              <IconPencil
                size={9}
                stroke={1.6}
                color={compose > 0 ? M.text : undefined}
              />
            </span>
            <IconSearch size={9} stroke={1.6} />
            <IconArrowsSort size={9} stroke={1.6} />
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 28,
            bottom: 0,
          }}
        >
          {GROUPS.map(([g, c, ids], gi) => (
            <div
              key={g}
              style={{
                position: "absolute",
                left: 14,
                top: 5 + at(HEAD, gi),
                height: HH,
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 8,
                fontWeight: 600,
                opacity: prio,
                transform: `translateX(${(1 - prio) * -8}px)`,
              }}
            >
              <i
                style={{ width: 5, height: 5, borderRadius: 9, background: c }}
              />
              {g}{" "}
              <span style={{ color: M.faint, fontWeight: 400 }}>
                {ids.length}
              </span>
            </div>
          ))}
          {ROWS.map((r, i) => {
            const y = i * RH + (at(SLOT, i) - i * RH) * prio;
            const high = at(GROUPS, 0)[2].includes(i);
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 6,
                  right: 6,
                  top: 5 + y,
                  height: RH - 1,
                  borderRadius: 4,
                  background: high
                    ? `rgba(255,107,107,${0.07 * prio})`
                    : undefined,
                  display: "flex",
                  alignItems: "center",
                  padding: "0 6px 0 14px",
                  fontSize: 8.5,
                  gap: 6,
                }}
              >
                {r[3] && (
                  <i
                    style={{
                      position: "absolute",
                      left: 6,
                      top: (RH - 1) / 2 - 2,
                      width: 4,
                      height: 4,
                      borderRadius: 9,
                      background: M.dot,
                    }}
                  />
                )}
                <span
                  style={{
                    width: 82,
                    flex: "none",
                    fontWeight: r[3] ? 600 : 400,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                  }}
                >
                  {r[0]}
                </span>
                <DBadge>Important</DBadge>
                <DBadge>INBOX</DBadge>
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  <b style={{ fontWeight: r[3] ? 600 : 500 }}>{r[1]}</b>
                  <span style={{ color: M.sub, marginLeft: 5 }}>{r[2]}</span>
                </span>
                <span
                  style={{
                    flex: "none",
                    fontSize: 7.5,
                    color: M.faint,
                    width: 38,
                    textAlign: "right",
                  }}
                >
                  {r[4]}
                </span>
              </div>
            );
          })}
        </div>
        {compose > 0 && (
          <div
            style={{
              position: "absolute",
              right: 10,
              bottom: 0,
              width: 268,
              height: 206,
              background: "#222",
              border: "0.5px solid #3a3a3a",
              borderBottom: "none",
              borderRadius: "7px 7px 0 0",
              boxShadow: "0 -12px 36px rgba(0,0,0,.5)",
              transform: `translateY(${(1 - compose) * 100}%)`,
            }}
          >
            <div
              style={{
                height: 22,
                display: "flex",
                alignItems: "center",
                padding: "0 9px",
                fontSize: 8.5,
                fontWeight: 600,
                borderBottom: "0.5px solid #333",
              }}
            >
              New message
              <div style={{ flex: 1 }} />
              <IconX size={9} stroke={1.6} color={M.sub} />
            </div>
            <div
              style={{
                margin: "6px 8px 0",
                height: 20,
                borderRadius: 4,
                border: `1px solid ${M.dot}`,
                display: "flex",
                alignItems: "center",
                padding: "0 7px",
                fontSize: 8.5,
                color: M.sub,
              }}
            >
              To
            </div>
            <div
              style={{
                margin: "0 8px",
                height: 22,
                borderBottom: "0.5px solid #333",
                display: "flex",
                alignItems: "center",
                padding: "0 7px",
                fontSize: 8.5,
                color: M.sub,
              }}
            >
              Subject
            </div>
            <div
              style={{ margin: "8px 15px 0", fontSize: 8.5, color: M.faint }}
            >
              Tip: Hit ⌘J for AI
            </div>
            <div
              style={{
                position: "absolute",
                left: 8,
                right: 8,
                bottom: 8,
                display: "flex",
                alignItems: "center",
                gap: 9,
                fontSize: 8.5,
                color: M.sub,
              }}
            >
              <span
                style={{
                  background: "#e8e8e8",
                  color: "#111",
                  borderRadius: 4,
                  padding: "3px 9px",
                  fontWeight: 600,
                }}
              >
                Send
              </span>
              Send later
              <span>Remind me</span>
              <div style={{ flex: 1 }} />
              <IconPaperclip size={9} stroke={1.6} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const MODS3: [string, string, string][] = [
  [
    "mod-priority-inbox.svg",
    "Priority Inbox",
    "See the conversations that need your attention first.",
  ],
  [
    "mod-split-pane.svg",
    "Split Reading Pane",
    "Keep your inbox list open on the left while reading an email.",
  ],
  [
    "mod-compose-dock.svg",
    "Docked Compose",
    "Keep your inbox in view while writing a new message.",
  ],
];

/** Mods drawer with per-row Get state (0 Get · 1 getting · 2 added) and press. */
export function ModsDrawer3({
  f,
  p,
  rows,
  state,
  press,
}: {
  f: number;
  p: number;
  rows: number[];
  state: (0 | 1 | 2)[];
  press: number[];
}) {
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: 262,
        background: "#202020",
        borderLeft: "0.5px solid #383838",
        boxShadow: "-18px 0 40px rgba(0,0,0,.4)",
        transform: `translateX(${(1 - p) * 100}%)`,
        padding: "14px 14px",
        color: D.text,
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>Mods</span>
        <div style={{ flex: 1 }} />
        <IconX size={11} stroke={1.6} color={D.muted} />
      </div>
      <div style={{ marginTop: 3, fontSize: 9, color: D.muted }}>
        Add features other people built.
      </div>
      <div
        style={{
          marginTop: 10,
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
          marginTop: 14,
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        <AppIcon id="mail" size={12} radius={3} /> Agent-Native Mail
      </div>
      {MODS3.map(([ic, name, desc], i) => {
        const e = rows[i] ?? 1;
        const st = state[i] ?? 0;
        return (
          <div
            key={name}
            style={{
              marginTop: 12,
              display: "flex",
              alignItems: "center",
              gap: 9,
              opacity: e,
              transform: `translateY(${(1 - e) * 8}px)`,
            }}
          >
            <AppIcon id={ic} size={28} radius={7} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 600 }}>{name}</div>
              <div
                style={{
                  marginTop: 2,
                  fontSize: 8.5,
                  lineHeight: 1.35,
                  color: "#a8a8a8",
                }}
              >
                {desc}
              </div>
            </div>
            <div
              style={{
                height: 18,
                minWidth: 44,
                padding: "0 9px",
                borderRadius: 99,
                background: st === 2 ? "#2f2f2f" : D.getBg,
                color: st === 2 ? D.text : D.getText,
                fontSize: 9,
                fontWeight: 600,
                display: "grid",
                placeItems: "center",
                transform: `scale(${press[i] ?? 1})`,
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

// ─── v3: T3 Code with a Board view ──────────────────────────────────────────

const THREADS3: {
  tag: string;
  project: string;
  title: string;
  status: string;
}[] = [
  {
    tag: "BA",
    project: "billing-api",
    title: "Migrate invoices with paired req…",
    status: "Working",
  },
  {
    tag: "MS",
    project: "marketing-site",
    title: "Draft pricing page copy",
    status: "Working",
  },
  {
    tag: "DS",
    project: "docs-site",
    title: "Fix broken links in API reference",
    status: "Ready",
  },
  {
    tag: "BA",
    project: "billing-api",
    title: "Retry failed webhook deliveries",
    status: "Ready",
  },
];
const COLS: {
  name: string;
  color: string;
  cards: {
    tag: string;
    project: string;
    title: string;
    add: number;
    del: number;
    meta: string;
  }[];
}[] = [
  {
    name: "Running",
    color: "#5aa9ff",
    cards: [
      {
        tag: "BA",
        project: "billing-api",
        title: "Migrate invoices with paired requests",
        add: 412,
        del: 96,
        meta: "Working · 4m",
      },
      {
        tag: "MS",
        project: "marketing-site",
        title: "Draft pricing page copy",
        add: 38,
        del: 12,
        meta: "Working · 1m",
      },
    ],
  },
  {
    name: "Needs review",
    color: "#f5b74f",
    cards: [
      {
        tag: "DS",
        project: "docs-site",
        title: "Fix broken links in API reference",
        add: 7,
        del: 3,
        meta: "Ready for review",
      },
      {
        tag: "BA",
        project: "billing-api",
        title: "Retry failed webhook deliveries",
        add: 64,
        del: 9,
        meta: "Ready for review",
      },
    ],
  },
  {
    name: "Merged",
    color: "#4ade80",
    cards: [
      {
        tag: "MS",
        project: "marketing-site",
        title: "Swap hero image for launch",
        add: 12,
        del: 12,
        meta: "Merged to main",
      },
    ],
  },
];

function Tag({ t }: { t: string }) {
  return (
    <span
      style={{
        fontSize: 4.6,
        fontWeight: 700,
        color: "#5aa9ff",
        background: "#0f2438",
        borderRadius: 1.5,
        padding: "1px 1.5px",
      }}
    >
      {t}
    </span>
  );
}

/** `seg` 0→1 the List/Board switch appears; `board` 0→1 the board replaces the empty state; `cards` per-card rise. */
/** v5 `m` (Emil pass): one pill slides List→Board; the empty state exits fast with blur; columns rise in a stagger. */
export function T3Board({
  f,
  seg,
  board,
  cards,
  m,
}: {
  f: number;
  seg: number;
  board: number;
  cards: number[];
  m?: { pill: number; out: number; cols: number[] };
}) {
  const T3 = {
    bg: "#000",
    line: "#1c1c1c",
    text: "#ededed",
    sub: "#9b9b9b",
    faint: "#6b6b6b",
  };
  let ci = 0;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: T3.bg,
        color: T3.text,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 150,
          borderRight: `0.5px solid ${T3.line}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 12,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <IconLayoutSidebar size={8.5} stroke={1.5} color={T3.sub} />
          <span style={{ fontSize: 8, fontWeight: 500 }}>
            <b style={{ fontWeight: 700 }}>T3</b> Code
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            top: 38,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 7.5,
            color: T3.sub,
          }}
        >
          <IconSearch size={8} stroke={1.5} />
          <span style={{ flex: 1 }}>Search</span>
          <IconFolder size={8} stroke={1.5} />
          <IconEdit size={8} stroke={1.5} style={{ marginLeft: 5 }} />
        </div>
        {THREADS3.map((t, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 10,
              right: 10,
              top: 64 + i * 49,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontSize: 6.6,
                color: T3.sub,
              }}
            >
              <Tag t={t.tag} />
              <span style={{ flex: 1 }}>{t.project}</span>
              {i < 2 ? "now" : `${i * 7}m`}
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 7.4,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {t.title}
            </div>
            <div
              style={{
                marginTop: 4,
                display: "flex",
                alignItems: "center",
                gap: 3,
                fontSize: 6.4,
                color: T3.sub,
              }}
            >
              <IconDeviceLaptop size={7} stroke={1.5} />
              <span style={{ flex: 1 }}>Mac M5</span>
              {t.status === "Working" ? (
                <Spinner f={f} size={6.5} color={T3.sub} />
              ) : (
                <IconInfinity size={7} stroke={1.5} />
              )}
            </div>
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            bottom: 30,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 6.8,
            color: T3.sub,
          }}
        >
          Settled <span>1 ›</span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            bottom: 11,
            display: "flex",
            gap: 11,
            color: T3.sub,
          }}
        >
          <IconSettings size={8} stroke={1.5} />
          <IconGitPullRequest size={8} stroke={1.5} />
          <IconCircleDot size={8} stroke={1.5} />
          <IconChartBar size={8} stroke={1.5} />
        </div>
      </div>
      <div
        style={{ position: "absolute", left: 150, top: 0, right: 0, bottom: 0 }}
      >
        <div
          style={{
            position: "absolute",
            left: 12,
            top: 11,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 7.8,
          }}
        >
          <Tag t="MS" />
          <span style={{ color: T3.sub }}>marketing-site</span>
          <span style={{ color: T3.faint }}>/</span>
          {m ? (
            <span
              style={{
                position: "relative",
                display: "inline-block",
                minWidth: 40,
              }}
            >
              <span
                style={{
                  opacity: Math.max(0, 1 - 2 * m.out),
                  filter:
                    m.out > 0 && m.out < 0.5
                      ? `blur(${3 * m.out}px)`
                      : undefined,
                }}
              >
                New thread
              </span>
              <span
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  whiteSpace: "nowrap",
                  opacity: Math.max(0, 2 * m.out - 1),
                  filter:
                    m.out > 0.5 && m.out < 1
                      ? `blur(${3 * (1 - m.out)}px)`
                      : undefined,
                }}
              >
                All threads
              </span>
            </span>
          ) : board > 0.5 ? (
            "All threads"
          ) : (
            "New thread"
          )}
        </div>
        <div
          style={{
            position: "absolute",
            right: 10,
            top: 8,
            display: "flex",
            alignItems: "center",
            gap: 9,
            color: T3.sub,
          }}
        >
          {seg > 0 && (
            <div
              style={{
                position: "relative",
                display: "flex",
                height: m ? 18 : 15,
                padding: m ? 2.5 : 1.5,
                borderRadius: m ? 6 : 5,
                background: "#141414",
                border: "0.5px solid #2a2a2a",
                fontSize: 6.6,
                opacity: seg,
                transform: `translateY(${(1 - seg) * 4}px) scale(${0.9 + 0.1 * seg})`,
                boxShadow: `0 0 0 ${1.5 * seg}px rgba(90,169,255,${0.6 * (1 - board)})`,
              }}
            >
              {m && (
                <span
                  style={{
                    position: "absolute",
                    left: 2.5 + 30 * m.pill,
                    top: 2.5,
                    bottom: 2.5,
                    width: 30 + 7 * m.pill,
                    borderRadius: 4,
                    background: "#2a2a2a",
                    boxShadow: "0 0 0 0.5px #3a3a3a",
                  }}
                />
              )}
              <span
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2.5,
                  padding: "0 5px",
                  borderRadius: 3.5,
                  ...(m
                    ? {
                        width: 30,
                        lineHeight: 1,
                        color: m.pill > 0.5 ? T3.sub : T3.text,
                      }
                    : {
                        background: `rgba(255,255,255,${0.1 * (1 - board)})`,
                        color: board > 0.5 ? T3.sub : T3.text,
                      }),
                }}
              >
                <IconListDetails size={6.5} stroke={1.6} /> List
              </span>
              <span
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2.5,
                  padding: "0 5px",
                  borderRadius: 3.5,
                  ...(m
                    ? {
                        width: 37,
                        lineHeight: 1,
                        color: m.pill > 0.5 ? T3.text : T3.sub,
                      }
                    : {
                        background: `rgba(255,255,255,${0.1 * board})`,
                        color: board > 0.5 ? T3.text : T3.sub,
                      }),
                }}
              >
                <IconLayoutKanban size={6.5} stroke={1.6} /> Board
              </span>
            </div>
          )}
          <IconLayoutBottombar size={8.5} stroke={1.5} />
          <IconLayoutSidebarRight size={8.5} stroke={1.5} />
        </div>
        {(m ? m.out < 1 : board < 1) && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              ...(m
                ? {
                    opacity: 1 - m.out,
                    filter: m.out > 0 ? `blur(${3 * m.out}px)` : undefined,
                    transform: `scale(${1 - 0.015 * m.out})`,
                  }
                : { opacity: 1 - board }),
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 196,
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 500,
                  letterSpacing: "-0.03em",
                }}
              >
                What should we build in{" "}
                <span style={{ fontWeight: 600 }}>marketing-site?</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 7.6, color: T3.sub }}>
                or start without a project
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                left: 30,
                right: 30,
                top: 246,
                height: 62,
                borderRadius: 11,
                background: "#101010",
                border: "0.5px solid #262626",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 11,
                  top: 11,
                  fontSize: 7.6,
                  color: T3.faint,
                }}
              >
                Ask anything. @ files, $ skills, / commands
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 11,
                  right: 8,
                  bottom: 7,
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  color: T3.sub,
                  fontSize: 7.6,
                }}
              >
                <IconPaperclip size={8.5} stroke={1.5} />
                <div style={{ flex: 1 }} />
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    color: T3.text,
                  }}
                >
                  <IconInfinity size={8} stroke={1.5} /> Default
                </span>
                <IconMicrophone size={8.5} stroke={1.5} />
                <div
                  style={{
                    width: 17,
                    height: 17,
                    borderRadius: 99,
                    background: "#2a2a2a",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <IconArrowUp size={8.5} stroke={2} color={T3.text} />
                </div>
              </div>
            </div>
          </div>
        )}
        {board > 0 && (
          <div
            style={{
              position: "absolute",
              left: 12,
              right: 12,
              top: 36,
              bottom: 12,
              display: "flex",
              gap: 8,
            }}
          >
            {COLS.map((c, coli) => (
              <div
                key={c.name}
                style={{
                  flex: 1,
                  minWidth: 0,
                  borderRadius: 7,
                  background: "#0b0b0b",
                  border: "0.5px solid #1f1f1f",
                  padding: 7,
                  ...(m
                    ? {
                        opacity: m.cols[coli] ?? 0,
                        transform: `translateY(${(1 - (m.cols[coli] ?? 0)) * 6}px)`,
                      }
                    : { opacity: board }),
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 7.2,
                    fontWeight: 600,
                  }}
                >
                  <i
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 9,
                      background: c.color,
                    }}
                  />
                  {c.name}{" "}
                  <span style={{ color: T3.faint, fontWeight: 400 }}>
                    {c.cards.length}
                  </span>
                </div>
                {c.cards.map((k) => {
                  const e = cards[ci++] ?? 0;
                  return (
                    <div
                      key={k.title}
                      style={{
                        marginTop: 7,
                        padding: "7px 7px",
                        borderRadius: 5,
                        background: "#151515",
                        border: "0.5px solid #262626",
                        opacity: e,
                        transform: m
                          ? `translateY(${(1 - e) * 6}px) scale(${0.97 + 0.03 * e})`
                          : `translateY(${(1 - e) * 10}px) scale(${0.96 + 0.04 * e})`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 3.5,
                          fontSize: 5.8,
                          color: T3.sub,
                        }}
                      >
                        <Tag t={k.tag} /> {k.project}
                      </div>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: 7.2,
                          lineHeight: 1.35,
                          color: T3.text,
                        }}
                      >
                        {k.title}
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: 5.8,
                          color: T3.sub,
                        }}
                      >
                        {k.meta.startsWith("Working") ? (
                          <Spinner f={f} size={6} color={c.color} />
                        ) : (
                          <i
                            style={{
                              width: 4,
                              height: 4,
                              borderRadius: 9,
                              background: c.color,
                            }}
                          />
                        )}
                        <span style={{ flex: 1 }}>{k.meta}</span>
                        <span
                          style={{
                            fontFamily:
                              "ui-monospace, SFMono-Regular, Menlo, monospace",
                          }}
                        >
                          <span style={{ color: "#4ade80" }}>+{k.add}</span>{" "}
                          <span style={{ color: "#f87171" }}>−{k.del}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

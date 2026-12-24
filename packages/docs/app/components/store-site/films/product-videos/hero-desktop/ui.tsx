import {
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconEdit,
  IconLayoutGrid,
  IconLayoutSidebar,
  IconMessageCircle,
  IconMicrophone,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconPuzzle,
  IconSearch,
  IconArrowsSort,
  IconBuildingStore,
  IconBrandGithub,
  IconX,
  IconMail,
  IconCalendar,
  IconSettings,
  IconStar,
  IconCheck,
  IconBrandOpenai,
} from "@tabler/icons-react";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { entry } from "../../kit/data";
import { FONT } from "../../kit/theme";

// Agent-Native Desktop, rebuilt from apps/web/src/components/launcher (latest main) and the
// 2026-12-17 Store screenshots. Units are screenshot-half pixels: the window is 1000×580.
export const WIN = { w: 1000, h: 580 } as const;
export const SIDEBAR_W = 174;
export const CHAT_W = 250;
export const TABBAR_H = 30;

// Sampled from the screenshots.
export const D = {
  sidebar: "#2a2a2a",
  main: "#202020",
  selected: "#414141",
  pill: "#313131",
  control: "#282828",
  controlBorder: "#3a3a3a",
  hairline: "#2f2f2f",
  text: "#f2f2f2",
  text2: "#d6d6d6",
  muted: "#9a9a9a",
  faint: "#6f6f6f",
  getBg: "#ececec",
  getText: "#1a1a1a",
  primary: "#3b6cf0",
} as const;

const asset = (p: string) => `/films/${p}`;
const STORE_ICONS: Partial<Record<string, string>> = {
  zen: "/store-preview/icons/zen.png",
  comfyui: "/store-preview/icons/comfyui.svg",
  openpencil: "/store-preview/icons/openpencil.svg",
  zed: "/store-preview/icons/zed.png",
  ghostty: "/store-preview/icons/ghostty.png",
  squoosh: "/store-preview/icons/squoosh.svg",
};
export const icon = (id: string) =>
  STORE_ICONS[id] ??
  (id.startsWith("/")
    ? id
    : id.endsWith(".svg")
      ? asset(`icons/${id}`)
      : asset(`icons/${id}.png`));

const ui: CSSProperties = {
  fontFamily: FONT.product,
  WebkitFontSmoothing: "antialiased",
};

// ─── primitives ─────────────────────────────────────────────────────────────

export function AppIcon({
  id,
  size,
  radius,
}: {
  id: string;
  size: number;
  radius?: number;
}) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={icon(id)}
      style={{
        width: size,
        height: size,
        borderRadius: radius ?? size * 0.22,
        objectFit: "contain",
        display: "block",
        flex: "none",
      }}
    />
  );
}

export function ClaudeMark({ size }: { size: number }) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={"/films/claude-color.svg"}
      style={{ width: size, height: size, display: "block", flex: "none" }}
    />
  );
}

/** A spinner drawn from the frame, so it renders deterministically. */
export function Spinner({
  f,
  size,
  color = "currentColor",
}: {
  f: number;
  size: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ transform: `rotate(${(f * 14) % 360}deg)`, flex: "none" }}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke={color}
        strokeOpacity={0.25}
        strokeWidth="2.6"
      />
      <path
        d="M12 3a9 9 0 0 1 9 9"
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Two states crossfaded with a 2px blur on the seam (Emil · masking a crossfade). */
export function Swap({
  p,
  a,
  b,
  style,
}: {
  p: number;
  a: ReactNode;
  b: ReactNode;
  style?: CSSProperties;
}) {
  const blur = p > 0 && p < 1 ? 2 * Math.sin(Math.PI * p) : 0;
  return (
    <span style={{ display: "inline-grid", ...style }}>
      <span
        style={{
          gridArea: "1/1",
          opacity: 1 - p,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      >
        {a}
      </span>
      <span
        style={{
          gridArea: "1/1",
          opacity: p,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      >
        {b}
      </span>
    </span>
  );
}

function Lights() {
  return (
    <div
      style={{
        position: "absolute",
        left: 5,
        top: 6,
        display: "flex",
        gap: 3.5,
        zIndex: 5,
      }}
    >
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
        <i
          key={c}
          style={{
            width: 12.5,
            height: 12.5,
            borderRadius: 99,
            background: c,
            display: "block",
            boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,.25)",
          }}
        />
      ))}
    </div>
  );
}

/** The macOS window frame. Children fill it. */
export function Window({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        ...ui,
        position: "absolute",
        width: WIN.w,
        height: WIN.h,
        borderRadius: 11,
        overflow: "hidden",
        background: D.main,
        boxShadow:
          "0 0 0 0.5px rgba(255,255,255,.14), 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.35)",
        color: D.text,
      }}
    >
      <Lights />
      {children}
    </div>
  );
}

// ─── sidebar ────────────────────────────────────────────────────────────────

export type RecentRow = {
  id: string;
  name: string;
  time: string;
  enter?: number;
};

function NavRow({
  icon: I,
  label,
  selected,
  y,
}: {
  icon: typeof IconEdit;
  label: string;
  selected?: boolean;
  y: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 2,
        width: 165,
        top: y - 11,
        height: 22,
        borderRadius: 6,
        background: selected ? D.selected : undefined,
        display: "flex",
        alignItems: "center",
        gap: 6,
        paddingLeft: 7,
        fontSize: 10.5,
        color: selected ? D.text : D.text2,
      }}
    >
      <I size={11} stroke={1.6} color={selected ? D.text : "#9b9b9b"} />
      {label}
    </div>
  );
}

/** `nav` picks the highlighted row; `recent` rows may carry `enter` (0→1) to rise in. */
export function Sidebar({
  nav,
  recent,
  hover,
}: {
  nav: "store" | "none";
  recent: RecentRow[];
  hover?: string | undefined;
}) {
  let y = 169;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: SIDEBAR_W,
        height: WIN.h,
        background: D.sidebar,
        borderRight: `0.5px solid #333`,
      }}
    >
      <IconLayoutSidebar
        size={11}
        stroke={1.6}
        color="#9b9b9b"
        style={{ position: "absolute", left: 63, top: 7 }}
      />
      <NavRow icon={IconEdit} label="New chat" y={44} />
      <NavRow icon={IconLayoutGrid} label="My Apps" y={69} />
      <NavRow
        icon={IconBuildingStore}
        label="Apps & Mods"
        y={94}
        selected={nav === "store"}
      />
      <div
        style={{
          position: "absolute",
          left: 8,
          right: 12,
          top: 122,
          height: 0.5,
          background: D.hairline,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 8,
          top: 133,
          fontSize: 8.5,
          fontWeight: 500,
          color: D.muted,
        }}
      >
        Recent
      </div>
      <IconPlus
        size={9}
        stroke={1.6}
        color={D.muted}
        style={{ position: "absolute", left: 154, top: 135 }}
      />
      {recent.map((r) => {
        const e = r.enter ?? 1;
        const top = y;
        y += 25.8 * e;
        return (
          <div
            key={r.id}
            style={{
              position: "absolute",
              left: 2,
              width: 165,
              top: top - 11,
              height: 22,
              borderRadius: 6,
              background: hover === r.id ? "#353535" : undefined,
              display: "flex",
              alignItems: "center",
              gap: 7,
              paddingLeft: 6,
              opacity: e,
              transform: `translateY(${(1 - e) * -6}px)`,
            }}
          >
            <AppIcon id={r.id} size={12} radius={3} />
            <span
              style={{
                fontSize: 10.5,
                color: D.text2,
                flex: 1,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {r.name}
            </span>
            <span style={{ fontSize: 9, color: "#8a8a8a", paddingRight: 7 }}>
              {r.time}
            </span>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: 8,
          right: 12,
          top: 550,
          display: "flex",
          justifyContent: "space-between",
          fontSize: 8.5,
          color: D.muted,
          fontWeight: 500,
        }}
      >
        <span>Settled</span>
        <span>0 ›</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 9,
          top: 580 - 25,
          display: "none",
        }}
      />
    </div>
  );
}

// ─── onboarding (SimpleOnboardingPage) ──────────────────────────────────────

/** `claude` 0 → 1 → 2: idle, setting up, connected. `pressAt` scales the row. */
export function Onboarding({
  f,
  setup,
  connected,
  rowPress,
  contPress,
}: {
  f: number;
  setup: number;
  connected: number;
  rowPress: number;
  contPress: number;
}) {
  const row = (children: ReactNode, press = 1, extra?: CSSProperties) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "11px 15px",
        borderRadius: 12,
        border: "0.5px solid #3a3a3a",
        background: "#262626",
        transform: `scale(${press})`,
        ...extra,
      }}
    >
      {children}
    </div>
  );
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: D.main,
        display: "grid",
        placeItems: "center",
      }}
    >
      <div style={{ width: 336, marginTop: -10 }}>
        <div style={{ textAlign: "center" }}>
          <div
            style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.02em" }}
          >
            Connect your AI
          </div>
          <div
            style={{
              marginTop: 5,
              fontSize: 10.5,
              color: D.muted,
              lineHeight: 1.45,
            }}
          >
            Connect an account to start chatting.
            <br />
            You can connect more than one.
          </div>
        </div>
        <div
          style={{
            marginTop: 20,
            display: "flex",
            flexDirection: "column",
            gap: 9,
          }}
        >
          {row(
            <>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  background: "#fff",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <IconBrandOpenai size={16} color="#000" stroke={1.5} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10.5, fontWeight: 500 }}>ChatGPT</div>
                <div style={{ marginTop: 2, fontSize: 9, color: D.muted }}>
                  Use your ChatGPT Plus, Pro, or Team subscription
                </div>
              </div>
              <IconChevronRight size={12} color={D.muted} />
            </>,
          )}
          {row(
            <>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  background: "#f4efe6",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <ClaudeMark size={16} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10.5, fontWeight: 500 }}>Claude</div>
                <div style={{ marginTop: 2, fontSize: 9, color: D.muted }}>
                  <Swap
                    p={connected}
                    a={
                      <Swap
                        p={setup}
                        a="Use your Claude Pro, Max, or Team subscription"
                        b="Setting up Claude..."
                      />
                    }
                    b="Connected"
                  />
                </div>
              </div>
              {connected > 0 ? (
                <div
                  style={{
                    opacity: connected,
                    transform: `translateY(${(1 - connected) * 6}px) scale(${contPress})`,
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    height: 20,
                    padding: "0 9px 0 11px",
                    borderRadius: 99,
                    background: "#f2f2f2",
                    color: "#111",
                    fontSize: 9.5,
                    fontWeight: 500,
                  }}
                >
                  Continue <IconChevronRight size={10} stroke={2} />
                </div>
              ) : setup > 0.5 ? (
                <Spinner f={f} size={12} color={D.muted} />
              ) : (
                <IconChevronRight size={12} color={D.muted} />
              )}
            </>,
            rowPress,
            { borderColor: setup > 0 ? "#5a5a5a" : "#3a3a3a" },
          )}
          <div
            style={{
              alignSelf: "center",
              marginTop: 2,
              fontSize: 9,
              color: D.muted,
              display: "flex",
              alignItems: "center",
              gap: 2,
            }}
          >
            More providers <IconChevronRight size={9} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Store (LauncherHome · Discover) ────────────────────────────────────────

function Pill({
  children,
  light = true,
  w,
  press = 1,
}: {
  children: ReactNode;
  light?: boolean;
  w?: number;
  press?: number;
}) {
  return (
    <div
      style={{
        height: 20,
        minWidth: w,
        padding: "0 11px",
        borderRadius: 99,
        background: light ? D.getBg : "#fafafc",
        color: D.getText,
        fontSize: 10,
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        transform: `scale(${press})`,
      }}
    >
      {children}
    </div>
  );
}

function FeatureCard({
  x,
  y,
  w,
  h,
  title,
  desc,
  art,
  cta,
  bg,
  ink,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  desc: string;
  art: string;
  cta: string;
  bg: string;
  ink: string;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: 11,
        background: bg,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 19,
          top: 18,
          width: 150,
          fontSize: 21.5,
          lineHeight: 1.08,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          color: ink,
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: "absolute",
          left: 19,
          top: h < 160 ? 70 : 77,
          width: 128,
          fontSize: 9.5,
          lineHeight: 1.35,
          color: ink,
          opacity: 0.82,
        }}
      >
        {desc}
      </div>
      <div style={{ position: "absolute", left: 19, bottom: 19 }}>
        <Pill light={false}>{cta}</Pill>
      </div>
      <img
        loading="lazy"
        decoding="async"
        src={asset(`art/${art}.webp`)}
        style={{
          position: "absolute",
          left: w * 0.43,
          top: h * 0.14,
          width: w * 0.53,
          height: h * 0.72,
          objectFit: "cover",
          objectPosition: "0 0",
          borderRadius: 5,
          boxShadow:
            "0 6px 18px rgba(40,30,90,.18), 0 0 0 0.5px rgba(0,0,0,.08)",
        }}
      />
    </div>
  );
}

function StoreRow({
  x,
  id,
  name,
  stars,
  desc,
  cta,
}: {
  x: number;
  id: string;
  name: string;
  stars?: string | undefined;
  desc: string;
  cta: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 509,
        width: 238,
        display: "flex",
        alignItems: "center",
        gap: 9,
      }}
    >
      <AppIcon id={id} size={30} radius={7} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 5,
            fontSize: 11.5,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          {name}
          {stars && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 400,
                color: D.muted,
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <IconStar size={8} stroke={1.6} /> {stars}
            </span>
          )}
        </div>
        <div
          style={{
            marginTop: 2,
            fontSize: 9,
            lineHeight: 1.3,
            color: "#a8a8a8",
          }}
        >
          {desc}
        </div>
      </div>
      <div style={{ flex: "none" }}>{cta}</div>
    </div>
  );
}

export type StoreApp = {
  id: string;
  name: string;
  stars?: string | undefined;
  desc: string;
};
const STORE_MAIL: StoreApp = {
  id: "mail",
  name: "Agent-Native Mail",
  stars: "7.9K",
  desc: "Fully customizable email for your Gmail inbox.",
};

/** `mail` is the middle row's Get control: 0 Get, 1 getting, 2 Open. `app` picks that row's app. */
export function Store({
  f,
  mail,
  getPress,
  openPress,
  app = STORE_MAIL,
  featured,
}: {
  f: number;
  mail: 0 | 1 | 2;
  getPress: number;
  openPress: number;
  app?: StoreApp;
  featured?: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: SIDEBAR_W,
        top: 0,
        right: 0,
        bottom: 0,
        background: D.main,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 36,
          top: 14,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: "-0.02em",
        }}
      >
        Apps & Mods
      </div>
      <div
        style={{
          position: "absolute",
          left: 36,
          top: 57,
          display: "flex",
          alignItems: "center",
          gap: 4,
          fontSize: 10.5,
          color: D.text2,
        }}
      >
        <span
          style={{
            background: D.pill,
            borderRadius: 99,
            padding: "4px 8px",
            color: D.text,
          }}
        >
          Discover
        </span>
        <span style={{ padding: "4px 7px" }}>Apps</span>
        <span style={{ padding: "4px 7px" }}>Mods</span>
        <span style={{ padding: "4px 7px" }}>Installed</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 575,
          top: 22,
          height: 22,
          padding: "0 8px",
          borderRadius: 6,
          border: `0.5px solid ${D.controlBorder}`,
          background: D.control,
          display: "flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10.5,
        }}
      >
        <IconBrandGithub size={11} stroke={1.6} /> Import
      </div>
      <div
        style={{
          position: "absolute",
          left: 645,
          top: 22,
          width: 144,
          height: 22,
          padding: "0 8px",
          borderRadius: 6,
          border: `0.5px solid ${D.controlBorder}`,
          background: D.control,
          display: "flex",
          alignItems: "center",
          fontSize: 10.5,
          color: D.faint,
        }}
      >
        Search apps
      </div>

      <div
        style={{
          position: "absolute",
          left: 36,
          top: 96,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Featured
      </div>
      <div
        style={{
          position: "absolute",
          left: 750,
          top: 97,
          display: "flex",
          gap: 10,
          color: D.muted,
        }}
      >
        <IconChevronLeft size={12} /> <IconChevronRight size={12} />
      </div>
      {featured ?? (
        <>
          <FeatureCard
            x={36}
            y={122}
            w={371}
            h={169}
            title="Agent-Native Clips"
            desc="Record your screen and share a walkthrough."
            art="clips-chapters"
            cta="Open"
            bg="linear-gradient(135deg,#ddddfd 0%,#c4c1fb 55%,#aaa5f6 100%)"
            ink="#1d1a3f"
          />
          <FeatureCard
            x={418}
            y={122}
            w={371}
            h={169}
            title="Agent-Native Studio"
            desc="Turn an idea into an interactive prototype."
            art="design-1"
            cta="Open"
            bg="linear-gradient(135deg,#ddddfd 0%,#c4c1fb 55%,#aaa5f6 100%)"
            ink="#1d1a3f"
          />
        </>
      )}

      <div
        style={{
          position: "absolute",
          left: 36,
          top: 310,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Productivity
      </div>
      <div
        style={{
          position: "absolute",
          left: 640,
          top: 311,
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontSize: 10.5,
          color: D.text2,
        }}
      >
        View all apps <IconChevronRight size={10} />
        <span
          style={{ display: "flex", gap: 10, color: D.muted, marginLeft: 8 }}
        >
          <IconChevronLeft size={12} /> <IconChevronRight size={12} />
        </span>
      </div>
      <FeatureCard
        x={36}
        y={336}
        w={371}
        h={152}
        title="AppFlowy"
        desc="Write and organize notes and docs on this Mac. No account needed."
        art="appflowy-1"
        cta="View app"
        bg="linear-gradient(135deg,#ddddfd 0%,#c4c1fb 55%,#aaa5f6 100%)"
        ink="#1d1a3f"
      />
      <FeatureCard
        x={418}
        y={336}
        w={371}
        h={152}
        title="Super Productivity"
        desc="Plan tasks, block out time and track what you finish."
        art="super-productivity-1"
        cta="View app"
        bg="linear-gradient(135deg,#bff5e3 0%,#93e6d0 55%,#6fd2c2 100%)"
        ink="#0f2f2a"
      />

      <StoreRow
        x={36}
        id="appflowy"
        name="AppFlowy"
        stars="80.5K"
        desc="Write and organize notes and docs on this Mac."
        cta={<Pill>Get</Pill>}
      />
      <StoreRow
        x={292}
        id={app.id}
        name={app.name}
        stars={app.stars}
        desc={app.desc}
        cta={
          <Pill w={52} press={mail === 2 ? openPress : getPress}>
            {mail === 0 ? (
              "Get"
            ) : mail === 1 ? (
              <Spinner f={f} size={10} color="#333" />
            ) : (
              "Open"
            )}
          </Pill>
        }
      />
      <StoreRow
        x={548}
        id="calendar"
        name="Agent-Native Calendar"
        stars="7.9K"
        desc="Fully customizable calendar that syncs with Google Calendar."
        cta={<Pill>Open</Pill>}
      />
    </div>
  );
}

// ─── editor tab bar (LauncherTabs) and chat pane ────────────────────────────

export type Tab = { id: string; name: string; enter?: number };

/** `working`: the tab Claude is acting in gets a Claude mark and a warm ring (p 0→1). */
/** Editorial highlight (one-agent v5): Claude orange ring + faint fill on whatever the beat points at. */
export const HL_W = 0.8; // v6: thinner stroke (v5 used 1.5)
export const hlStyle = (p: number, w = HL_W): CSSProperties =>
  p > 0
    ? {
        boxShadow: `0 0 0 ${w}px rgba(217,119,87,${0.95 * p})`,
        background: `rgba(217,119,87,${0.1 * p})`,
      }
    : {};

export function TabBar({
  tabs,
  active,
  modsPress = 1,
  modsOn = false,
  working,
  hl,
}: {
  tabs: Tab[];
  active: string;
  modsPress?: number;
  modsOn?: boolean;
  working?: { id: string; p: number };
  hl?: { id: string; p: number };
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: TABBAR_H,
        background: "#232323",
        borderBottom: "0.5px solid #333",
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "0 8px",
      }}
    >
      {tabs.map((t) => {
        const e = t.enter ?? 1;
        const on = t.id === active;
        const w = working && working.id === t.id ? working.p : 0;
        const h = hl && hl.id === t.id ? hl.p : 0;
        return (
          <div
            key={t.id}
            style={{
              height: 20,
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "0 8px 0 6px",
              borderRadius: 6,
              boxShadow: w
                ? `0 0 0 ${1.2 * w}px rgba(217,119,87,${0.9 * w})`
                : h
                  ? `0 0 0 ${HL_W}px rgba(217,119,87,${0.95 * h})`
                  : undefined,
              background: on ? "#353535" : undefined,
              fontSize: 10,
              color: on ? D.text : D.muted,
              opacity: e,
              transform: `translateY(${(1 - e) * 4}px) scale(${0.96 + 0.04 * e})`,
            }}
          >
            <AppIcon id={t.id} size={12} radius={3} />
            {t.name}
            {w > 0 ? (
              <span
                style={{
                  marginLeft: 2,
                  opacity: w,
                  transform: `scale(${0.6 + 0.4 * w})`,
                  display: "flex",
                }}
              >
                <ClaudeMark size={9} />
              </span>
            ) : (
              on && (
                <IconX
                  size={9}
                  stroke={1.8}
                  color={D.muted}
                  style={{ marginLeft: 2 }}
                />
              )
            )}
          </div>
        );
      })}
      <IconPlus
        size={11}
        stroke={1.6}
        color={D.muted}
        style={{ marginLeft: 4 }}
      />
      <div style={{ flex: 1 }} />
      <div
        style={{
          width: 22,
          height: 20,
          borderRadius: 6,
          display: "grid",
          placeItems: "center",
          background: modsOn ? "#3a3a3a" : undefined,
          transform: `scale(${modsPress})`,
        }}
      >
        <IconPuzzle
          size={12}
          stroke={1.6}
          color={modsOn ? D.text : "#a5a5a5"}
        />
      </div>
      <IconDots
        size={12}
        stroke={1.6}
        color="#a5a5a5"
        style={{ margin: "0 6px" }}
      />
      <IconX size={11} stroke={1.6} color="#a5a5a5" />
    </div>
  );
}

export type ChatState = {
  typed: string; // composer text
  sent?: string; // user message once sent
  sentP?: number; // 0→1 rise of the user message
  working?: number; // 0→1 visibility of "Updating the app…"
  reply?: string;
  replyP?: number;
};

export function ChatPane({
  f,
  chat,
  appName,
}: {
  f: number;
  chat: ChatState;
  appName: string;
}) {
  const sp = chat.sentP ?? 0;
  const rp = chat.replyP ?? 0;
  const wk = (chat.working ?? 0) * (1 - rp);
  return (
    <div
      style={{
        position: "absolute",
        left: SIDEBAR_W,
        top: 0,
        width: CHAT_W,
        bottom: 0,
        background: "#1d1d1d",
        borderRight: "0.5px solid #333",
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
          borderBottom: "0.5px solid #2c2c2c",
        }}
      >
        <ClaudeMark size={12} />
        <span style={{ fontSize: 10.5, fontWeight: 600 }}>Claude</span>
        <span style={{ fontSize: 9.5, color: D.faint }}>· {appName}</span>
        <div style={{ flex: 1 }} />
        <IconPencil size={11} stroke={1.6} color={D.muted} />
        <IconX
          size={11}
          stroke={1.6}
          color={D.muted}
          style={{ marginLeft: 6 }}
        />
      </div>
      {chat.sent && sp > 0 && (
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 44,
            maxWidth: 190,
            padding: "7px 10px",
            borderRadius: 11,
            background: "#2f2f2f",
            fontSize: 10,
            lineHeight: 1.4,
            color: "#ececec",
            opacity: sp,
            transform: `translateY(${(1 - sp) * 8}px)`,
          }}
        >
          {chat.sent}
        </div>
      )}
      {wk > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            top: 92,
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 10,
            color: D.muted,
            opacity: wk,
          }}
        >
          <Spinner f={f} size={10} color={D.muted} /> Updating the app…
        </div>
      )}
      {chat.reply && rp > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 16,
            top: 90,
            fontSize: 10,
            lineHeight: 1.5,
            color: "#dcdcdc",
            opacity: rp,
            transform: `translateY(${(1 - rp) * 6}px)`,
          }}
        >
          {chat.reply}
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 10,
          bottom: 10,
          height: 66,
          borderRadius: 12,
          background: "#2a2a2a",
          border: "0.5px solid #3c3c3c",
          padding: "9px 11px",
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            lineHeight: 1.4,
            color: chat.typed ? "#f0f0f0" : "#7f7f7f",
            height: 30,
            overflow: "hidden",
          }}
        >
          {chat.typed || "Ask anything"}
          {chat.typed && (
            <span
              style={{
                display: "inline-block",
                width: 1.2,
                height: 11,
                marginLeft: 1,
                verticalAlign: "-2px",
                background: "#f0f0f0",
                opacity: Math.floor(f / 14) % 2 ? 0 : 1,
              }}
            />
          )}
        </div>
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 9,
            bottom: 7,
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "#8f8f8f",
          }}
        >
          <IconPaperclip size={11} stroke={1.6} />
          <div style={{ flex: 1 }} />
          <IconMicrophone size={11} stroke={1.6} />
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: 99,
              background: chat.typed ? D.primary : "#4a4a4a",
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconArrowUp size={11} stroke={2.2} color="#fff" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** ChatPane in Desktop's Claude style (sidebarAppearance.css [data-sidebar-style="claude"], dark):
 * header is just the mark + "Claude", Georgia "What can I help with?" empty state, "Ask anything",
 * orange rounded-square send. Status uses the real "Working..." header (no invented copy). */
const CL = {
  bg: "#191919",
  card: "#303030",
  fg: "#eeeeee",
  muted: "#aaa9a6",
  border: "#424240",
  bubble: "#30302f",
  action: "#d97757",
};
export function ClaudePane({ f, chat }: { f: number; chat: ChatState }) {
  const sp = chat.sentP ?? 0;
  const rp = chat.replyP ?? 0;
  const wk = (chat.working ?? 0) * (1 - rp);
  return (
    <div
      style={{
        position: "absolute",
        left: SIDEBAR_W,
        top: 0,
        width: CHAT_W,
        bottom: 0,
        background: CL.bg,
        borderRight: "0.5px solid #2e2e2d",
        color: CL.fg,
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
        <IconPencil size={11} stroke={1.6} color={CL.muted} />
        <IconX
          size={11}
          stroke={1.6}
          color={CL.muted}
          style={{ marginLeft: 6 }}
        />
      </div>
      {sp < 1 && (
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
            opacity: 1 - sp,
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 17,
          }}
        >
          <ClaudeMark size={20} /> What can I help with?
        </div>
      )}
      {chat.sent && sp > 0 && (
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 44,
            maxWidth: 204,
            padding: "7px 10px",
            borderRadius: 13,
            background: CL.bubble,
            fontSize: 10,
            lineHeight: 1.4,
            opacity: sp,
            transform: `translateY(${(1 - sp) * 8}px)`,
          }}
        >
          {chat.sent}
        </div>
      )}
      {wk > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            top: 104,
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 9.5,
            color: CL.muted,
            opacity: wk,
          }}
        >
          <Spinner f={f} size={9} color={CL.muted} /> Working...
        </div>
      )}
      {chat.reply && rp > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 16,
            top: 102,
            fontSize: 10,
            lineHeight: 1.5,
            opacity: rp,
            transform: `translateY(${(1 - rp) * 6}px)`,
          }}
        >
          {chat.reply}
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
          background: CL.card,
          border: `0.5px solid ${CL.border}`,
          boxShadow: "0 2px 5px rgba(32,31,26,.05)",
          padding: "9px 11px",
        }}
      >
        <div
          style={{
            fontSize: 10.5,
            lineHeight: 1.4,
            color: chat.typed ? CL.fg : "#8a8986",
            height: 30,
            overflow: "hidden",
          }}
        >
          {chat.typed || "Ask anything"}
          {chat.typed && (
            <span
              style={{
                display: "inline-block",
                width: 1.2,
                height: 11,
                marginLeft: 1,
                verticalAlign: "-2px",
                background: CL.fg,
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
            color: CL.muted,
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
              background: CL.action,
              opacity: chat.typed ? 1 : 0.45,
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

// ─── Agent-Native Mail (light, as inside Desktop) ───────────────────────────

const MAIL_ROWS: [string, string, string, boolean, string][] = [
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
/** The threads where you owe a reply (the "Needs reply" tab the agent adds). */
const NEEDS = [0, 1, 4];

const mailInk = {
  text: "#1b1b1b",
  sub: "#6a6a6a",
  faint: "#9a9a9a",
  line: "#ececec",
};

function Badge({ children }: { children: string }) {
  return (
    <span
      style={{
        flex: "none",
        fontSize: 6.5,
        letterSpacing: "0.02em",
        color: "#6d6d6d",
        border: "0.5px solid #dcdcdc",
        borderRadius: 2,
        padding: "0.5px 2.5px",
        background: "#fafafa",
      }}
    >
      {children}
    </span>
  );
}

export type MailState = {
  needsTab: number; // 0→1 the new tab rises in
  needsActive: number; // 0→1 the active pill slides to it
  filter: number; // 0→1 list re-filters to NEEDS (staggered)
  split: number; // 0→1 the reading pane layout
};

export function Mail({ m, f }: { m: MailState; f: number }) {
  const tabs: [string, string][] = [
    ["All", "17"],
    ["Important", "11"],
    ["Other", "5"],
    ["Project Updates", "1"],
  ];
  const listW = 576 - 38 - 12;
  const narrow = 196;
  const split = m.split;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#f7f7f7",
        color: mailInk.text,
      }}
    >
      {/* rail */}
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
          color: "#555",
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
          color="#2f6fe4"
          style={{ marginBottom: 12 }}
        />
      </div>
      {/* card */}
      <div
        style={{
          position: "absolute",
          left: 32,
          top: 6,
          right: 6,
          bottom: 6,
          background: "#fff",
          borderRadius: 7,
          border: "0.5px solid #e3e3e3",
          overflow: "hidden",
        }}
      >
        {/* tab row */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: 28,
            borderBottom: `0.5px solid ${mailInk.line}`,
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
                  position: "relative",
                  padding: "3px 7px",
                  borderRadius: 4,
                  background:
                    i === 1
                      ? `rgba(0,0,0,${0.06 * (1 - m.needsActive)})`
                      : undefined,
                  color: i === 1 && m.needsActive < 0.5 ? mailInk.text : "#555",
                  whiteSpace: "nowrap",
                }}
              >
                {t}{" "}
                <span style={{ color: mailInk.faint, fontSize: 7.5 }}>{n}</span>
              </span>
            ))}
            {m.needsTab > 0 && (
              <span
                style={{
                  position: "relative",
                  padding: "3px 7px",
                  borderRadius: 4,
                  background: `rgba(0,0,0,${0.06 * m.needsActive})`,
                  whiteSpace: "nowrap",
                  opacity: m.needsTab,
                  transform: `translateY(${(1 - m.needsTab) * 4}px) scale(${0.96 + 0.04 * m.needsTab})`,
                  display: "inline-block",
                  color: m.needsActive > 0.5 ? mailInk.text : "#555",
                }}
              >
                Needs reply{" "}
                <span style={{ color: mailInk.faint, fontSize: 7.5 }}>3</span>
              </span>
            )}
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
              color: "#666",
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
            <IconPencil size={9} stroke={1.6} />
            <IconSearch size={9} stroke={1.6} />
            <IconArrowsSort size={9} stroke={1.6} />
          </div>
        </div>
        {/* list: full-width rows (crossfade) → narrow two-line rows */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 28,
            bottom: 0,
            width: listW + 12,
            opacity: 1 - split,
            filter:
              split > 0 && split < 1
                ? `blur(${2 * Math.sin(Math.PI * split)}px)`
                : undefined,
          }}
        >
          <MailList m={m} f={f} wide />
        </div>
        {split > 0 && (
          <>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 28,
                bottom: 0,
                width: narrow,
                borderRight: `0.5px solid ${mailInk.line}`,
                opacity: split,
                filter:
                  split < 1
                    ? `blur(${2 * Math.sin(Math.PI * split)}px)`
                    : undefined,
              }}
            >
              <MailList m={m} f={f} />
            </div>
            <Reader p={split} left={narrow} />
          </>
        )}
      </div>
    </div>
  );
}

function MailList({
  m,
  wide = false,
}: {
  m: MailState;
  f: number;
  wide?: boolean;
}) {
  // Before the filter: all rows. During: non-matching rows leave and matching ones close up.
  const rows = MAIL_ROWS.map((r, i) => ({ r, i, keep: NEEDS.includes(i) }));
  const shown = m.filter >= 1 ? rows.filter((x) => x.keep) : rows;
  const h = wide ? 21 : 34;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {shown.map(({ r, i, keep }, k) => {
        const filtered = m.filter > 0 && m.filter < 1;
        const order = rows.filter((x) => x.keep).findIndex((x) => x.i === i);
        // Leaving rows fade out together; kept rows glide to their new slot.
        const fromY = k * h;
        const toY = keep ? order * h : fromY;
        const y = filtered
          ? fromY + (toY - fromY) * m.filter
          : m.filter >= 1
            ? order * h
            : fromY;
        const o = filtered && !keep ? 1 - Math.min(1, m.filter * 2.2) : 1;
        const sel = i === 0 && !wide;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 6,
              right: 6,
              top: 3 + y,
              height: h - 1,
              borderRadius: 4,
              background: sel ? "#f1f4fb" : undefined,
              opacity: o,
              display: "flex",
              alignItems: wide ? "center" : "flex-start",
              padding: wide ? "0 6px 0 14px" : "5px 8px 0 14px",
              fontSize: 8.5,
              gap: 6,
            }}
          >
            {r[3] && (
              <i
                style={{
                  position: "absolute",
                  left: 6,
                  top: wide ? (h - 1) / 2 - 2 : 9,
                  width: 4,
                  height: 4,
                  borderRadius: 9,
                  background: "#2f6fe4",
                }}
              />
            )}
            {wide ? (
              <>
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
                <Badge>Important</Badge>
                <Badge>INBOX</Badge>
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
                  <span style={{ color: mailInk.sub, marginLeft: 5 }}>
                    {r[2]}
                  </span>
                </span>
                <span
                  style={{
                    flex: "none",
                    fontSize: 7.5,
                    color: mailInk.faint,
                    width: 38,
                    textAlign: "right",
                  }}
                >
                  {r[4]}
                </span>
              </>
            ) : (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span style={{ fontWeight: r[3] ? 600 : 400 }}>{r[0]}</span>
                  <span style={{ fontSize: 7.5, color: mailInk.faint }}>
                    {r[4]}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 1,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    fontWeight: r[3] ? 600 : 400,
                    color: r[3] ? mailInk.text : "#333",
                  }}
                >
                  {r[1]}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Reader({ p, left }: { p: number; left: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        right: 0,
        top: 28,
        bottom: 0,
        padding: "14px 22px",
        opacity: p,
        transform: `translateY(${(1 - p) * 10}px)`,
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "-0.01em" }}>
        Quarterly planning review
      </div>
      <div
        style={{
          marginTop: 12,
          border: "0.5px solid #e6e6e6",
          borderRadius: 6,
          padding: "9px 11px",
          fontSize: 8.5,
          lineHeight: 1.55,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <b style={{ fontWeight: 600 }}>Avery Morgan</b>
          <span style={{ color: mailInk.faint, fontSize: 7.5 }}>9:41 AM</span>
        </div>
        <div style={{ color: mailInk.faint, fontSize: 7.5, marginTop: 1 }}>
          To you, Sam Rivera
        </div>
        <p style={{ margin: "8px 0 0" }}>Hi team,</p>
        <p style={{ margin: "6px 0 0" }}>
          Great, I'll send a calendar hold for 2pm. Let's review the launch plan
          and pick a date for the design walkthrough.
        </p>
        <p style={{ margin: "6px 0 0" }}>Can you bring the revised roadmap?</p>
        <div style={{ display: "flex", gap: 5, marginTop: 10 }}>
          {["Reply", "Reply All", "Forward"].map((b) => (
            <span
              key={b}
              style={{
                border: "0.5px solid #dcdcdc",
                borderRadius: 4,
                padding: "2px 7px",
                fontSize: 8,
              }}
            >
              {b}
            </span>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 5, marginTop: 10 }}>
        {[
          "Sounds good, thanks!",
          "I'll bring it.",
          "Can we talk tomorrow?",
        ].map((b) => (
          <span
            key={b}
            style={{
              border: "0.5px solid #e2e2e2",
              borderRadius: 99,
              padding: "2px 8px",
              fontSize: 7.5,
              color: "#444",
            }}
          >
            {b}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Mods drawer ────────────────────────────────────────────────────────────

const MAIL_MODS: [string, string, string][] = [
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

/** `p` 0→1 slides it in from the right; `split` 0 Get · 1 getting · 2 added. */
export function ModsDrawer({
  f,
  p,
  rows,
  split,
  getPress,
}: {
  f: number;
  p: number;
  rows: number[];
  split: 0 | 1 | 2;
  getPress: number;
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
        boxShadow: "-18px 0 40px rgba(0,0,0,.28)",
        transform: `translateX(${(1 - p) * 100}%)`,
        padding: "14px 14px",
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
      {MAIL_MODS.map(([ic, name, desc], i) => {
        const e = rows[i] ?? 1;
        const isSplit = i === 1;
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
                background: isSplit && split === 2 ? "#2f2f2f" : D.getBg,
                color: isSplit && split === 2 ? D.text : D.getText,
                fontSize: 9,
                fontWeight: 600,
                display: "grid",
                placeItems: "center",
                transform: `scale(${isSplit ? getPress : 1})`,
              }}
            >
              {isSplit && split === 1 ? (
                <Spinner f={f} size={9} color="#333" />
              ) : isSplit && split === 2 ? (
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

// ─── Agent-Native Calendar (week) ───────────────────────────────────────────

const DAYS = ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18"];
// [day, startHour, endHour, title, color]
const EVENTS: [number, number, number, string, string][] = [
  [0, 11.5, 12.25, "Studio standup", "b"],
  [0, 13, 14, "Roadmap review", "g"],
  [1, 11, 12, "Print proof review", "b"],
  [1, 14, 15.5, "Design critique", "p"],
  [2, 12, 13, "Team lunch", "o"],
  [2, 15, 16, "Supplier check-in", "b"],
  [3, 11.25, 12, "Pilot readiness", "g"],
  [3, 13.5, 14.5, "Interview: platform", "p"],
  [4, 11, 11.75, "Editorial sync", "b"],
  [4, 12, 13, "Friday studio lunch", "o"],
];
const EVC: Partial<Record<string, [string, string, string]>> = {
  b: ["#d8ecfb", "#3a8fd6", "#123a5c"],
  g: ["#d7f4e1", "#2f9e5c", "#11402a"],
  p: ["#ece3fb", "#8a5bd6", "#33195c"],
  o: ["#fde3d2", "#d9733a", "#5c2a12"],
};
export const CAL = { top: 62, hour: 31, start: 8, gutter: 38 } as const;

/** `focus` 0..1 per day: the focus blocks rising in (9–11am). */
export type CalExtra = {
  day: number;
  start: number;
  end: number;
  title: string;
  sub: string;
  p: number;
};

export function Calendar({
  focus,
  extra,
}: {
  focus: number[];
  extra?: CalExtra;
}) {
  const colW = (576 - CAL.gutter - 8) / 5;
  const y = (h: number) => CAL.top + 20 + (h - CAL.start) * CAL.hour;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#fff",
        color: "#1b1b1b",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 14,
          top: 12,
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: "-0.02em",
        }}
      >
        December <span style={{ fontWeight: 400, color: "#777" }}>2026</span>
      </div>
      <div
        style={{
          position: "absolute",
          right: 12,
          top: 12,
          display: "flex",
          gap: 6,
          alignItems: "center",
          fontSize: 8.5,
        }}
      >
        <span
          style={{
            border: "0.5px solid #ddd",
            borderRadius: 4,
            padding: "2px 6px",
          }}
        >
          Week ▾
        </span>
        <span
          style={{
            border: "0.5px solid #ddd",
            borderRadius: 4,
            padding: "2px 6px",
          }}
        >
          Today
        </span>
        <IconChevronLeft size={10} color="#666" />
        <IconChevronRight size={10} color="#666" />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CAL.top - 20,
          height: 20,
          borderBottom: "0.5px solid #ececec",
          display: "flex",
          paddingLeft: CAL.gutter,
          fontSize: 8.5,
          color: "#666",
        }}
      >
        {DAYS.map((d, i) => (
          <div
            key={d}
            style={{ width: colW, textAlign: "center", lineHeight: "20px" }}
          >
            {i === 3 ? (
              <>
                Thu{" "}
                <span
                  style={{
                    background: "#e5484d",
                    color: "#fff",
                    borderRadius: 99,
                    padding: "1px 4px",
                    fontSize: 7.5,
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
      {Array.from({ length: 9 }, (_, k) => CAL.start + k).map((h) => (
        <Fragment key={h}>
          <div
            style={{
              position: "absolute",
              left: 0,
              width: CAL.gutter - 6,
              top: y(h) - 5,
              textAlign: "right",
              fontSize: 7,
              color: "#999",
            }}
          >
            {h <= 11 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
          </div>
          <div
            style={{
              position: "absolute",
              left: CAL.gutter,
              right: 8,
              top: y(h),
              height: 0.5,
              background: "#f0f0f0",
            }}
          />
        </Fragment>
      ))}
      {DAYS.map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: CAL.gutter + i * colW,
            top: CAL.top,
            bottom: 0,
            width: 0.5,
            background: "#f0f0f0",
          }}
        />
      ))}
      {EVENTS.map(([d, s, e, t, c], k) => {
        const [bg, bar, ink] = entry(EVC, c);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: CAL.gutter + d * colW + 3,
              width: colW - 7,
              top: y(s) + 1,
              height: (e - s) * CAL.hour - 2,
              background: bg,
              borderLeft: `2px solid ${bar}`,
              borderRadius: 3,
              padding: "2px 5px",
              fontSize: 7.5,
              lineHeight: 1.25,
              color: ink,
              overflow: "hidden",
            }}
          >
            <div style={{ fontWeight: 600 }}>{t}</div>
          </div>
        );
      })}
      {focus.map((p, d) =>
        p > 0 ? (
          <div
            key={`f${d}`}
            style={{
              position: "absolute",
              left: CAL.gutter + d * colW + 3,
              width: colW - 7,
              top: y(9) + 1,
              height: 2 * CAL.hour - 2,
              background: "#e7e9fe",
              borderLeft: "2px solid #5b63e6",
              borderRadius: 3,
              padding: "3px 5px",
              fontSize: 7.5,
              lineHeight: 1.3,
              color: "#23286b",
              opacity: p,
              transform: `translateY(${(1 - p) * 8}px)`,
            }}
          >
            <div style={{ fontWeight: 600 }}>Focus time</div>
            <div style={{ opacity: 0.75 }}>9 – 11 AM</div>
          </div>
        ) : null,
      )}
      {extra && extra.p > 0 && (
        <div
          style={{
            position: "absolute",
            left: CAL.gutter + extra.day * colW + 3,
            width: colW - 7,
            top: y(extra.start) + 1,
            height: (extra.end - extra.start) * CAL.hour - 2,
            background: "#fde8ec",
            borderLeft: "2px solid #e5484d",
            borderRadius: 3,
            padding: "3px 5px",
            fontSize: 7.5,
            lineHeight: 1.3,
            color: "#5c1220",
            opacity: extra.p,
            transform: `translateY(${(1 - extra.p) * -10}px) scale(${0.94 + 0.06 * extra.p})`,
            boxShadow: `0 0 0 ${2 * extra.p}px rgba(229,72,77,${0.35 * (1 - extra.p) + 0.12})`,
          }}
        >
          <div style={{ fontWeight: 600 }}>{extra.title}</div>
          <div style={{ opacity: 0.75 }}>{extra.sub}</div>
        </div>
      )}
      {/* now line */}
      <div
        style={{
          position: "absolute",
          left: CAL.gutter,
          right: 8,
          top: y(8.6),
          height: 0.5,
          background: "#e5484d",
          opacity: 0.6,
        }}
      />
    </div>
  );
}

// ─── pointer ────────────────────────────────────────────────────────────────

export function Pointer({
  x,
  y,
  o = 1,
  press = 1,
}: {
  x: number;
  y: number;
  o?: number;
  press?: number;
}) {
  if (o <= 0) return null;
  return (
    <svg
      width={14}
      height={20}
      viewBox="0 0 14 20"
      style={{
        position: "absolute",
        left: x - 1,
        top: y - 1,
        opacity: o,
        transform: `scale(${press})`,
        transformOrigin: "1px 1px",
        zIndex: 50,
        filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,.35))",
      }}
    >
      <path
        d="M1 1 L1 15.5 L4.6 12.3 L7.2 18.2 L9.6 17.1 L7.1 11.4 L12 11.2 Z"
        fill="#000"
        stroke="#fff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

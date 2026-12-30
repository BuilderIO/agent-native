import {
  IconAdjustmentsHorizontal,
  IconArrowAutofitWidth,
  IconBrush,
  IconBucketDroplet,
  IconCheck,
  IconChevronDown,
  IconColorPicker,
  IconCrop,
  IconDroplet,
  IconEraser,
  IconEye,
  IconGridGoldenratio,
  IconHandStop,
  IconHistory,
  IconLasso,
  IconLetterT,
  IconLock,
  IconMarquee2,
  IconPalette,
  IconPencil,
  IconPointerFilled,
  IconSearch,
  IconSquare,
  IconStack2,
  IconSun,
  IconZoomIn,
} from "@tabler/icons-react";

import { EASE_IN_OUT, EASE_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// PhotoCraft, rebuilt from store-preview/apps/photocraft.webp and photocraft-history-wipe.webp:
// dark raster studio chrome, left tool strip, RGB Curves + Layers panels, and the public-domain
// Great Wave canvas cropped directly from the Store screenshot.
// Change prompt: add a Golden Spiral crop guide toggle to the top options bar.

const P = {
  bg: "#1b1b1b",
  chrome: "#262626",
  bar: "#2c2c2c",
  line: "#171717",
  subtle: "#383838",
  text: "#e4e4e4",
  sub: "#9a9a9a",
  faint: "#6c6c6c",
  blue: "#3b82f6",
  sel: "#3d3d3d",
};

const TOOL_W = 20;
const DOCK_W = 16;
const PANEL_W = 114;
const TOP_H = 35;
const STATUS_H = 13;

// Exact painting bounds inside /store-preview/apps/photocraft.webp (2400x1500)
const WAVE_SRC = "/store-preview/apps/photocraft.webp";
const WAVE_FULL_W = 2400;
const WAVE_FULL_H = 1500;
const WAVE_SX = 140;
const WAVE_SY = 222;
const WAVE_SW = 1744;
const WAVE_SH = 1170;

function GreatWaveArtwork({
  w,
  h,
  filter,
}: {
  w: number;
  h: number;
  filter?: string | undefined;
}) {
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        overflow: "hidden",
      }}
    >
      <img
        src={WAVE_SRC}
        alt=""
        loading="lazy"
        decoding="async"
        style={{
          position: "absolute",
          left: -(WAVE_SX / WAVE_SW) * w,
          top: -(WAVE_SY / WAVE_SH) * h,
          width: (WAVE_FULL_W / WAVE_SW) * w,
          height: (WAVE_FULL_H / WAVE_SH) * h,
          maxWidth: "none",
          display: "block",
          filter,
        }}
      />
    </div>
  );
}

const LEFT_TOOLS = [
  IconPointerFilled,
  IconMarquee2,
  IconLasso,
  IconCrop,
  IconColorPicker,
  IconBrush,
  IconEraser,
  IconBucketDroplet,
  IconDroplet,
  IconPencil,
  IconLetterT,
  IconSquare,
  IconHandStop,
  IconZoomIn,
] as const;

const LAYERS = [
  { name: "Curves 1", kind: "Curves", sel: true, badge: "◐" },
  { name: "Vibrance 1", kind: "Vibrance", badge: "◈" },
  { name: "Credit", kind: "Type", badge: "T" },
  { name: "Title", kind: "Type", badge: "T" },
  { name: "Caption Card", kind: "Shape · fx", badge: "▪" },
  { name: "Background", kind: "", locked: true, thumb: true },
];

export function PhotoCraft({
  guideBtn = 0,
  guideOn = 0,
  hl = 0,
  btnPress = 1,
  wipe = 0,
  wipePos = 0.48,
  wipeHl = 0,
}: {
  guideBtn?: number;
  guideOn?: number;
  hl?: number;
  btnPress?: number;
  wipe?: number;
  wipePos?: number;
  wipeHl?: number;
}) {
  const canvasW = 576 - TOOL_W - DOCK_W - PANEL_W; // 426
  const artW = 388;
  const artH = 260;
  const artX = (canvasW - artW) / 2;
  const artY = 58;
  const splitX = artW * wipePos;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: P.bg,
        color: P.text,
        overflow: "hidden",
      }}
    >
      {/* Top menu bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 16,
          background: P.chrome,
          borderBottom: `0.5px solid ${P.line}`,
          padding: "0 7px",
          display: "flex",
          alignItems: "center",
          fontSize: 5.8,
          color: "#cfcfcf",
        }}
      >
        <div style={{ display: "flex", gap: 6.5 }}>
          {[
            "File",
            "Edit",
            "Image",
            "Layer",
            "Type",
            "Select",
            "Filter",
            "View",
            "Window",
          ].map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
        <span
          style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: 6.1,
            fontWeight: 550,
            color: P.text,
          }}
        >
          great-wave.jpg •
        </span>
        <span style={{ flex: 1 }} />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            color: P.sub,
          }}
        >
          <IconSun size={7} stroke={1.6} />
          <IconSearch size={7} stroke={1.6} />
          <span
            style={{
              height: 11,
              padding: "0 5px",
              borderRadius: 3,
              background: "#323232",
              border: `0.5px solid ${P.subtle}`,
              color: P.text,
              fontSize: 5.5,
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
            }}
          >
            Essentials <IconChevronDown size={5.5} stroke={1.6} />
          </span>
        </div>
      </div>

      {/* Tool options bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 16,
          height: 19,
          background: P.bar,
          borderBottom: `0.5px solid ${P.line}`,
          padding: "0 7px",
          display: "flex",
          alignItems: "center",
          gap: 7,
          fontSize: 5.8,
          color: "#d4d4d4",
        }}
      >
        <IconPointerFilled size={7.5} color={P.text} />
        <span style={{ width: 0.5, height: 10, background: P.subtle }} />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 1.5,
              background: P.blue,
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconCheck size={5.5} stroke={2.4} color="#fff" />
          </span>
          Auto-Select:
        </span>
        <span
          style={{
            height: 12,
            padding: "0 5px",
            borderRadius: 2.5,
            background: "#232323",
            border: `0.5px solid ${P.subtle}`,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 5.6,
          }}
        >
          Layer <IconChevronDown size={5.5} stroke={1.6} />
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            color: P.sub,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 1.5,
              border: `0.6px solid ${P.faint}`,
            }}
          />
          Show Transform Controls
        </span>

        {/* New agent-added Golden Spiral Guides toggle */}
        {guideBtn > 0 && (
          <div
            style={{
              position: "absolute",
              left: 222,
              top: 2.5,
              height: 14,
              padding: "0 6px",
              borderRadius: 3.5,
              background: guideOn > 0.3 ? "rgba(59,130,246,0.24)" : "#353535",
              border:
                guideOn > 0.3
                  ? "0.6px solid rgba(96,165,250,0.75)"
                  : `0.5px solid ${P.subtle}`,
              color: guideOn > 0.3 ? "#bfdbfe" : P.text,
              fontSize: 5.8,
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              opacity: guideBtn,
              transform: `scale(${(0.9 + 0.1 * guideBtn) * btnPress})`,
              ...ring(hl),
            }}
          >
            <IconGridGoldenratio size={7.2} stroke={1.7} />
            Guides
          </div>
        )}
      </div>

      {/* Left vertical tool strip */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: TOP_H,
          bottom: STATUS_H,
          width: TOOL_W,
          background: P.chrome,
          borderRight: `0.5px solid ${P.line}`,
          padding: "5px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 5.5,
        }}
      >
        {LEFT_TOOLS.map((Icon, idx) => (
          <span
            key={idx}
            style={{
              width: 14,
              height: 14,
              borderRadius: 3,
              background: idx === 0 ? "rgba(59,130,246,0.24)" : undefined,
              border:
                idx === 0 ? "0.5px solid rgba(96,165,250,0.65)" : undefined,
              display: "grid",
              placeItems: "center",
              color: idx === 0 ? "#93c5fd" : "#bdbdbd",
            }}
          >
            <Icon size={8} stroke={1.6} />
          </span>
        ))}
        {/* Foreground / Background color chips */}
        <div
          style={{ position: "relative", width: 13, height: 13, marginTop: 4 }}
        >
          <span
            style={{
              position: "absolute",
              right: 0,
              bottom: 0,
              width: 8,
              height: 8,
              borderRadius: 1.5,
              background: "#f4f4f4",
              border: "0.5px solid #555",
            }}
          />
          <span
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 8,
              height: 8,
              borderRadius: 1.5,
              background: "#121212",
              border: "0.5px solid #888",
            }}
          />
        </div>
      </div>

      {/* Center canvas + document tab */}
      <div
        style={{
          position: "absolute",
          left: TOOL_W,
          right: DOCK_W + PANEL_W,
          top: TOP_H,
          bottom: STATUS_H,
          background: P.bg,
          overflow: "hidden",
        }}
      >
        {/* Document tab */}
        <div
          style={{
            height: 16,
            background: "#202020",
            borderBottom: `0.5px solid ${P.line}`,
            display: "flex",
            alignItems: "stretch",
          }}
        >
          <div
            style={{
              padding: "0 8px",
              background: P.bar,
              borderRight: `0.5px solid ${P.line}`,
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 5.7,
              color: P.text,
            }}
          >
            <span style={{ color: P.sub }}>×</span>
            great-wave.jpg @ 30.1% (Curves 1, RGB/8)*
          </div>
        </div>

        {/* Artwork canvas frame */}
        <div
          style={{
            position: "absolute",
            left: artX,
            top: artY,
            width: artW,
            height: artH,
            boxShadow:
              "0 10px 30px rgba(0,0,0,0.55), 0 0 0 0.5px rgba(255,255,255,0.08)",
            overflow: "hidden",
          }}
        >
          {/* Base graded Great Wave */}
          <GreatWaveArtwork w={artW} h={artH} />

          {/* History wipe mod: ungraded left half clipped cleanly at splitX */}
          {wipe > 0 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: splitX,
                overflow: "hidden",
                opacity: wipe,
              }}
            >
              <GreatWaveArtwork
                w={artW}
                h={artH}
                filter="saturate(0.38) contrast(0.82) brightness(1.06) sepia(0.26)"
              />
            </div>
          )}

          {/* Golden Spiral & Rule of Thirds overlay (change-photocraft) */}
          {guideOn > 0 && (
            <svg
              width={artW}
              height={artH}
              viewBox="0 0 388 260"
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                opacity: guideOn,
              }}
            >
              {/* Rule of thirds */}
              <g
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="0.65"
                strokeDasharray="3 3"
              >
                <line x1={129.3} y1={0} x2={129.3} y2={260} />
                <line x1={258.6} y1={0} x2={258.6} y2={260} />
                <line x1={0} y1={86.6} x2={388} y2={86.6} />
                <line x1={0} y1={173.3} x2={388} y2={173.3} />
              </g>
              {/* Fibonacci boxes */}
              <g stroke="rgba(251,191,36,0.45)" strokeWidth="0.6" fill="none">
                <line x1={240} y1={0} x2={240} y2={260} />
                <line x1={240} y1={160} x2={388} y2={160} />
                <line x1={296} y1={160} x2={296} y2={260} />
              </g>
              {/* Golden Spiral curling into Hokusai's wave focal point */}
              <path
                d="M 0 260 A 240 240 0 0 1 240 20 A 148 148 0 0 1 388 160 A 92 92 0 0 1 296 252 A 56 56 0 0 1 240 196 A 34 34 0 0 1 274 162"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1.5"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={100 * (1 - guideOn)}
              />
              {/* Focal crosshair near Mount Fuji */}
              <circle
                cx={240}
                cy={173}
                r={3.2}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1"
              />
              <circle cx={240} cy={173} r={1} fill="#fbbf24" />
            </svg>
          )}
        </div>

        {/* History wipe vertical rail, badges & drag handle (extends slightly above/below artwork) */}
        {wipe > 0 && (
          <div
            style={{
              position: "absolute",
              left: artX + splitX,
              top: artY - 22,
              height: artH + 44,
              pointerEvents: "none",
              opacity: wipe,
              zIndex: 8,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: -0.5,
                top: 0,
                bottom: 0,
                width: 1.1,
                background: "rgba(255,255,255,0.92)",
                boxShadow: "0 0 8px rgba(0,0,0,0.65)",
              }}
            />
            {/* Before badge */}
            <div
              style={{
                position: "absolute",
                right: 7,
                top: 2,
                padding: "2.5px 6px",
                borderRadius: 4,
                background: "rgba(18,18,18,0.88)",
                border: "0.5px solid rgba(255,255,255,0.16)",
                fontSize: 5.8,
                fontWeight: 550,
                color: "#e4e4e4",
                whiteSpace: "nowrap",
                ...ring(wipeHl),
              }}
            >
              Before: original
            </div>
            {/* Live badge */}
            <div
              style={{
                position: "absolute",
                left: 7,
                top: 2,
                padding: "2.5px 6px",
                borderRadius: 4,
                background: "rgba(18,18,18,0.88)",
                border: "0.5px solid rgba(255,255,255,0.16)",
                fontSize: 5.8,
                fontWeight: 550,
                color: "#e4e4e4",
                display: "flex",
                alignItems: "center",
                gap: 5,
                whiteSpace: "nowrap",
              }}
            >
              <span>Live · Curves 1</span>
              <span style={{ color: P.sub, fontSize: 5.2 }}>× Esc</span>
            </div>
            {/* Circular wipe handle */}
            <div
              style={{
                position: "absolute",
                left: -8,
                top: 22 + artH / 2 - 8,
                width: 16,
                height: 16,
                borderRadius: 99,
                background: "#1c1c1e",
                border: "0.9px solid rgba(255,255,255,0.85)",
                boxShadow: "0 3px 10px rgba(0,0,0,0.55)",
                display: "grid",
                placeItems: "center",
                color: "#ffffff",
              }}
            >
              <IconArrowAutofitWidth size={9} stroke={1.9} />
            </div>
          </div>
        )}

        {/* Compact floating guide mode bar under canvas when Guides active */}
        {guideOn > 0 && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: artY + artH + 14,
              transform: `translate(-50%, ${(1 - guideOn) * 6}px)`,
              height: 18,
              padding: "0 5px",
              borderRadius: 5,
              background: "#262626",
              border: `0.5px solid ${P.subtle}`,
              boxShadow: "0 6px 18px rgba(0,0,0,0.45)",
              display: "flex",
              alignItems: "center",
              gap: 3,
              fontSize: 5.6,
              opacity: guideOn,
            }}
          >
            {["Thirds", "Golden Spiral", "Diagonal"].map((label, idx) => (
              <span
                key={label}
                style={{
                  padding: "2px 5.5px",
                  borderRadius: 3.5,
                  background: idx === 1 ? "rgba(251,191,36,0.18)" : undefined,
                  color: idx === 1 ? "#fde68a" : P.sub,
                  fontWeight: idx === 1 ? 600 : 450,
                }}
              >
                {label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Right narrow panel icon dock */}
      <div
        style={{
          position: "absolute",
          right: PANEL_W,
          top: TOP_H,
          bottom: STATUS_H,
          width: DOCK_W,
          background: P.chrome,
          borderLeft: `0.5px solid ${P.line}`,
          borderRight: `0.5px solid ${P.line}`,
          padding: "7px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          color: P.sub,
        }}
      >
        <IconAdjustmentsHorizontal size={8} stroke={1.6} color={P.text} />
        <IconPalette size={8} stroke={1.6} />
        <IconStack2 size={8} stroke={1.6} />
        <span
          style={{
            width: 12.5,
            height: 12.5,
            borderRadius: 3,
            background: wipe > 0.2 ? "rgba(59,130,246,0.24)" : undefined,
            border:
              wipe > 0.2 ? "0.6px solid rgba(96,165,250,0.75)" : undefined,
            display: "grid",
            placeItems: "center",
            color: wipe > 0.2 ? "#93c5fd" : P.sub,
            ...ring(wipeHl),
          }}
        >
          <IconHistory size={8} stroke={1.6} />
        </span>
      </div>

      {/* Right Properties (Curves) + Layers panel */}
      <div
        style={{
          position: "absolute",
          right: 0,
          top: TOP_H,
          bottom: STATUS_H,
          width: PANEL_W,
          background: P.chrome,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Properties tab header */}
        <div
          style={{
            height: 17,
            padding: "0 7px",
            borderBottom: `0.5px solid ${P.line}`,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 5.8,
          }}
        >
          <span style={{ color: P.text, fontWeight: 600 }}>Properties</span>
          <span style={{ color: P.sub }}>Adjustments</span>
        </div>

        {/* Curves section */}
        <div
          style={{
            padding: "6px 7px 7px",
            borderBottom: `0.5px solid ${P.line}`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 5.8,
            }}
          >
            <span>Curves</span>
            <span
              style={{
                padding: "1px 4px",
                borderRadius: 2.5,
                background: "#1e1e1e",
                border: `0.5px solid ${P.subtle}`,
                fontSize: 5.3,
              }}
            >
              RGB ▾
            </span>
          </div>

          {/* Histogram + S-Curve */}
          <div
            style={{
              marginTop: 6,
              height: 82,
              background: "#1b1b1b",
              border: `0.5px solid ${P.subtle}`,
              borderRadius: 2,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <svg
              width="100"
              height="82"
              viewBox="0 0 100 82"
              style={{ display: "block", width: "100%", height: "100%" }}
            >
              {/* Grid */}
              <g stroke="#2a2a2a" strokeWidth="0.5">
                <line x1="25" y1="0" x2="25" y2="82" />
                <line x1="50" y1="0" x2="50" y2="82" />
                <line x1="75" y1="0" x2="75" y2="82" />
                <line x1="0" y1="20.5" x2="100" y2="20.5" />
                <line x1="0" y1="41" x2="100" y2="41" />
                <line x1="0" y1="61.5" x2="100" y2="61.5" />
              </g>
              {/* Histogram silhouette */}
              <path
                d="M0 82 L8 78 L16 69 L24 52 L32 62 L44 70 L58 68 L72 64 L82 40 L90 12 L96 58 L100 82 Z"
                fill="rgba(255,255,255,0.12)"
              />
              {/* Baseline diagonal */}
              <line
                x1="0"
                y1="82"
                x2="100"
                y2="0"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="0.6"
              />
              {/* S-curve */}
              <path
                d="M0 82 C24 72 34 52 50 38 C68 22 78 10 100 0"
                fill="none"
                stroke="#f2f2f2"
                strokeWidth="1.15"
              />
              <rect
                x="24"
                y="61"
                width="3.2"
                height="3.2"
                fill="#1b1b1b"
                stroke="#fff"
                strokeWidth="0.8"
              />
              <rect
                x="74"
                y="13"
                width="3.2"
                height="3.2"
                fill="#1b1b1b"
                stroke="#fff"
                strokeWidth="0.8"
              />
            </svg>
          </div>

          <div
            style={{
              marginTop: 5,
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 5.3,
              color: P.sub,
            }}
          >
            <span
              style={{
                width: 6.5,
                height: 6.5,
                borderRadius: 1.5,
                background: P.blue,
                display: "grid",
                placeItems: "center",
              }}
            >
              <IconCheck size={5} stroke={2.4} color="#fff" />
            </span>
            Adjustment visible
          </div>
        </div>

        {/* Layers panel */}
        <div
          style={{
            height: 17,
            padding: "0 7px",
            borderBottom: `0.5px solid ${P.line}`,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 5.8,
          }}
        >
          <span style={{ color: P.text, fontWeight: 600 }}>Layers</span>
          <span style={{ color: P.sub }}>Channels</span>
          <span style={{ color: P.sub }}>Paths</span>
        </div>
        <div
          style={{
            padding: "4px 7px",
            borderBottom: `0.5px solid ${P.line}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 5.3,
            color: P.sub,
          }}
        >
          <span
            style={{
              padding: "1px 4px",
              borderRadius: 2.5,
              background: "#1e1e1e",
              border: `0.5px solid ${P.subtle}`,
              color: P.text,
            }}
          >
            Normal ▾
          </span>
          <span>Opacity 100%</span>
        </div>

        <div style={{ flex: 1, padding: "2px 0" }}>
          {LAYERS.map((layer) => (
            <div
              key={layer.name}
              style={{
                height: 22,
                padding: "0 6px",
                background: layer.sel ? P.sel : undefined,
                borderBottom: "0.5px solid rgba(255,255,255,0.03)",
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 5.7,
              }}
            >
              <IconEye size={6.5} stroke={1.6} color={P.sub} />
              <span
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: 2,
                  background: layer.thumb ? "#234a78" : "#1f1f1f",
                  border: `0.5px solid ${P.subtle}`,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 6.2,
                  color: "#d4d4d4",
                  flex: "none",
                }}
              >
                {layer.thumb ? "≈" : layer.badge}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    color: P.text,
                    fontStyle: layer.locked ? "italic" : undefined,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {layer.name}
                </div>
                {layer.kind && (
                  <div style={{ fontSize: 4.8, color: P.faint }}>
                    {layer.kind}
                  </div>
                )}
              </div>
              {layer.locked && (
                <IconLock size={6} stroke={1.6} color={P.faint} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom status bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: STATUS_H,
          background: P.chrome,
          borderTop: `0.5px solid ${P.line}`,
          padding: "0 7px",
          display: "flex",
          alignItems: "center",
          gap: 9,
          fontSize: 5.3,
          color: P.sub,
        }}
      >
        <span style={{ color: P.text }}>30.1%</span>
        <span>RGB Color · 8 bit</span>
        <span>3859 × 2594 px</span>
        <span>6 layers</span>
        <span style={{ flex: 1 }} />
        <span>Opened great-wave.jpg</span>
      </div>
    </div>
  );
}

// Guides button center in window units: app left 424 + left 222 + half width 22 = 668, top 30 + 16 + 9.5 = 55.5
const GUIDES_BTN: [number, number] = [424 + 244, 30 + 25.5];

const SPEC: ClipSpec = {
  slug: "change-photocraft",
  version: "v1",
  app: { id: "photocraft", name: "PhotoCraft" },
  prompt:
    "Add a Golden Spiral crop guide toggle to the toolbar so I can check framing",
  reply:
    "Added a Guides button to the options bar. Click it to overlay the Golden Spiral and Rule of Thirds over your canvas.",
  recent: [
    { id: "photocraft", name: "PhotoCraft", time: "now" },
    { id: "zen", name: "Zen Browser", time: "1h" },
    { id: "comfyui", name: "ComfyUI", time: "3h" },
    { id: "figcraft", name: "FigCraft", time: "1d" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "2d" },
  ],
  work: [590, 232, 1.33],
  workFor: 1.0,
  extra: 1.75,
  pointer: (T) => {
    const click = T.reply + 0.85;
    return {
      path: [
        [T.reply + 0.15, 700, 300],
        [click - 0.05, GUIDES_BTN[0], GUIDES_BTN[1]],
      ],
      show: [T.reply + 0.2, click + 1.15],
      clicks: [click],
    };
  },
  App: ({ T, r }) => {
    const click = T.reply + 0.85;
    const guideBtn = r(T.change, 280, EASE_OUT);
    const hl = r(T.change + 0.08, 200) * (1 - r(T.change + 1.7, 260));
    const guideOn = r(click + 0.08, 680, EASE_IN_OUT);
    const btnPress = 1 - 0.06 * Math.max(0, r(click - 0.1, 90) - r(click, 150));
    return (
      <PhotoCraft
        guideBtn={guideBtn}
        guideOn={guideOn}
        hl={hl}
        btnPress={btnPress}
      />
    );
  },
};

export const CHANGE_PHOTOCRAFT_V1 = clip(SPEC);
export const CHANGE_PHOTOCRAFT_PADDED = clip({ ...SPEC, version: "v2" }, true);

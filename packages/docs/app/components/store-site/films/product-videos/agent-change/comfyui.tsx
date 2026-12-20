import {
  IconChevronDown,
  IconFocusCentered,
  IconGitFork,
  IconHelpCircle,
  IconKeyboard,
  IconLayoutGrid,
  IconLock,
  IconLockOpen,
  IconMap,
  IconPhoto,
  IconPlayerPlayFilled,
  IconPlus,
  IconPointerFilled,
  IconSettings,
  IconStack2,
  IconTerminal2,
  IconX,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

import { EASE_IN_OUT, EASE_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// ComfyUI, rebuilt from store-preview/apps/comfyui.webp, comfyui-2.webp, and
// comfyui-trace-inputs.webp: dark dot-grid node graph, typed colored sockets and bezier wires,
// KSampler parameters, floating blue Run bar, and the real Store galaxy-bottle render in SaveImage.
// Change prompt: add a live Seed Lock toggle beside Run so good renders stay reproducible.

const C = {
  bg: "#131316",
  chrome: "#18181c",
  node: "#232328",
  nodeHead: "#2a2a30",
  line: "#34343c",
  text: "#ececf0",
  sub: "#9a9aa6",
  faint: "#676773",
  run: "#1d74d8",
};

const RAIL = 22;
const TOP = 18;
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

// Exact galaxy bottle render inside /store-preview/apps/comfyui.webp (1200x952)
const BOTTLE_SRC = "/store-preview/apps/comfyui.webp";
const BOTTLE_FULL_W = 1200;
const BOTTLE_FULL_H = 952;
const BOTTLE_SX = 80;
const BOTTLE_SY = 230;
const BOTTLE_SW = 280;
const BOTTLE_SH = 285;

function GalaxyBottleRender({ w, h }: { w: number; h: number }) {
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        borderRadius: 4,
        overflow: "hidden",
        border: "0.5px solid #383842",
      }}
    >
      <img
        src={BOTTLE_SRC}
        alt=""
        loading="lazy"
        decoding="async"
        style={{
          position: "absolute",
          left: -(BOTTLE_SX / BOTTLE_SW) * w,
          top: -(BOTTLE_SY / BOTTLE_SH) * h,
          width: (BOTTLE_FULL_W / BOTTLE_SW) * w,
          height: (BOTTLE_FULL_H / BOTTLE_SH) * h,
          maxWidth: "none",
          display: "block",
        }}
      />
    </div>
  );
}

const SOCKET = {
  model: "#a78bfa",
  clip: "#facc15",
  vae: "#f87171",
  cond: "#fb923c",
  latent: "#f472b6",
  image: "#38bdf8",
};

function wirePath(x1: number, y1: number, x2: number, y2: number) {
  const dx = Math.max(28, Math.abs(x2 - x1) * 0.45);
  return `M${x1} ${y1} C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
}

function NodeShell({
  x,
  y,
  w,
  title,
  highlighted = 0,
  dimmed = 0,
  children,
}: {
  x: number;
  y: number;
  w: number;
  title: string;
  highlighted?: number;
  dimmed?: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        borderRadius: 6,
        background: C.node,
        border:
          highlighted > 0.1
            ? `0.9px solid rgba(56,189,248,${0.85 * highlighted})`
            : `0.6px solid ${C.line}`,
        boxShadow:
          highlighted > 0.1
            ? `0 0 0 1.5px rgba(56,189,248,${0.2 * highlighted}), 0 8px 20px rgba(0,0,0,0.45)`
            : "0 6px 16px rgba(0,0,0,0.4)",
        opacity: 1 - 0.62 * dimmed,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: 16,
          padding: "0 7px",
          background: C.nodeHead,
          borderBottom: `0.5px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          gap: 4.5,
          fontSize: 6.1,
          fontWeight: 600,
          color: C.text,
        }}
      >
        <span
          style={{
            width: 4.5,
            height: 4.5,
            borderRadius: 99,
            background: highlighted > 0.1 ? "#38bdf8" : "#64748b",
          }}
        />
        {title}
      </div>
      <div style={{ padding: "5px 7px 7px" }}>{children}</div>
    </div>
  );
}

function SocketRow({
  left,
  right,
  leftColor,
  rightColor,
}: {
  left?: string;
  right?: string;
  leftColor?: string;
  rightColor?: string;
}) {
  return (
    <div
      style={{
        height: 11,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: 5.2,
        color: C.sub,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 3.5 }}>
        {left && (
          <>
            <span
              style={{
                width: 4.5,
                height: 4.5,
                borderRadius: 99,
                background: leftColor,
              }}
            />
            {left}
          </>
        )}
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 3.5 }}>
        {right && (
          <>
            {right}
            <span
              style={{
                width: 4.5,
                height: 4.5,
                borderRadius: 99,
                background: rightColor,
              }}
            />
          </>
        )}
      </span>
    </div>
  );
}

function ParamRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      style={{
        marginTop: 3,
        height: 12.5,
        padding: "0 5px",
        borderRadius: 3.5,
        background: accent ? "rgba(16,185,129,0.16)" : "#17171b",
        border: accent
          ? "0.5px solid rgba(52,211,153,0.55)"
          : "0.5px solid #2e2e36",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontSize: 5.2,
      }}
    >
      <span style={{ color: C.sub }}>{label}</span>
      <span
        style={{
          fontFamily: MONO,
          color: accent ? "#6ee7b7" : C.text,
          fontWeight: accent ? 600 : 450,
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function ComfyUI({
  t,
  seedPill = 0,
  locked = 0,
  hl = 0,
  btnPress = 1,
  trace = 0,
  traceHl = 0,
}: {
  t: number;
  seedPill?: number;
  locked?: number;
  hl?: number;
  btnPress?: number;
  trace?: number;
  traceHl?: number;
}) {
  // Coordinates of the 6 nodes inside the 554x532 canvas
  const ckpt = { x: 18, y: 126, w: 124 };
  const clipN = { x: 168, y: 58, w: 140 };
  const latN = { x: 168, y: 186, w: 140 };
  const samp = { x: 334, y: 74, w: 134 };
  const vae = { x: 168, y: 314, w: 136 };
  const save = { x: 334, y: 292, w: 146 };

  // Wire endpoints (socket centers)
  const wires: {
    d: string;
    color: string;
    upstream: boolean;
  }[] = [
    // Load Checkpoint MODEL -> KSampler model
    {
      d: wirePath(ckpt.x + ckpt.w, ckpt.y + 27, samp.x, samp.y + 27),
      color: SOCKET.model,
      upstream: true,
    },
    // Load Checkpoint CLIP -> CLIP Text Encode clip
    {
      d: wirePath(ckpt.x + ckpt.w, ckpt.y + 38, clipN.x, clipN.y + 27),
      color: SOCKET.clip,
      upstream: true,
    },
    // CLIP Text Encode CONDITIONING -> KSampler positive
    {
      d: wirePath(clipN.x + clipN.w, clipN.y + 27, samp.x, samp.y + 38),
      color: SOCKET.cond,
      upstream: true,
    },
    // Empty Latent LATENT -> KSampler latent_image
    {
      d: wirePath(latN.x + latN.w, latN.y + 27, samp.x, samp.y + 49),
      color: SOCKET.latent,
      upstream: true,
    },
    // Load Checkpoint VAE -> VAE Decode vae (downstream of KSampler trace)
    {
      d: wirePath(ckpt.x + ckpt.w, ckpt.y + 49, vae.x, vae.y + 38),
      color: SOCKET.vae,
      upstream: false,
    },
    // KSampler LATENT -> VAE Decode samples (routed cleanly below KSampler)
    {
      d: `M${samp.x + samp.w} ${samp.y + 27} C${samp.x + samp.w + 34} ${samp.y + 27} ${vae.x - 42} ${vae.y + 27} ${vae.x} ${vae.y + 27}`,
      color: SOCKET.latent,
      upstream: false,
    },
    // VAE Decode IMAGE -> Save Image images
    {
      d: wirePath(vae.x + vae.w, vae.y + 27, save.x, save.y + 27),
      color: SOCKET.image,
      upstream: false,
    },
  ];

  // Animated dash flow offset along traced upstream wires
  const flowOffset = -((t * 1.4) % 16);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.bg,
        color: C.text,
        overflow: "hidden",
      }}
    >
      {/* Top workflow tab bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: TOP,
          background: C.chrome,
          borderBottom: "0.5px solid #26262e",
          display: "flex",
          alignItems: "center",
          padding: "0 7px",
          gap: 7,
          fontSize: 6.2,
        }}
      >
        <span
          style={{
            fontWeight: 800,
            fontSize: 8.5,
            letterSpacing: "-0.04em",
            color: "#ffffff",
            marginRight: 3,
          }}
        >
          C
        </span>
        <div
          style={{
            height: 18,
            padding: "0 7px",
            background: "#232329",
            borderRight: "0.5px solid #2e2e36",
            display: "flex",
            alignItems: "center",
            gap: 5,
            color: C.text,
            fontWeight: 550,
          }}
        >
          <span>galaxy-bottle.json</span>
          <span
            style={{
              width: 3.8,
              height: 3.8,
              borderRadius: 99,
              background: "#93c5fd",
            }}
          />
          <IconX size={6.5} stroke={1.7} color={C.sub} />
        </div>
        <IconPlus size={7.5} stroke={1.7} color={C.sub} />
      </div>

      {/* Left narrow rail */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: TOP,
          bottom: 0,
          width: RAIL,
          background: C.chrome,
          borderRight: "0.5px solid #26262e",
          padding: "8px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          color: C.sub,
        }}
      >
        <IconPhoto size={8.5} stroke={1.6} color={C.text} />
        <IconStack2 size={8.5} stroke={1.6} />
        <IconLayoutGrid size={8.5} stroke={1.6} />
        <IconGitFork size={8.5} stroke={1.6} />
        <span style={{ flex: 1 }} />
        <IconHelpCircle size={8} stroke={1.6} />
        <IconTerminal2 size={8} stroke={1.6} />
        <IconKeyboard size={8} stroke={1.6} />
        <IconSettings size={8} stroke={1.6} />
      </div>

      {/* Infinite dot-grid node graph canvas */}
      <div
        style={{
          position: "absolute",
          left: RAIL,
          top: TOP,
          right: 0,
          bottom: 0,
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.085) 0.7px, transparent 0.7px)",
          backgroundSize: "14px 14px",
          overflow: "hidden",
        }}
      >
        {/* Top-left floating Graph pill */}
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 9,
            height: 20,
            padding: "0 8px",
            borderRadius: 5.5,
            background: "#202026",
            border: "0.5px solid #32323c",
            display: "flex",
            alignItems: "center",
            gap: 4.5,
            fontSize: 6.4,
            fontWeight: 550,
            zIndex: 8,
          }}
        >
          <IconGitFork size={8} stroke={1.7} color={C.sub} />
          Graph
          <IconChevronDown size={6.5} stroke={1.7} color={C.sub} />
        </div>

        {/* Agent-added Seed Lock pill beside Run bar */}
        {seedPill > 0 && (
          <div
            style={{
              position: "absolute",
              right: 126,
              top: 9,
              height: 20,
              padding: "0 7px",
              borderRadius: 5.5,
              background: locked > 0.3 ? "rgba(16,185,129,0.2)" : "#23232a",
              border:
                locked > 0.3
                  ? "0.6px solid rgba(52,211,153,0.65)"
                  : "0.5px solid #363642",
              color: locked > 0.3 ? "#a7f3d0" : C.text,
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 6.1,
              fontFamily: MONO,
              opacity: seedPill,
              transform: `scale(${(0.9 + 0.1 * seedPill) * btnPress})`,
              zIndex: 8,
              ...ring(hl),
            }}
          >
            {locked > 0.3 ? (
              <IconLock size={7.2} stroke={1.9} color="#34d399" />
            ) : (
              <IconLockOpen size={7.2} stroke={1.7} color={C.sub} />
            )}
            <span>428910</span>
            <span style={{ color: locked > 0.3 ? "#6ee7b7" : C.sub }}>
              · {locked > 0.3 ? "fixed" : "20 steps"}
            </span>
          </div>
        )}

        {/* Top-right floating Run toolbar */}
        <div
          style={{
            position: "absolute",
            right: 10,
            top: 9,
            height: 20,
            padding: "0 4px",
            borderRadius: 5.5,
            background: "#202026",
            border: "0.5px solid #32323c",
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 6.2,
            zIndex: 8,
          }}
        >
          <span
            style={{
              padding: "2px 5px",
              borderRadius: 3.5,
              background: "#17171c",
              fontFamily: MONO,
              fontSize: 5.8,
              color: C.sub,
            }}
          >
            1
          </span>
          <span
            style={{
              height: 15,
              padding: "0 8px",
              borderRadius: 4,
              background: C.run,
              color: "#ffffff",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 3.5,
            }}
          >
            <IconPlayerPlayFilled size={6.5} />
            Run
          </span>
          <span
            style={{
              padding: "2px 5px",
              borderRadius: 3.5,
              background: "#17171c",
              color: C.sub,
              fontSize: 5.7,
            }}
          >
            0 active
          </span>
        </div>

        {/* SVG bezier wires (noodles) */}
        <svg
          width="554"
          height="532"
          viewBox="0 0 554 532"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {wires.map((w, i) => {
            const dim = trace > 0 && !w.upstream ? trace : 0;
            const lit = trace > 0 && w.upstream ? trace : 0;
            return (
              <g key={i} opacity={1 - 0.72 * dim}>
                {lit > 0.1 && (
                  <path
                    d={w.d}
                    fill="none"
                    stroke={w.color}
                    strokeWidth={3.2}
                    opacity={0.22 * lit}
                  />
                )}
                <path
                  d={w.d}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={lit > 0.1 ? 1.55 : 1.15}
                  opacity={0.85}
                />
                {lit > 0.2 && (
                  <path
                    d={w.d}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={1.1}
                    strokeDasharray="4 12"
                    strokeDashoffset={flowOffset}
                    opacity={0.75 * lit}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Trace inputs floating badge above KSampler */}
        {trace > 0 && (
          <div
            style={{
              position: "absolute",
              left: samp.x,
              top: samp.y - 21,
              height: 15,
              padding: "0 6px",
              borderRadius: 4.5,
              background: "rgba(14,116,144,0.28)",
              border: "0.6px solid rgba(56,189,248,0.65)",
              color: "#bae6fd",
              fontSize: 5.6,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 3.5,
              opacity: trace,
              transform: `translateY(${(1 - trace) * 4}px)`,
              zIndex: 10,
              ...ring(traceHl),
            }}
          >
            <IconGitFork size={6.8} stroke={1.8} />
            Trace inputs · 3 upstream
          </div>
        )}

        {/* 1. Load Checkpoint */}
        <NodeShell
          x={ckpt.x}
          y={ckpt.y}
          w={ckpt.w}
          title="Load Checkpoint"
          highlighted={trace}
        >
          <SocketRow right="MODEL" rightColor={SOCKET.model} />
          <SocketRow right="CLIP" rightColor={SOCKET.clip} />
          <SocketRow right="VAE" rightColor={SOCKET.vae} />
          <ParamRow label="ckpt" value="v1-5-pruned.safetensors" />
        </NodeShell>

        {/* 2. CLIP Text Encode */}
        <NodeShell
          x={clipN.x}
          y={clipN.y}
          w={clipN.w}
          title="CLIP Text Encode (Prompt)"
          highlighted={trace}
        >
          <SocketRow
            left="clip"
            leftColor={SOCKET.clip}
            right="CONDITIONING"
            rightColor={SOCKET.cond}
          />
          <div
            style={{
              marginTop: 4,
              padding: "5px 6px",
              borderRadius: 4,
              background: "#16161a",
              border: "0.5px solid #2e2e36",
              fontFamily: MONO,
              fontSize: 5.2,
              lineHeight: 1.5,
              color: "#d4d4dc",
            }}
          >
            glass bottle filled with purple galaxy nebula, bright garden
            backdrop, macro studio light
          </div>
        </NodeShell>

        {/* 3. Empty Latent Image */}
        <NodeShell
          x={latN.x}
          y={latN.y}
          w={latN.w}
          title="Empty Latent Image"
          highlighted={trace}
        >
          <SocketRow right="LATENT" rightColor={SOCKET.latent} />
          <ParamRow label="width" value="1024" />
          <ParamRow label="height" value="1024" />
          <ParamRow label="batch_size" value="1" />
        </NodeShell>

        {/* 4. KSampler */}
        <NodeShell
          x={samp.x}
          y={samp.y}
          w={samp.w}
          title="KSampler"
          highlighted={trace}
        >
          <SocketRow
            left="model"
            leftColor={SOCKET.model}
            right="LATENT"
            rightColor={SOCKET.latent}
          />
          <SocketRow left="positive" leftColor={SOCKET.cond} />
          <SocketRow left="latent_image" leftColor={SOCKET.latent} />
          <ParamRow label="seed" value="428910" accent={locked > 0.3} />
          <ParamRow
            label="control"
            value={locked > 0.3 ? "fixed" : "randomize"}
            accent={locked > 0.3}
          />
          <ParamRow label="steps" value="20" />
          <ParamRow label="cfg" value="7.5" />
          <ParamRow label="sampler" value="euler" />
          <ParamRow label="scheduler" value="normal" />
        </NodeShell>

        {/* 5. VAE Decode */}
        <NodeShell
          x={vae.x}
          y={vae.y}
          w={vae.w}
          title="VAE Decode"
          dimmed={trace}
        >
          <SocketRow
            left="samples"
            leftColor={SOCKET.latent}
            right="IMAGE"
            rightColor={SOCKET.image}
          />
          <SocketRow left="vae" leftColor={SOCKET.vae} />
        </NodeShell>

        {/* 6. Save Image with actual Store galaxy bottle artwork */}
        <NodeShell
          x={save.x}
          y={save.y}
          w={save.w}
          title="Save Image"
          dimmed={trace}
        >
          <SocketRow left="images" leftColor={SOCKET.image} />
          <ParamRow label="prefix" value="SD1.5_00001_" />
          <div style={{ marginTop: 5 }}>
            <GalaxyBottleRender w={132} h={134} />
          </div>
        </NodeShell>

        {/* Bottom-right canvas controls */}
        <div
          style={{
            position: "absolute",
            right: 10,
            bottom: 10,
            height: 20,
            padding: "0 6px",
            borderRadius: 5.5,
            background: "#202026",
            border: "0.5px solid #32323c",
            display: "flex",
            alignItems: "center",
            gap: 7,
            fontSize: 6,
            color: C.sub,
          }}
        >
          <IconPointerFilled size={7} color={C.text} />
          <IconFocusCentered size={7.5} stroke={1.6} />
          <span style={{ color: C.text, fontFamily: MONO }}>100%</span>
          <IconMap size={7.5} stroke={1.6} />
        </div>
      </div>
    </div>
  );
}

// Seed Lock pill center in window units:
// Canvas right edge = 424 + 576 = 1000. Pill right = 126, width ~96 -> center u = 1000 - 126 - 48 = 826.
// Top = 30 + 18 + 9 + 10 = 67.
const SEED_PILL: [number, number] = [826, 67];

const SPEC: ClipSpec = {
  slug: "change-comfyui",
  version: "v1",
  app: { id: "comfyui", name: "ComfyUI" },
  prompt:
    "Add a seed lock button beside Run so I can keep a good render while tweaking prompts",
  reply:
    "Added a seed lock pill next to Run. Click it to switch KSampler from randomize to fixed seed 428910.",
  recent: [
    { id: "comfyui", name: "ComfyUI", time: "now" },
    { id: "photocraft", name: "PhotoCraft", time: "2h" },
    { id: "zen", name: "Zen Browser", time: "4h" },
    { id: "t3", name: "T3 Code", time: "1d" },
    { id: "figcraft", name: "FigCraft", time: "2d" },
  ],
  work: [590, 232, 1.33],
  workFor: 1.0,
  extra: 1.7,
  pointer: (T) => {
    const click = T.reply + 0.85;
    return {
      path: [
        [T.reply + 0.15, 760, 260],
        [click - 0.05, SEED_PILL[0], SEED_PILL[1]],
      ],
      show: [T.reply + 0.2, click + 1.1],
      clicks: [click],
    };
  },
  App: ({ t, T, r }) => {
    const click = T.reply + 0.85;
    const seedPill = r(T.change, 280, EASE_OUT);
    const hl = r(T.change + 0.08, 200) * (1 - r(T.change + 1.7, 260));
    const locked = r(click + 0.06, 360, EASE_IN_OUT);
    const btnPress = 1 - 0.06 * Math.max(0, r(click - 0.1, 90) - r(click, 150));
    return (
      <ComfyUI
        t={t}
        seedPill={seedPill}
        locked={locked}
        hl={hl}
        btnPress={btnPress}
      />
    );
  },
};

export const CHANGE_COMFYUI_V1 = clip(SPEC);
export const CHANGE_COMFYUI_PADDED = clip({ ...SPEC, version: "v2" }, true);

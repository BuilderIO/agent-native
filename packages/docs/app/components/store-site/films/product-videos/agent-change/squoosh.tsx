import {
  IconArrowDown,
  IconArrowsLeftRight,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCircle,
  IconCrop,
  IconDownload,
  IconMinus,
  IconPlus,
  IconRotateClockwise,
  IconSettings,
  IconSquareDashed,
  IconX,
} from "@tabler/icons-react";
import { type CSSProperties } from "react";

import { GENTLE } from "../../kit/Scene";
import { Pointer } from "../hero-desktop/ui";
import { clip, type ClipSpec } from "./frame";
import { hlFor, recent } from "./mods/shared";

export const squooshApp = { id: "squoosh", name: "Squoosh" };
const blue = "#5fb8e9";
const pink = "#ed0064";
const gray = "#333";
const dark = "#1d1d1d";
const row: CSSProperties = { display: "flex", alignItems: "center", gap: 5 };
const between: CSSProperties = { ...row, justifyContent: "space-between" };
const center: CSSProperties = { display: "grid", placeItems: "center" };
const floating: CSSProperties = {
  background: "rgba(0,0,0,.78)",
  boxShadow: "0 2px 7px #0003",
  borderRadius: 4,
};
const input: CSSProperties = {
  ...between,
  background: gray,
  borderRadius: 2,
  padding: "0 6px",
  height: 24,
};
const bar: CSSProperties = {
  ...between,
  padding: "0 8px",
  height: 24,
  fontSize: 11.5,
  fontWeight: 650,
  background: blue,
  color: "#061722",
};
const circle: CSSProperties = {
  ...center,
  width: 38,
  height: 38,
  borderRadius: "50%",
};
const outline = (highlight: number) =>
  `1.2px solid rgba(255,154,90,${highlight})`;

// Use only the lake photograph inside the Store's two-image comparison.
// Its usable bounds in the 2484 × 1035 source are (84, 266)–(1204, 834).
const photo = { w: 1120, h: 568 };
const cropY = 194;
const leftEdge = 26;
const factor = 524 / photo.w;
const boxH = 242;
const boxRight = 480;
function Lake({
  editing,
  drag,
  applied,
}: {
  editing: number;
  drag: number;
  applied: number;
}) {
  const side = boxH / factor;
  const ratio =
    ((1 - editing - applied) * 550) / photo.h +
    editing * factor +
    (applied * 340) / side;
  const x =
    photo.w / 2 +
    applied * ((boxRight - boxH / 2 - leftEdge) / factor - photo.w / 2);
  const y =
    275 + (cropY + (photo.h * factor) / 2 - 275) * editing + 80 * applied;
  const trim = (photo.h - side) / 2;
  const right = (leftEdge + 524 - boxRight) / factor;
  const left = photo.w - side - right;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        background: "#111",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 288 - 48 * applied - x * ratio,
          top: y - (photo.h / 2) * ratio,
          clipPath: `inset(${trim * applied}px ${right * applied}px ${trim * applied}px ${left * applied}px)`,
          width: photo.w,
          height: photo.h,
          overflow: "hidden",
          transformOrigin: "0 0",
          transform: `scale(${ratio})`,
        }}
      >
        <img
          loading="lazy"
          decoding="async"
          src="/store-preview/mods/squoosh-batch-compression-wide.webp"
          alt=""
          style={{
            position: "absolute",
            left: -84,
            top: -266,
            width: 2484,
            height: 1035,
            maxWidth: "none",
          }}
        />
      </div>
      {editing > 0 && (
        <CropMask drag={drag} opacity={Math.max(0, editing - 5 * applied)} />
      )}
    </div>
  );
}

function CropMask({ drag, opacity }: { drag: number; opacity: number }) {
  const left = 56 + (boxRight - boxH - 56) * drag;
  const width = boxRight - left;
  return (
    <div
      style={{
        position: "absolute",
        top: cropY + (photo.h * factor - boxH) / 2,
        left,
        width,
        height: boxH,
        opacity,
        border: "1px solid #fffe",
        boxShadow: "0 0 0 700px #0009",
      }}
    >
      {["33.333%", "66.667%"].map((pos) => (
        <div key={pos}>
          <div
            style={{
              position: "absolute",
              left: pos,
              insetBlock: 0,
              width: 1,
              background: "#fff6",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: pos,
              insetInline: 0,
              height: 1,
              background: "#fff6",
            }}
          />
        </div>
      ))}
      {["0", "50%", "100%"].flatMap((x) =>
        ["0", "50%", "100%"].map((y) =>
          x === "50%" && y === "50%" ? null : (
            <div
              key={x + y}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: 13,
                height: 13,
                transform: `translate(${x === "0" ? "-15%" : x === "50%" ? "-50%" : "-85%"},${y === "0" ? "-15%" : y === "50%" ? "-50%" : "-85%"})`,
                borderColor: "white",
                borderStyle: "solid",
                borderWidth: `${y === "0" ? 3 : 0}px ${x === "100%" ? 3 : 0}px ${y === "100%" ? 3 : 0}px ${x === "0" ? 3 : 0}px`,
              }}
            />
          ),
        ),
      )}
    </div>
  );
}

function SizeBadge({ size, original }: { size: number; original?: boolean }) {
  const savings = Math.round(100 * (1 - size / 491));
  const color = original ? "white" : blue;
  return (
    <div
      style={{
        ...row,
        flexDirection: original ? "row-reverse" : "row",
        margin: "4px 5px",
        gap: 6,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <div
        style={{
          ...floating,
          ...row,
          flex: 1,
          height: 25,
          overflow: "hidden",
          flexDirection: original ? "row-reverse" : "row",
          gap: 0,
        }}
      >
        <div
          style={{
            ...row,
            justifyContent: "center",
            width: 68,
            height: "100%",
            background: original ? "transparent" : color,
            fontWeight: 650,
            gap: 1,
            fontSize: 16,
            clipPath: "polygon(0 0,88% 0,100% 50%,88% 100%,0 100%)",
            paddingRight: 5,
          }}
        >
          {!original && <IconArrowDown size={13} stroke={3} />}
          {savings}
          <span style={{ fontSize: 10 }}>%</span>
        </div>
        <div style={{ flex: 1, textAlign: "center" }}>{size} kB</div>
      </div>
      <div style={{ ...circle, background: original ? "#000c" : "#009de5" }}>
        <IconDownload size={20} stroke={2.6} />
      </div>
    </div>
  );
}

function Zoom({ value }: { value: number }) {
  return (
    <div
      style={{
        ...row,
        position: "absolute",
        left: 288,
        bottom: 8,
        transform: "translateX(-50%)",
        gap: 4,
      }}
    >
      <div style={{ ...row, ...floating, height: 23, gap: 0 }}>
        <IconMinus size={23} style={{ padding: 5 }} />
        <div
          style={{
            ...center,
            width: 41,
            height: 23,
            borderInline: "1px solid #fff3",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value} %
        </div>
        <IconPlus size={23} style={{ padding: 5 }} />
      </div>
      <div
        style={{ ...row, ...floating, height: 23, gap: 8, padding: "0 6px" }}
      >
        <IconRotateClockwise size={13} />
        <IconCircle size={12} />
        <IconSquareDashed size={12} />
      </div>
    </div>
  );
}

function Compression({
  limit,
  fit,
  highlight,
  press,
  cropped,
  cropButton,
}: {
  limit: number;
  fit: number;
  highlight: number;
  press: number;
  cropped: boolean;
  cropButton: number;
}) {
  const quality = Math.round(86 - 19 * fit);
  const size = cropped ? 156 : Math.round(354 - 156 * fit);
  return (
    <>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 173 }}>
        <div style={{ background: "#000", borderTopRightRadius: 4 }}>
          <div style={{ ...bar, background: "black", color: "white" }}>
            Compress
          </div>
          <div style={{ padding: 7 }}>
            <div style={input}>
              Original Image (lake.jpg)
              <IconChevronDown size={12} />
            </div>
          </div>
        </div>
        <SizeBadge size={491} original />
      </div>
      <div style={{ position: "absolute", right: 0, bottom: 0, width: 185 }}>
        <div
          style={{
            background: dark,
            borderTopLeftRadius: 4,
            overflow: "hidden",
            boxShadow: "0 2px 7px #0004",
          }}
        >
          <div style={bar}>
            Edit
            <div style={{ ...row, gap: 8 }}>
              {cropButton > 0 && (
                <div
                  style={{
                    ...row,
                    opacity: cropButton,
                    borderRadius: 3,
                    padding: "2px 3px",
                    background: "#ffffff55",
                    fontSize: 9,
                    outline: outline(highlight),
                  }}
                >
                  <IconCrop size={11} />
                  Crop
                </div>
              )}
              <IconArrowsLeftRight size={12} />
              <IconSettings size={12} />
              <IconSettings size={12} opacity={0.45} />
            </div>
          </div>
          {["Resize", "Reduce palette"].map((text) => (
            <div
              key={text}
              style={{
                ...between,
                height: 29,
                background: gray,
                borderBottom: "1px solid #151515",
                padding: "0 9px",
              }}
            >
              {text}
              <div
                style={{
                  width: 24,
                  height: 12,
                  borderRadius: 9,
                  padding: 2,
                  background: "#060606",
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    background: "#aaa",
                    borderRadius: 99,
                  }}
                />
              </div>
            </div>
          ))}
          <div style={bar}>Compress</div>
          <div style={{ padding: 7 }}>
            <div style={input}>
              MozJPEG <IconChevronDown size={12} />
            </div>
            {limit > 0 && (
              <div style={{ height: 36 * limit, opacity: limit }}>
                <div
                  style={{
                    ...between,
                    height: 26,
                    marginTop: 7,
                    outline: outline(highlight),
                    outlineOffset: 0,
                    borderRadius: 3,
                    padding: "0 2px",
                    fontSize: 10,
                  }}
                >
                  Limit size
                  <span
                    style={{
                      ...input,
                      background: "black",
                      width: 48,
                      height: 20,
                    }}
                  >
                    200{fit === 1 && <IconCheck color={blue} size={10} />}
                  </span>
                  kB
                  <span
                    style={{
                      ...center,
                      background: blue,
                      color: "black",
                      fontWeight: 600,
                      borderRadius: 3,
                      width: 31,
                      height: 20,
                      transform: `scale(${1 - 0.08 * press})`,
                    }}
                  >
                    Fit
                  </span>
                </div>
              </div>
            )}
            <div style={{ ...between, height: 24, marginTop: 4 }}>
              Quality{" "}
              <span
                style={{
                  borderBottom: "1px solid #fff8",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {quality}
              </span>
            </div>
            <div
              style={{
                position: "relative",
                height: 1.5,
                margin: "1px 2px 6px",
                background: "#aaa",
              }}
            >
              <div
                style={{
                  height: "100%",
                  background: blue,
                  width: quality + "%",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: quality + "%",
                  width: 8,
                  height: 8,
                  transform: "translate(-50%,-50%)",
                  background: blue,
                  borderRadius: "50%",
                }}
              />
            </div>
          </div>
          <div
            style={{
              ...row,
              height: 28,
              borderTop: "1px solid #444",
              paddingLeft: 7,
            }}
          >
            <IconChevronRight size={11} />
            Advanced settings
          </div>
        </div>
        <SizeBadge size={size} />
      </div>
    </>
  );
}

type SquooshProps = {
  limit?: number;
  fit?: number;
  highlight: number;
  press: number;
  cropButton?: number;
  editing?: number;
  drag?: number;
  applied?: number;
  pointer?: { x: number; y: number; o: number };
};
export function Squoosh({
  limit = 0,
  fit = 0,
  highlight,
  press,
  cropButton = 0,
  editing = 0,
  drag = 0,
  applied = 0,
  pointer,
}: SquooshProps) {
  const visible = Math.max(0, 1 - 1.6 * editing);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#111",
        fontSize: 9.5,
        lineHeight: 1.2,
        color: "white",
        fontFamily: "Arial,sans-serif",
      }}
    >
      <Lake editing={editing} drag={drag} applied={applied} />
      <div style={{ position: "absolute", inset: 0, opacity: visible }}>
        <div
          style={{
            ...circle,
            position: "absolute",
            top: 8,
            left: 8,
            background: pink,
            width: 30,
            height: 30,
          }}
        >
          <IconX size={19} />
        </div>
        <div
          style={{
            position: "absolute",
            height: "100%",
            width: 4,
            left: 286 - 48 * applied,
            background: "#0009",
            ...center,
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 34,
              height: 34,
              background: "black",
              borderRadius: "50%",
              ...center,
            }}
          >
            <svg width="18" height="16" viewBox="0 0 18 16">
              <path d="M0 8 7 1V15Z" fill={pink} />
              <path d="M18 8 11 1V15Z" fill={blue} />
            </svg>
          </div>
        </div>
        <Zoom value={applied ? 70 : 100} />
        <Compression
          limit={limit}
          fit={fit}
          highlight={highlight}
          press={press}
          cropped={!!applied}
          cropButton={cropButton}
        />
      </div>
      {editing > 0 && (
        <div
          style={{
            ...between,
            background: "#212121",
            position: "absolute",
            bottom: 0,
            width: "100%",
            height: 40,
            padding: "0 9px",
            opacity: Math.max(0, 1.6 * editing - 0.6),
            fontSize: 11,
          }}
        >
          <div style={row}>
            <IconMinus size={14} />
            <span style={{ padding: "0 8px" }}>50 %</span>
            <IconPlus size={14} />
          </div>
          <span style={{ fontVariantNumeric: "tabular-nums" }}>
            {Math.round(848 - 364 * drag)} × 484 px
          </span>
          <div style={{ ...row, gap: 12 }}>
            Cancel{" "}
            <div
              style={{
                ...center,
                width: 48,
                height: 25,
                borderRadius: 3,
                fontWeight: 600,
                background: blue,
                color: "black",
                transform: `scale(${1 - 0.08 * press})`,
              }}
            >
              Apply
            </div>
          </div>
        </div>
      )}
      {pointer && <Pointer {...pointer} press={1 - 0.16 * press} />}
    </div>
  );
}

const work: ClipSpec["work"] = [590, 220, 1.17];
const spec: ClipSpec = {
  slug: "change-squoosh",
  version: "v1",
  app: squooshApp,
  recent: recent(squooshApp.id, squooshApp.name),
  prompt: "Add a Fit button that finds the best JPEG quality under 200 kB",
  reply:
    "Set a file size and click Fit. It adjusts the quality until the JPEG fits.",
  work,
  extra: 2.4,
  keysAfter: (T) => [
    [T.reply + 0.4, ...work],
    [T.reply + 1.24, 800, 436, 1.96, GENTLE],
    [T.reply + 2.9, 800, 436, 1.96],
    [T.reply + 3.8, 500, 290, 1, GENTLE],
  ],
  pointer: (T) => ({
    path: [
      [T.reply + 0.6, 762, 367],
      [T.reply + 1.38, 975, 440],
    ],
    show: [T.reply + 0.6, T.reply + 2.1],
    clicks: [T.reply + 1.5],
  }),
  App: ({ T, r }) => (
    <Squoosh
      limit={r(T.change)}
      highlight={hlFor(r, T.change)}
      press={r(T.reply + 1.4, 90) - r(T.reply + 1.5, 160)}
      fit={r(T.reply + 1.57, 700, GENTLE)}
    />
  ),
};
export const CHANGE_SQUOOSH_V1 = clip(spec);
export const CHANGE_SQUOOSH_PADDED = clip({ ...spec, version: "v2" }, true);

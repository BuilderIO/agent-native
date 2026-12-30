import {
  IconBookmark,
  IconInfoCircle,
  IconLayoutSidebar,
  IconList,
  IconListDetails,
  IconMenu2,
  IconNotes,
  IconTextSize,
  IconPinnedFilled,
  IconSearch,
} from "@tabler/icons-react";

import { EASE_IN_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Readest, rebuilt from store-preview/apps/readest.webp: TOC sidebar with the Meditations cover row
// and page numbers, bottom tabs, serif reading page. Here open at The Second Book (George Long's
// public-domain translation), with the reader header showing the time. Dark theme. Prompt: bigger
// text in every book. A text-size control appears in the header and the page reflows at 120%.

const TOC: [string, number][] = [
  ["Title", 1],
  ["About", 1],
  ["INTRODUCTION", 2],
  ["THE FIRST BOOK", 23],
  ["THE SECOND BOOK", 38],
  ["THE THIRD BOOK", 47],
  ["THE FOURTH BOOK", 61],
  ["THE FIFTH BOOK", 83],
  ["THE SIXTH BOOK", 105],
  ["THE SEVENTH BOOK", 128],
  ["THE EIGHTH BOOK", 152],
  ["THE NINTH BOOK", 177],
  ["THE TENTH BOOK", 198],
  ["THE ELEVENTH BOOK", 223],
  ["THE TWELFTH BOOK", 241],
  ["NOTES", 256],
  ["GLOSSARY", 262],
];

const TEXT = [
  "Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.",
  "But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me, not only of the same blood or seed, but that it participates in the same intelligence and the same portion of the divinity, I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.",
  "For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another then is contrary to nature; and it is acting against one another to be vexed and to turn away.",
];

const mix = (a: string, b: string, p: number) =>
  p <= 0
    ? a
    : p >= 1
      ? b
      : `color-mix(in srgb, ${b} ${(p * 100).toFixed(1)}%, ${a})`;

export function Readest({
  d = 1,
  btn,
  hl,
  ruler = 0,
  rulerY = 0,
  rhl = 0,
  size = 0,
}: {
  d?: number;
  btn: number;
  hl: number;
  ruler?: number;
  rulerY?: number;
  rhl?: number;
  size?: number;
}) {
  const fs = 9.6 + 1.8 * size; // body text 100% -> 120%
  const C = {
    side: mix("#f6f6f5", "#232323", d),
    sideLine: mix("#e7e7e5", "#333", d),
    sel: mix("#e9e9e7", "#343434", d),
    text: mix("#1f1f1f", "#d9d6cf", d),
    sub: mix("#7a7a7a", "#8f8c86", d),
    page: mix("#ffffff", "#1b1b1b", d),
    ink: mix("#1c1c1c", "#cfcac0", d),
  };
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.page,
        color: C.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 132,
          background: C.side,
          borderRight: `0.5px solid ${C.sideLine}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            top: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            color: C.text,
          }}
        >
          <IconLayoutSidebar size={8.5} stroke={1.7} />
          <span style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <IconSearch size={8.5} stroke={1.7} />
            <IconMenu2 size={8.5} stroke={1.7} />
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 9,
                background: C.sel,
                display: "grid",
                placeItems: "center",
              }}
            >
              <IconPinnedFilled size={6.5} />
            </span>
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 7,
            right: 8,
            top: 28,
            height: 30,
            display: "flex",
            alignItems: "center",
            gap: 6,
            borderBottom: `0.5px solid ${C.sideLine}`,
          }}
        >
          <div
            style={{
              width: 20,
              height: 27,
              flex: "none",
              backgroundColor: "#fff",
              backgroundImage: `url(${"/films/agent-change/readest.webp"})`,
              backgroundSize: "72px 46.5px",
              backgroundPosition: "-31px -6.5px",
              borderRadius: 1.5,
              boxShadow: "0 0 0 0.5px rgba(0,0,0,.15)",
              filter: d > 0 ? `brightness(${1 - 0.25 * d})` : undefined,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 7.4, fontWeight: 600 }}>Meditations</div>
            <div style={{ fontSize: 6, color: C.sub, marginTop: 1 }}>
              Marcus Aurelius
            </div>
          </div>
          <IconInfoCircle size={8} stroke={1.6} />
        </div>
        {TOC.map(([t, p], i) => (
          <div
            key={t}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 62 + i * 19.6,
              height: 17,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 7px 0 14px",
              fontSize: 6.6,
              background: t === "THE SECOND BOOK" ? C.sel : undefined,
            }}
          >
            {t}
            <span style={{ fontSize: 5.8, color: C.sub }}>{p}</span>
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: 3,
            right: 3,
            bottom: 4,
            height: 20,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-around",
            borderTop: `0.5px solid ${C.sideLine}`,
            paddingTop: 3,
          }}
        >
          <span
            style={{
              width: 34,
              height: 15,
              borderRadius: 4,
              background: C.sel,
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconListDetails size={8} stroke={1.7} />
          </span>
          <IconNotes size={8} stroke={1.7} />
          <IconBookmark size={8} stroke={1.7} />
        </div>
      </div>
      <div
        style={{ position: "absolute", left: 132, right: 0, top: 0, bottom: 0 }}
      >
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 12,
            top: 9,
            height: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 6.2,
            color: C.sub,
          }}
        >
          <span>9:14 PM</span>
          <span
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              textAlign: "center",
              pointerEvents: "none",
            }}
          >
            Meditations
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            {btn > 0 && (
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  padding: "2px 5px",
                  borderRadius: 4,
                  border: `0.5px solid ${C.sideLine}`,
                  color: C.text,
                  opacity: btn,
                  transform: `translateY(${(1 - btn) * 3}px) scale(${0.94 + 0.06 * btn})`,
                  ...ring(hl),
                }}
              >
                <IconTextSize size={7} stroke={1.7} />{" "}
                <span style={{ opacity: 0.55 }}>A−</span>{" "}
                {Math.round(100 + 20 * size)}% <span>A+</span>
              </span>
            )}
            <IconList size={8} stroke={1.6} />
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 58,
            right: 50,
            top: 46,
            bottom: 26,
            overflow: "hidden",
            fontFamily: 'Georgia, "Times New Roman", serif',
            color: C.ink,
          }}
        >
          <div
            style={{
              fontSize: 13,
              letterSpacing: "0.08em",
              textAlign: "center",
              fontVariant: "small-caps",
            }}
          >
            The Second Book
          </div>
          <div
            style={{
              width: 22,
              height: 0.6,
              background: C.sub,
              margin: "9px auto 14px",
              opacity: 0.6,
            }}
          />
          {TEXT.map((p, i) => (
            <p
              key={i}
              style={{
                margin: "0 0 9px",
                fontSize: fs,
                lineHeight: 1.62,
                textAlign: "justify",
                textIndent: i ? 12 : 0,
                hyphens: "auto",
              }}
            >
              {i === 0 ? (
                <>
                  <span
                    style={{
                      float: "left",
                      fontSize: fs * 2.8,
                      lineHeight: 0.9,
                      padding: "3px 4px 0 0",
                    }}
                  >
                    B
                  </span>
                  {p.slice(1)}
                </>
              ) : (
                p
              )}
            </p>
          ))}
        </div>
        {ruler > 0 && (
          <>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 30,
                height: rulerY - 30,
                background: `rgba(0,0,0,${0.5 * ruler})`,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: rulerY + 16,
                bottom: 22,
                background: `rgba(0,0,0,${0.5 * ruler})`,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 50,
                right: 42,
                top: rulerY,
                height: 16,
                borderRadius: 2,
                background: `rgba(255,214,102,${0.1 * ruler})`,
                borderTop: `0.6px solid rgba(214,160,40,${0.6 * ruler})`,
                borderBottom: `0.6px solid rgba(214,160,40,${0.6 * ruler})`,
                ...(rhl ? ring(rhl) : {}),
              }}
            />
          </>
        )}
        <div
          style={{
            position: "absolute",
            right: 14,
            bottom: 10,
            fontSize: 6,
            color: C.sub,
          }}
        >
          38 / 270
        </div>
      </div>
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-readest",
  version: "v3",
  app: { id: "readest", name: "Readest" },
  prompt: "Make the text bigger in every book",
  reply:
    "Body text is now 120% in every book, and there's a size control in the reader header if you want to adjust it.",
  recent: [
    { id: "readest", name: "Readest", time: "now" },
    { id: "calendar", name: "Agent-Native Calendar", time: "4h" },
    { id: "mail", name: "Agent-Native Mail", time: "5h" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "1d" },
    { id: "t3", name: "T3 Code", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.4,
  App: ({ T, r }) => {
    const btn = r(T.change, 260);
    const size = r(T.change + 0.35, 650, EASE_IN_OUT);
    const hl = r(T.change + 0.05, 200) * (1 - r(T.change + 1.9, 260));
    return <Readest btn={btn} hl={hl} size={size} />;
  },
};

export const CHANGE_READEST_V2 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_READEST_PADDED = clip({ ...SPEC, version: "v4" }, true);

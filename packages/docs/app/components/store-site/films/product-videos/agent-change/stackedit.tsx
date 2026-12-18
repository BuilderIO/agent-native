import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBold,
  IconCode,
  IconCurrentLocation,
  IconEye,
  IconEyeOff,
  IconFolderFilled,
  IconH1,
  IconItalic,
  IconLayoutColumns,
  IconLink,
  IconList,
  IconListCheck,
  IconListNumbers,
  IconLayoutNavbar,
  IconPhoto,
  IconQuote,
  IconRefresh,
  IconStrikethrough,
  IconTable,
  IconUpload,
  IconArrowsVertical,
  IconLayoutBottombar,
} from "@tabler/icons-react";
import { Fragment, createElement, type ReactNode } from "react";

import { EASE_IN_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// StackEdit, rebuilt from store-preview/apps/stackedit.webp: dark toolbar, markdown editor on the
// left with dimmed syntax marks, rendered preview on the right, blue status bar. Prompt: hide the
// preview so I can focus. A Focus toggle appears in the toolbar, the preview slides away and the
// draft settles into a centered reading column.

const SANS = 'Lato, "Helvetica Neue", Helvetica, Arial, sans-serif';
const MONO = '"SF Mono", Menlo, monospace';
const dim = "#6a6a6a";

const Mark = ({ children }: { children: ReactNode }) => (
  <span style={{ color: dim, fontWeight: 400 }}>{children}</span>
);

const Flag = ({ p, children }: { p: number; children: ReactNode }) => (
  <span
    style={{
      textDecoration: p > 0 ? "underline wavy" : undefined,
      textDecorationColor: `rgba(167,139,250,${p})`,
      textUnderlineOffset: 2,
      textDecorationThickness: 0.7,
      background: `rgba(167,139,250,${0.16 * p})`,
      borderRadius: 1,
    }}
  >
    {children}
  </span>
);

function Editor({ plain }: { plain?: ((i: number) => number) | undefined }) {
  const h2 = (t: string) => (
    <div style={{ fontSize: 10.5, fontWeight: 700, margin: "15px 0 9px" }}>
      <Mark>## </Mark>
      {t}
    </div>
  );
  const tr = (cells: string[]) => (
    <div
      style={{
        fontFamily: MONO,
        fontSize: 6,
        lineHeight: "12px",
        whiteSpace: "pre",
      }}
    >
      <Mark>| </Mark>
      {cells.map((c, i) => (
        <Fragment key={i}>
          {c}
          <Mark> | </Mark>
        </Fragment>
      ))}
    </div>
  );
  const todo = (x: boolean, t: string) => (
    <div style={{ fontSize: 7.4, lineHeight: "12px" }}>
      <Mark>- [</Mark>
      {x ? <b>x</b> : " "}
      <Mark>] </Mark>
      {t}
    </div>
  );
  return (
    <div style={{ fontFamily: SANS, color: "#dcdcdc" }}>
      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
        <Mark># </Mark>A weekend on the coast
      </div>
      <div style={{ fontSize: 7.4, lineHeight: 1.75 }}>
        The best light comes just before <Mark>**</Mark>
        <b>sunrise</b>
        <Mark>**</Mark>. Walk the ridge at first light and follow the tide line
        home. Pack the night before so you can leave in the dark.
        {plain && (
          <>
            {" "}
            <Flag p={plain(0)}>Utilize</Flag> the tide tables{" "}
            <Flag p={plain(1)}>in order to</Flag>{" "}
            <Flag p={plain(2)}>ascertain</Flag> when the beach path is open.
          </>
        )}
      </div>
      {h2("Route notes")}
      {tr(["Stop      ", "Time ", "Distance"])}
      <div
        style={{
          fontFamily: MONO,
          fontSize: 6,
          lineHeight: "12px",
          color: dim,
        }}
      >
        |:----------|:-----:|--------:|
      </div>
      {tr(["Lookout   ", "06:10", "  1.2 km"])}
      {tr(["Lighthouse", "07:25", "  4.8 km"])}
      {tr(["Glass Beach", "09:00", " 7.4 km"])}
      {h2("Camera bag")}
      {todo(true, "Wide-angle lens")}
      {todo(true, "Spare battery")}
      {todo(false, "Pocket tripod")}
      <div style={{ fontSize: 7.4, color: "#888", marginTop: 11 }}>
        <Mark>&gt; </Mark>Leave room in the frame for the horizon.
      </div>
    </div>
  );
}

function Preview({ plain }: { plain?: boolean }) {
  const h2 = (t: string) => (
    <div
      style={{
        fontSize: 10.5,
        fontWeight: 700,
        margin: "16px 0 10px",
        paddingBottom: 5,
        borderBottom: "0.5px solid #383838",
      }}
    >
      {t}
    </div>
  );
  const cell = (t: string, b = false, right = false) => (
    <td
      style={{
        padding: "4px 6px",
        fontWeight: b ? 700 : 400,
        textAlign: right ? "right" : "left",
        borderRight: "0.5px solid #383838",
      }}
    >
      {t}
    </td>
  );
  const box = (x: boolean, t: string) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        fontSize: 7.4,
        lineHeight: "12px",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: 1.2,
          background: x ? "#2f7bd1" : "#1d1d1d",
          border: "0.7px solid #2f7bd1",
          display: "grid",
          placeItems: "center",
          color: "#fff",
          fontSize: 5,
          lineHeight: 1,
        }}
      >
        {x ? "✓" : ""}
      </span>
      {t}
    </div>
  );
  return (
    <div style={{ fontFamily: SANS, color: "#dcdcdc" }}>
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          paddingBottom: 6,
          borderBottom: "0.5px solid #383838",
          marginBottom: 12,
        }}
      >
        A weekend on the coast
      </div>
      <div style={{ fontSize: 7.4, lineHeight: 1.75 }}>
        The best light comes just before <b>sunrise</b>. Walk the ridge at first
        light and follow the tide line home. Pack the night before so you can
        leave in the dark.
        {plain &&
          " Utilize the tide tables in order to ascertain when the beach path is open."}
      </div>
      {h2("Route notes")}
      <table style={{ borderCollapse: "collapse", fontSize: 7 }}>
        <tbody>
          <tr style={{ borderBottom: "0.5px solid #383838" }}>
            {cell("Stop", true)}
            {cell("Time", true)}
            {cell("Distance", true, true)}
          </tr>
          {(
            [
              ["Lookout", "06:10", "1.2 km"],
              ["Lighthouse", "07:25", "4.8 km"],
              ["Glass Beach", "09:00", "7.4 km"],
            ] as const
          ).map((r) => (
            <tr key={r[0]} style={{ borderBottom: "0.5px solid #383838" }}>
              {cell(r[0])}
              {cell(r[1])}
              {cell(r[2], false, true)}
            </tr>
          ))}
        </tbody>
      </table>
      {h2("Camera bag")}
      {box(true, "Wide-angle lens")}
      {box(true, "Spare battery")}
      {box(false, "Pocket tripod")}
      <div
        style={{
          fontSize: 7.4,
          color: "#959595",
          marginTop: 11,
          borderLeft: "2px solid #3a3a3a",
          paddingLeft: 8,
        }}
      >
        Leave room in the frame for the horizon.
      </div>
    </div>
  );
}

const W = 576;
const TOOL_H = 18;
const STATUS_H = 11;
const HALF = 278;

export function StackEdit({
  f,
  btn,
  hl,
  plain,
  tip = 0,
}: {
  f: number;
  btn: number;
  hl: number;
  plain?: ((i: number) => number) | undefined;
  tip?: number;
}) {
  // f: 0 = split, 1 = focus. Editor column: left 0..HALF → centered 340 wide.
  const edL = 10 + (118 - 10) * f;
  const edW = 258 + (340 - 258) * f;
  const prevX = HALF + (W - HALF + 4) * f;
  const tool = [
    IconArrowBackUp,
    IconArrowForwardUp,
    0,
    IconBold,
    IconItalic,
    IconH1,
    IconStrikethrough,
    0,
    IconList,
    IconListNumbers,
    IconListCheck,
    0,
    IconQuote,
    IconCode,
    IconTable,
    IconLink,
    IconPhoto,
  ];
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#232323",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: TOOL_H,
          background: "#2c2c2c",
          display: "flex",
          alignItems: "center",
          padding: "0 6px",
          gap: 6.5,
          color: "#c9c9c9",
        }}
      >
        <IconFolderFilled size={9} color="#d8d8d8" style={{ marginRight: 6 }} />
        {tool.map((I, i) =>
          I ? (
            createElement(I as typeof IconBold, {
              key: i,
              size: 7.5,
              stroke: 1.9,
            })
          ) : (
            <span key={i} style={{ width: 3 }} />
          ),
        )}
        <span style={{ flex: 1 }} />
        {btn > 0 && (
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 3,
              fontSize: 6.2,
              fontFamily: SANS,
              padding: "2px 5px",
              borderRadius: 3,
              background: `rgba(255,255,255,${0.1 * btn})`,
              color: "#eee",
              opacity: btn,
              transform: `translateY(${(1 - btn) * 3}px) scale(${0.94 + 0.06 * btn})`,
              ...ring(hl),
            }}
          >
            <IconEyeOff size={7} stroke={1.8} /> Focus
          </span>
        )}
        <span
          style={{
            fontFamily: SANS,
            fontSize: 8,
            color: "#bbb",
            margin: "0 8px 0 6px",
          }}
        >
          Field notes
        </span>
        <IconRefresh size={7.5} stroke={1.7} color="#777" />
        <IconUpload size={7.5} stroke={1.7} color="#777" />
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 2.5,
            background: "#f7f7f7",
            border: "1px solid #e9a23b",
            fontSize: 6,
            fontWeight: 700,
            color: "#444",
            display: "grid",
            placeItems: "center",
            fontFamily: MONO,
          }}
        >
          #
        </span>
      </div>

      <div
        style={{ position: "absolute", left: edL, width: edW, top: TOOL_H + 8 }}
      >
        <Editor plain={plain} />
        {tip > 0 && (
          <div
            style={{
              position: "absolute",
              left: 4,
              top: 106,
              width: 182,
              padding: "5px 7px",
              borderRadius: 5,
              background: "#2c2a35",
              border: "0.5px solid #463d63",
              boxShadow: "0 6px 18px rgba(0,0,0,.45)",
              fontFamily: SANS,
              fontSize: 6.4,
              color: "#dedede",
              opacity: tip,
              transform: `translateY(${(1 - tip) * 4}px) scale(${0.96 + 0.04 * tip})`,
              transformOrigin: "20px 0",
            }}
          >
            <div
              style={{
                fontSize: 5.6,
                color: "#b794f6",
                fontWeight: 700,
                marginBottom: 3,
              }}
            >
              PLAIN LANGUAGE · 3 suggestions
            </div>
            <div>
              <s style={{ color: "#8a8a8a" }}>Utilize</s> → <b>Use</b> ·{" "}
              <s style={{ color: "#8a8a8a" }}>in order to</s> → <b>to</b> ·{" "}
              <s style={{ color: "#8a8a8a" }}>ascertain</s> → <b>check</b>
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          left: prevX,
          width: W - HALF,
          top: TOOL_H,
          bottom: STATUS_H,
          background: "#1b1b1b",
          opacity: 1 - 0.6 * f,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 3.5,
            background: "#333",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 4,
            top: 4,
            width: 13,
            display: "grid",
            gap: 5,
            justifyItems: "center",
            color: "#9a9a9a",
          }}
        >
          <IconLayoutNavbar size={7.5} stroke={1.5} />
          <IconLayoutColumns size={7.5} stroke={1.5} />
          <IconEye size={7.5} stroke={1.5} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 4,
            bottom: 5,
            width: 13,
            display: "grid",
            gap: 5,
            justifyItems: "center",
            color: "#9a9a9a",
          }}
        >
          <IconCurrentLocation size={7.5} stroke={1.5} />
          <IconArrowsVertical size={7.5} stroke={1.5} />
          <IconLayoutBottombar size={7.5} stroke={1.5} />
        </div>
        <div style={{ position: "absolute", left: 26, right: 12, top: 8 }}>
          <Preview plain={!!plain} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: STATUS_H,
          background: "#2f7bd1",
          color: "#e8f0fb",
          fontFamily: SANS,
          fontSize: 5.6,
          display: "flex",
          alignItems: "center",
          padding: "0 5px",
          gap: 5,
        }}
      >
        <span>Markdown</span>
        <span>
          <b>420</b> bytes
        </span>
        <span>
          <b>86</b> words
        </span>
        <span>
          <b>19</b> lines
        </span>
        <span>
          <b>Ln 19, Col 42</b>
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "flex", gap: 5, opacity: 1 - f }}>
          <span>HTML</span>
          <span>
            <b>265</b> characters
          </span>
          <span>
            <b>58</b> words
          </span>
          <span>
            <b>20</b> paragraphs
          </span>
        </span>
      </div>
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-stackedit",
  version: "v3",
  app: { id: "stackedit", name: "StackEdit" },
  prompt: "Hide the preview so I can focus on writing",
  reply:
    "Added a Focus switch to the toolbar. It hides the preview and centers your draft. Turn it off to see the preview again.",
  recent: [
    { id: "stackedit", name: "StackEdit", time: "now" },
    { id: "readest", name: "Readest", time: "3h" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "5h" },
    { id: "mail", name: "Agent-Native Mail", time: "1d" },
    { id: "calendar", name: "Agent-Native Calendar", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.5,
  App: ({ T, r }) => {
    const btn = r(T.change, 260);
    const f = r(T.change + 0.4, 700, EASE_IN_OUT);
    const hl = r(T.change + 0.05, 200) * (1 - r(T.change + 1.9, 260));
    return <StackEdit f={f} btn={btn} hl={hl} />;
  },
};

export const CHANGE_STACKEDIT_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_STACKEDIT_PADDED = clip({ ...SPEC, version: "v4" }, true);

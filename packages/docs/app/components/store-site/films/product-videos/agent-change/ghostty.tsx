import {
  IconActivity,
  IconChevronDown,
  IconCursorText,
  IconLayoutColumns,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

import { at } from "../../kit/data";
import { GENTLE } from "../../kit/Scene";
import { FONT } from "../../kit/theme";
import { clip, ring, type ClipSpec } from "./frame";
import { recent } from "./mods/shared";

// Ghostty's Tokyo Night terminal and the atlas shell from the Store's Fix errors capture.
const G = {
  bg: "#1a1b26",
  tab: "#24283b",
  edge: "#383e56",
  text: "#c0caf5",
  dim: "#828bb8",
  blue: "#7aa2f7",
  cyan: "#7dcfff",
  green: "#9ece6a",
  purple: "#bb9af7",
  amber: "#e0af68",
  red: "#f7768e",
  mint: "#73daca",
  selection: "#414e78",
};
const lineHeight = 17.5;
const top = 42;
const monitorY = top + 17.5 * lineHeight;

function Prompt({ cmd, children }: { cmd?: string; children?: ReactNode }) {
  return (
    <div>
      <span style={{ color: G.cyan, fontWeight: 650 }}>atlas </span>
      <span style={{ color: G.purple, fontWeight: 600 }}>git:(main) </span>
      <span style={{ color: G.green, fontWeight: 700 }}>❯ </span>
      {cmd && <span style={{ color: G.mint }}>{cmd} </span>}
      {children}
    </div>
  );
}

const commits = [
  ["*   ", "3fa21ac", "Merge dashboard updates"],
  ["|\\  ", "", ""],
  ["| * ", "03c29d1", "Add map layers to the station view"],
  ["| * ", "b56f923", "Cache coastline tiles"],
  ["|/  ", "", ""],
  ["*   ", "cf7d48e", "Refactor shared chart scales"],
] as const;

function History() {
  return (
    <>
      <Prompt cmd="git">
        log <span style={{ color: G.blue }}>--graph --oneline -4</span>
      </Prompt>
      {commits.map(([graph, hash, message], i) => (
        <div key={i}>
          <span style={{ color: G.red }}>{graph.slice(0, 1)}</span>
          <span style={{ color: G.green }}>{graph.slice(1)}</span>
          <span style={{ color: G.amber }}>{hash} </span>
          {i === 0 && (
            <span style={{ color: G.cyan }}>
              (HEAD → <span style={{ color: G.green }}>main</span>,{" "}
              <span style={{ color: G.red }}>origin/main</span>){" "}
            </span>
          )}
          {message}
        </div>
      ))}
      <div style={{ height: lineHeight }} />
      <Prompt cmd="pnpm">install</Prompt>
      <div>Lockfile is up to date, resolution step is skipped</div>
      <div>Already up to date</div>
      <div style={{ color: G.dim }}>
        Done in <span style={{ color: G.green }}>418ms</span> using pnpm
        v10.28.0
      </div>
      <div style={{ height: lineHeight }} />
    </>
  );
}

function Cursor({ t }: { t: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        verticalAlign: "-0.15em",
        background: G.text,
        width: "1ch",
        height: "1.1em",
        opacity: Math.floor(t / 16) % 2 ? 0 : 1,
      }}
    />
  );
}

type ErrorState = { selection: number; review: number; confirm: number };
function CompilerError({
  t,
  fix,
  highlight,
}: {
  t: number;
  fix: ErrorState;
  highlight: number;
}) {
  const error = "Type 'string' is not assignable to type 'number'.";
  return (
    <>
      <Prompt cmd="tsc">--noEmit</Prompt>
      <div>
        <span style={{ color: G.cyan }}>src/api.ts</span>:
        <span style={{ color: G.amber }}>3:7</span> -{" "}
        <span style={{ color: G.red }}>error</span> TS2322:
      </div>
      <div>
        <span
          style={{
            position: "relative",
            background:
              "linear-gradient(to right," +
              G.selection +
              " " +
              fix.selection * 100 +
              "%, transparent 0)",
          }}
        >
          {error}
          {fix.selection > 0 && fix.review < 1 && (
            <IconCursorText
              size={14}
              color={G.text}
              style={{
                position: "absolute",
                top: 1,
                left: fix.selection * 100 + "%",
                transform: "translateX(-50%)",
                opacity: 1 - fix.review,
                filter: "drop-shadow(0 0 1px " + G.bg + ")",
              }}
            />
          )}
        </span>
      </div>
      <div style={{ marginTop: lineHeight }}>
        <span style={{ background: G.text, color: G.bg }}>3</span>{" "}
        <span style={{ color: G.purple }}>const</span> port:{" "}
        <span style={{ color: G.cyan }}>number</span> = config.
        <span style={{ color: G.mint }}>port</span>;
      </div>
      <div style={{ color: G.red, paddingLeft: "8ch" }}>~~~~</div>
      <div style={{ marginTop: lineHeight }}>
        Found 1 error in <span style={{ color: G.blue }}>src/api.ts</span>:3
      </div>
      <Prompt>{!fix.review && <Cursor t={t} />}</Prompt>
      {fix.review > 0 && (
        <div
          style={{
            margin: "9px 6px",
            padding: "3px 9px",
            opacity: fix.review,
            transform: "translateY(" + (1 - fix.review) * 6 + "px)",
          }}
        >
          <div>
            <span
              style={{
                color: G.amber,
                fontWeight: 650,
                borderRadius: 3,
                padding: "2px 3px",
                ...ring(highlight),
              }}
            >
              Fix errors
            </span>{" "}
            ~/Projects/atlas · Exit 2
          </div>
          <div
            style={{
              margin: "9px 3px",
              paddingLeft: 9,
              borderLeft: "1px solid " + G.amber,
            }}
          >
            {error}
          </div>
          <div style={{ opacity: fix.confirm }}>
            <div>Nothing will be sent or run automatically.</div>
            <div>
              <span style={{ fontWeight: 650 }}>
                Open in Agent-Native to review?
              </span>{" "}
              [y/N] <Cursor t={t} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Samples are a circular history. Scroll between readings even at fractional scene frames.
const cpu = [
  19, 15, 17, 14, 18, 21, 26, 22, 23, 27, 43, 58, 63, 57, 54, 61, 42, 31, 26,
  29, 23, 18, 22, 19, 17, 21, 22, 36, 67, 81, 75, 66, 73, 51, 41, 38, 43, 40,
  37, 48, 53, 59, 46, 35, 30, 34, 26, 29, 32, 28, 20, 18, 23, 25, 29, 34, 40,
  44, 35, 28,
];
const ram = [
  42, 42, 41, 43, 43, 43, 45, 45, 45, 45, 46, 48, 51, 54, 53, 54, 55, 56, 56,
  55, 55, 55, 56, 53, 53, 53, 53, 53, 52, 52, 54, 56, 57, 58, 60, 62, 63, 62,
  62, 63, 63, 65, 65, 66, 66, 65, 65, 64, 64, 64, 65, 65, 64, 64, 64, 64, 63,
  63, 63, 63,
];

function Meter({
  name,
  color,
  samples,
  time,
}: {
  name: string;
  color: string;
  samples: number[];
  time: number;
}) {
  const tick = Math.floor(time);
  const value = at(samples, (tick + 39) % samples.length);
  const points = Array.from({ length: 42 }, (_, i) => {
    const x = (i - (time - tick)) * 6.6;
    const y = 46 - at(samples, (tick + i) % samples.length) * 0.44;
    return x + "," + y;
  }).join(" ");
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontWeight: 600,
          color,
        }}
      >
        {name}
        <span style={{ color: G.text }}>
          {name === "CPU"
            ? value + "%"
            : (value * 0.32).toFixed(1) + " / 32 GB"}
        </span>
      </div>
      <svg
        viewBox="0 0 257 46"
        width="100%"
        height="46"
        style={{ display: "block", marginTop: 2 }}
      >
        <path
          d="M0 10H257M0 27H257M0 45H257"
          stroke={G.edge}
          strokeDasharray="2 2"
        />
        <polygon
          points={"-8,46 " + points + " 275,46"}
          fill={color}
          fillOpacity={0.12}
        />
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function Monitor({ open, time }: { open: number; time: number }) {
  const load = at(cpu, (Math.floor(time) + 39) % cpu.length);
  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: 178,
        background: G.bg,
        borderTop: "1px solid " + G.edge,
        padding: "10px 16px",
        transform: "translateY(" + (1 - open) * 100 + "%)",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <Meter name="CPU" color={G.mint} samples={cpu} time={time} />
        <Meter name="Memory" color={G.purple} samples={ram} time={time} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 88px 85px 80px",
          marginTop: 9,
          background: G.tab,
          color: G.dim,
        }}
      >
        <span> PROCESS</span>
        <span>PID</span>
        <span>%CPU ↓</span>
        <span>MEM</span>
      </div>
      {(
        [
          ["node · vite", "42391", 0.62, "612 MB"],
          ["esbuild", "42407", 0.27, "124 MB"],
          ["ghostty", "3192", 0.06, "86 MB"],
        ] as const
      ).map(([name, pid, share, memory]) => (
        <div
          key={pid}
          style={{ display: "grid", gridTemplateColumns: "1fr 88px 85px 80px" }}
        >
          <span style={{ color: G.cyan }}> {name}</span>
          <span>{pid}</span>
          <span style={{ color: G.green }}>{(load * share).toFixed(1)}</span>
          <span>{memory}</span>
        </div>
      ))}
    </div>
  );
}

const requests = [
  ["/", "200", "31"],
  ["/src/main.ts", "200", "12"],
  ["/src/map.ts", "200", "8"],
  ["/assets/atlas.css", "304", "3"],
  ["/api/stations", "200", "47"],
  ["/api/tiles/12/656/1582", "200", "24"],
  ["/api/tiles/12/656/1583", "200", "19"],
] as const;
function Server({ t }: { t: number }) {
  return (
    <>
      <Prompt cmd="pnpm">dev</Prompt>
      <div style={{ color: G.dim }}>&gt; atlas@1.0.0 dev ~/Projects/atlas</div>
      <div style={{ color: G.dim }}>&gt; vite</div>
      <div style={{ marginTop: lineHeight }}>
        {" "}
        <span style={{ color: G.green, fontWeight: 700 }}>
          VITE v7.3.1
        </span>{" "}
        <span style={{ color: G.dim }}>ready in</span> 184 ms
      </div>
      <div>
        {" "}
        <span style={{ color: G.green }}>➜</span>{" "}
        <span style={{ fontWeight: 600 }}>Local:</span>{" "}
        <span style={{ color: G.cyan, textDecoration: "underline" }}>
          http://localhost:5173/
        </span>
      </div>
      <div style={{ color: G.dim, marginTop: lineHeight }}>
        {" "}
        <span style={{ color: G.green }}>➜</span> press{" "}
        <span style={{ color: G.text }}>h + enter</span> to show help
      </div>
      {requests.slice(0, Math.ceil(t / 9)).map(([route, status, ms], i) => (
        <div key={route}>
          <span style={{ color: G.dim }}>14:26:{41 + i} </span>
          <span style={{ color: G.cyan }}>GET </span>
          {route.padEnd(29)}
          <span style={{ color: status === "200" ? G.green : G.amber }}>
            {status}{" "}
          </span>
          <span style={{ color: G.dim }}>{ms}ms</span>
        </div>
      ))}
      <Cursor t={t} />
    </>
  );
}

export function Ghostty({
  t,
  fix,
  button = 0,
  open = 0,
  highlight,
  press = 0,
  time = 0,
}: {
  t: number;
  fix?: ErrorState;
  button?: number;
  open?: number;
  highlight: number;
  press?: number;
  time?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: G.bg,
        color: G.text,
        fontSize: 12.25,
        fontFamily: FONT.mono,
        lineHeight: lineHeight + "px",
        whiteSpace: "pre",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          height: 26,
          background: G.tab,
          fontFamily: FONT.product,
          fontSize: 10,
        }}
      >
        {["atlas — zsh", "api — node", "docs — zsh"].map((name, i) => (
          <div
            key={name}
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              padding: "0 9px",
              height: "100%",
              color: i ? G.dim : G.text,
              background: i ? G.tab : G.bg,
              borderRight: "1px solid " + G.edge,
            }}
          >
            <IconX size={9} opacity={i ? 0 : 0.65} />
            <span style={{ flex: 1, textAlign: "center" }}>{name}</span>⌘{i + 1}
          </div>
        ))}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 9px",
          }}
        >
          <IconPlus size={12} />
          <IconChevronDown size={9} />
          <IconLayoutColumns size={11} />
        </div>
      </div>
      <div
        style={{ position: "absolute", inset: "26px 0 0", overflow: "hidden" }}
      >
        <div
          style={{
            padding: top - 26 + "px 15px",
            transform: "translateY(" + -open * 10 * lineHeight + "px)",
          }}
        >
          <History />
          {fix ? (
            <CompilerError fix={fix} t={t} highlight={highlight} />
          ) : (
            <Server t={t} />
          )}
        </div>
      </div>
      {button > 0 && (
        <div
          style={{
            position: "absolute",
            top: monitorY - 11,
            right: 15,
            borderRadius: 5,
            width: 85,
            height: 22,
            display: "flex",
            gap: 5,
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT.product,
            fontSize: 11,
            fontWeight: 550,
            color: open ? G.mint : G.text,
            background: G.tab,
            border: "1px solid " + G.edge,
            opacity: button,
            transform: "scale(" + (1 - press * 0.06) + ")",
            ...ring(highlight),
          }}
        >
          <IconActivity size={14} color={G.mint} /> Monitor
        </div>
      )}
      {open > 0 && <Monitor open={open} time={time} />}
    </div>
  );
}

const work: ClipSpec["work"] = [585, 240, 1.31];
const SPEC: ClipSpec = {
  slug: "change-ghostty",
  version: "v1",
  app: { id: "ghostty", name: "Ghostty" },
  prompt: "Add a live CPU and memory monitor I can toggle in Ghostty",
  reply:
    "Click Monitor to see live CPU and memory graphs and the busiest processes below your shell.",
  recent: recent("ghostty", "Ghostty"),
  work,
  extra: 2.15,
  keysAfter: (T) => [
    [T.reply + 0.35, ...work],
    [T.reply + 1.1, 712, 423, 1.938, GENTLE],
  ],
  pointer: (T) => ({
    path: [
      [T.reply + 0.55, 717, 409],
      [T.reply + 1.32, 943, 30 + monitorY],
      [T.reply + 1.6, 943, 30 + monitorY],
      [T.reply + 2.08, 880, 379],
    ],
    show: [T.reply + 0.6, T.reply + 2.3],
    clicks: [T.reply + 1.45],
  }),
  App: ({ T, t, r }) => {
    const click = T.reply + 1.45;
    return (
      <Ghostty
        t={t}
        button={r(T.change, 240)}
        highlight={r(T.change + 0.1, 200) * (1 - r(click, 280))}
        press={r(click - 0.09, 90) - r(click, 150)}
        open={r(click, 410)}
        time={Math.max(0, t / 30 - click) * 5}
      />
    );
  },
};
export const CHANGE_GHOSTTY_V1 = clip(SPEC);
export const CHANGE_GHOSTTY_PADDED = clip({ ...SPEC, version: "v2" }, true);

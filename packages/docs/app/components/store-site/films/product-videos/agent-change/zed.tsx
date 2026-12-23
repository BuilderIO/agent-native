import {
  IconArrowLeft,
  IconArrowRight,
  IconBraces,
  IconBrandTypescript,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCircleCheck,
  IconCircleX,
  IconDots,
  IconFileText,
  IconFolder,
  IconFolderOpen,
  IconGitBranch,
  IconGitFork,
  IconLayoutColumns,
  IconLayoutSidebarRight,
  IconListTree,
  IconMaximize,
  IconPlayerPlayFilled,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTerminal2,
  IconAlertTriangle,
  IconX,
} from "@tabler/icons-react";
import type { CSSProperties } from "react";

import { GENTLE } from "../../kit/Scene";
import { FONT } from "../../kit/theme";
import { clip, ring, type ClipSpec } from "./frame";
import { recent } from "./mods/shared";

// Zed One Dark, with the project panel on the right as in the Store screenshots.
const Z = {
  title: "#3b414d",
  panel: "#30343e",
  editor: "#282c34",
  edge: "#424752",
  active: "#353b46",
  selected: "#464c58",
  text: "#d6dbe5",
  sub: "#abb2bf",
  dim: "#788293",
  line: "#626c7b",
  blue: "#61afef",
  gold: "#e5c07b",
  green: "#98c379",
  keyword: "#c678dd",
  type: "#56b6c2",
  property: "#e06c75",
  number: "#d19a66",
  removed: "#f59096",
  added: "#b4dc8a",
};
const row: CSSProperties = { display: "flex", alignItems: "center", gap: 6 };
const mono: CSSProperties = { fontFamily: FONT.mono, whiteSpace: "pre" };
const lineHeight = 17.5;
const testButtonY = 23 + 24 + 25 + 4 + 11.5 * lineHeight;
const code = `import { roundCents } from "./money";
import type { Cart, Fees } from "./types";

export function subtotal(cart: Cart): number {
  return cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
}

/** Shipping is free at or above the threshold. */

export function shippingCost(cart: Cart, policy: Fees) {
  const total = subtotal(cart);
  const discount = roundCents(total * cart.discount);
  const eligible = total - discount;
  return eligible >= policy.freeShipping
    ? 0
    : policy.standardRate;
}

export function checkout(cart: Cart, policy: Fees) {
  const shipping = shippingCost(cart, policy);
  const items = subtotal(cart);
  const savings = roundCents(items * cart.discount);
  return items - savings + shipping;
}`;

// Tokenize the fixed sample once, keeping columns stable through the camera move.
function tokenColor(token: string, before: string, after: string) {
  if (token.startsWith("/*")) return Z.dim;
  if (token.startsWith('"')) return Z.green;
  if (/^(import|from|type|function|export|return|const)$/.test(token))
    return Z.keyword;
  if (/^(Cart|Fees|number)$/.test(token) || /^[+*=<>-]/.test(token))
    return Z.type;
  if (/^\d+$/.test(token)) return Z.number;
  if (after.startsWith("(") || token === "roundCents") return Z.blue;
  return before.endsWith(".") ? Z.property : Z.sub;
}

const source = code.split("\n").map((line) =>
  line
    .split(/(\/\*.*\*\/|"[^"]*"|\b\w+\b|=>|>=|[+*=<>-])/g)
    .map((token, i, parts) => {
      const color = tokenColor(token, parts[i - 1] ?? "", parts[i + 1] ?? "");
      return (
        token && (
          <span
            key={i}
            style={{ color, fontStyle: color === Z.dim ? "italic" : undefined }}
          >
            {token}
          </span>
        )
      );
    }),
);

const files = [
  [0, "checkout-engine", IconFolderOpen],
  [1, ".github", IconFolder],
  [1, "node_modules", IconFolder],
  [1, "src", IconFolderOpen],
  [2, "api", IconFolder],
  [2, "cart.ts", IconBrandTypescript],
  [2, "index.ts", IconBrandTypescript],
  [2, "money.ts", IconBrandTypescript],
  [2, "pricing.ts", IconBrandTypescript],
  [2, "types.ts", IconBrandTypescript],
  [1, "tests", IconFolderOpen],
  [2, "cart.test.ts", IconBrandTypescript],
  [2, "pricing.test.ts", IconBrandTypescript],
  [1, ".gitignore", IconGitFork],
  [1, "package.json", IconBraces],
  [1, "pnpm-lock.yaml", IconFileText],
  [1, "README.md", IconFileText],
  [1, "tsconfig.json", IconBraces],
  [1, "vitest.config.ts", IconBrandTypescript],
] as const;

function Project() {
  return (
    <div
      style={{
        background: Z.panel,
        borderLeft: "1px solid " + Z.edge,
        paddingTop: 3,
      }}
    >
      {files.map(([level, name, Icon]) => {
        const selected = name === "pricing.ts";
        const folder = Icon === IconFolder || Icon === IconFolderOpen;
        return (
          <div
            key={name}
            style={{
              ...row,
              gap: 4,
              height: 19,
              paddingLeft: 4 + level * 10,
              background: selected ? Z.selected : undefined,
              color:
                selected || !level
                  ? Z.gold
                  : name === "node_modules"
                    ? Z.dim
                    : Z.text,
            }}
          >
            {folder ? (
              Icon === IconFolderOpen ? (
                <IconChevronDown size={8} />
              ) : (
                <IconChevronRight size={8} />
              )
            ) : (
              <span style={{ width: 8 }} />
            )}
            <Icon
              size={10.5}
              color={
                Icon === IconBrandTypescript
                  ? Z.blue
                  : Icon === IconBraces
                    ? Z.gold
                    : Z.sub
              }
            />
            {name}
          </div>
        );
      })}
    </div>
  );
}

const cases = [
  "charges below the threshold",
  "ships free at the threshold",
  "applies discounts before shipping",
];
function Results({ complete }: { complete: number }) {
  return (
    <>
      <div>
        <span style={{ color: Z.blue }}>❯ </span>pnpm vitest run
        tests/pricing.test.ts
      </div>
      <div style={{ color: Z.text, marginTop: 5 }}>
        <span style={{ color: Z.editor, background: Z.green }}> RUN </span>{" "}
        v4.0.8 <span style={{ color: Z.dim }}>~/checkout-engine</span>
      </div>
      <div style={{ marginTop: 5 }}>
        <span style={{ color: Z.green }}>{complete === 3 ? "✓" : "›"}</span>{" "}
        tests/pricing.test.ts{" "}
        <span style={{ color: Z.dim }}>
          ({complete === 3 ? "3 tests" : "running"})
        </span>
      </div>
      {cases.map((label, i) => (
        <div
          key={label}
          style={{ opacity: i < complete ? 1 : 0, paddingLeft: "2ch" }}
        >
          {" "}
          <span style={{ color: Z.green }}>✓</span> {label}{" "}
          <span style={{ color: Z.dim }}>{i + 1}ms</span>
        </div>
      ))}
      <div
        style={{
          opacity: complete === 3 ? 1 : 0,
          marginTop: 5,
          paddingLeft: "2ch",
        }}
      >
        {" "}
        Tests <span style={{ fontWeight: 650, color: Z.green }}>
          3 passed
        </span>{" "}
        (3) <span style={{ color: Z.dim }}>Duration 684ms</span>
      </div>
    </>
  );
}

function Compare({ diff }: { diff: number }) {
  return (
    <>
      <div>
        <span style={{ color: Z.text, fontWeight: 600 }}>Compare syntax</span> ·{" "}
        <span style={{ color: Z.type }}>src/pricing.ts</span> (HEAD → working
        tree)
      </div>
      <div style={{ color: Z.sub }}>
        1 expression changed · 55 formatting lines hidden
      </div>
      <div style={{ margin: "12px 0 4px", color: Z.type }}>
        src/pricing.ts:17:19
      </div>
      {[" >", ">="].map((op, i) => (
        <div
          key={op}
          style={{
            opacity: diff,
            background: i ? "#313f35" : "#452f39",
            color: i ? Z.added : Z.removed,
            lineHeight: "20px",
            paddingLeft: 5,
          }}
        >
          {i ? "17 +" : "14 −"} return eligible{" "}
          <span
            style={{ background: i ? "#486738" : "#873c47", fontWeight: 700 }}
          >
            {op}
          </span>{" "}
          policy.freeShipping
        </div>
      ))}
    </>
  );
}

export function Zed({
  run = 0,
  highlight,
  press = 0,
  dock,
  complete = 0,
  diff,
}: {
  run?: number;
  highlight: number;
  press?: number;
  dock: number;
  complete?: number;
  diff?: number;
}) {
  const compare = diff !== undefined;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: Z.editor,
        fontSize: 9.5,
        color: Z.text,
        whiteSpace: "nowrap",
      }}
    >
      <div
        style={{
          ...row,
          height: 23,
          background: Z.title,
          padding: "0 10px",
          fontWeight: 500,
        }}
      >
        checkout-engine <IconChevronDown size={9} />
        <IconGitBranch size={10} color={Z.sub} /> main{" "}
        <IconChevronDown size={9} />
        <span style={{ flex: 1 }} />
        <IconGitFork size={10} /> <span style={{ color: Z.green }}>+18</span>
        <span style={{ color: Z.removed }}>−9</span>
        <IconSettings size={11} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 129px",
          position: "absolute",
          inset: "23px 0 19px",
        }}
      >
        <div style={{ position: "relative", overflow: "hidden" }}>
          <div
            style={{
              ...row,
              height: 24,
              padding: "0 8px",
              background: Z.panel,
              color: Z.sub,
            }}
          >
            <IconArrowLeft size={10} />
            <IconArrowRight size={10} />
            {["pricing.ts", "money.ts", "pricing.test.ts"].map((file, i) => (
              <div
                key={file}
                style={{
                  ...row,
                  padding: "0 8px",
                  height: "100%",
                  color: i ? Z.sub : Z.gold,
                  background: i ? undefined : Z.editor,
                  borderRight: "1px solid " + Z.edge,
                }}
              >
                <IconBrandTypescript size={10} color={Z.blue} />
                {file}
                {!i && <IconX size={8} />}
              </div>
            ))}
            <span style={{ flex: 1 }} />
            <IconPlus size={11} />
            <IconLayoutColumns size={10} />
            <IconDots size={11} />
          </div>
          <div
            style={{
              ...row,
              height: 25,
              borderBottom: "1px solid " + Z.edge,
              padding: "0 9px",
              color: Z.sub,
            }}
          >
            <span style={mono}>src/pricing.ts</span>
            <IconChevronRight size={9} />
            <span style={mono}>
              <span style={{ color: Z.keyword }}>function </span>
              <span style={{ color: Z.blue }}>shippingCost</span>()
            </span>
            <span style={{ flex: 1 }} />
            <IconSearch size={10} />
            <IconListTree size={11} />
          </div>
          <div
            style={{
              ...mono,
              paddingTop: 4,
              fontSize: 11.4,
              lineHeight: lineHeight + "px",
              fontWeight: 450,
            }}
          >
            {source.map((line, i) => (
              <div
                key={i}
                style={{
                  position: "relative",
                  height: lineHeight,
                  background: i === 16 ? Z.active : undefined,
                }}
              >
                {(i === 10 || i === 15 || i === 16 || i === 17 || i === 23) && (
                  <span
                    style={{
                      position: "absolute",
                      left: 0,
                      width: 2,
                      height: "100%",
                      background: i === 23 ? Z.green : Z.gold,
                    }}
                  />
                )}
                <span
                  style={{
                    display: "inline-block",
                    width: 33,
                    textAlign: "right",
                    marginRight: 15,
                    color: i === 16 ? Z.text : Z.line,
                  }}
                >
                  {i + 1}
                </span>
                {line}
                {i === 16 && (
                  <span style={{ borderRight: "1px solid " + Z.blue }} />
                )}
              </div>
            ))}
          </div>
          <div
            style={{
              position: "absolute",
              top: 53,
              right: 2,
              width: 4,
              height: 441,
              background: "#ffffff08",
            }}
          >
            {[5, 20, 23, 51, 57, 84].map((n) => (
              <span
                key={n}
                style={{
                  position: "absolute",
                  top: n + "%",
                  height: 7,
                  width: 4,
                  background: n === 84 ? Z.green : Z.gold,
                }}
              />
            ))}
            <div
              style={{ height: 145, background: "#ffffff26", marginTop: 80 }}
            />
          </div>
          {run > 0 && (
            <div
              style={{
                ...row,
                position: "absolute",
                left: 60,
                top: testButtonY - 23 - 8,
                width: 79,
                height: 16,
                justifyContent: "center",
                fontSize: 10.5,
                fontWeight: 550,
                color: Z.green,
                borderRadius: 4,
                opacity: run,
                transform: "scale(" + (1 - press * 0.06) + ")",
                ...ring(highlight),
              }}
            >
              {complete === 3 ? (
                <IconCircleCheck size={12} />
              ) : (
                <IconPlayerPlayFilled size={10} />
              )}
              {complete === 3 ? "3 passed" : dock ? "Running…" : "Run tests"}
            </div>
          )}
          {dock > 0 && (
            <div
              style={{
                position: "absolute",
                bottom: 0,
                width: "100%",
                height: 157,
                background: Z.editor,
                borderTop: "1px solid " + Z.edge,
                transform: "translateY(" + (1 - dock) * 100 + "%)",
              }}
            >
              <div
                style={{
                  ...row,
                  height: 23,
                  paddingRight: 8,
                  background: Z.panel,
                }}
              >
                <div
                  style={{
                    ...row,
                    padding: "0 10px",
                    height: "100%",
                    background: Z.editor,
                    ...ring(compare ? highlight : 0),
                  }}
                >
                  {compare || complete === 3 ? (
                    <IconCheck size={11} color={Z.green} />
                  ) : (
                    <IconTerminal2 size={11} />
                  )}
                  {compare ? "Compare syntax" : "vitest · pricing.test.ts"}
                </div>
                <span style={{ flex: 1 }} />
                <IconPlus size={11} />
                <IconLayoutColumns size={11} />
                <IconMaximize size={10} />
                <IconX size={10} />
              </div>
              <div
                style={{
                  ...mono,
                  padding: "7px 11px",
                  fontSize: 11.2,
                  lineHeight: "15px",
                  color: Z.sub,
                }}
              >
                {compare ? (
                  <Compare diff={diff} />
                ) : (
                  <Results complete={complete} />
                )}
              </div>
            </div>
          )}
        </div>
        <Project />
      </div>
      <div
        style={{
          ...row,
          position: "absolute",
          bottom: 0,
          width: "100%",
          height: 19,
          background: Z.title,
          padding: "0 8px",
          fontSize: 8.5,
        }}
      >
        <IconSearch size={10} />
        <IconCircleX size={10} /> 0 <IconAlertTriangle size={10} /> 0{" "}
        <IconCheck size={11} color={Z.green} />
        <span style={{ flex: 1 }} />
        17:41 <span style={{ color: Z.sub }}>Spaces: 2</span> TypeScript{" "}
        <IconTerminal2 size={11} color={dock ? Z.blue : Z.text} />
        <IconGitBranch size={11} />
        <IconLayoutSidebarRight size={11} color={Z.blue} />
      </div>
    </div>
  );
}

const work: ClipSpec["work"] = [585, 240, 1.31];
const SPEC: ClipSpec = {
  slug: "change-zed",
  version: "v1",
  app: { id: "zed", name: "Zed" },
  prompt: "Add a Run tests button inside the editor for the current function",
  reply:
    "Click Run tests above shippingCost to run the shipping tests and see the results below.",
  recent: recent("zed", "Zed"),
  work,
  extra: 1.95,
  keysAfter: (T) => [
    [T.reply + 0.35, ...work],
    [T.reply + 1.12, 713, 420, 1.938, GENTLE],
  ],
  pointer: (T) => ({
    path: [
      [T.reply + 0.6, 753, 406],
      [T.reply + 1.37, 525, 30 + testButtonY],
      [T.reply + 1.68, 525, 30 + testButtonY],
      [T.reply + 2.21, 753, 360],
    ],
    show: [T.reply + 0.65, T.reply + 2.33],
    clicks: [T.reply + 1.5],
  }),
  App: ({ T, r, t }) => {
    const click = T.reply + 1.5;
    return (
      <Zed
        run={r(T.change, 280)}
        highlight={r(T.change + 0.1, 200) * (1 - r(click, 260))}
        press={r(click - 0.09, 90) - r(click, 160)}
        dock={r(click, 360)}
        complete={
          cases.filter(
            (_, i) => t >= Math.round(30 * (click + 0.55 + i * 0.22)),
          ).length
        }
      />
    );
  },
};
export const CHANGE_ZED_V1 = clip(SPEC);
export const CHANGE_ZED_PADDED = clip({ ...SPEC, version: "v2" }, true);

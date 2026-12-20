import {
  IconArrowUp,
  IconChartBar,
  IconCircleDot,
  IconDeviceLaptop,
  IconEdit,
  IconFileText,
  IconFolder,
  IconGitBranch,
  IconGitPullRequest,
  IconInbox,
  IconInfinity,
  IconLayoutBottombar,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconListDetails,
  IconLock,
  IconMicrophone,
  IconPaperclip,
  IconPinFilled,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";

import { EASE_IN_OUT, EASE_OUT } from "../../kit/Scene";
import { Spinner } from "../hero-desktop/ui";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// T3 Code, rebuilt from store-preview/apps/t3.webp + t3-2.webp: black UI, thread list with project
// badges, an open thread. Seven threads; two agents are still running further down the list.
// Prompt: pin active chats above the rest. An "Active" section appears at the top, the two running
// threads glide up into it and the rest settle under "Recent". (The hero's T3 scene was the board.)

const T = {
  bg: "#000",
  line: "#1c1c1c",
  text: "#ededed",
  sub: "#9b9b9b",
  faint: "#6b6b6b",
  box: "#0d0d0d",
  boxLine: "#262626",
};
const SIDE = 150;
const IH = 43;
const TOP = 60;
const HEAD = 15;
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

type Thread = {
  tag: string;
  project: string;
  title: string;
  time: string;
  active?: boolean;
};
const THREADS: Thread[] = [
  {
    tag: "BA",
    project: "billing-api",
    title: "Migrate invoices with paired req…",
    time: "now",
  },
  {
    tag: "MS",
    project: "marketing-site",
    title: "Draft pricing page copy",
    time: "now",
  },
  {
    tag: "DS",
    project: "docs-site",
    title: "Fix broken links in API reference",
    time: "12m",
  },
  {
    tag: "MA",
    project: "mobile-app",
    title: "Add offline mode to trail map",
    time: "",
    active: true,
  },
  {
    tag: "BA",
    project: "billing-api",
    title: "Retry failed webhooks with backoff",
    time: "1h",
  },
  {
    tag: "DT",
    project: "design-tokens",
    title: "Rename spacing tokens to t-shirt…",
    time: "",
    active: true,
  },
  {
    tag: "MS",
    project: "marketing-site",
    title: "Compress hero images",
    time: "3h",
  },
];
const ORDER = [
  ...THREADS.map((t, i) => (t.active ? i : -1)),
  ...THREADS.map((t, i) => (t.active ? -1 : i)),
].filter((i) => i >= 0);
const NACTIVE = THREADS.filter((t) => t.active).length;
const after = (i: number) => {
  const k = ORDER.indexOf(i);
  return TOP + HEAD + k * IH + (k >= NACTIVE ? HEAD + 4 : 0);
};

const Badge = ({ tag }: { tag: string }) => (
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
    {tag}
  </span>
);

// Agent inbox mod: these threads are blocked on the person
const WAITING: Record<number, string> = {
  2: "Needs your review",
  4: "Asked a question",
};

export function T3({
  t,
  sec,
  hl,
  move,
  tests = 0,
  rows = () => 0,
  thl = 0,
  inbox = 0,
  ihl = 0,
  flag = () => 0,
}: {
  t: number;
  sec: number;
  hl: number;
  move: (i: number) => number;
  tests?: number;
  rows?: (i: number) => number;
  thl?: number;
  inbox?: number;
  ihl?: number;
  flag?: (i: number) => number;
}) {
  const INBOX_H = 24;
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
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: SIDE,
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
        {sec > 0 && (
          <>
            <div
              style={{
                position: "absolute",
                left: 6,
                right: 6,
                top: TOP - 1,
                height: HEAD,
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "0 4px",
                fontSize: 6.2,
                color: T.sub,
                borderRadius: 3,
                opacity: sec,
                transform: `translateY(${(1 - sec) * -3}px)`,
                ...ring(hl),
              }}
            >
              <IconPinFilled size={6} /> Active{" "}
              <span style={{ color: T.faint }}>{NACTIVE}</span>
            </div>
            <div
              style={{
                position: "absolute",
                left: 10,
                right: 10,
                top: TOP + HEAD + NACTIVE * IH + 2,
                height: HEAD,
                display: "flex",
                alignItems: "center",
                fontSize: 6.2,
                color: T.sub,
                opacity: sec,
                borderTop: `0.5px solid ${T.line}`,
              }}
            >
              Recent
            </div>
          </>
        )}
        {inbox > 0 && (
          <div
            style={{
              position: "absolute",
              left: 6,
              right: 6,
              top: TOP - 2,
              height: INBOX_H - 6,
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "0 5px",
              borderRadius: 4,
              background: "#141414",
              border: `0.5px solid ${T.boxLine}`,
              fontSize: 7,
              opacity: inbox,
              transform: `translateY(${(1 - inbox) * -3}px)`,
              ...ring(ihl),
            }}
          >
            <IconInbox size={7.5} stroke={1.6} color="#f5b545" />
            <span style={{ flex: 1 }}>Agent inbox</span>
            <span
              style={{
                fontSize: 5.8,
                color: "#1a1200",
                background: "#f5b545",
                borderRadius: 99,
                padding: "0.5px 4px",
                fontWeight: 600,
              }}
            >
              2
            </span>
          </div>
        )}
        {THREADS.map((th, i) => {
          const y0 = TOP + i * IH + INBOX_H * inbox;
          const p = move(i);
          const y = y0 + (after(i) - y0) * p;
          const sel = i === 1;
          return (
            <div
              key={th.title}
              style={{
                position: "absolute",
                left: 4,
                right: 4,
                top: y,
                height: IH - 3,
                padding: "4px 6px",
                borderRadius: 4,
                background: sel ? "#141414" : T.bg,
                zIndex: th.active ? 2 : 1,
                boxSizing: "border-box",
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
                <Badge tag={th.tag} />
                <span style={{ flex: 1 }}>{th.project}</span>
                {WAITING[i] && flag(i) > 0 ? (
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 2.5,
                      color: "#f5b545",
                      opacity: flag(i),
                      transform: `translateX(${(1 - flag(i)) * 3}px)`,
                    }}
                  >
                    <span
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: 9,
                        background: "#f5b545",
                      }}
                    />{" "}
                    {WAITING[i]}
                  </span>
                ) : th.active ? (
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 3,
                      color: "#7cc4ff",
                    }}
                  >
                    <Spinner f={t} size={6} /> Working
                  </span>
                ) : (
                  th.time
                )}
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
                {th.title}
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

      <div
        style={{
          position: "absolute",
          left: SIDE,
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
          <Badge tag="MS" />
          <span style={{ color: T.sub }}>marketing-site</span>
          <span style={{ color: T.faint }}>/</span>
          Draft pricing page copy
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
        <div style={{ position: "absolute", left: 34, right: 34, top: 46 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <div
              style={{
                maxWidth: 230,
                background: "#161616",
                border: `0.5px solid ${T.boxLine}`,
                borderRadius: 7,
                padding: "6px 8px",
                fontSize: 7.4,
                lineHeight: 1.5,
              }}
            >
              Tighten the pricing page copy and make the plan names match the
              billing settings.
            </div>
          </div>
          <div style={{ marginTop: 12, fontSize: 6.4, color: T.faint }}>
            Worked for 2m 14s
          </div>
          <div
            style={{
              marginTop: 6,
              border: `0.5px solid ${T.boxLine}`,
              borderRadius: 6,
              background: T.box,
            }}
          >
            {[
              ["app/pricing/page.tsx", 38, 12],
              ["components/PlanCard.tsx", 9, 9],
              ["content/plans.json", 4, 4],
            ].map(([f, a, d], i) => (
              <div
                key={f as string}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 8px",
                  fontSize: 6.6,
                  borderTop: i ? `0.5px solid ${T.boxLine}` : undefined,
                }}
              >
                <IconFileText size={7} stroke={1.5} color={T.sub} />
                <span style={{ flex: 1, fontFamily: MONO, fontSize: 6.2 }}>
                  {f as string}
                </span>
                <span
                  style={{ fontFamily: MONO, fontSize: 6, color: "#4ade80" }}
                >
                  +{a as number}
                </span>
                <span
                  style={{ fontFamily: MONO, fontSize: 6, color: "#f87171" }}
                >
                  −{d as number}
                </span>
              </div>
            ))}
          </div>
          <div
            style={{
              marginTop: 10,
              fontSize: 7.4,
              lineHeight: 1.6,
              color: "#d6d6d6",
            }}
          >
            Renamed the plans to <b style={{ fontWeight: 600 }}>Starter</b>,{" "}
            <b style={{ fontWeight: 600 }}>Team</b> and{" "}
            <b style={{ fontWeight: 600 }}>Business</b> everywhere they show up,
            cut the hero line to one sentence and moved the yearly discount into
            each plan card.
          </div>
          {tests > 0 && (
            <div
              style={{
                marginTop: 10,
                border: `0.5px solid ${T.boxLine}`,
                borderRadius: 6,
                background: T.box,
                opacity: tests,
                transform: `translateY(${(1 - tests) * 5}px)`,
                ...ring(thl),
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 8px",
                  fontSize: 6.8,
                }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 99,
                    background: "#123d24",
                    color: "#4ade80",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 6,
                  }}
                >
                  ✓
                </span>
                <b style={{ fontWeight: 600 }}>Checks passed</b>
                <span style={{ flex: 1 }} />
                <span style={{ fontFamily: MONO, fontSize: 6, color: T.sub }}>
                  3 of 3 · 41s
                </span>
              </div>
              {[
                ["pnpm test", "128 passed"],
                ["pnpm typecheck", "no errors"],
                ["pnpm lint", "clean"],
              ].map(([c, r], i) => (
                <div
                  key={c}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "4px 8px",
                    borderTop: `0.5px solid ${T.boxLine}`,
                    fontSize: 6.4,
                    opacity: rows(i),
                    transform: `translateY(${(1 - rows(i)) * 3}px)`,
                  }}
                >
                  <span style={{ color: "#4ade80", fontSize: 6.5 }}>✓</span>
                  <span style={{ fontFamily: MONO, fontSize: 6.1, flex: 1 }}>
                    {c}
                  </span>
                  <span style={{ color: T.sub, fontSize: 6 }}>{r}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: 30,
            height: 56,
            borderRadius: 9,
            background: "#0b0b0b",
            border: `0.5px solid ${T.boxLine}`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 9,
              top: 8,
              fontSize: 7.4,
              color: T.faint,
            }}
          >
            Ask anything. @ files, $ skills, / commands
          </div>
          <IconPaperclip
            size={8}
            stroke={1.5}
            color={T.sub}
            style={{ position: "absolute", left: 9, bottom: 8 }}
          />
          <div
            style={{
              position: "absolute",
              right: 7,
              bottom: 6,
              display: "flex",
              alignItems: "center",
              gap: 9,
              fontSize: 7.2,
              color: T.text,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <IconInfinity size={7.5} stroke={1.5} /> Default
            </span>
            <IconMicrophone size={7.5} stroke={1.5} color={T.sub} />
            <span
              style={{
                width: 15,
                height: 15,
                borderRadius: 99,
                background: "#2a2a2a",
                display: "grid",
                placeItems: "center",
              }}
            >
              <IconArrowUp size={8} stroke={1.8} />
            </span>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 30,
            right: 30,
            bottom: 15,
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 6.4,
            color: T.sub,
          }}
        >
          <IconFolder size={7} stroke={1.5} /> Current checkout
          <span style={{ flex: 1 }} />
          <IconGitBranch size={7} stroke={1.5} /> main
          <IconLock size={7} stroke={1.5} style={{ marginLeft: 8 }} />{" "}
          Supervised
        </div>
      </div>
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-t3",
  version: "v2",
  app: { id: "t3", name: "T3 Code" },
  prompt: "Pin chats that are still running above the rest in the sidebar",
  reply:
    "Running chats now sit in an Active section at the top of the sidebar. When an agent finishes, its chat drops back into Recent.",
  recent: [
    { id: "t3", name: "T3 Code", time: "now" },
    { id: "figcraft", name: "FigCraft", time: "2h" },
    { id: "stackedit", name: "StackEdit", time: "4h" },
    { id: "mail", name: "Agent-Native Mail", time: "1d" },
    { id: "super-productivity", name: "Super Productivity", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.5,
  App: ({ t, T: TT, r }) => {
    const sec = r(TT.change + 0.15, 400, EASE_OUT);
    const hl = r(TT.change + 0.3, 200) * (1 - r(TT.change + 2.1, 260));
    const move = (i: number) =>
      r(TT.change + 0.15 + ORDER.indexOf(i) * 0.04, 700, EASE_IN_OUT);
    return <T3 t={t} sec={sec} hl={hl} move={move} />;
  },
};

export const CHANGE_T3_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_T3_PADDED = clip({ ...SPEC, version: "v3" }, true);

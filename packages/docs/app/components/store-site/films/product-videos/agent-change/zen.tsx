import {
  IconArchive,
  IconBook2,
  IconBrandGithub,
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileText,
  IconLayoutColumns,
  IconLayoutSidebar,
  IconLock,
  IconMail,
  IconMusic,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconSparkles,
  IconTerminal2,
} from "@tabler/icons-react";

import { EASE_IN_OUT, EASE_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Zen Browser, rebuilt from store-preview/apps/zen.webp, zen-agent-split-view.webp, and
// zen-tab-cleanup.webp: translucent vertical sidebar, integrated URL pill, 3x2 Essentials grid,
// workspace switcher, vertical tabs, and rounded inset web viewport.
// Change prompt: add a Split View button beside the address bar to compare two tabs side by side.

const Z = {
  shell: "#1b1d22",
  sidebarBg: "rgba(30, 33, 40, 0.84)",
  surface: "rgba(255, 255, 255, 0.065)",
  surfaceActive: "rgba(255, 255, 255, 0.13)",
  border: "rgba(255, 255, 255, 0.09)",
  text: "#f1f3f7",
  sub: "#a5acb8",
  faint: "#717886",
  accent: "#f07b58",
  blue: "#3b6cf0",
};

const SIDE = 128;
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

type ZenTab = {
  id: string;
  title: string;
  domain: string;
  badge: string;
  color: string;
  idle?: string;
  active?: boolean;
};

const TABS: ZenTab[] = [
  {
    id: "pricing",
    title: "CloudBench Pricing",
    domain: "cloudbench.dev",
    badge: "C",
    color: "#3b6cf0",
    active: true,
  },
  {
    id: "rfc",
    title: "Q4 Architecture RFC",
    domain: "docs.example.org",
    badge: "Q",
    color: "#8b5cf6",
  },
  {
    id: "trip-dup",
    title: "Highland Trip Plan",
    domain: "trips.example.org",
    badge: "H",
    color: "#10b981",
    idle: "Dup",
  },
  {
    id: "release",
    title: "Zen 1.26b Notes",
    domain: "zen-browser.app",
    badge: "Z",
    color: "#f07b58",
  },
  {
    id: "map-idle",
    title: "Isle of Skye Map",
    domain: "maps.example.org",
    badge: "M",
    color: "#0ea5e9",
    idle: "9d",
  },
  {
    id: "notes",
    title: "Highland Trip Plan",
    domain: "trips.example.org",
    badge: "H",
    color: "#10b981",
  },
];

const ESSENTIALS = [
  { icon: IconMail, color: "#f87171", bg: "rgba(248,113,113,0.16)" },
  { icon: IconBrandGithub, color: "#e5e7eb", bg: "rgba(255,255,255,0.10)" },
  { icon: IconBook2, color: "#60a5fa", bg: "rgba(96,165,250,0.16)" },
  { icon: IconTerminal2, color: "#a78bfa", bg: "rgba(167,139,250,0.16)" },
  { icon: IconCalendar, color: "#34d399", bg: "rgba(52,211,153,0.16)" },
  { icon: IconMusic, color: "#fbbf24", bg: "rgba(251,191,36,0.16)" },
] as const;

function CloudBenchPage({ compact }: { compact: number }) {
  const showThird = 1 - Math.min(1, compact * 1.4);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#ffffff",
        color: "#111827",
        overflow: "hidden",
      }}
    >
      {/* Top web header */}
      <div
        style={{
          height: 28,
          padding: "0 14px",
          borderBottom: "0.5px solid #e5e7eb",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 7.4,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: 3,
              background: "linear-gradient(135deg,#3b6cf0,#6366f1)",
              color: "#fff",
              fontSize: 6.5,
              fontWeight: 700,
              display: "grid",
              placeItems: "center",
            }}
          >
            C
          </span>
          <span style={{ fontWeight: 650, letterSpacing: "-0.01em" }}>
            CloudBench
          </span>
        </div>
        <div
          style={{ display: "flex", gap: 10, color: "#6b7280", fontSize: 6.6 }}
        >
          <span>Overview</span>
          <span style={{ color: "#111827", fontWeight: 600 }}>Pricing</span>
          {compact < 0.5 && <span>Benchmarks</span>}
          {compact < 0.3 && <span>Docs</span>}
        </div>
      </div>

      {/* Hero copy */}
      <div style={{ padding: compact > 0.4 ? "14px 12px 0" : "18px 20px 0" }}>
        <div
          style={{
            fontSize: 14.5 - 2.2 * compact,
            fontWeight: 700,
            letterSpacing: "-0.025em",
            lineHeight: 1.15,
            color: "#0f172a",
          }}
        >
          Compare self-hosted plans
        </div>
        <div
          style={{
            marginTop: 5,
            fontSize: 7.2 - 0.5 * compact,
            lineHeight: 1.45,
            color: "#64748b",
            maxWidth: 270,
          }}
        >
          Run local-first workspaces with full ownership, or deploy shared team
          environments with predictable per-seat pricing.
        </div>

        {/* Billing toggle */}
        <div
          style={{
            marginTop: 10,
            display: "inline-flex",
            padding: 2,
            borderRadius: 99,
            background: "#f1f5f9",
            fontSize: 6.4,
            fontWeight: 500,
          }}
        >
          <span
            style={{
              padding: "2px 8px",
              borderRadius: 99,
              background: "#ffffff",
              color: "#0f172a",
              boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
            }}
          >
            Monthly
          </span>
          <span style={{ padding: "2px 8px", color: "#64748b" }}>
            Yearly · Save 20%
          </span>
        </div>

        {/* Pricing cards */}
        <div
          style={{
            marginTop: 12,
            display: "grid",
            gridTemplateColumns:
              compact > 0.45
                ? "repeat(2, minmax(0, 1fr))"
                : "repeat(3, minmax(0, 1fr))",
            gap: 8,
          }}
        >
          {[
            {
              name: "Local Core",
              price: "$0",
              unit: "/mo",
              desc: "For individuals & local profiles",
              cta: "Download",
              featured: false,
              items: [
                "Unlimited local profiles",
                "Private on-device sync",
                "Keyboard workflows",
                "Reversible site styles",
              ],
            },
            {
              name: "Team Workspace",
              price: "$18",
              unit: "/seat",
              desc: "Shared spaces & audit trail",
              cta: "Start trial",
              featured: true,
              items: [
                "Shared workspaces",
                "Cross-tab agent context",
                "SSO & audit logs",
                "Priority support",
              ],
            },
            {
              name: "Enterprise",
              price: "$49",
              unit: "/seat",
              desc: "Dedicated VPC & retention",
              cta: "Contact sales",
              featured: false,
              items: [
                "Private cloud runners",
                "Custom data retention",
                "SCIM provisioning",
                "99.99% uptime SLA",
              ],
            },
          ].map((plan, idx) => {
            if (idx === 2 && compact > 0.45) return null;
            return (
              <div
                key={plan.name}
                style={{
                  borderRadius: 7,
                  padding: "9px 8px",
                  border: plan.featured
                    ? "1px solid #3b6cf0"
                    : "0.5px solid #e2e8f0",
                  background: plan.featured ? "#f8faff" : "#ffffff",
                  opacity: idx === 2 ? showThird : 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 7.4,
                    fontWeight: 650,
                    color: plan.featured ? "#1d4ed8" : "#0f172a",
                  }}
                >
                  <span>{plan.name}</span>
                  {plan.featured && (
                    <span
                      style={{
                        fontSize: 5.2,
                        padding: "1px 4px",
                        borderRadius: 99,
                        background: "#dbeafe",
                        color: "#1d4ed8",
                      }}
                    >
                      Popular
                    </span>
                  )}
                </div>
                <div
                  style={{
                    marginTop: 5,
                    display: "flex",
                    alignItems: "baseline",
                    gap: 1.5,
                  }}
                >
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {plan.price}
                  </span>
                  <span style={{ fontSize: 6, color: "#64748b" }}>
                    {plan.unit}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 2.5,
                    fontSize: 5.8,
                    color: "#64748b",
                    lineHeight: 1.3,
                  }}
                >
                  {plan.desc}
                </div>
                <div
                  style={{
                    marginTop: 7,
                    paddingTop: 6,
                    borderTop: "0.5px solid #e2e8f0",
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  {plan.items.map((item) => (
                    <div
                      key={item}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 3.5,
                        fontSize: 5.9,
                        color: "#334155",
                      }}
                    >
                      <IconCheck
                        size={6.5}
                        stroke={2.2}
                        color={plan.featured ? "#3b6cf0" : "#10b981"}
                      />
                      <span
                        style={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
                <div
                  style={{
                    marginTop: 9,
                    height: 16,
                    borderRadius: 4.5,
                    background: plan.featured ? "#3b6cf0" : "#f1f5f9",
                    color: plan.featured ? "#ffffff" : "#0f172a",
                    fontSize: 6.2,
                    fontWeight: 600,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {plan.cta}
                </div>
              </div>
            );
          })}
        </div>

        {/* Benchmark footnote */}
        <div
          style={{
            marginTop: 12,
            padding: "8px 10px",
            borderRadius: 6,
            background: "#f8fafc",
            border: "0.5px solid #e2e8f0",
          }}
        >
          <div style={{ fontSize: 6.6, fontWeight: 650, color: "#0f172a" }}>
            p95 workspace cold start
          </div>
          <div
            style={{
              marginTop: 6,
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            {[
              ["Local Core", 22, "14 ms", "#3b6cf0"],
              ["Team Workspace", 46, "31 ms", "#6366f1"],
              ["Hosted Legacy", 88, "118 ms", "#cbd5e1"],
            ].map(([name, pct, label, bg]) => (
              <div
                key={name as string}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 5.8,
                }}
              >
                <span style={{ width: 54, color: "#475569" }}>
                  {name as string}
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 5,
                    borderRadius: 99,
                    background: "#e2e8f0",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${pct as number}%`,
                      height: "100%",
                      borderRadius: 99,
                      background: bg as string,
                    }}
                  />
                </div>
                <span
                  style={{
                    width: 26,
                    textAlign: "right",
                    fontFamily: MONO,
                    color: "#334155",
                  }}
                >
                  {label as string}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function RfcSplitPage() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#13151a",
        color: "#e5e7eb",
        overflow: "hidden",
        padding: "12px 12px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBottom: 7,
          borderBottom: "0.5px solid #272b34",
          fontSize: 6.2,
          color: "#9ca3af",
        }}
      >
        <span style={{ fontFamily: MONO, color: "#a78bfa" }}>RFC-042</span>
        <span
          style={{
            padding: "1px 5px",
            borderRadius: 99,
            background: "rgba(16,185,129,0.16)",
            color: "#34d399",
            fontSize: 5.6,
            fontWeight: 600,
          }}
        >
          Accepted
        </span>
      </div>
      <div
        style={{
          marginTop: 10,
          fontSize: 11.5,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          lineHeight: 1.2,
          color: "#f9fafb",
        }}
      >
        Q4 Workspace Architecture
      </div>
      <div
        style={{
          marginTop: 4,
          fontSize: 6.2,
          color: "#9ca3af",
          lineHeight: 1.45,
        }}
      >
        Decision notes on moving our 14-person product team to self-hosted
        CloudBench workspaces before Q1 renewal.
      </div>
      <div
        style={{
          marginTop: 10,
          padding: "7px 8px",
          borderRadius: 6,
          background: "#1b1f27",
          border: "0.5px solid #2c313d",
        }}
      >
        <div style={{ fontSize: 6.4, fontWeight: 650, color: "#f3f4f6" }}>
          Budget check (14 seats)
        </div>
        <div
          style={{
            marginTop: 5,
            display: "flex",
            flexDirection: "column",
            gap: 4,
            fontSize: 6,
            color: "#cbd5e1",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Local Core (dev machines)</span>
            <span style={{ fontFamily: MONO, color: "#34d399" }}>$0/mo</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Team Workspace × 14</span>
            <span style={{ fontFamily: MONO, color: "#93c5fd" }}>$252/mo</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: 3,
              borderTop: "0.5px solid #2c313d",
              color: "#9ca3af",
            }}
          >
            <span>Current vendor bill</span>
            <span style={{ fontFamily: MONO, textDecoration: "line-through" }}>
              $680/mo
            </span>
          </div>
        </div>
      </div>
      <div
        style={{
          marginTop: 11,
          fontSize: 6.6,
          fontWeight: 650,
          color: "#f3f4f6",
        }}
      >
        Requirements verified
      </div>
      {[
        "SSO via Okta included on Team tier",
        "No per-project seat cap on Local Core",
        "Audit log export to S3 in JSONL",
        "Sub-40 ms cold start on M-series Macs",
      ].map((line) => (
        <div
          key={line}
          style={{
            marginTop: 5,
            display: "flex",
            alignItems: "flex-start",
            gap: 4.5,
            fontSize: 6.1,
            lineHeight: 1.4,
            color: "#cbd5e1",
          }}
        >
          <IconCheck
            size={7}
            stroke={2}
            color="#a78bfa"
            style={{ marginTop: 1, flex: "none" }}
          />
          <span>{line}</span>
        </div>
      ))}
      <div
        style={{
          marginTop: 12,
          padding: "6px 8px",
          borderRadius: 5,
          background: "rgba(139,92,246,0.12)",
          border: "0.5px solid rgba(167,139,250,0.3)",
          fontSize: 5.9,
          color: "#ddd6fe",
          lineHeight: 1.4,
        }}
      >
        Recommendation: Start 14 seats on Team Workspace and save $5,136/yr.
      </div>
    </div>
  );
}

function TabCleanupCard({
  p,
  done,
  hl,
}: {
  p: number;
  done: number;
  hl: number;
}) {
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        right: 14,
        top: 14,
        width: 222,
        borderRadius: 10,
        background: "#ffffff",
        color: "#111827",
        border: "0.5px solid rgba(15,23,42,0.12)",
        boxShadow: "0 14px 36px rgba(0,0,0,0.28), 0 2px 8px rgba(0,0,0,0.12)",
        padding: "11px 12px",
        opacity: p,
        transform: `translateY(${(1 - p) * -8}px) scale(${0.96 + 0.04 * p})`,
        transformOrigin: "100% 0",
        zIndex: 12,
        ...ring(hl),
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 9.2,
          fontWeight: 700,
        }}
      >
        <IconArchive size={10} stroke={1.9} color="#3b6cf0" />
        Archive idle tabs
      </div>
      <div
        style={{
          marginTop: 7,
          display: "flex",
          alignItems: "center",
          gap: 10,
          borderBottom: "0.5px solid #e5e7eb",
          fontSize: 6.8,
          color: "#6b7280",
        }}
      >
        <span
          style={{
            paddingBottom: 4,
            color: "#111827",
            fontWeight: 650,
            borderBottom: "1.5px solid #3b6cf0",
          }}
        >
          All
        </span>
        <span style={{ paddingBottom: 4 }}>Duplicates</span>
        <span style={{ paddingBottom: 4 }}>Idle</span>
        <span style={{ flex: 1 }} />
        <span style={{ paddingBottom: 4, fontSize: 6.2 }}>24h</span>
      </div>
      <div
        style={{
          marginTop: 7,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {[
          ["Highland Trip Plan", "trips.example.org · Duplicate"],
          ["Isle of Skye Map", "maps.example.org · Inactive 9d"],
        ].map(([title, sub]) => (
          <div
            key={title}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              opacity: 1 - 0.5 * done,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2.5,
                background: done > 0.5 ? "#10b981" : "#3b6cf0",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                flex: "none",
              }}
            >
              <IconCheck size={7} stroke={2.4} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 7.2,
                  fontWeight: 600,
                  textDecoration: done > 0.5 ? "line-through" : undefined,
                }}
              >
                {title}
              </div>
              <div style={{ fontSize: 5.9, color: "#6b7280" }}>{sub}</div>
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          marginTop: 8,
          paddingTop: 6,
          borderTop: "0.5px solid #f1f5f9",
          fontSize: 6,
          color: "#6b7280",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Kept open (4)</span>
        <span>active · pinned</span>
      </div>
      <div
        style={{
          marginTop: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: 6.2, color: "#6b7280" }}>
          {done > 0.5 ? "Undo anytime" : "2 selected"}
        </span>
        <span
          style={{
            height: 18,
            padding: "0 9px",
            borderRadius: 6,
            background: done > 0.5 ? "#0f766e" : "#3b6cf0",
            color: "#ffffff",
            fontSize: 6.8,
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
          }}
        >
          {done > 0.5 ? (
            <>
              <IconCheck size={7.5} stroke={2.2} /> Archived 2 tabs
            </>
          ) : (
            "Archive & Close (2)"
          )}
        </span>
      </div>
    </div>
  );
}

export function ZenBrowser({
  splitBtn = 0,
  split = 0,
  hl = 0,
  btnPress = 1,
  cleanupCard = 0,
  sweep = 0,
  cleanupHl = 0,
}: {
  splitBtn?: number;
  split?: number;
  hl?: number;
  btnPress?: number;
  cleanupCard?: number;
  sweep?: number;
  cleanupHl?: number;
}) {
  const paneGap = 5 * split;
  const viewW = 576 - SIDE - 10; // 438px usable web area
  const leftW = viewW - (viewW / 2 - paneGap / 2 + paneGap) * split;
  const rightW = (viewW - paneGap) * 0.5;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(240px 260px at 56px 90px, rgba(240,123,88,0.22), transparent 72%), radial-gradient(240px 280px at 80px 440px, rgba(84,116,232,0.18), transparent 75%), #191b20",
        color: Z.text,
        overflow: "hidden",
      }}
    >
      {/* Left translucent Zen vertical sidebar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: SIDE,
          background: Z.sidebarBg,
          borderRight: `0.5px solid ${Z.border}`,
          padding: "7px 7px 8px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Top chrome bar */}
        <div
          style={{
            height: 16,
            display: "flex",
            alignItems: "center",
            gap: 5,
            color: Z.sub,
          }}
        >
          <IconLayoutSidebar size={8.5} stroke={1.6} />
          <IconChevronLeft size={8.5} stroke={1.6} />
          <IconChevronRight size={8.5} stroke={1.6} style={{ opacity: 0.45 }} />
          <IconRefresh size={7.8} stroke={1.6} />
          <span style={{ flex: 1 }} />
          {splitBtn > 0 && (
            <div
              style={{
                height: 14,
                padding: "0 4.5px",
                borderRadius: 4,
                background:
                  split > 0.3 ? "rgba(240,123,88,0.22)" : Z.surfaceActive,
                border:
                  split > 0.3
                    ? "0.5px solid rgba(240,123,88,0.6)"
                    : `0.5px solid ${Z.border}`,
                color: split > 0.3 ? "#ffb59e" : Z.text,
                fontSize: 5.8,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 2.5,
                opacity: splitBtn,
                transform: `scale(${(0.9 + 0.1 * splitBtn) * btnPress})`,
                ...ring(hl),
              }}
            >
              <IconLayoutColumns size={7} stroke={1.8} />
              Split
            </div>
          )}
          {cleanupCard > 0 && (
            <div
              style={{
                height: 14,
                padding: "0 4.5px",
                borderRadius: 4,
                background: "rgba(59,108,240,0.22)",
                border: "0.5px solid rgba(96,165,250,0.5)",
                color: "#bfdbfe",
                fontSize: 5.6,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 2.5,
                opacity: cleanupCard,
                ...ring(cleanupHl),
              }}
            >
              <IconArchive size={6.8} stroke={1.8} />
              {sweep > 0.6 ? "Clean" : "2 idle"}
            </div>
          )}
        </div>

        {/* Integrated URL bar */}
        <div
          style={{
            marginTop: 5,
            height: 20,
            borderRadius: 6,
            background: Z.surface,
            border: `0.5px solid ${Z.border}`,
            padding: "0 6px",
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 6.4,
            color: Z.text,
          }}
        >
          <IconLock size={6.5} stroke={1.8} color={Z.sub} />
          <span
            style={{
              flex: 1,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {split > 0.5 ? "cloudbench.dev · 2" : "cloudbench.dev/pricing"}
          </span>
        </div>

        {/* Essentials 3x2 grid */}
        <div
          style={{
            marginTop: 7,
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 4,
          }}
        >
          {ESSENTIALS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                style={{
                  height: 22,
                  borderRadius: 5.5,
                  background: Z.surface,
                  border: `0.5px solid ${Z.border}`,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 3.5,
                    background: item.bg,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Icon size={7.5} stroke={1.7} color={item.color} />
                </span>
              </div>
            );
          })}
        </div>

        {/* Workspace header */}
        <div
          style={{
            marginTop: 10,
            padding: "0 3px",
            display: "flex",
            alignItems: "center",
            gap: 4.5,
            fontSize: 6.8,
            fontWeight: 600,
            color: Z.text,
          }}
        >
          <span
            style={{
              width: 5.5,
              height: 5.5,
              borderRadius: 99,
              background: Z.accent,
            }}
          />
          Research
          <span style={{ flex: 1 }} />
          <IconSparkles size={6.8} stroke={1.6} color={Z.faint} />
        </div>

        {/* Pinned workspace rows */}
        <div
          style={{
            marginTop: 5,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {[
            ["Zen Docs", "#f07b58", IconBook2],
            ["Design RFCs", "#a78bfa", IconFileText],
          ].map(([label, color, I]) => {
            const Icon = I as typeof IconBook2;
            return (
              <div
                key={label as string}
                style={{
                  height: 17,
                  padding: "0 5px",
                  borderRadius: 4.5,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 6.6,
                  color: Z.sub,
                }}
              >
                <Icon size={7.5} stroke={1.6} color={color as string} />
                <span>{label as string}</span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            margin: "6px 2px",
            height: 0.5,
            background: Z.border,
          }}
        />

        {/* + New Tab */}
        <div
          style={{
            height: 17,
            padding: "0 5px",
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 6.5,
            color: Z.faint,
          }}
        >
          <IconPlus size={7.5} stroke={1.7} /> New Tab
        </div>

        {/* Vertical open tabs */}
        <div
          style={{
            marginTop: 3,
            display: "flex",
            flexDirection: "column",
            gap: 2.5,
          }}
        >
          {/* Split paired tab pill (when Split View is active) */}
          {split > 0.05 ? (
            <div
              style={{
                height: 21,
                borderRadius: 5.5,
                background: Z.surfaceActive,
                border: `0.5px solid rgba(240,123,88,${0.45 * split})`,
                padding: 2,
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 2,
              }}
            >
              {[
                ["C", "#3b6cf0", "Pricing"],
                ["Q", "#8b5cf6", "Q4 RFC"],
              ].map(([b, c, label]) => (
                <div
                  key={label}
                  style={{
                    borderRadius: 4,
                    background: "rgba(255,255,255,0.08)",
                    padding: "0 3.5px",
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    fontSize: 5.9,
                    fontWeight: 550,
                    overflow: "hidden",
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: c,
                      color: "#fff",
                      fontSize: 4.8,
                      fontWeight: 700,
                      display: "grid",
                      placeItems: "center",
                      flex: "none",
                    }}
                  >
                    {b}
                  </span>
                  <span
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {TABS.map((tab, idx) => {
            if (split > 0.05 && (idx === 0 || idx === 1)) return null;
            const isIdle = Boolean(tab.idle);
            const collapse = isIdle ? sweep : 0;
            const h = 21 * (1 - collapse);
            if (h < 0.5) return null;
            return (
              <div
                key={tab.id}
                style={{
                  height: h,
                  overflow: "hidden",
                  borderRadius: 5.5,
                  padding: "0 5px",
                  background: tab.active ? Z.surfaceActive : "transparent",
                  border: tab.active
                    ? `0.5px solid ${Z.border}`
                    : "0.5px solid transparent",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 6.6,
                  color: tab.active ? Z.text : Z.sub,
                  opacity:
                    (1 - collapse) * (isIdle && cleanupCard > 0 ? 0.72 : 1),
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2.5,
                    background: tab.color,
                    color: "#fff",
                    fontSize: 5.5,
                    fontWeight: 700,
                    display: "grid",
                    placeItems: "center",
                    flex: "none",
                  }}
                >
                  {tab.badge}
                </span>
                <span
                  style={{
                    flex: 1,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {tab.title}
                </span>
                {tab.idle && (
                  <span
                    style={{
                      fontSize: 5.2,
                      color: cleanupCard > 0 ? "#93c5fd" : Z.faint,
                      fontFamily: MONO,
                    }}
                  >
                    {tab.idle}
                  </span>
                )}
              </div>
            );
          })}

          {sweep > 0.45 && (
            <div
              style={{
                marginTop: 4,
                padding: "3.5px 6px",
                borderRadius: 5,
                background: "rgba(59,108,240,0.14)",
                border: "0.5px solid rgba(96,165,250,0.32)",
                fontSize: 5.9,
                color: "#bfdbfe",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                opacity: Math.min(1, (sweep - 0.45) * 2),
              }}
            >
              <span>2 archived</span>
              <span style={{ fontWeight: 600 }}>Undo</span>
            </div>
          )}
        </div>

        <div style={{ flex: 1 }} />

        {/* Bottom workspace strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 3px 0",
            color: Z.faint,
          }}
        >
          <IconSettings size={8} stroke={1.6} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 4.5,
                height: 4.5,
                borderRadius: 99,
                background: "#4b5563",
              }}
            />
            <span
              style={{
                width: 5.5,
                height: 5.5,
                borderRadius: 99,
                background: Z.accent,
                boxShadow: "0 0 0 1.5px rgba(240,123,88,0.28)",
              }}
            />
            <span
              style={{
                width: 4.5,
                height: 4.5,
                borderRadius: 99,
                background: "#4b5563",
              }}
            />
          </div>
          <IconDownload size={8} stroke={1.6} />
        </div>
      </div>

      {/* Rounded inset web viewport (single or Split View) */}
      <div
        style={{
          position: "absolute",
          left: SIDE + 5,
          top: 5,
          right: 5,
          bottom: 5,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: leftW,
            borderRadius: 7,
            overflow: "hidden",
            boxShadow: "0 2px 12px rgba(0,0,0,0.3)",
          }}
        >
          <CloudBenchPage compact={split} />
        </div>

        {split > 0.01 && (
          <div
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              width: rightW,
              borderRadius: 7,
              overflow: "hidden",
              border: "0.5px solid rgba(255,255,255,0.1)",
              boxShadow: "0 2px 12px rgba(0,0,0,0.35)",
              opacity: Math.min(1, split * 1.4),
              transform: `translateX(${(1 - split) * 26}px)`,
            }}
          >
            <RfcSplitPage />
          </div>
        )}

        <TabCleanupCard p={cleanupCard} done={sweep} hl={cleanupHl} />
      </div>
    </div>
  );
}

// Split button center in window units: app left 424 + sidebar right (128 - 22) = 530, top 30 + 15 = 45
const SPLIT_BTN: [number, number] = [424 + 106, 30 + 15];

const SPEC: ClipSpec = {
  slug: "change-zen",
  version: "v1",
  app: { id: "zen", name: "Zen Browser" },
  prompt:
    "Add a Split View button in the sidebar to compare two tabs side by side",
  reply:
    "Added a Split button beside the address bar. Click it to tile your next tab alongside the page you're reading.",
  recent: [
    { id: "zen", name: "Zen Browser", time: "now" },
    { id: "photocraft", name: "PhotoCraft", time: "2h" },
    { id: "comfyui", name: "ComfyUI", time: "4h" },
    { id: "t3", name: "T3 Code", time: "1d" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "2d" },
  ],
  work: [590, 232, 1.33],
  workFor: 1.0,
  extra: 1.75,
  pointer: (T) => {
    const click = T.reply + 0.85;
    return {
      path: [
        [T.reply + 0.15, 650, 290],
        [click - 0.05, SPLIT_BTN[0], SPLIT_BTN[1]],
      ],
      show: [T.reply + 0.2, click + 1.15],
      clicks: [click],
    };
  },
  App: ({ T, r }) => {
    const click = T.reply + 0.85;
    const splitBtn = r(T.change, 280, EASE_OUT);
    const hl = r(T.change + 0.08, 200) * (1 - r(T.change + 1.75, 260));
    const split = r(click + 0.08, 620, EASE_IN_OUT);
    const btnPress = 1 - 0.06 * Math.max(0, r(click - 0.1, 90) - r(click, 150));
    return (
      <ZenBrowser
        splitBtn={splitBtn}
        split={split}
        hl={hl}
        btnPress={btnPress}
      />
    );
  },
};

export const CHANGE_ZEN_V1 = clip(SPEC);
export const CHANGE_ZEN_PADDED = clip({ ...SPEC, version: "v2" }, true);

import {
  IconArrowsSort,
  IconCheck,
  IconClock,
  IconCommand,
  IconMail,
  IconPencil,
  IconPlus,
  IconSearch,
  IconThumbDown,
  IconThumbUp,
} from "@tabler/icons-react";

import { at } from "../../kit/data";
import { EASE_IN_OUT, EASE_OUT } from "../../kit/Scene";
import { clip, ring } from "./frame";
import type { ClipSpec } from "./frame";

// Agent-Native Mail, light, rebuilt from store-preview/apps/mail.webp: split inbox tabs
// (All / Important / Other / Project Updates, + Add Split), dense one-line rows. Not the hero's dark
// Mail scene. Prompt: filter newsletters into their own tab. A Newsletters split appears and the
// four newsletter rows fold out of All, the rest closing the gap.

// sender, subject, snippet, date, unread, newsletter
const ROWS: [string, string, string, string, boolean, boolean][] = [
  [
    "Sam Rivera",
    "Contract draft for review",
    "Thanks Sam, I will read it tonight.",
    "NOV 9",
    false,
    false,
  ],
  [
    "Trailhead Weekly",
    "Five quiet trails for December",
    "This week: frost hikes, a gear swap and a hut guide.",
    "NOV 9",
    true,
    true,
  ],
  [
    "Avery, Morgan",
    "Quarterly planning review",
    "Great, I will send a calendar hold for 2pm.",
    "NOV 9",
    true,
    false,
  ],
  [
    "Jordan Lee",
    "Lunch on Thursday?",
    "Are you free for lunch on Thursday? The new noodle place opened.",
    "NOV 8",
    true,
    false,
  ],
  [
    "The Design Digest",
    "Issue 212: type on small screens",
    "Plus: a free icon set and three portfolio reviews.",
    "NOV 8",
    false,
    true,
  ],
  [
    "Travel Desk",
    "Flight itinerary for Denver",
    "Your flight to Denver departs at 8:15 from gate 22.",
    "NOV 8",
    false,
    false,
  ],
  [
    "Casey, Taylor",
    "Design feedback round two",
    "I agree with most points; the spacing on step two still feels tight.",
    "NOV 8",
    true,
    false,
  ],
  [
    "Dev Tools Roundup",
    "This week in developer tools",
    "Faster test runners, a new terminal and a CLI worth trying.",
    "NOV 8",
    false,
    true,
  ],
  [
    "Robin Hale",
    "Team offsite agenda",
    "The offsite agenda is ready. Day one covers strategy, day two is team time.",
    "NOV 8",
    true,
    false,
  ],
  [
    "Alex Moreno",
    "Hiring loop for the platform role",
    "Can you join the hiring loop next Tuesday?",
    "NOV 8",
    false,
    false,
  ],
  [
    "Northwind Market",
    "Your weekend picks are here",
    "Fresh winter citrus and 20% off pantry staples.",
    "NOV 7",
    false,
    true,
  ],
  [
    "Pat Quinn",
    "Photos from the reunion",
    "I uploaded the reunion photos to the family album.",
    "NOV 7",
    false,
    false,
  ],
  [
    "Smile Clinic",
    "Dentist appointment reminder",
    "This is a reminder of your appointment on the 18th at 10am.",
    "NOV 7",
    false,
    false,
  ],
  [
    "Finance Team",
    "Budget numbers for December",
    "December budget numbers are in the shared sheet.",
    "NOV 7",
    false,
    false,
  ],
];
const NEWS = ROWS.map((r, i) => (r[5] ? i : -1)).filter((i) => i >= 0);

const RAIL = 29;
const RH = 18;
const TOP = 52;

function Tab({
  label,
  n,
  sel,
  p = 1,
  hl = 0,
}: {
  label: string;
  n: number | string;
  sel?: boolean;
  p?: number;
  hl?: number;
}) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "3px 6px",
        borderRadius: 4,
        background: sel ? "#2a2a2a" : undefined,
        fontSize: 7,
        color: sel ? "#ececec" : "#a3a3a3",
        fontWeight: sel ? 500 : 400,
        opacity: p,
        transform: `translateY(${(1 - p) * 3}px) scale(${0.94 + 0.06 * p})`,
        whiteSpace: "nowrap",
        ...ring(hl),
      }}
    >
      {label}
      <span style={{ fontSize: 6, color: "#7a7a7a" }}>{n}</span>
    </span>
  );
}

const AV = ["#f1be9b", "#adc8ef", "#cbb9ef", "#a8d7bf", "#f0b5c3", "#e7d49e"];
const initials = (n: string) =>
  n
    .split(/[ ,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function Mail({
  tab,
  hl,
  fold,
  av = () => 0,
}: {
  tab: number;
  hl: number;
  fold: (i: number) => number;
  av?: (i: number) => number;
}) {
  let y = TOP;
  const all = 21 - Math.round(4 * fold(at(NEWS, NEWS.length - 1)));
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#111111",
        color: "#ececec",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: RAIL,
          background: "#161616",
          borderRight: "0.5px solid #262626",
          display: "flex",
          justifyContent: "center",
          paddingTop: 11,
        }}
      >
        <IconMail size={8} stroke={1.6} />
      </div>
      <div
        style={{
          position: "absolute",
          left: RAIL,
          right: 0,
          top: 0,
          height: 30,
          borderBottom: "0.5px solid #262626",
          display: "flex",
          alignItems: "center",
          gap: 3,
          padding: "0 8px",
        }}
      >
        <Tab label="All" n={all} sel />
        <Tab label="Important" n={11} />
        <Tab label="Other" n={5} />
        <Tab label="Project Updates" n={1} />
        {tab > 0 && <Tab label="Newsletters" n={4} p={tab} hl={hl} />}
        <span style={{ flex: 1 }} />
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            fontSize: 7.2,
            color: "#a3a3a3",
            marginRight: 10,
          }}
        >
          <IconPlus size={7} stroke={1.6} /> Add Split
        </span>
        <span style={{ display: "flex", gap: 9, color: "#b0b0b0" }}>
          <IconPencil size={7.5} stroke={1.5} />
          <IconSearch size={7.5} stroke={1.5} />
          <IconArrowsSort size={7.5} stroke={1.5} />
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: RAIL + 12,
          top: 38,
          fontSize: 6,
          color: "#8a8a8a",
        }}
      >
        Today{" "}
        <span style={{ color: "#6e6e6e" }}>
          {ROWS.length - Math.round(4 * fold(at(NEWS, NEWS.length - 1)))}
        </span>
      </div>
      {ROWS.map(([from, subj, snip, date, unread, news], i) => {
        const k = news ? fold(i) : 0;
        const h = RH * (1 - k);
        const top = y;
        y += h;
        const sel = i === 0;
        return (
          <div
            key={from}
            style={{
              position: "absolute",
              left: RAIL + 6,
              right: 6,
              top,
              height: h,
              overflow: "hidden",
              opacity: news ? 1 - Math.min(1, k * 1.8) : 1,
            }}
          >
            <div
              style={{
                height: RH,
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 5px",
                fontSize: 7,
                borderRadius: 3,
                background: sel ? "#1f1f1f" : undefined,
                filter: news && k > 0 ? `blur(${k * 1.5}px)` : undefined,
              }}
            >
              <span style={{ width: 7, display: "grid", placeItems: "center" }}>
                {sel ? (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      border: "0.7px solid #4a7fe0",
                      borderRadius: 1.2,
                    }}
                  />
                ) : unread ? (
                  <span
                    style={{
                      width: 3.5,
                      height: 3.5,
                      borderRadius: 9,
                      background: "#2f6fe4",
                    }}
                  />
                ) : null}
              </span>
              {av(i) > 0 && (
                <span
                  style={{
                    width: 11 * av(i),
                    height: 11,
                    flex: "none",
                    display: "grid",
                    placeItems: "center",
                    marginRight: -6 + 6 * av(i),
                    overflow: "visible",
                  }}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 99,
                      background: AV[i % AV.length],
                      color: "#3a2a1a",
                      fontSize: 4.8,
                      fontWeight: 700,
                      display: "grid",
                      placeItems: "center",
                      opacity: av(i),
                      transform: `scale(${0.6 + 0.4 * av(i)})`,
                    }}
                  >
                    {initials(from)}
                  </span>
                </span>
              )}
              <span
                style={{
                  width: 76,
                  flex: "none",
                  fontWeight: unread ? 600 : 400,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {from}
              </span>
              <span
                style={{
                  fontSize: 5,
                  color: "#8f8f8f",
                  border: "0.5px solid #3a3a3a",
                  borderRadius: 2,
                  padding: "1px 2.5px",
                  flex: "none",
                }}
              >
                INBOX
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                <span style={{ fontWeight: unread ? 600 : 500 }}>{subj}</span>
                <span style={{ color: "#8a8a8a", marginLeft: 5 }}>{snip}</span>
              </span>
              {sel ? (
                <span
                  style={{
                    display: "flex",
                    gap: 6,
                    color: "#a3a3a3",
                    flex: "none",
                  }}
                >
                  <IconThumbUp size={7} stroke={1.5} color="#2f6fe4" />
                  <IconThumbDown size={7} stroke={1.5} />
                  <IconCheck size={7} stroke={1.5} />
                  <IconClock size={7} stroke={1.5} />
                  <IconCommand size={7} stroke={1.5} />
                </span>
              ) : (
                <span
                  style={{
                    fontSize: 6.2,
                    color: "#a3a3a3",
                    width: 26,
                    textAlign: "right",
                    flex: "none",
                  }}
                >
                  {date}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const SPEC: ClipSpec = {
  slug: "change-mail",
  version: "v3",
  app: { id: "mail", name: "Agent-Native Mail" },
  prompt: "Filter newsletters out of my inbox into their own tab",
  reply:
    "Newsletters now skip your inbox and go to a new Newsletters tab. I moved the 4 from today there.",
  recent: [
    { id: "mail", name: "Agent-Native Mail", time: "now" },
    { id: "calendar", name: "Agent-Native Calendar", time: "1h" },
    { id: "super-productivity", name: "Super Productivity", time: "3h" },
    { id: "stackedit", name: "StackEdit", time: "1d" },
    { id: "readest", name: "Readest", time: "2d" },
  ],
  work: [587, 232, 1.33],
  workFor: 1.0,
  extra: 0.5,
  App: ({ T, r }) => {
    const tab = r(T.change, 280, EASE_OUT);
    const hl = r(T.change + 0.05, 200) * (1 - r(T.change + 2.0, 260));
    const fold = (i: number) =>
      r(T.change + 0.4 + NEWS.indexOf(i) * 0.06, 420, EASE_IN_OUT);
    return <Mail tab={tab} hl={hl} fold={fold} />;
  },
};

export const CHANGE_MAIL_V1 = clip(SPEC);
// Padded framing: the app always sits inside the gradient (12-18).
export const CHANGE_MAIL_PADDED = clip({ ...SPEC, version: "v4" }, true);

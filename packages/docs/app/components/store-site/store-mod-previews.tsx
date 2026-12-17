import type { ReactNode } from "react";

import sample from "./store-mod-samples.json";
import type { Mod } from "./store-mods-data";

// Miniature CSS UI for each mod that has no feature crop. Everything is sized
// in em off a container-query font size, so the picture scales with the tile
// exactly like the crops do. Decorative only: the tile carries the real copy.

const icon = (name: string) => `/store-preview/icons/app-${name}.png`;

function Window({ dark, children }: { dark?: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden
      className={`absolute inset-4 overflow-hidden rounded-lg border border-solid shadow-lg [container-type:inline-size] ${
        dark
          ? "border-white/10 bg-[#17171d] text-[#ececf1]"
          : "border-black/5 bg-white text-[#1c1c28]"
      }`}
    >
      <div
        className="flex size-full flex-col leading-tight"
        style={{ fontSize: "3.6cqw" }}
      >
        {children}
      </div>
    </div>
  );
}

function AppImg({ name, size = 1.9 }: { name: string; size?: number }) {
  return (
    <img
      src={icon(name)}
      alt=""
      width={160}
      height={160}
      loading="lazy"
      decoding="async"
      className="shrink-0 rounded-[22%]"
      style={{ width: `${size}em`, height: `${size}em` }}
    />
  );
}

function Bar({
  app,
  title,
  right,
}: {
  app: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center gap-[0.6em] border-0 border-b border-solid border-black/5 px-[1em] py-[0.7em]">
      <AppImg name={app} />
      <span className="font-semibold">{title}</span>
      <span className="ml-auto flex items-center gap-[0.5em]">{right}</span>
    </div>
  );
}

const muted = "text-[#6b6b7b]";
const mutedDark = "text-[#8b8b9a]";

function Pill({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: "blue" | "green" | "amber" | "gray" | "red";
}) {
  const tones = {
    blue: "bg-[#e8f0fe] text-[#1a56db]",
    green: "bg-[#e3f6ea] text-[#17803d]",
    amber: "bg-[#fdf1d6] text-[#9a6200]",
    gray: "bg-[#f0f0f4] text-[#5b5b6b]",
    red: "bg-[#fde8e8] text-[#c0392b]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-[0.7em] py-[0.15em] font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function Btn({
  children,
  primary,
}: {
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[0.5em] border border-solid px-[0.8em] py-[0.3em] font-medium whitespace-nowrap ${
        primary
          ? "border-[#1a56db] bg-[#1a56db] text-white"
          : "border-black/10 bg-white text-[#1c1c28]"
      }`}
    >
      {children}
    </span>
  );
}

function Check({ done }: { done?: boolean }) {
  return (
    <span
      className={`grid size-[1.3em] shrink-0 place-items-center rounded-[0.3em] border border-solid text-[0.9em] leading-none ${
        done
          ? "border-[#1a56db] bg-[#1a56db] text-white"
          : "border-black/25 bg-white"
      }`}
    >
      {done ? "✓" : ""}
    </span>
  );
}

function Avatar({ letter, color }: { letter: string; color: string }) {
  return (
    <span
      className="grid size-[2em] shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ background: color }}
    >
      {letter}
    </span>
  );
}

function Skel({ w, dark }: { w: number; dark?: boolean }) {
  return (
    <span
      className={`block h-[0.5em] rounded-full ${dark ? "bg-white/10" : "bg-black/8"}`}
      style={{ width: `${w}%` }}
    />
  );
}

// T3 Inbox: the "Needs you" section at the top of the dark thread sidebar.
function InboxPreview() {
  const items = [
    {
      project: "agent-native",
      color: "#6d5efc",
      label: "Answer",
      title: sample.branch,
      summary: sample.branchQuestion,
    },
    {
      project: "builder-home",
      color: "#0ea5a4",
      label: "Review",
      title: sample.approval,
      summary: sample.changeCount,
    },
  ];
  return (
    <Window dark>
      <div className="flex size-full">
        <div className="flex w-[68%] shrink-0 flex-col gap-[0.6em] border-0 border-r border-solid border-white/10 bg-[#1c1c23] px-[0.9em] py-[0.9em]">
          <div className="flex items-center gap-[0.5em] font-semibold">
            <span className={mutedDark}>⌄</span>
            Inbox
            <span className="rounded-full bg-[#3b82f6] px-[0.6em] py-[0.05em] font-semibold text-white">
              2
            </span>
          </div>
          {items.map((item) => (
            <div key={item.title} className="flex flex-col gap-[0.2em]">
              <div className="flex items-center gap-[0.5em]">
                <span
                  className="size-[1.1em] shrink-0 rounded-[0.3em]"
                  style={{ background: item.color }}
                />
                <span className={`${mutedDark} truncate`}>{item.project}</span>
                <span className="ml-auto font-medium text-[#6ea8ff]">
                  {item.label}
                </span>
                <span className={mutedDark}>×</span>
              </div>
              <div className="truncate pl-[1.6em] font-medium">
                {item.title}
              </div>
              <div className={`${mutedDark} truncate pl-[1.6em]`}>
                {item.summary}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-[0.7em]">
            <span className={mutedDark}>1 cleared</span>
            <span className="font-medium text-[#6ea8ff]">Show</span>
          </div>
          <div className="h-px bg-white/10" />
          <div className="flex flex-col gap-[0.6em]">
            <span className={`${mutedDark} font-medium`}>Threads</span>
            <Skel w={70} dark />
            <Skel w={52} dark />
            <Skel w={62} dark />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-[0.7em] p-[1em]">
          <Skel w={60} dark />
          <Skel w={85} dark />
          <Skel w={40} dark />
        </div>
      </div>
    </Window>
  );
}

function MailSplitPreview() {
  const rows = [
    ["Maya Chen", "Q3 launch plan", true],
    ["Dev Patel", "Invoice for November", false],
    ["Rosa Diaz", "Lunch Thursday?", false],
    ["Sam Ortiz", "Re: Design review", false],
    ["Priya Nair", "Weekly metrics", false],
  ] as const;
  return (
    <Window>
      <Bar app="mail" title="Inbox" right={<Pill tone="gray">5</Pill>} />
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[40%] shrink-0 flex-col border-0 border-r border-solid border-black/5">
          {rows.map(([from, subject, active]) => (
            <div
              key={subject}
              className={`flex flex-col gap-[0.15em] border-0 border-b border-solid border-black/5 px-[0.9em] py-[0.55em] ${
                active ? "bg-[#e8f0fe]" : ""
              }`}
            >
              <span className="truncate font-semibold">{from}</span>
              <span className={`${muted} truncate`}>{subject}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-[0.7em] p-[1em]">
          <div className="text-[1.15em] font-semibold">{sample.launchPlan}</div>
          <div className="flex items-center gap-[0.6em]">
            <Avatar letter="M" color="#e0622f" />
            <div className="flex flex-col">
              <span className="font-medium">{sample.sender}</span>
              <span className={muted}>to me</span>
            </div>
          </div>
          <div className="flex flex-col gap-[0.5em]">
            <Skel w={95} />
            <Skel w={88} />
            <Skel w={92} />
            <Skel w={55} />
          </div>
          <div className="mt-auto">
            <Btn>{sample.reply}</Btn>
          </div>
        </div>
      </div>
    </Window>
  );
}

function FocusBlocksPreview() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const busy: Record<number, [number, number, string][]> = {
    0: [[1, 2.6, "#dbe7ff"]],
    1: [[0.4, 1.8, "#ffe7d1"]],
    2: [[2, 3, "#dbe7ff"]],
    3: [[0.6, 2, "#e6e0ff"]],
    4: [[1.4, 2.4, "#ffe7d1"]],
  };
  return (
    <Window>
      <Bar
        app="calendar"
        title={sample.dates}
        right={<Pill tone="green">2 focus blocks</Pill>}
      />
      <div className="grid min-h-0 flex-1 grid-cols-5">
        {days.map((day, i) => (
          <div
            key={day}
            className="relative border-0 border-r border-solid border-black/5 last:border-r-0"
          >
            <div className={`${muted} py-[0.5em] text-center font-medium`}>
              {day}
            </div>
            {(busy[i] ?? []).map(([top, height, bg]) => (
              <span
                key={top}
                className="absolute inset-x-[0.35em] rounded-[0.35em]"
                style={{
                  top: `${2.2 + top * 3}em`,
                  height: `${height * 2.1}em`,
                  background: bg,
                }}
              />
            ))}
            {(i === 1 || i === 3) && (
              <span
                className="absolute inset-x-[0.35em] flex flex-col justify-center rounded-[0.35em] border border-dashed border-[#2fa45a] bg-[#e3f6ea] px-[0.4em] font-semibold text-[#17803d]"
                style={{
                  top: `${i === 1 ? 7.4 : 8}em`,
                  height: "5.2em",
                }}
              >
                Focus
                <span className="font-normal">2h</span>
              </span>
            )}
          </div>
        ))}
      </div>
    </Window>
  );
}

function MeetingBriefPreview() {
  return (
    <Window>
      <Bar app="calendar" title="Thursday" />
      <div className="flex flex-1 flex-col gap-[0.8em] bg-[#f6f7fb] p-[1em]">
        <div className="flex items-center gap-[0.7em] rounded-[0.5em] border-0 border-l-[0.35em] border-solid border-[#1a56db] bg-[#dbe7ff] px-[0.8em] py-[0.5em]">
          <div className="flex flex-col">
            <span className="font-semibold">{sample.designReview}</span>
            <span className={muted}>2:00 - 2:45 PM</span>
          </div>
          <span className="ml-auto">
            <Btn primary>{sample.brief}</Btn>
          </span>
        </div>
        <div className="flex flex-col gap-[0.5em] rounded-[0.6em] border border-solid border-black/10 bg-white p-[0.9em] shadow-md">
          <div className="flex items-center gap-[0.5em] font-semibold">
            {sample.meetingBrief}
            <Pill tone="gray">Private</Pill>
          </div>
          <div className="flex flex-col gap-[0.4em]">
            {[
              "Sam shared 3 mockups on Tuesday",
              "Open question: nav density",
              "Decide: ship the sidebar change",
            ].map((line) => (
              <div key={line} className="flex items-center gap-[0.5em]">
                <span className="size-[0.45em] shrink-0 rounded-full bg-[#1a56db]" />
                <span className="truncate">{line}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}

function MeetingsToTasksPreview() {
  const tasks = ["Send pricing deck to Rosa", "Book Q1 planning offsite"];
  return (
    <Window>
      <Bar app="meetings" title={sample.sync} />
      <div className="flex min-h-0 flex-1 gap-[0.9em] p-[1em]">
        <div className="flex min-w-0 flex-1 flex-col gap-[0.6em] rounded-[0.6em] border border-solid border-black/10 bg-[#fafafc] p-[0.8em]">
          <span className="font-semibold">{sample.actionItems}</span>
          {["Rosa: send pricing deck", "Sam: book offsite", "Maya: review"].map(
            (line) => (
              <div key={line} className="flex items-center gap-[0.5em]">
                <Check />
                <span className="truncate">{line}</span>
              </div>
            ),
          )}
        </div>
        <span className={`${muted} self-center text-[1.4em]`}>→</span>
        <div className="flex min-w-0 flex-1 flex-col gap-[0.6em]">
          <span className="font-semibold">{sample.proposals}</span>
          {tasks.map((task) => (
            <div
              key={task}
              className="flex min-w-0 flex-col gap-[0.4em] rounded-[0.6em] border border-solid border-black/10 bg-white p-[0.6em] shadow-sm"
            >
              <span className="truncate font-medium">{task}</span>
              <span className="flex gap-[0.4em]">
                <Btn primary>Add</Btn>
                <Btn>Skip</Btn>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Window>
  );
}

function PriorityFeedPreview() {
  const groups = [
    {
      name: "High",
      tone: "red" as const,
      rows: [
        ["# launch-war-room", "Maya: blocker on billing", "4"],
        ["# customer-escalations", "Dev: Acme is waiting", "2"],
      ],
    },
    {
      name: "Medium",
      tone: "amber" as const,
      rows: [
        ["# design", "Sam: new nav mockups", "6"],
        ["# engineering", "Rosa: deploy at 3", "1"],
      ],
    },
  ];
  return (
    <Window>
      <Bar app="team-chat" title={sample.feed} />
      <div className="flex flex-1 flex-col gap-[0.7em] p-[1em]">
        {groups.map((group) => (
          <div key={group.name} className="flex flex-col gap-[0.35em]">
            <Pill tone={group.tone}>{group.name}</Pill>
            {group.rows.map(([channel, preview, unread]) => (
              <div
                key={channel}
                className="flex items-center gap-[0.6em] rounded-[0.4em] bg-[#f6f7fb] px-[0.7em] py-[0.35em]"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{channel}</span>
                  <span className={`${muted} truncate`}>{preview}</span>
                </div>
                <span className="ml-auto grid min-w-[1.7em] place-items-center rounded-full bg-[#1a56db] px-[0.4em] py-[0.1em] font-semibold text-white">
                  {unread}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Window>
  );
}

function NewRepliesPreview() {
  return (
    <Window>
      <Bar app="team-chat" title="# launch-plan" />
      <div className="flex flex-1 flex-col gap-[0.7em] p-[1em]">
        <div className="flex items-center gap-[0.6em]">
          <span className="h-px flex-1 bg-[#d93b3b]/40" />
          <Pill tone="red">2 new replies</Pill>
          <span className="h-px flex-1 bg-[#d93b3b]/40" />
        </div>
        <div className="flex items-start gap-[0.6em]">
          <Avatar letter="R" color="#7c5cff" />
          <div className="flex flex-col">
            <span className="font-semibold">Rosa</span>
            <span>{sample.moveLaunch}</span>
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-[0.5em] rounded-[0.6em] border border-solid border-black/15 p-[0.8em]">
          <span>
            {sample.worksForMe}{" "}
            <mark className="rounded-[0.2em] bg-[#d7f5df] px-[0.2em] text-inherit">
              {sample.updateChecklist}
            </mark>
          </span>
          <span className="flex gap-[0.4em]">
            <Btn primary>{sample.addSentence}</Btn>
            <Btn>Undo</Btn>
          </span>
        </div>
      </div>
    </Window>
  );
}

function FollowUpsPreview() {
  const rows = [
    ["Send pricing deck to Rosa", "Added", "green"],
    ["Book Q1 planning offsite", "Added", "green"],
    ["Review launch checklist", "Due Fri", "amber"],
  ] as const;
  return (
    <Window>
      <Bar app="tasks" title="Tasks" />
      <div className="flex flex-1 flex-col gap-[0.6em] p-[1em]">
        <div className="flex items-center gap-[0.6em] rounded-[0.5em] bg-[#e8f0fe] px-[0.8em] py-[0.5em]">
          <span className="font-semibold text-[#1a56db]">
            2 suggested changes
          </span>
          <span className="ml-auto">
            <Btn primary>{sample.acceptAll}</Btn>
          </span>
        </div>
        {rows.map(([title, badge, tone]) => (
          <div
            key={title}
            className="flex items-center gap-[0.6em] border-0 border-b border-solid border-black/5 pb-[0.5em]"
          >
            <Check />
            <span className="truncate">{title}</span>
            <span className="ml-auto">
              <Pill tone={tone}>{badge}</Pill>
            </span>
          </div>
        ))}
      </div>
    </Window>
  );
}

function PromiseChecklistPreview() {
  return (
    <Window>
      <Bar app="docs" title={sample.notes} />
      <div className="flex flex-1 flex-col gap-[0.6em] p-[1em]">
        <div className="text-[1.15em] font-semibold">{sample.followUps}</div>
        <div className="flex flex-col gap-[0.35em]">
          <span>
            {sample.thanks}{" "}
            <mark className="rounded-[0.2em] bg-[#fff1a8] px-[0.2em] text-inherit">
              {sample.pricingPromise}
            </mark>
          </span>
          <span>
            <mark className="rounded-[0.2em] bg-[#fff1a8] px-[0.2em] text-inherit">
              {sample.docsPromise}
            </mark>
          </span>
        </div>
        <div className="mt-auto flex flex-col gap-[0.4em] rounded-[0.6em] border border-solid border-black/10 bg-[#fafafc] p-[0.7em]">
          <span className="font-semibold">Promises</span>
          <div className="flex items-center gap-[0.5em]">
            <Check done />
            <span>{sample.sendDeck}</span>
          </div>
          <div className="flex items-center gap-[0.5em]">
            <Check />
            <span>{sample.shareDocs}</span>
          </div>
        </div>
      </div>
    </Window>
  );
}

function MentionsPreview() {
  return (
    <Window>
      <Bar app="team-chat" title="# product" />
      <div className="flex flex-1 flex-col gap-[0.9em] p-[1em]">
        <div className="flex items-start gap-[0.6em]">
          <Avatar letter="M" color="#e0622f" />
          <div className="flex flex-col gap-[0.2em]">
            <span className="font-semibold">Maya</span>
            <span>
              <span className="rounded-[0.3em] bg-[#e8f0fe] px-[0.3em] font-medium text-[#1a56db]">
                {sample.mention}
              </span>{" "}
              can you summarize the open questions?
            </span>
          </div>
        </div>
        <div className="flex items-start gap-[0.6em]">
          <Avatar letter="C" color="#d97757" />
          <div className="flex flex-col gap-[0.4em]">
            <span className="flex items-center gap-[0.5em] font-semibold">
              Claude <Pill tone="gray">Assistant</Pill>
            </span>
            <Skel w={92} />
            <Skel w={76} />
            <Skel w={48} />
          </div>
        </div>
      </div>
    </Window>
  );
}

// FigCraft Classic tools: labeled tools above the canvas, flyout below.
function FigCraftPreview() {
  const tools = ["Move", "Frame", "Shape", "Pen", "Text"];
  return (
    <Window>
      <div className="flex shrink-0 items-center gap-[0.3em] border-0 border-b border-solid border-black/5 bg-[#f6f7fb] px-[0.7em] py-[0.5em]">
        {tools.map((tool) => (
          <span
            key={tool}
            className={`rounded-[0.4em] px-[0.7em] py-[0.3em] font-medium ${
              tool === "Shape" ? "bg-[#1a56db] text-white" : "text-[#3a3a4a]"
            }`}
          >
            {tool}
          </span>
        ))}
      </div>
      <div className="relative flex-1 bg-[#ececf2] [background-image:radial-gradient(#c9c9d6_1px,transparent_1px)] [background-size:1.2em_1.2em]">
        <div
          className="absolute left-[10.3em] flex w-[8.6em] flex-col gap-[0.1em] rounded-[0.5em] border border-solid border-black/10 bg-white p-[0.3em] shadow-lg"
          style={{ top: "0.3em" }}
        >
          {[
            ["Rectangle", "R"],
            ["Ellipse", "O"],
            ["Line", "L"],
          ].map(([name, key], i) => (
            <span
              key={name}
              className={`flex items-center justify-between rounded-[0.3em] px-[0.5em] py-[0.25em] ${
                i === 0 ? "bg-[#e8f0fe] text-[#1a56db]" : ""
              }`}
            >
              {name}
              <span className={muted}>{key}</span>
            </span>
          ))}
        </div>
        <span className="absolute bottom-[1.4em] left-[2em] h-[4em] w-[7em] rounded-[0.5em] border-2 border-solid border-[#1a56db] bg-[#c9d9ff]" />
        <span className="absolute right-[2.5em] bottom-[2em] size-[4em] rounded-full bg-[#ffd0b8]" />
      </div>
    </Window>
  );
}

// PhotoCraft History wipe: drag a divider to compare with a pinned state.
function HistoryWipePreview() {
  return (
    <Window dark>
      <div className="relative size-full overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(160deg,#ff9a62_0%,#e0457b_45%,#3b2a7a_100%)]" />
        <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-[linear-gradient(160deg,#9a9aa4_0%,#5f5f6b_45%,#2a2a33_100%)]"
            style={{ width: "200%" }}
          />
        </div>
        <span className="absolute bottom-[-2em] left-1/2 size-[9em] -translate-x-1/2 rounded-full bg-white/25" />
        <span className="absolute inset-y-0 left-1/2 w-[0.2em] -translate-x-1/2 bg-white shadow-md" />
        <span className="absolute top-1/2 left-1/2 grid size-[2.4em] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1c1c28] shadow-lg">
          ⇄
        </span>
        <span className="absolute top-[0.8em] left-[0.8em] rounded-full bg-black/55 px-[0.7em] py-[0.2em] font-medium text-white">
          {sample.pinned}
        </span>
        <span className="absolute top-[0.8em] right-[0.8em] rounded-full bg-black/55 px-[0.7em] py-[0.2em] font-medium text-white">
          Current
        </span>
      </div>
    </Window>
  );
}

// PdfCraft Compare OCR: embedded text vs a fresh scan, per-region choice.
function CompareOcrPreview() {
  const cols = [
    {
      label: sample.embedded,
      lines: [
        ["Total due: ", "$1,2O0", "red"],
        ["Net 30 days", "", ""],
      ],
      action: "Keep",
    },
    {
      label: sample.scan,
      lines: [
        ["Total due: ", "$1,200", "green"],
        ["Net 30 days", "", ""],
      ],
      action: "Replace",
    },
  ] as const;
  return (
    <Window>
      <div className="flex min-h-0 flex-1 gap-[0.8em] bg-[#f6f7fb] p-[0.9em]">
        {cols.map((col) => (
          <div
            key={col.label}
            className="flex flex-1 flex-col gap-[0.5em] rounded-[0.5em] border border-solid border-black/10 bg-white p-[0.7em] shadow-sm"
          >
            <span className={`${muted} font-medium`}>{col.label}</span>
            {col.lines.map(([text, hit, tone]) => (
              <span key={text} className="truncate">
                {text}
                {hit && (
                  <mark
                    className={`rounded-[0.2em] px-[0.2em] text-inherit ${
                      tone === "red" ? "bg-[#fcd4d4]" : "bg-[#d1f2dc]"
                    }`}
                  >
                    {hit}
                  </mark>
                )}
              </span>
            ))}
            <Skel w={80} />
            <Skel w={55} />
            <span className="mt-auto">
              <Btn primary={col.action === "Replace"}>{col.action}</Btn>
            </span>
          </div>
        ))}
      </div>
    </Window>
  );
}

// HyperFrames Linked narration: caption and its audio move together.
function LinkedNarrationPreview() {
  const bars = [3, 6, 4, 8, 5, 9, 4, 7, 3, 6, 8, 4, 5, 7, 3, 6, 4];
  return (
    <Window dark>
      <div className="flex shrink-0 items-center justify-center bg-[linear-gradient(135deg,#2d2a6e,#6d3b8f)] py-[1.4em]">
        <span className="rounded-[0.4em] bg-black/45 px-[0.9em] py-[0.3em] font-medium">
          {sample.tour}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-[0.5em] p-[0.9em]">
        <div className="flex items-center gap-[0.6em]">
          <span className={`${mutedDark} w-[3.6em]`}>Caption</span>
          <span className="rounded-[0.35em] bg-[#6d5efc] px-[0.7em] py-[0.25em] font-medium">
            {sample.tour}
          </span>
        </div>
        <div className="flex items-center gap-[0.6em]">
          <span className={`${mutedDark} w-[3.6em]`}>Audio</span>
          <span className="flex h-[2em] flex-1 items-center gap-[0.2em] rounded-[0.35em] bg-[#1f3d3c] px-[0.5em]">
            {bars.map((h, i) => (
              <span
                key={i}
                className="w-[0.25em] rounded-full bg-[#4ecdc4]"
                style={{ height: `${h * 0.18}em` }}
              />
            ))}
          </span>
        </div>
        <div className="mt-auto flex items-center gap-[0.6em]">
          <span className="grid size-[1.9em] place-items-center rounded-full bg-white text-[#17171d]">
            ▶
          </span>
          <span className={mutedDark}>{sample.take}</span>
          <span className="ml-auto rounded-[0.5em] bg-[#3b82f6] px-[0.8em] py-[0.3em] font-medium text-white">
            {sample.replace}
          </span>
        </div>
      </div>
    </Window>
  );
}

// Squoosh Batch compression: sizes for every image, one download.
function BatchCompressionPreview() {
  const items = [
    ["#f59e6b", "#e0457b", "2.4 MB", "410 KB"],
    ["#6bc4f5", "#3b6fe0", "1.9 MB", "330 KB"],
    ["#8fd18f", "#2f9a6a", "3.1 MB", "520 KB"],
    ["#f5d56b", "#e08a2f", "1.2 MB", "240 KB"],
  ];
  return (
    <Window>
      <div className="flex shrink-0 items-center gap-[0.6em] border-0 border-b border-solid border-black/5 px-[1em] py-[0.6em]">
        <span className="font-semibold">4 images</span>
        <span className={muted}>JPEG 75</span>
        <span className="ml-auto">
          <Pill tone="green">-83%</Pill>
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-[0.6em] p-[0.8em]">
        {items.map(([a, b, from, to]) => (
          <div
            key={from}
            className="flex min-h-0 items-center gap-[0.6em] rounded-[0.5em] border border-solid border-black/8 p-[0.4em]"
          >
            <span
              className="size-[3em] shrink-0 rounded-[0.35em]"
              style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
            />
            <span className="flex min-w-0 flex-col">
              <span className={`${muted} line-through`}>{from}</span>
              <span className="font-semibold">{to}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 justify-end border-0 border-t border-solid border-black/5 px-[0.9em] py-[0.5em]">
        <Btn primary>{sample.download}</Btn>
      </div>
    </Window>
  );
}

// Excalidraw Code window: an editable code block with window controls.
function CodeWindowPreview() {
  const k = "text-[#c678dd]";
  const s = "text-[#98c379]";
  const f = "text-[#61afef]";
  return (
    <Window>
      <div className="relative flex-1 bg-[#fffdf5] [background-image:radial-gradient(#e3dfc9_1px,transparent_1px)] [background-size:1.2em_1.2em]">
        <div className="absolute inset-x-[1.4em] top-[1.2em] overflow-hidden rounded-[0.6em] bg-[#282c34] text-[#abb2bf] shadow-lg">
          <div className="flex items-center gap-[0.4em] px-[0.8em] py-[0.6em]">
            <span className="size-[0.8em] rounded-full bg-[#ff5f57]" />
            <span className="size-[0.8em] rounded-full bg-[#febc2e]" />
            <span className="size-[0.8em] rounded-full bg-[#28c840]" />
            <span className="ml-[0.6em] text-[#7f848e]">hello.ts</span>
          </div>
          <pre className="m-0 px-[1em] pb-[0.9em] font-mono leading-[1.5] whitespace-pre text-[0.95em]">
            <span className={k}>const</span> name ={" "}
            <span className={s}>{sample.web}</span>
            {"\n"}
            <span className={f}>console</span>.<span className={f}>log</span>
            (name)
            {"\n"}
            <span className={k}>export</span> <span className={k}>default</span>{" "}
            name
          </pre>
        </div>
      </div>
    </Window>
  );
}

const previews: Partial<Record<string, () => ReactNode>> = {
  inbox: InboxPreview,
  "mail-split-pane": MailSplitPreview,
  "calendar-focus-blocks": FocusBlocksPreview,
  "calendar-meeting-briefs": MeetingBriefPreview,
  "meetings-to-tasks": MeetingsToTasksPreview,
  "slack-priority-feed": PriorityFeedPreview,
  "slack-new-replies": NewRepliesPreview,
  "tasks-meeting-follow-ups": FollowUpsPreview,
  "content-promise-checklist": PromiseChecklistPreview,
  "local-assistant-mentions": MentionsPreview,
  "figcraft-classic-tools": FigCraftPreview,
  "photocraft-history-wipe": HistoryWipePreview,
  "pdfcraft-compare-ocr": CompareOcrPreview,
  "hyperframes-linked-narration": LinkedNarrationPreview,
  "squoosh-batch-compression": BatchCompressionPreview,
  "excalidraw-code-window": CodeWindowPreview,
};

export function ModPreview({
  mod,
  fallback,
}: {
  mod: Mod;
  fallback: ReactNode;
}) {
  const Preview = previews[mod.id];
  return Preview ? (
    <Preview />
  ) : (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      {fallback}
    </div>
  );
}

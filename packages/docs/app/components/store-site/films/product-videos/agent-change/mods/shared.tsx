import {
  IconAdjustmentsHorizontal,
  IconAlarm,
  IconArchive,
  IconBook2,
  IconClock,
  IconCode,
  IconColumns,
  IconCommand,
  IconCpu,
  IconFileText,
  IconGitCompare,
  IconGitFork,
  IconHistory,
  IconInbox,
  IconLayersSubtract,
  IconLayoutColumns,
  IconMessages,
  IconPalette,
  IconPin,
  IconRoute,
  IconRuler2,
  IconSquareCheck,
  IconTag,
  IconTypography,
  IconUsers,
  IconWorld,
} from "@tabler/icons-react";

import type { RecentRow } from "../../hero-desktop/ui";
import type { ModRow } from "../modframe";

// Community mods, one clip per app. Mod names, summaries and publishers come from the homepage's
// communityMods data (Agent-Native Desktop Demo V3); people bylines use its sample authors.
// Each app starts in its ordinary state and the picked mod lands as a visible, additive change.

export const recent = (id: string, name: string): RecentRow[] =>
  [
    { id, name, time: "now" },
    { id: "calendar", name: "Agent-Native Calendar", time: "2h" },
    { id: "mail", name: "Agent-Native Mail", time: "4h" },
    { id: "readest", name: "Readest", time: "1d" },
    { id: "t3", name: "T3 Code", time: "2d" },
    { id: "excalidraw.svg", name: "Excalidraw", time: "3d" },
  ]
    .filter((r, i) => i === 0 || r.id !== id)
    .slice(0, 5);

export const hlFor = (r: (at: number, d?: number) => number, at: number) =>
  r(at + 0.1, 200) * (1 - r(at + 1.9, 260));
export const noop = () => 0;
export const stay = (i: number) => i;

export const ROWS = {
  excalidraw: [
    {
      name: "Color fills",
      summary: "Add color to enclosed shapes.",
      Icon: IconPalette,
      by: "Zola R.",
      color: "#f1be9b",
    },
    {
      name: "Code window",
      summary: "Place a code snippet on the board.",
      Icon: IconCode,
      by: "Agent-Native",
    },
    {
      name: "Motion paths",
      summary: "Animate an object along a curve.",
      Icon: IconRoute,
      by: "Nella K.",
      color: "#cbb9ef",
    },
  ],
  readest: [
    {
      name: "Word lookup",
      summary: "See definitions on the page.",
      Icon: IconBook2,
      by: "Bram P.",
      color: "#adc8ef",
    },
    {
      name: "Reading ruler",
      summary: "Highlight the line you’re reading.",
      Icon: IconRuler2,
      by: "Nella K.",
      color: "#cbb9ef",
    },
    {
      name: "Chapter time",
      summary: "See how much reading time is left.",
      Icon: IconClock,
      by: "Oren S.",
      color: "#a8d7bf",
    },
  ],
  calendar: [
    {
      name: "Meeting briefs",
      summary: "See a prep note for your next call.",
      Icon: IconFileText,
      by: "Agent-Native",
    },
    {
      name: "Time zones",
      summary: "Check local times across your team.",
      Icon: IconWorld,
      by: "Oren S.",
      color: "#a8d7bf",
    },
    {
      name: "Event colors",
      summary: "Color meetings by type.",
      Icon: IconPalette,
      by: "Lumi B.",
      color: "#f0b5c3",
    },
  ],
  t3: [
    {
      name: "Agent inbox",
      summary: "See which chats need your input.",
      Icon: IconInbox,
      by: "Agent-Native",
    },
    {
      name: "Change summary",
      summary: "See lines added and removed.",
      Icon: IconCode,
      by: "Lumi B.",
      color: "#f0b5c3",
    },
    {
      name: "Test results",
      summary: "See which checks passed in chat.",
      Icon: IconSquareCheck,
      by: "Kit T.",
      color: "#e7d49e",
    },
  ],
  figcraft: [
    {
      name: "Layout guides",
      summary: "Align objects to the poster edges.",
      Icon: IconRuler2,
      by: "Lumi B.",
      color: "#f0b5c3",
    },
    {
      name: "Color palette",
      summary: "Pull colors from the artwork.",
      Icon: IconPalette,
      by: "Kit T.",
      color: "#e7d49e",
    },
    {
      name: "Pinned notes",
      summary: "Leave feedback right on the design.",
      Icon: IconMessages,
      by: "Zola R.",
      color: "#f1be9b",
    },
  ],
  "super-productivity": [
    {
      name: "Focus three",
      summary: "Pin your top three tasks for today.",
      Icon: IconPin,
      by: "Agent-Native",
    },
    {
      name: "Project tags",
      summary: "See which project each task is for.",
      Icon: IconTag,
      by: "Zola R.",
      color: "#f1be9b",
    },
    {
      name: "Focus timer",
      summary: "Start a 25-minute work session.",
      Icon: IconAlarm,
      by: "Bram P.",
      color: "#adc8ef",
    },
  ],
  mail: [
    {
      name: "Open questions",
      summary: "Find questions waiting for a reply.",
      Icon: IconMessages,
      by: "Agent-Native",
    },
    {
      name: "Reading pane",
      summary: "Read a message alongside the list.",
      Icon: IconColumns,
      by: "Agent-Native",
    },
    {
      name: "Sender icons",
      summary: "Spot familiar senders by their initials.",
      Icon: IconUsers,
      by: "Nella K.",
      color: "#cbb9ef",
    },
  ],
  stackedit: [
    {
      name: "Task list",
      summary: "Turn bullet points into a checklist.",
      Icon: IconSquareCheck,
      by: "Bram P.",
      color: "#adc8ef",
    },
    {
      name: "Plain language",
      summary: "Flag phrases you could simplify.",
      Icon: IconTypography,
      by: "Nella K.",
      color: "#cbb9ef",
    },
    {
      name: "Edit history",
      summary: "See recent revisions to the draft.",
      Icon: IconHistory,
      by: "Oren S.",
      color: "#a8d7bf",
    },
  ],
  zen: [
    {
      name: "Archive idle tabs",
      summary: "Close duplicate and idle tabs in one pass.",
      Icon: IconArchive,
      by: "Agent-Native",
    },
    {
      name: "Arc-style command bar",
      summary: "Float the address bar over a full-bleed page.",
      Icon: IconCommand,
      by: "Oren S.",
      color: "#a8d7bf",
    },
    {
      name: "Ask across tabs",
      summary: "Choose open pages to share with your agent.",
      Icon: IconMessages,
      by: "Nella K.",
      color: "#cbb9ef",
    },
  ],
  photocraft: [
    {
      name: "History wipe",
      summary: "Compare your edits against an earlier snapshot.",
      Icon: IconLayoutColumns,
      by: "Agent-Native",
    },
    {
      name: "Darkroom Layout",
      summary: "Edit edge to edge with floating panels.",
      Icon: IconAdjustmentsHorizontal,
      by: "Lumi B.",
      color: "#f0b5c3",
    },
    {
      name: "Separate texture",
      summary: "Retouch surface texture and tone separately.",
      Icon: IconLayersSubtract,
      by: "Kit T.",
      color: "#e7d49e",
    },
  ],
  comfyui: [
    {
      name: "Trace inputs",
      summary: "Select a node to highlight everything feeding it.",
      Icon: IconGitFork,
      by: "Agent-Native",
    },
    {
      name: "Compare workflows",
      summary: "Diff seeds, steps, samplers and links side by side.",
      Icon: IconGitCompare,
      by: "Bram P.",
      color: "#adc8ef",
    },
    {
      name: "Live VRAM meter",
      summary: "Keep GPU memory and step time visible in the bar.",
      Icon: IconCpu,
      by: "Oren S.",
      color: "#a8d7bf",
    },
  ],
} satisfies Record<string, ModRow[]>;

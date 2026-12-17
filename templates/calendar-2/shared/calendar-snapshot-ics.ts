import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

import type { CalendarSnapshot } from "./calendar-snapshot-export.js";

const encoder = new TextEncoder();
const ignored = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
]);
const blocks = new Set([
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "blockquote",
]);
export function descriptionText(value: string): string {
  if (!/<\/?[a-z][^>]*>/i.test(value)) return value;
  const read = (node: DefaultTreeAdapterTypes.ChildNode): string => {
    if (node.nodeName === "#text" && "value" in node) return node.value;
    if (!("tagName" in node) || ignored.has(node.tagName)) return "";
    if (node.tagName === "br") return "\n";
    const content = node.childNodes.map(read).join("");
    if (node.tagName === "a") {
      const href = node.attrs.find((attr) => attr.name === "href")?.value;
      if (href && URL.canParse(href)) {
        const link = new URL(href);
        if (
          ["https:", "http:", "mailto:"].includes(link.protocol) &&
          !link.username &&
          !link.password
        )
          return content.trim() === link.href
            ? content
            : `${content} (${link.href})`;
      }
    }
    return content + (blocks.has(node.tagName) ? "\n" : "");
  };
  return parseFragment(value)
    .childNodes.map(read)
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd();
}
function escaped(value: string): string {
  return value
    .replace(/\r\n|\r/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/[;,]/g, "\\$&");
}
function folded(value: string): string {
  let line = "",
    bytes = 0;
  const lines: string[] = [];
  for (const character of value) {
    const size = encoder.encode(character).byteLength;
    if (bytes + size > 75) {
      lines.push(line);
      line = " ";
      bytes = 1;
    }
    line += character;
    bytes += size;
  }
  lines.push(line);
  return lines.join("\r\n");
}
function timestamp(value: string): string {
  return new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function eventLines(snapshot: CalendarSnapshot, uid: string): string[] {
  const description = descriptionText(snapshot.description);
  return [
    "BEGIN:VEVENT",
    `UID:${escaped(uid)}`,
    `DTSTAMP:${timestamp(new Date().toISOString())}`,
    snapshot.allDay
      ? `DTSTART;VALUE=DATE:${snapshot.startDate.replace(/-/g, "")}`
      : `DTSTART:${timestamp(snapshot.startAt)}`,
    snapshot.allDay
      ? `DTEND;VALUE=DATE:${snapshot.endDate.replace(/-/g, "")}`
      : `DTEND:${timestamp(snapshot.endAt)}`,
    `SUMMARY:${escaped(snapshot.title)}`,
    ...(snapshot.location ? [`LOCATION:${escaped(snapshot.location)}`] : []),
    ...(description ? [`DESCRIPTION:${escaped(description)}`] : []),
    ...(snapshot.status ? [`STATUS:${snapshot.status.toUpperCase()}`] : []),
    ...(snapshot.transparency
      ? [`TRANSP:${snapshot.transparency.toUpperCase()}`]
      : []),
    ...(snapshot.visibility && snapshot.visibility !== "default"
      ? [`CLASS:${snapshot.visibility.toUpperCase()}`]
      : []),
    "END:VEVENT",
  ];
}

function calendarLines(bodies: string[][]): string[] {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agent-Native//Calendar snapshot//EN",
    "CALSCALE:GREGORIAN",
    ...bodies.flat(),
    "END:VCALENDAR",
  ];
}

// The suffix the server appends to a hashed copy UID. Shared so the size of a
// copy UID can be known without hashing, which keeps this module free of node
// built-ins and usable in the browser.
export const CALENDAR_SNAPSHOT_COPY_UID_SUFFIX = "@calendar.agent-native.com";

/**
 * The calendar file one selection produces, as text. The server writes the
 * downloaded bytes with this function and the client measures its size with it,
 * so a selection is only offered when the file it would produce is known to fit
 * the cap the action enforces.
 */
export function calendarSnapshotIcsText(
  snapshots: readonly CalendarSnapshot[],
  uidFor: (snapshot: CalendarSnapshot) => string,
): string {
  const lines = calendarLines(
    snapshots.map((snapshot) => eventLines(snapshot, uidFor(snapshot))),
  );
  return lines.map(folded).join("\r\n") + "\r\n";
}

/**
 * The UID this snapshot's file entry will carry, without hashing it. A saved
 * event keeps its own UID; a copy UID is 64 hex digits plus this suffix, and
 * neither form needs escaping or folding differently, so measuring with this
 * placeholder gives the same byte count as the served file.
 */
export function calendarSnapshotUidForSize(snapshot: CalendarSnapshot): string {
  return (
    snapshot.calendarEventUid ??
    `${"0".repeat(64)}${CALENDAR_SNAPSHOT_COPY_UID_SUFFIX}`
  );
}

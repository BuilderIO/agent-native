import {
  IconFileText,
  IconFolder,
  IconForms,
  IconLayoutGrid,
  IconLink,
  IconNotebook,
  IconPresentation,
  IconTable,
} from "@tabler/icons-react";

type LinkKind =
  | "document"
  | "folder"
  | "form"
  | "design"
  | "link"
  | "notebook"
  | "presentation"
  | "spreadsheet";

const hostKinds = new Map<string, LinkKind>([
  ["paper.dropbox.com", "document"],
  ["figma.com", "design"],
  ["www.figma.com", "design"],
  ["drive.google.com", "folder"],
  ["app.dev.notion.com", "notebook"],
  ["dev.notion.so", "notebook"],
  ["app.notion.com", "notebook"],
  ["notion.so", "notebook"],
  ["notion.com", "notebook"],
  ["www.notion.so", "notebook"],
  ["www.notion.com", "notebook"],
]);
const documentPaths: ReadonlyArray<readonly [string, LinkKind]> = [
  ["/document/", "document"],
  ["/spreadsheets/", "spreadsheet"],
  ["/presentation/", "presentation"],
  ["/forms/", "form"],
];

function calendarEventLinkKind(value: string): LinkKind {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "link";
  }
  if (url.hostname === "docs.google.com") {
    return (
      documentPaths.find(([prefix]) => url.pathname.startsWith(prefix))?.[1] ??
      "link"
    );
  }
  if (url.hostname === "dropbox.com" || url.hostname === "www.dropbox.com") {
    return url.pathname.includes(".paper") ? "document" : "link";
  }
  return hostKinds.get(url.hostname) ?? "link";
}

const linkIcons = {
  document: IconFileText,
  folder: IconFolder,
  form: IconForms,
  design: IconLayoutGrid,
  link: IconLink,
  notebook: IconNotebook,
  presentation: IconPresentation,
  spreadsheet: IconTable,
};

export function CalendarEventLinkIcon({ url }: { url: string }) {
  const kind = calendarEventLinkKind(url);
  const LinkIcon = linkIcons[kind];
  return <LinkIcon size={15} aria-hidden="true" data-link-kind={kind} />;
}

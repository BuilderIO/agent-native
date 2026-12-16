export interface OpenLink {
  text: string;
  url: string;
  source?: string;
}

export interface OpenAttachment {
  name: string;
  previewable: boolean;
}

export type OpenSuggestion =
  | {
      kind: "action" | "link";
      title: string;
      description?: string;
      url: string;
      source?: string;
    }
  | { kind: "attachment"; title: string; attachment: OpenAttachment };

function displayUrl(value: string): string {
  return value
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

function ambiguous(value: string): boolean {
  let result = value.toLowerCase();
  for (const part of [
    /click(ing)?/,
    "at",
    "right",
    "here",
    /visit(ing)?/,
    "this",
    "link",
    "url",
  ]) {
    result = result.replace(part, "");
  }
  return !result.trim();
}

function eligible(link: OpenLink): boolean {
  return (
    !!link.text &&
    typeof link.url === "string" &&
    /^https?:\/\//.test(link.url) &&
    /^https?:\/\/./.test(link.url) &&
    !(
      link.url.startsWith("https://sprh.mn/?vip") &&
      ["Mail", "Mail iOS", "Mail Android"].includes(link.text)
    ) &&
    !["Go to Mail", "Take me to Mail"].some((text) => link.text.includes(text))
  );
}

export function openSuggestions(
  actions: OpenLink[],
  links: OpenLink[],
  attachments: OpenAttachment[],
): OpenSuggestion[] {
  const seen = new Set<string>();
  const items: Extract<OpenSuggestion, { url: string }>[] = [];
  for (const [kind, entries] of [
    ["action", actions],
    ["link", links],
  ] as const) {
    for (const entry of entries) {
      if (!eligible(entry)) continue;
      let title = displayUrl(entry.text);
      if (ambiguous(title)) title = displayUrl(entry.url);
      const key = `${entry.url}${title}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const url = displayUrl(entry.url);
      items.push({
        kind,
        title,
        ...(url.toLowerCase() !== title.toLowerCase()
          ? { description: url }
          : {}),
        url: entry.url,
        ...(kind === "action" && entry.source ? { source: entry.source } : {}),
      });
    }
  }
  const ordered: OpenSuggestion[] = [
    ...items.filter((item) => item.kind === "action"),
    ...attachments.map((attachment) => ({
      kind: "attachment" as const,
      title: attachment.name,
      attachment,
    })),
    ...items.filter((item) => item.kind === "link"),
  ];
  const promoted = items.find(
    (item) =>
      (/^more details/i.test(item.title) &&
        /https:\/\/www\.google\.com\/calendar\/event/.test(item.url)) ||
      item.source === "ld-json" ||
      item.source === "microdata",
  );
  if (promoted) {
    if (
      /^more details/i.test(promoted.title) &&
      /https:\/\/www\.google\.com\/calendar\/event/.test(promoted.url)
    )
      promoted.title = "View in Google Calendar";
    ordered.splice(ordered.indexOf(promoted), 1);
    ordered.unshift(promoted);
  }
  return ordered;
}

export function activateAttachment(
  attachment: OpenAttachment,
  event: { modKey: boolean; shiftKey: boolean } | undefined,
  boundaries: {
    preview: (attachment: OpenAttachment) => void;
    download: (attachment: OpenAttachment) => void;
  },
): void {
  if (event && attachment.previewable && !event.modKey && !event.shiftKey)
    boundaries.preview(attachment);
  else boundaries.download(attachment);
}

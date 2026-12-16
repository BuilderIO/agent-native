import { IconExternalLink } from "@tabler/icons-react";

import { CommandGroup, CommandItem } from "../../ui/command";

const services = {
  docs: "https://docs.google.com",
  drive: "https://drive.google.com/drive/",
  sheets: "https://docs.google.com/spreadsheets/",
  calendar: "https://calendar.google.com/calendar/",
  contacts: "https://contacts.google.com/",
  slides: "https://docs.google.com/presentation/",
  hangouts: "https://hangouts.google.com/",
  meet: "https://meet.google.com/",
} as const;
type Kind = "mail" | "filters" | "accounts" | "labels" | keyof typeof services;
export function providerNavigationUrl(
  account: string,
  kind: Kind,
  threadPane: boolean,
  messageId?: string | null,
  threadId?: string | null,
) {
  const url = new URL(
    kind in services
      ? services[kind as keyof typeof services]
      : "https://mail.google.com/mail/?shxr=0",
  );
  url.searchParams.set("authuser", account);
  if (kind === "filters" || kind === "accounts" || kind === "labels")
    url.hash = `settings/${kind}`;
  else if (kind === "mail") {
    const id = messageId || threadId;
    if (threadPane && id && !/^draft[0-9a-f]{16}$/.test(id)) {
      url.searchParams.set("_shn", crypto.randomUUID());
      url.hash = `all/${encodeURIComponent(id)}`;
    }
  }
  return url.toString();
}

export function PaletteProviderNavigation({
  account,
  threadPane,
  messageId,
  threadId,
  labels,
  close,
  open = (url) => window.open(url, "_blank", "noopener,noreferrer"),
}: {
  account: string;
  threadPane: boolean;
  messageId?: string | null;
  threadId?: string | null;
  labels: {
    mail: string;
    thread: string;
    filters: string;
    accounts: string;
    labels: string;
  };
  close: () => void;
  open?: (url: string) => unknown;
}) {
  const id = messageId || threadId;
  const threadLink = Boolean(
    threadPane && id && !/^draft[0-9a-f]{16}$/.test(id),
  );
  return (
    <CommandGroup>
      {(
        [
          "mail",
          "docs",
          "drive",
          "sheets",
          "calendar",
          "contacts",
          "slides",
          "hangouts",
          "meet",
          "filters",
          "accounts",
          "labels",
        ] as const
      ).map((kind) => {
        const names = {
          docs: "Google Docs",
          drive: "Google Drive",
          sheets: "Google Sheets",
          calendar: "Google Calendar",
          contacts: "Google Contacts",
          slides: "Google Slides",
          hangouts: "Google Hangouts",
          meet: "Google Meet",
        } as const;
        const label =
          kind in names
            ? labels.mail.replace("Gmail", names[kind as keyof typeof names])
            : kind === "mail" && threadLink
              ? labels.thread
              : labels[kind as "mail" | "filters" | "accounts" | "labels"];
        return (
          <CommandItem
            key={kind}
            value={label}
            className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
            onSelect={() => {
              close();
              open(
                providerNavigationUrl(
                  account,
                  kind,
                  threadPane,
                  messageId,
                  threadId,
                ),
              );
            }}
          >
            <span className="mail-palette-selected-thread-action-icon">
              <IconExternalLink aria-hidden="true" size={18} stroke={1.8} />
            </span>
            <span className="mail-palette-selected-thread-action-label">
              {label}
            </span>
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}

export interface CollabUser {
  name: string;
  email: string;
  color: string;
  avatarUrl?: string;
}

export type PresencePayload = Record<string, unknown>;

export interface OtherPresence {
  clientId: number;
  user: CollabUser;
  presence: PresencePayload;
  isAgent: boolean;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export type RecentEditDescriptor =
  | { kind: "text"; quote: string }
  | { kind: "selector"; selector: string }
  | { kind: "paths"; paths: string[] }
  | { kind: "doc" }
  | { kind: string; [key: string]: unknown };

export interface RecentEdit {
  descriptor: RecentEditDescriptor;
  label?: string;
  at: number;
}

export interface AttributedRecentEdit extends RecentEdit {
  clientId: number;
  user: OtherPresence["user"];
  isAgent: boolean;
}

export const RECENT_EDITS_MAX = 5;
export const RECENT_EDIT_TTL_MS = 10_000;

const CURSOR_COLORS = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#a3e635",
  "#34d399",
  "#22d3ee",
  "#60a5fa",
  "#14b8a6",
  "#f472b6",
  "#e879f9",
];

export function emailToColor(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = ((hash << 5) - hash + email.charCodeAt(i)) | 0;
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

function channelLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const linear = (value: number) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * linear((n >> 16) & 255) +
    0.7152 * linear((n >> 8) & 255) +
    0.0722 * linear(n & 255)
  );
}

/** The ink for an identity color: white or near-black, whichever reads better on it. */
export function identityInk(background: string): string {
  const luminance = channelLuminance(background);
  const onWhite = 1.05 / (luminance + 0.05);
  const onBlack = (luminance + 0.05) / 0.05;
  return onWhite >= onBlack ? "#ffffff" : "#111111"; // guard:allow-raw-color — ink on a fixed identity color
}

export function emailToName(email: string): string {
  const local = email.split("@")[0] || email;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

function normalizeCollabEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function dedupeCollabUsersByEmail(users: CollabUser[]): CollabUser[] {
  const byEmail = new Map<string, CollabUser>();
  for (const user of users) {
    if (!user || typeof user.email !== "string") continue;
    const email = normalizeCollabEmail(user.email);
    if (!email || byEmail.has(email)) continue;
    byEmail.set(email, {
      name:
        typeof user.name === "string" && user.name.trim()
          ? user.name
          : emailToName(email),
      email,
      color:
        typeof user.color === "string" && user.color.trim()
          ? user.color
          : emailToColor(email),
      ...(typeof user.avatarUrl === "string" && user.avatarUrl.trim()
        ? { avatarUrl: user.avatarUrl }
        : {}),
    });
  }
  return Array.from(byEmail.values());
}

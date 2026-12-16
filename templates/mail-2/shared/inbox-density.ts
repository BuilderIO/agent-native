export const INBOX_DENSITIES = ["condensed", "minimal"] as const;

export type InboxDensity = (typeof INBOX_DENSITIES)[number];

export const DEFAULT_INBOX_DENSITY: InboxDensity = "condensed";

export function normalizeInboxDensity(value: unknown): InboxDensity {
  return INBOX_DENSITIES.includes(value as InboxDensity)
    ? (value as InboxDensity)
    : DEFAULT_INBOX_DENSITY;
}

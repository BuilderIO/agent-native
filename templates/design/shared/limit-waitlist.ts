export const LIMIT_WAITLISTS = ["credits", "apps"] as const;
export type LimitWaitlist = (typeof LIMIT_WAITLISTS)[number];

/** Per-user setting holding when the person joined each limit waitlist. */
export const LIMIT_WAITLISTS_SETTING_KEY = "limit-waitlists";

export const waitlistForLimit = (kind: string): LimitWaitlist =>
  kind === "apps" ? "apps" : "credits";

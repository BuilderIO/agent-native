import { useEffect, useRef } from "react";

import { hasExternalRecipients } from "../compose/external-recipients";
import { parseReminderQuery } from "../reminders/reminder-query";
import type { LocalComposeDeferredSelection } from "./LocalCompose";

export type AutoReminderSelection = Extract<
  LocalComposeDeferredSelection,
  { kind: "remind-me" }
>;

export type AutoReminderDefaults = {
  days: number;
  time: string;
  weekdaysOnly: boolean;
  replyRule: AutoReminderSelection["condition"];
};

function addressOf(entry: string): string {
  const bracketed = entry.match(/<([^>]+)>/);
  return (bracketed?.[1] ?? entry).trim();
}

export function splitRecipientList(value: string): string[] {
  return value
    .split(/[,;]/)
    .map(addressOf)
    .filter((address) => address.includes("@"));
}

/** The user's default reminder for a draft, or null when the draft has no external recipient. */
export function automaticReminderFor({
  recipients,
  senderEmail,
  defaults,
  now = new Date(),
  locale = "en-US",
}: {
  recipients: readonly string[];
  senderEmail: string;
  defaults: AutoReminderDefaults;
  now?: Date;
  locale?: string;
}): AutoReminderSelection | null {
  if (!hasExternalRecipients(recipients, senderEmail)) return null;
  const parsed = parseReminderQuery("remind me", now, locale, "", {
    days: defaults.days,
    time: defaults.time,
    weekdaysOnly: defaults.weekdaysOnly,
  });
  if (!parsed?.scheduledAt) return null;
  return {
    kind: "remind-me",
    scheduledAt: new Date(parsed.scheduledAt),
    condition: defaults.replyRule,
  };
}

/**
 * With Automatic Reminders on, an open draft that gains an external recipient takes the default
 * reminder. It applies once per open composer, so a reminder the sender clears stays cleared.
 */
export function useAutoReminder({
  enabled,
  composeOpen,
  sessionKey,
  to,
  cc,
  bcc,
  senderEmail,
  reminder,
  setReminder,
  defaults,
  locale,
}: {
  enabled: boolean;
  composeOpen: boolean;
  /** A new key (another thread or compose mode) starts a fresh draft. */
  sessionKey: string;
  to: string;
  cc: readonly string[];
  bcc: readonly string[];
  senderEmail: string;
  reminder: AutoReminderSelection | null;
  setReminder: (selection: AutoReminderSelection) => void;
  defaults: AutoReminderDefaults;
  locale: string;
}) {
  const appliedRef = useRef(false);
  const { days, time, weekdaysOnly, replyRule } = defaults;
  const sessionKeyRef = useRef(sessionKey);
  useEffect(() => {
    if (!composeOpen || sessionKeyRef.current !== sessionKey) {
      appliedRef.current = false;
    }
    sessionKeyRef.current = sessionKey;
  }, [composeOpen, sessionKey]);
  useEffect(() => {
    if (!enabled || !composeOpen || appliedRef.current) return;
    if (reminder) {
      appliedRef.current = true;
      return;
    }
    const selection = automaticReminderFor({
      recipients: [...splitRecipientList(to), ...cc, ...bcc],
      senderEmail,
      defaults: { days, time, weekdaysOnly, replyRule },
      locale,
    });
    if (!selection) return;
    appliedRef.current = true;
    setReminder(selection);
  }, [
    enabled,
    composeOpen,
    to,
    cc,
    bcc,
    senderEmail,
    reminder,
    setReminder,
    days,
    time,
    weekdaysOnly,
    replyRule,
    locale,
  ]);
}

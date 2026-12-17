import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import { EventParticipantInput } from "./EventParticipantInput";

export function CalendarGuestInviteInput({
  selectedEmails,
  onInvite,
  resetKey = 0,
}: {
  selectedEmails: string[];
  onInvite: (email: string) => Promise<void | false>;
  resetKey?: number | undefined;
}) {
  const t = useT();
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef<string | null>(null);
  const queue = useRef<string[]>([]);
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
      queue.current = [];
      inFlight.current = null;
    };
  }, []);
  useEffect(() => {
    generation.current += 1;
    queue.current = [];
    inFlight.current = null;
    setValue("");
    setSaving(false);
  }, [resetKey]);
  useEffect(() => {
    if (
      selectedEmails.some(
        (email) => email.toLowerCase() === value.trim().toLowerCase(),
      )
    )
      setValue("");
  }, [selectedEmails, value]);
  const drain = async () => {
    if (inFlight.current !== null) return;
    const activeGen = generation.current;
    while (queue.current.length > 0 && generation.current === activeGen) {
      const next = queue.current.shift();
      if (!next) continue;
      const normalized = next.trim().toLowerCase();
      inFlight.current = normalized;
      if (mounted.current && generation.current === activeGen) setSaving(true);
      try {
        const committed = await onInvite(next);
        if (mounted.current && generation.current === activeGen) {
          setValue((current) =>
            committed === false
              ? current.trim()
                ? current
                : next
              : current.trim().toLowerCase() === normalized
                ? ""
                : current,
          );
        }
      } catch {
        if (mounted.current && generation.current === activeGen) {
          setValue((current) => (current.trim() ? current : next));
        }
      } finally {
        if (generation.current === activeGen) inFlight.current = null;
      }
    }
    if (mounted.current && generation.current === activeGen) setSaving(false);
  };
  const invite = (email: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return;
    if (
      inFlight.current === normalized ||
      queue.current.some((queued) => queued.trim().toLowerCase() === normalized)
    ) {
      return;
    }
    queue.current.push(email);
    void drain();
  };
  return (
    <div className="calendar-event-guest-invite" aria-busy={saving}>
      <EventParticipantInput
        value={value}
        onValueChange={setValue}
        selectedEmails={selectedEmails}
        onAdd={(person) => {
          void invite(person.email);
        }}
        placeholder={t("calendarStudio.addParticipantOrRoom")}
        ariaLabel={t("calendarStudio.addParticipantOrRoom")}
      />
    </div>
  );
}

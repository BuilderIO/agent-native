import { useMemo, useRef, useState } from "react";

import { useActionQuery } from "@/lib/calendar-action-hooks";

import type { CalendarInviteContact } from "./CalendarInviteSection";

type OrgMember = {
  email: string;
  role: string;
  joinedAt: number;
};

type OrgMembersResult = { members: OrgMember[]; hasMore?: boolean };

const DISMISSED_STORAGE_PREFIX = "calendar-2:invite-dismissed";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function readDismissed(owner: string): readonly string[] {
  if (!owner || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      `${DISMISSED_STORAGE_PREFIX}:${owner}`,
    );
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((email): email is string => typeof email === "string")
      : [];
  } catch {
    return [];
  }
}

function writeDismissed(owner: string, emails: readonly string[]) {
  if (!owner || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${DISMISSED_STORAGE_PREFIX}:${owner}`,
      JSON.stringify(emails),
    );
  } catch {
    console.warn("Invite suggestion dismissals could not be saved.");
  }
}

export function isPastNewAccountWindow(joinedAt: number, now: number) {
  const cursor = new Date(joinedAt);
  let remaining = 3;
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return now >= cursor.getTime();
}

export function useInviteSuggestions(input: {
  enabled: boolean;
  ownerEmail: string;
  ownEmails: readonly string[];
}) {
  const owner = normalizeEmail(input.ownerEmail);
  const [dismissedState, setDismissedState] = useState(() => ({
    owner,
    emails: readDismissed(owner),
  }));
  let dismissed = dismissedState.emails;
  if (dismissedState.owner !== owner) {
    dismissed = readDismissed(owner);
    setDismissedState({ owner, emails: dismissed });
  }
  const dismissedRef = useRef(dismissed);
  dismissedRef.current = dismissed;
  const membersEnabled = input.enabled && Boolean(input.ownerEmail);
  const membersQuery = useActionQuery<OrgMembersResult>(
    "list-organization-members",
    { limit: 50 },
    {
      enabled: membersEnabled,
      queryKeyScope: [input.ownerEmail],
    },
  );
  const ownRowOnFirstPage = membersQuery.data?.members.some(
    (member) => normalizeEmail(member.email) === owner,
  );
  const ownRowQuery = useActionQuery<OrgMembersResult>(
    "list-organization-members",
    { limit: 10, search: input.ownerEmail.trim() },
    {
      enabled:
        membersEnabled &&
        membersQuery.data?.hasMore === true &&
        ownRowOnFirstPage === false,
      queryKeyScope: [input.ownerEmail, "own-row"],
    },
  );

  const contacts = useMemo<CalendarInviteContact[]>(() => {
    const own = new Set(
      [input.ownerEmail, ...input.ownEmails]
        .filter(Boolean)
        .map((email) => email.trim().toLowerCase()),
    );
    const seen = new Set<string>();
    const out: CalendarInviteContact[] = [];
    for (const member of membersQuery.data?.members ?? []) {
      const email = member.email.trim();
      const key = email.toLowerCase();
      if (!email || own.has(key) || seen.has(key) || dismissed.includes(key)) {
        continue;
      }
      seen.add(key);
      // No name is invented: the section falls back to the email when
      // displayName is empty.
      out.push({ email, displayName: "" });
      if (out.length === 3) break;
    }
    return out;
  }, [dismissed, input.ownerEmail, input.ownEmails, membersQuery.data]);

  // Unknown (no membership row, still loading) shows the card: only a known
  // joinedAt inside the window hides it.
  const ownJoinedAt = [
    ...(membersQuery.data?.members ?? []),
    ...(ownRowQuery.data?.members ?? []),
  ].find((member) => normalizeEmail(member.email) === owner)?.joinedAt;
  const withinNewAccountWindow =
    typeof ownJoinedAt === "number" &&
    Number.isFinite(ownJoinedAt) &&
    !isPastNewAccountWindow(ownJoinedAt, Date.now());

  return {
    contacts,
    withinNewAccountWindow,
    isLoading: membersQuery.isPending === true,
    onDismissContact: (contact: CalendarInviteContact) => {
      const key = normalizeEmail(contact.email);
      if (dismissedRef.current.includes(key)) return;
      const emails = [...dismissedRef.current, key];
      dismissedRef.current = emails;
      writeDismissed(owner, emails);
      setDismissedState({ owner, emails });
    },
  };
}

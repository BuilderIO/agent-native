/**
 * Builds the conflict-tooltip sections for a suggested meeting time. A hard "Unavailable" section
 * lists participants whose event overlaps the slot, and a soft "May be unavailable" section lists
 * participants whose adjacent event leaves no gap. Each section lists at most two participants and
 * reports how many more there are.
 *
 * Pure and deterministic. Participants named by the conflicting events are not merged in: the
 * availability action returns participant emails only, so there is no event list to draw them from
 * here.
 */
export interface MeetingConflictSuggestion {
  hardConflictParticipants: string[];
  softConflictParticipants: string[];
}

export type MeetingConflictKind = "hard" | "soft";

export interface MeetingConflictSection {
  kind: MeetingConflictKind;
  /** Every participant in the section, in source order. */
  participants: string[];
  /** The first `MAX_CONFLICT_PARTICIPANTS` participants. */
  shown: string[];
  /** How many participants are not shown. */
  overflow: number;
}

/** A conflict-tooltip section shows at most two participants. */
export const MAX_CONFLICT_PARTICIPANTS = 2;

/**
 * Sections in source order (hard then soft), each omitted when it has no
 * participants. Duplicate emails inside one list are collapsed, keeping the
 * first occurrence.
 */
export function meetingConflictSections(
  suggestion: MeetingConflictSuggestion,
): MeetingConflictSection[] {
  const sections: MeetingConflictSection[] = [];
  for (const [kind, emails] of [
    ["hard", suggestion.hardConflictParticipants],
    ["soft", suggestion.softConflictParticipants],
  ] as const) {
    const seenEmails = new Set<string>();
    const participants = emails.filter((email) => {
      const key = email.toLowerCase();
      if (seenEmails.has(key)) return false;
      seenEmails.add(key);
      return true;
    });
    if (participants.length === 0) continue;
    const shown = participants.slice(0, MAX_CONFLICT_PARTICIPANTS);
    sections.push({
      kind,
      participants,
      shown,
      overflow: participants.length - shown.length,
    });
  }
  return sections;
}

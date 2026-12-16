/**
 * Which provider path a triage patch (mark done, star, read, labels…) can take.
 *
 * Split out of the triage hook because the old inline condition collapsed two
 * very different situations into one silent `return`:
 *
 * if (data?.source !== "gmail" || !gmailAccountEmail) return;
 *
 * A sample thread genuinely has no mailbox to write to, so doing nothing is
 * correct there. A *provider* thread with an unresolved account is not: the
 * caller clicked Mark Done, nothing was enqueued, the row stayed in the
 * provider inbox, and the team-QA 06-archive step could only report "Provider
 * still in Inbox" 90 s later. That is the failure-that-looks-like-success bug
 * (orchestrator 11/4 04:30) and this helper exists so it cannot come back as a
 * silent branch.
 */
export type TriageProviderGate = "sample" | "unresolved" | "ready";

export function triageProviderGate({
  source,
  gmailAccountEmail,
}: {
  source: string | null | undefined;
  gmailAccountEmail: string | null | undefined;
}): TriageProviderGate {
  // A sample thread is not a provider thread at all: no write, no error.
  if (source === "sample") return "sample";
  // Anything that is not a provider thread behaves like the sample case.
  if (source !== "gmail") return "sample";
  // A provider thread with no resolved account email: the write cannot be
  // scoped, so say so instead of pretending the action succeeded.
  if (!gmailAccountEmail) return "unresolved";
  return "ready";
}

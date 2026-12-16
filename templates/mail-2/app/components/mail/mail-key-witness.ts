export type MailKeyWitnessEntry = {
  at: number;
  key: string;
  outcome: string;
  threadId: string | null;
  detail?: string | undefined;
};

const LIMIT = 20;

declare global {
  interface Window {
    __mailKeyWitness?: MailKeyWitnessEntry[];
  }
}

// Always-on so a headless flow can tell a dropped shortcut from one that ran.
// Holds thread ids and key names only, never message content.
export function recordMailKey(entry: {
  key: string;
  outcome: string;
  threadId: string | null;
  detail?: string | undefined;
}): MailKeyWitnessEntry {
  const full = { at: Date.now(), ...entry };
  if (typeof window !== "undefined") {
    const log = (window.__mailKeyWitness ??= []);
    log.push(full);
    if (log.length > LIMIT) log.splice(0, log.length - LIMIT);
  }
  console.info("[mail-key]", JSON.stringify(full));
  return full;
}

const TRIAGE_KEYS = new Set(["e", "E", "s", "u", "y", "!", "#", "[", "]"]);

export function isWitnessedTriageKey(key: string): boolean {
  return TRIAGE_KEYS.has(key);
}

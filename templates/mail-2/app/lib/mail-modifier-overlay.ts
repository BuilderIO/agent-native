import type { MailCacheModifier } from "../../shared/mail-local-types.js";

type JournalEntry = MailCacheModifier | undefined;

export class MailModifierOverlay extends Map<string, MailCacheModifier> {
  private journal: Map<string, JournalEntry> | null = null;

  beginJournal(): void {
    this.journal = new Map();
  }

  commitJournal(): void {
    this.journal = null;
  }

  rollbackJournal(): void {
    const journal = this.journal;
    this.journal = null;
    if (!journal) return;
    for (const [id, previous] of journal) {
      if (previous) super.set(id, previous);
      else super.delete(id);
    }
  }

  setJournaled(id: string, modifier: MailCacheModifier): void {
    this.remember(id);
    super.set(id, modifier);
  }

  deleteJournaled(id: string): void {
    this.remember(id);
    super.delete(id);
  }

  replaceAll(modifiers: Iterable<MailCacheModifier>): void {
    super.clear();
    for (const modifier of modifiers) super.set(modifier.id, modifier);
  }

  private remember(id: string): void {
    if (this.journal && !this.journal.has(id))
      this.journal.set(id, this.get(id));
  }
}

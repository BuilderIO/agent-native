import { bodyHoldsChanges } from "@shared/document-intent-merge";

export interface AuthoredContentBase {
  revision?: string;
  content: string;
  observed?: true;
}

// Forgetting an older observation only keeps the base held, which keeps text.
const MAX_SEEN = 16;

/**
 * A save the server merged with another writer's text confirms a body this
 * editor does not hold until that text reaches it through collaboration or
 * the reconcile. An edit authored on that body reads the missing text as
 * deleted, so edits stay on the base the merged save was authored on until
 * the editor holds the saved body. Holding it any longer reads a deliberate
 * deletion of the other writer's text as an edit that never touched it.
 */
export function createAuthoredContentBase() {
  let held: AuthoredContentBase | null = null;
  let unheld: { revision: string; base: AuthoredContentBase } | null = null;
  let acknowledged: {
    saved: AuthoredContentBase;
    base: AuthoredContentBase;
  } | null = null;
  // Only the editor's own reports say what it holds. The page's local copy
  // takes a save's answer, the other writer's text included, before the
  // editor receives that text.
  let editorContent: string | null = null;
  // The other writer's text can arrive and be deleted here before the save's
  // answer names the body that holds it. Saves queue, so one save's answer
  // leaves these for the next. Text seen before this tab's edit doesn't hold
  // that edit, so it can't release a later save.
  let seen: string[] = [];
  let checked: { key: string; shown: number } | null = null;
  let shownCount = 0;
  // The other writer's text can reach the editor before the save's answer,
  // or alongside typing here, so an exact match with the saved body misses
  // an editor that already holds it.
  const holds = (
    content: string,
    saved: AuthoredContentBase,
    base: AuthoredContentBase,
  ) =>
    content === saved.content ||
    bodyHoldsChanges(base.content, content, saved.content);
  return {
    saved(args: {
      saved: AuthoredContentBase;
      sentContent: string | undefined;
      authoredOn: AuthoredContentBase | null;
    }) {
      const { saved, sentContent, authoredOn } = args;
      if (!saved.revision) return;
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = authoredOn ? { saved, base: authoredOn } : null;
      unheld =
        authoredOn &&
        saved.content !== sentContent &&
        !shown.some((content) => holds(content, saved, authoredOn))
          ? { revision: saved.revision, base: authoredOn }
          : null;
      if (authoredOn && !unheld) held = saved;
    },
    /** A newer SQL snapshot is not an authored base until the editor holds it. */
    adopted(saved: AuthoredContentBase, authoredOn: AuthoredContentBase) {
      if (!saved.revision) return;
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = { saved, base: authoredOn };
      unheld = shown.some((content) => holds(content, saved, authoredOn))
        ? null
        : { revision: saved.revision, base: authoredOn };
    },
    /** The editor reported its text after an edit here. */
    edited(content: string) {
      editorContent = content;
    },
    /** The editor merged the saved body at `revision` into its own text. */
    merged(revision: string) {
      if (acknowledged?.saved.revision === revision) {
        held = acknowledged.saved;
        acknowledged = null;
      }
      if (unheld?.revision === revision) unheld = null;
    },
    /** The editor's text changed without an edit here, as a peer's arrives. */
    observed(content: string, saved: AuthoredContentBase) {
      editorContent = content;
      seen.push(content);
      shownCount += 1;
      if (seen.length > MAX_SEEN) seen.shift();
      const ack = acknowledged;
      const acknowledgedRevision = ack?.saved.revision;
      if (
        ack &&
        acknowledgedRevision !== undefined &&
        acknowledgedRevision === saved.revision
      ) {
        unheld = holds(content, ack.saved, ack.base)
          ? null
          : { revision: acknowledgedRevision, base: ack.base };
        if (!unheld) held = ack.saved;
        return;
      }
      if (!unheld || unheld.revision !== saved.revision) return;
      if (holds(content, saved, unheld.base)) unheld = null;
    },
    base(
      saved: AuthoredContentBase,
      marker?: { revision: string | null; body: string | null } | null,
    ): AuthoredContentBase {
      // The SQL query can lead or trail this tab's shared document. Capture
      // the local marker now, before an adoption can change the pending edit.
      const revision = marker?.revision;
      const content = marker?.body;
      if (typeof revision === "string" && typeof content === "string") {
        const markerNumber = /^body:(\d+):/.exec(revision);
        const savedNumber =
          saved.revision && /^body:(\d+):/.exec(saved.revision);
        // The marker only moves when the live copy takes a body in or a save
        // confirms it, so a page can show a newer saved body than it names.
        const key = `${revision} ${saved.revision}`;
        if (
          markerNumber &&
          savedNumber &&
          Number(savedNumber[1]) > Number(markerNumber[1]) &&
          held?.revision !== saved.revision &&
          unheld?.revision !== saved.revision &&
          (checked?.key !== key || checked.shown !== shownCount)
        ) {
          checked = { key, shown: shownCount };
          if (seen.some((text) => holds(text, saved, { content })))
            held = saved;
        }
        const heldNumber = held?.revision && /^body:(\d+):/.exec(held.revision);
        if (
          held?.revision &&
          heldNumber &&
          markerNumber &&
          Number(heldNumber[1]) > Number(markerNumber[1]) &&
          unheld?.revision !== held.revision
        ) {
          return {
            revision: held.revision,
            content: held.content,
            observed: true,
          };
        }
        if (markerNumber) return { revision, content, observed: true };
      }
      return unheld && unheld.revision === saved.revision
        ? unheld.base
        : { revision: saved.revision, content: saved.content };
    },
    reset() {
      held = null;
      unheld = null;
      acknowledged = null;
      editorContent = null;
      seen = [];
      checked = null;
    },
  };
}

import { bodyHoldsChanges } from "@shared/document-intent-merge";

export interface AuthoredContentBase {
  revision?: string;
  content: string;
}

// Forgetting an older observation only keeps the base held, which keeps text.
const MAX_SEEN = 16;

// Whether `after` keeps every character of `before` in order (only insertions).
function onlyInsertsText(before: string, after: string): boolean {
  if (after.length < before.length) return false;
  let kept = 0;
  for (let at = 0; at < after.length && kept < before.length; at += 1) {
    if (after[at] === before[kept]) kept += 1;
  }
  return kept === before.length;
}

/**
 * A save the server merged with another writer's text confirms a body this
 * editor does not hold until that text reaches it through collaboration or
 * the reconcile. An edit authored on that body reads the missing text as
 * deleted, so edits stay on the base the merged save was authored on until
 * the editor holds the saved body. Holding it any longer reads a deliberate
 * deletion of the other writer's text as an edit that never touched it.
 */
export function createAuthoredContentBase() {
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
      // Only hold `authoredOn` while waiting for another writer's text if the
      // server's confirmed body actually preserves what this save sent, and we
      // are not re-pinning the same already-held stale base across another save.
      const holdsSent =
        authoredOn !== null &&
        sentContent !== undefined &&
        (saved.content === sentContent ||
          holds(saved.content, { content: sentContent }, authoredOn));
      const alreadyHeldSameBase =
        unheld !== null &&
        authoredOn !== null &&
        unheld.base.revision !== undefined &&
        unheld.base.revision === authoredOn.revision;
      const keepHeld =
        authoredOn !== null &&
        saved.content !== sentContent &&
        holdsSent &&
        !alreadyHeldSameBase &&
        !shown.some((content) => holds(content, saved, authoredOn));
      acknowledged =
        authoredOn && (saved.content === sentContent || keepHeld)
          ? { saved, base: authoredOn }
          : null;
      unheld = keepHeld ? { revision: saved.revision, base: authoredOn } : null;
    },
    /** A newer SQL snapshot is not an authored base until the editor holds it. */
    adopted(saved: AuthoredContentBase, authoredOn: AuthoredContentBase) {
      if (!saved.revision) return;
      const shown = editorContent === null ? seen : [...seen, editorContent];
      const alreadyHeldSameBase =
        unheld !== null &&
        unheld.revision !== saved.revision &&
        unheld.base.revision !== undefined &&
        unheld.base.revision === authoredOn.revision;
      if (alreadyHeldSameBase) {
        acknowledged = null;
        unheld = null;
        return;
      }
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
      if (acknowledged?.saved.revision === revision) acknowledged = null;
      if (unheld?.revision === revision) unheld = null;
    },
    /** The editor's text changed without an edit here, as a peer's arrives. */
    observed(content: string, saved: AuthoredContentBase) {
      editorContent = content;
      seen.push(content);
      if (seen.length > MAX_SEEN) seen.shift();
      const ack = acknowledged;
      const acknowledgedRevision = ack?.saved.revision;
      if (
        ack &&
        acknowledgedRevision !== undefined &&
        acknowledgedRevision === saved.revision
      ) {
        // In Yjs a peer's stale snapshot can never un-delete text; if `content`
        // keeps all of `ack.saved` and only adds text (such as a peer retyping
        // a deleted word), do not roll the authored base backwards to `ack.base`.
        if (onlyInsertsText(ack.saved.content, content)) {
          unheld = null;
          return;
        }
        unheld = holds(content, ack.saved, ack.base)
          ? null
          : { revision: acknowledgedRevision, base: ack.base };
        return;
      }
      if (!unheld || unheld.revision !== saved.revision) return;
      if (holds(content, saved, unheld.base)) unheld = null;
    },
    base(saved: AuthoredContentBase): AuthoredContentBase {
      return unheld && unheld.revision === saved.revision
        ? unheld.base
        : { revision: saved.revision, content: saved.content };
    },
    reset() {
      unheld = null;
      acknowledged = null;
      editorContent = null;
      seen = [];
    },
  };
}

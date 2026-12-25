import {
  bodyHoldsChanges,
  bodyHoldsSavedContent,
} from "@shared/document-intent-merge";
import { canonicalizeNfm } from "@shared/nfm";

export interface AuthoredContentBase {
  revision?: string;
  content: string;
}

export interface ObservedEditorBodyOptions {
  /** Saved revision recorded in the live collab doc's adoption marker, if any. */
  adoptedBase?: AuthoredContentBase | null;
  /** False while the collab doc holds only an unverified browser local copy. */
  synced?: boolean;
}

// Forgetting an older observation only keeps the base held, which keeps text.
const MAX_SEEN = 16;

function parseBodyRevisionNumber(revision: string | undefined): number | null {
  if (!revision) return null;
  const match = /^body:(0|[1-9]\d*):/.exec(revision);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function isOlderRevision(
  candidate: string | undefined,
  current: string | undefined,
): boolean {
  if (!candidate || !current || candidate === current) return false;
  const candidateNum = parseBodyRevisionNumber(candidate);
  const currentNum = parseBodyRevisionNumber(current);
  if (candidateNum !== null && currentNum !== null) {
    return candidateNum < currentNum;
  }
  return false;
}

/**
 * A save may name body N as its base only if the editor really showed body N
 * when typing began.
 *
 * A save the server merged with another writer's text confirms a body this
 * editor does not hold until that text reaches it through collaboration or
 * the reconcile. Likewise, if a live collab doc lags behind SQL on open or
 * flips back to an older body, edits stay on the body the editor actually
 * showed (or an unknown base when no older revision token is known) so the
 * server merges or files the text instead of answering 200 over newer words.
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
  // Latest saved revision confirmed shown by the synced editor.
  let shownRevision: string | null = null;
  // Saved revision matched by an unverified browser local copy; guards fast
  // local typing right before server sync settles on the same base.
  let localMatchedRevision: string | null = null;
  let lastEditedContent: string | null = null;
  let lastConfirmedAdoptedRevision: string | null = null;
  // Saved bodies previously observed or saved in this session, keyed by
  // canonical NFM (and raw/canonical form for O(1) steady-state lookup) so a
  // later flip back to an older body recovers its revision.
  const knownSaved = new Map<string, AuthoredContentBase>();
  const knownSavedByRaw = new Map<string, AuthoredContentBase>();
  let lastSavedRaw: string | null = null;
  let lastSavedCanonical: string | null = null;
  let lastAdoptedRaw: string | null = null;
  let lastAdoptedCanonical: string | null = null;
  let observedOnce = false;
  let editedBeforeObserve = false;
  const canonicalOfSaved = (saved: AuthoredContentBase): string => {
    if (lastSavedRaw === saved.content && lastSavedCanonical !== null) {
      return lastSavedCanonical;
    }
    const canonical = canonicalizeNfm(saved.content);
    lastSavedRaw = saved.content;
    lastSavedCanonical = canonical;
    return canonical;
  };
  const canonicalOfAdopted = (adopted: AuthoredContentBase): string => {
    if (lastAdoptedRaw === adopted.content && lastAdoptedCanonical !== null) {
      return lastAdoptedCanonical;
    }
    const canonical = canonicalizeNfm(adopted.content);
    lastAdoptedRaw = adopted.content;
    lastAdoptedCanonical = canonical;
    return canonical;
  };
  const rememberSaved = (entry: AuthoredContentBase) => {
    if (!entry.revision) return;
    const key = canonicalizeNfm(entry.content);
    knownSaved.delete(key);
    knownSaved.set(key, entry);
    knownSavedByRaw.set(key, entry);
    knownSavedByRaw.set(entry.content, entry);
    while (knownSaved.size > MAX_SEEN) {
      const oldest = knownSaved.keys().next().value;
      if (oldest === undefined) break;
      const evicted = knownSaved.get(oldest);
      knownSaved.delete(oldest);
      if (evicted) {
        if (knownSavedByRaw.get(oldest) === evicted) {
          knownSavedByRaw.delete(oldest);
        }
        if (knownSavedByRaw.get(evicted.content) === evicted) {
          knownSavedByRaw.delete(evicted.content);
        }
      }
    }
  };
  const matchesExact = (content: string, saved: AuthoredContentBase) =>
    content === saved.content ||
    canonicalizeNfm(content) === canonicalOfSaved(saved);
  // The other writer's text can reach the editor before the save's answer,
  // or alongside typing here, so an exact match with the saved body misses
  // an editor that already holds it.
  const holds = (
    content: string,
    saved: AuthoredContentBase,
    base: AuthoredContentBase,
  ) =>
    matchesExact(content, saved) ||
    bodyHoldsSavedContent(content, saved.content) ||
    bodyHoldsChanges(base.content, content, saved.content);
  return {
    saved(args: {
      saved: AuthoredContentBase;
      sentContent: string | undefined;
      authoredOn: AuthoredContentBase | null;
    }) {
      const { saved, sentContent, authoredOn } = args;
      if (!saved.revision) return;
      if (authoredOn) rememberSaved(authoredOn);
      rememberSaved(saved);
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = authoredOn ? { saved, base: authoredOn } : null;
      unheld =
        authoredOn &&
        saved.content !== sentContent &&
        !shown.some((content) => holds(content, saved, authoredOn))
          ? { revision: saved.revision, base: authoredOn }
          : null;
      if (unheld === null) {
        shownRevision = saved.revision;
        localMatchedRevision = null;
      }
    },
    /** A newer SQL snapshot is not an authored base until the editor holds it. */
    adopted(saved: AuthoredContentBase, authoredOn: AuthoredContentBase) {
      if (!saved.revision) return;
      rememberSaved(authoredOn);
      rememberSaved(saved);
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = { saved, base: authoredOn };
      unheld = shown.some((content) => holds(content, saved, authoredOn))
        ? null
        : { revision: saved.revision, base: authoredOn };
      if (unheld === null) {
        shownRevision = saved.revision;
        localMatchedRevision = null;
      }
    },
    /** The editor reported its text after an edit here. */
    edited(content: string) {
      if (!observedOnce) editedBeforeObserve = true;
      editorContent = content;
      lastEditedContent = content;
    },
    /** The editor merged the saved body at `revision` into its own text. */
    merged(revision: string) {
      if (acknowledged?.saved.revision === revision) acknowledged = null;
      if (unheld?.revision === revision) unheld = null;
      shownRevision = revision;
      localMatchedRevision = null;
    },
    /** The editor's text changed without an edit here, as a peer's arrives. */
    observed(
      content: string,
      saved: AuthoredContentBase,
      options?: ObservedEditorBodyOptions,
    ) {
      const synced = options?.synced ?? true;
      const adoptedBase = options?.adoptedBase ?? null;
      const adoptedRevision = adoptedBase?.revision ?? null;
      observedOnce = true;
      editorContent = content;
      if (synced) {
        seen.push(content);
        if (seen.length > MAX_SEEN) seen.shift();
      }
      const ack = acknowledged;
      const acknowledgedRevision = ack?.saved.revision;
      const ackMatchesSaved =
        ack !== null &&
        acknowledgedRevision !== undefined &&
        acknowledgedRevision === saved.revision;
      if (
        synced &&
        saved.revision !== undefined &&
        shownRevision === saved.revision &&
        unheld === null &&
        !ackMatchesSaved &&
        adoptedRevision === lastConfirmedAdoptedRevision
      ) {
        if (content === saved.content) return;
        if (
          adoptedBase &&
          adoptedRevision !== null &&
          isOlderRevision(adoptedRevision, saved.revision) &&
          (content === adoptedBase.content ||
            content === canonicalOfAdopted(adoptedBase))
        ) {
          unheld = { revision: saved.revision, base: adoptedBase };
          return;
        }
        const matchedKnown = knownSavedByRaw.get(content);
        if (
          matchedKnown &&
          isOlderRevision(matchedKnown.revision, saved.revision)
        ) {
          unheld = { revision: saved.revision, base: matchedKnown };
          return;
        }
        return;
      }
      if (
        ack &&
        acknowledgedRevision !== undefined &&
        acknowledgedRevision === saved.revision
      ) {
        if (synced && holds(content, ack.saved, ack.base)) {
          unheld = null;
          acknowledged = null;
          shownRevision = acknowledgedRevision;
          localMatchedRevision = null;
          lastConfirmedAdoptedRevision = adoptedRevision;
          rememberSaved(saved);
        } else if (!holds(content, ack.saved, ack.base)) {
          unheld = { revision: acknowledgedRevision, base: ack.base };
        }
        return;
      }
      if (matchesExact(content, saved)) {
        if (saved.revision) {
          if (synced) {
            shownRevision = saved.revision;
            localMatchedRevision = null;
            lastConfirmedAdoptedRevision = adoptedRevision;
            rememberSaved(saved);
            if (unheld?.revision === saved.revision) unheld = null;
          } else {
            localMatchedRevision = saved.revision;
          }
        }
        return;
      }
      if (unheld && unheld.revision === saved.revision) {
        if (synced && holds(content, saved, unheld.base)) {
          unheld = null;
          shownRevision = saved.revision;
          localMatchedRevision = null;
          lastConfirmedAdoptedRevision = adoptedRevision;
          rememberSaved(saved);
          return;
        }
      }
      if (!saved.revision) return;
      if (
        adoptedBase?.revision &&
        isOlderRevision(adoptedBase.revision, saved.revision)
      ) {
        if (holds(content, saved, adoptedBase)) {
          if (synced) {
            unheld = null;
            shownRevision = saved.revision;
            localMatchedRevision = null;
            lastConfirmedAdoptedRevision = adoptedRevision;
            rememberSaved(saved);
          } else {
            localMatchedRevision = saved.revision;
          }
          return;
        }
        unheld = { revision: saved.revision, base: adoptedBase };
        return;
      }
      const matchedKnown =
        knownSavedByRaw.get(content) ??
        knownSaved.get(canonicalizeNfm(content));
      if (
        matchedKnown &&
        isOlderRevision(matchedKnown.revision, saved.revision)
      ) {
        unheld = { revision: saved.revision, base: matchedKnown };
        return;
      }
      if (bodyHoldsSavedContent(content, saved.content)) {
        if (synced) {
          unheld = null;
          shownRevision = saved.revision;
          localMatchedRevision = null;
          lastConfirmedAdoptedRevision = adoptedRevision;
          rememberSaved(saved);
        } else {
          localMatchedRevision = saved.revision;
        }
        return;
      }
      const localEditOnMatchedCopy =
        localMatchedRevision === saved.revision &&
        lastEditedContent !== null &&
        content === lastEditedContent;
      if (
        shownRevision !== saved.revision &&
        !editedBeforeObserve &&
        !localEditOnMatchedCopy
      ) {
        unheld = { revision: saved.revision, base: { content } };
      }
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
      shownRevision = null;
      localMatchedRevision = null;
      lastEditedContent = null;
      lastConfirmedAdoptedRevision = null;
      lastSavedRaw = null;
      lastSavedCanonical = null;
      lastAdoptedRaw = null;
      lastAdoptedCanonical = null;
      observedOnce = false;
      editedBeforeObserve = false;
      knownSaved.clear();
      knownSavedByRaw.clear();
    },
  };
}

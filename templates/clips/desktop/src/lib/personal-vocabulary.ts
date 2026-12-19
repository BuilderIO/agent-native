import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";

export interface VocabularyEntry {
  id: string;
  term: string;
  replacement: string;
  confidence: number;
  usesCount: number;
}

/** The vocabulary as this client knows it. Only `loaded` carries entries, so
 * a vocabulary that never loaded, or failed to, can't pass for an empty one. */
export type Vocabulary =
  | { status: "unloaded" }
  | { status: "failed"; error: string }
  | { status: "loaded"; entries: VocabularyEntry[]; loadedAt: number };

const FRESH_MS = 60_000;

let vocabulary: Vocabulary = { status: "unloaded" };
let serverUrl = "";
// Bumped whenever a fetch already under way may return a stale list.
let generation = 0;
let inflight: { generation: number; promise: Promise<Vocabulary> } | null =
  null;

export function configureVocabularyClient(url: string): void {
  const next = url.replace(/\/+$/, "");
  if (next === serverUrl) return;
  serverUrl = next;
  generation += 1;
  vocabulary = { status: "unloaded" };
}

function isFresh(current: Vocabulary): boolean {
  return (
    current.status === "loaded" && Date.now() - current.loadedAt < FRESH_MS
  );
}

/** One fetch per generation, however many callers ask. A response from an
 * older generation is dropped, and a failed fetch keeps entries already
 * loaded. */
function refreshVocabulary(): Promise<Vocabulary> {
  if (inflight?.generation === generation) return inflight.promise;
  const requested = generation;
  const url = serverUrl;
  const promise = (async (): Promise<Vocabulary> => {
    try {
      const res = await fetch(`${url}/_agent-native/actions/list-vocabulary`, {
        method: "GET",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { vocabulary?: unknown };
      if (!Array.isArray(data.vocabulary)) {
        throw new Error("the response has no vocabulary list");
      }
      if (requested === generation) {
        vocabulary = {
          status: "loaded",
          entries: data.vocabulary as VocabularyEntry[],
          loadedAt: Date.now(),
        };
      }
    } catch (err) {
      console.warn("[personal-vocabulary] loading the vocabulary failed:", err);
      if (requested === generation && vocabulary.status !== "loaded") {
        vocabulary = {
          status: "failed",
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
    return requested === generation ? vocabulary : loadVocabulary();
  })();
  inflight = { generation: requested, promise };
  void promise.finally(() => {
    if (inflight?.promise === promise) inflight = null;
  });
  return promise;
}

/** The vocabulary, fetched first when the copy on hand is missing or a minute
 * old. */
export async function loadVocabulary(): Promise<Vocabulary> {
  if (isFresh(vocabulary) || !serverUrl) return vocabulary;
  return refreshVocabulary();
}

/**
 * The vocabulary on hand, without waiting on the network. Starts a refresh
 * when it is missing or a minute old. A dictation start reads this so the
 * microphone does not wait for the server.
 */
export function currentVocabulary(): Vocabulary {
  if (!isFresh(vocabulary) && serverUrl) void refreshVocabulary();
  return vocabulary;
}

// After a write the list on hand is out of date, and so is any fetch already
// under way; the old entries stay usable until the new list arrives.
function invalidateVocabulary(): void {
  generation += 1;
  if (vocabulary.status === "loaded") {
    vocabulary = { ...vocabulary, loadedAt: 0 };
  }
}

function editDistance(a: string, b: string): number {
  const charsB = [...b];
  let prev = Array.from({ length: charsB.length + 1 }, (_, j) => j);
  let distance = charsB.length;
  for (const [i, charA] of [...a].entries()) {
    let diagonal = i;
    let left = i + 1;
    const cur = [left];
    for (const [j, up] of prev.slice(1).entries()) {
      const cost = charA === charsB[j] ? 0 : 1;
      left = Math.min(up + 1, left + 1, diagonal + cost);
      diagonal = up;
      cur.push(left);
    }
    prev = cur;
    distance = left;
  }
  return distance;
}

export function isPlausibleCorrection(
  term: string,
  replacement: string,
): boolean {
  if (term.length < 3 || replacement.length < 3) return false;
  const a = term.toLowerCase();
  const b = replacement.toLowerCase();
  if (a.includes(b) || b.includes(a)) return false;
  const allowed = Math.max(1, Math.floor(Math.max(a.length, b.length) / 3));
  return editDistance(a, b) <= allowed;
}

export function diffSingleWord(
  before: string,
  after: string,
): { term: string; replacement: string } | null {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);
  if (a.length !== b.length) return null;
  let diff: { term: string; replacement: string } | null = null;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (diff) return null;
    const term = a[i].replace(/[^\p{L}\p{N}'-]/gu, "");
    const replacement = b[i].replace(/[^\p{L}\p{N}'-]/gu, "");
    if (!term || !replacement) return null;
    if (term.toLowerCase() === replacement.toLowerCase()) return null;
    if (!isPlausibleCorrection(term, replacement)) return null;
    diff = { term, replacement };
  }
  return diff;
}

async function readFocusedFieldText(): Promise<string | null> {
  try {
    const text = await invoke<string>("read_focused_field_text").catch(
      () => "",
    );
    return text || null;
  } catch {
    return null;
  }
}

let activeMonitorId = 0;

export interface VocabularySuggestion {
  id: number;
  term: string;
  replacement: string;
  expiresAt: number;
}

export const VOCAB_SUGGESTION_EVENT = "voice:vocab-suggestion";
export const VOCAB_SUGGESTION_ANSWER_EVENT = "voice:vocab-suggestion-answer";
export const VOCAB_SUGGESTION_READY_EVENT = "voice:vocab-suggestion-ready";
export const VOCAB_SUGGESTION_SAVED_EVENT = "voice:vocab-suggestion-saved";
export const VOCAB_SUGGESTION_TIMEOUT_MS = 12_000;
export const VOCAB_SUGGESTION_ANSWER_GRACE_MS = 1_000;
export const VOCAB_SAVE_TIMEOUT_MS = 8_000;
export const VOCAB_SAVE_RESULT_MS = { saved: 1_500, failed: 4_000 } as const;

let pendingSuggestion: VocabularySuggestion | null = null;
let shownSaveId: number | null = null;
let nextSuggestionId = 0;
let suggestionEpoch = 0;
let answerListener: Promise<boolean> | null = null;
const settledListeners = new Set<() => void>();

export function hasPendingVocabularySuggestion(): boolean {
  return pendingSuggestion !== null || shownSaveId !== null;
}

export function onVocabularySuggestionSettled(listener: () => void) {
  settledListeners.add(listener);
  return () => {
    settledListeners.delete(listener);
  };
}

function settleSuggestion(): void {
  for (const listener of settledListeners) listener();
}

export function dismissVocabularySuggestion(): void {
  activeMonitorId += 1;
  suggestionEpoch += 1;
  pendingSuggestion = null;
  shownSaveId = null;
}

async function saveVocabularyTerm(
  term: string,
  replacement: string,
): Promise<boolean> {
  if (!serverUrl) return false;
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    VOCAB_SAVE_TIMEOUT_MS,
  );
  try {
    const res = await fetch(
      `${serverUrl}/_agent-native/actions/add-vocabulary-term`,
      {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ term, replacement, confidence: 0.7 }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      console.error("[personal-vocabulary] save rejected:", res.status);
      return false;
    }
    invalidateVocabulary();
    return true;
  } catch (err) {
    console.error("[personal-vocabulary] save failed:", err);
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function answerVocabularySuggestion(
  id: number,
  accept: boolean,
): Promise<void> {
  const suggestion = pendingSuggestion;
  if (
    suggestion?.id !== id ||
    Date.now() > suggestion.expiresAt + VOCAB_SUGGESTION_ANSWER_GRACE_MS
  ) {
    if (accept) {
      void emit(VOCAB_SUGGESTION_SAVED_EVENT, { id, saved: false }).catch(
        () => {},
      );
    }
    return;
  }
  pendingSuggestion = null;
  if (!accept) {
    settleSuggestion();
    return;
  }
  shownSaveId = id;
  const saved = await saveVocabularyTerm(
    suggestion.term,
    suggestion.replacement,
  );
  void emit(VOCAB_SUGGESTION_SAVED_EVENT, { id, saved }).catch(() => {});
  if (shownSaveId !== id) return;
  window.setTimeout(
    () => {
      if (shownSaveId !== id) return;
      shownSaveId = null;
      settleSuggestion();
    },
    saved ? VOCAB_SAVE_RESULT_MS.saved : VOCAB_SAVE_RESULT_MS.failed,
  );
}

function ensureAnswerListener(): Promise<boolean> {
  answerListener ??= Promise.allSettled([
    listen<{ id?: unknown; accept?: unknown } | undefined>(
      VOCAB_SUGGESTION_ANSWER_EVENT,
      (event) => {
        const id = event.payload?.id;
        if (typeof id === "number" && Number.isSafeInteger(id)) {
          void answerVocabularySuggestion(id, event.payload?.accept === true);
        }
      },
    ),
    listen(VOCAB_SUGGESTION_READY_EVENT, () => {
      if (pendingSuggestion) {
        void emit(VOCAB_SUGGESTION_EVENT, pendingSuggestion).catch(() => {});
      }
    }),
  ]).then((results) => {
    const failure = results.find((result) => result.status === "rejected");
    if (!failure) return true;
    for (const result of results) {
      if (result.status === "fulfilled") result.value();
    }
    answerListener = null;
    console.warn(
      "[personal-vocabulary] suggestion listeners failed:",
      failure.reason,
    );
    return false;
  });
  return answerListener;
}

export async function proposeVocabularySuggestion(
  term: string,
  replacement: string,
): Promise<VocabularySuggestion | null> {
  const epoch = suggestionEpoch;
  if (!(await ensureAnswerListener())) return null;
  if (epoch !== suggestionEpoch) return null;
  const suggestion = {
    id: ++nextSuggestionId,
    term,
    replacement,
    expiresAt: Date.now() + VOCAB_SUGGESTION_TIMEOUT_MS,
  };
  pendingSuggestion = suggestion;
  shownSaveId = null;
  window.setTimeout(() => {
    if (pendingSuggestion?.id !== suggestion.id) return;
    pendingSuggestion = null;
    settleSuggestion();
  }, VOCAB_SUGGESTION_TIMEOUT_MS + VOCAB_SUGGESTION_ANSWER_GRACE_MS);
  void invoke("show_flow_bar").catch(() => {});
  void emit(VOCAB_SUGGESTION_EVENT, suggestion).catch(() => {});
  return suggestion;
}

export function recordPasteForLearn(pastedText: string): void {
  if (!pastedText.trim() || !serverUrl) return;
  const myId = ++activeMonitorId;
  const baseline = pastedText.trim();
  const start = Date.now();
  const tick = async () => {
    if (myId !== activeMonitorId) return;
    if (Date.now() - start > 10_000) return;
    const current = await readFocusedFieldText();
    if (myId !== activeMonitorId) return;
    if (current && current.trim() !== baseline) {
      const diff = diffSingleWord(baseline, current.trim());
      if (diff) {
        void proposeVocabularySuggestion(diff.term, diff.replacement);
        return;
      }
    }
    window.setTimeout(tick, 200);
  };
  window.setTimeout(tick, 400);
}

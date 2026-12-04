import {
  readClientAppState,
  writeClientAppState,
} from "@agent-native/core/client/application-state";
import { useEffect, useSyncExternalStore } from "react";

/** application_state key: the app each chat shows as its icon, by thread id. */
export const CHAT_APP_MARKS_STATE_KEY = "dispatch-chat-app-marks";

/** Oldest marks drop off past this many chats. */
export const CHAT_APP_MARKS_LIMIT = 500;

interface SavedChatAppMarks {
  marks: Record<string, string>;
}

export type ChatAppMarksState =
  | { status: "loading" }
  | { status: "ready"; marks: ReadonlyMap<string, string> }
  | { status: "unreadable" };

export type RecordChatAppMarkResult = "recorded" | "already-set";

const APP_MENTION_TOKEN = /@\[[^\]|]+\|app:([a-z0-9][a-z0-9-]{0,63})\]/;

/**
 * The first app tagged in a sent message's text, or null. A tagged app is
 * sent as `@[Name|app:<id>]`.
 */
export function firstTaggedAppId(text: string): string | null {
  return APP_MENTION_TOKEN.exec(text)?.[1] ?? null;
}

const LOADING: ChatAppMarksState = { status: "loading" };

let state: ChatAppMarksState = LOADING;
let reading: Promise<ChatAppMarksState> | null = null;
const listeners = new Set<() => void>();

function setState(next: ChatAppMarksState) {
  state = next;
  for (const listener of listeners) listener();
}

function parseSaved(value: unknown): ReadonlyMap<string, string> | null {
  if (!value || typeof value !== "object") return null;
  const marks = (value as Partial<SavedChatAppMarks>).marks;
  if (!marks || typeof marks !== "object" || Array.isArray(marks)) return null;
  const entries = Object.entries(marks);
  if (entries.some(([, appId]) => typeof appId !== "string")) return null;
  return new Map(entries as [string, string][]);
}

function read(): Promise<ChatAppMarksState> {
  reading ??= readClientAppState<unknown>(CHAT_APP_MARKS_STATE_KEY).then(
    (value) => {
      if (value === null) return { status: "ready", marks: new Map() };
      const marks = parseSaved(value);
      if (marks) return { status: "ready", marks };
      console.warn(`[dispatch] ignoring malformed ${CHAT_APP_MARKS_STATE_KEY}`);
      return { status: "unreadable" };
    },
    (): ChatAppMarksState => {
      reading = null;
      return { status: "unreadable" };
    },
  );
  return reading.then((next) => {
    if (state.status === "loading" || next.status === "ready") setState(next);
    return next;
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Each chat's app mark, read once per page and shared by every surface. */
export function useChatAppMarks(): ChatAppMarksState {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
  useEffect(() => {
    if (state.status !== "ready") void read();
  }, []);
  return current;
}

/**
 * Sets a chat's app once; a chat that already has one keeps it. Refuses to
 * write when the saved marks could not be read, so they are not overwritten.
 */
export async function recordChatAppMark(
  threadId: string,
  appId: string,
): Promise<RecordChatAppMarkResult> {
  const current = state.status === "ready" ? state : await read();
  if (current.status !== "ready") {
    throw new Error(
      `Cannot record a chat app mark: ${CHAT_APP_MARKS_STATE_KEY} is unreadable`,
    );
  }
  if (current.marks.has(threadId)) return "already-set";
  const entries = [...current.marks, [threadId, appId] as const].slice(
    -CHAT_APP_MARKS_LIMIT,
  );
  const marks = new Map(entries);
  setState({ status: "ready", marks });
  try {
    await writeClientAppState<SavedChatAppMarks>(CHAT_APP_MARKS_STATE_KEY, {
      marks: Object.fromEntries(marks),
    });
  } catch (error) {
    if (state.status === "ready" && state.marks.get(threadId) === appId) {
      const rolledBack = new Map(state.marks);
      rolledBack.delete(threadId);
      setState({ status: "ready", marks: rolledBack });
    }
    throw error;
  }
  return "recorded";
}

/** Test-only: forget the page's marks so the next read starts from storage. */
export function resetChatAppMarksForTests() {
  state = LOADING;
  reading = null;
  listeners.clear();
}

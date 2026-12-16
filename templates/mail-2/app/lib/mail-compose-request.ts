// A one-shot request, made by the agent's navigate command, to open a thread's
// reply, reply-all or forward composer in place, or a new docked composer, and
// optionally prefill it.
//
// The route handler records it and the workspace controller takes it once that
// thread's messages are loaded. It expires, so a request whose thread never
// opens cannot open a composer on some later thread. Once its thread is open the
// controller holds it: reply metadata can take longer than the TTL to arrive,
// and leaving the thread already drops the request.
export type MailComposeRequestKind = "reply" | "reply-all" | "forward" | "new";

export type MailComposeRequest =
  | {
      threadId: string;
      kind: Exclude<MailComposeRequestKind, "new">;
      cc?: string[] | undefined;
      bcc?: string[] | undefined;
      body?: string | undefined;
      at: number;
    }
  | {
      kind: "new";
      to: string[];
      cc: string[];
      bcc?: string[] | undefined;
      from?: string | undefined;
      subject: string;
      body?: string | undefined;
      at: number;
    };

export const MAIL_COMPOSE_REQUEST_TTL_MS = 20_000;

let pending: MailComposeRequest | null = null;
let held = false;
const listeners = new Set<() => void>();

export function subscribeMailComposeRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestMailCompose(
  request: MailComposeRequest extends infer R
    ? R extends unknown
      ? Omit<R, "at">
      : never
    : never,
): void {
  pending = { ...request, at: Date.now() };
  held = false;
  for (const listener of listeners) listener();
}

/** Keeps the pending request from expiring while its thread is open. */
export function holdMailComposeRequest(request: MailComposeRequest): void {
  if (pending === request) held = true;
}

export function releaseMailComposeRequestHold(
  request: MailComposeRequest,
): void {
  if (pending === request) held = false;
}

/** The live request, or null when none is pending or it has expired. */
export function peekMailComposeRequest(): MailComposeRequest | null {
  if (
    pending &&
    !held &&
    Date.now() - pending.at > MAIL_COMPOSE_REQUEST_TTL_MS
  ) {
    pending = null;
  }
  return pending;
}

export function clearMailComposeRequest(): void {
  pending = null;
  held = false;
}

export function isMailComposeRequestKind(
  value: unknown,
): value is MailComposeRequestKind {
  return (
    value === "reply" ||
    value === "reply-all" ||
    value === "forward" ||
    value === "new"
  );
}

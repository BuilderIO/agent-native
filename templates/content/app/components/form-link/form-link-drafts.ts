import {
  CONTENT_FORM_DRAFT_TTL_DAYS,
  contentFormAnswersSchema,
  type ContentFormAnswerEntry,
} from "@shared/content-forms";
import { z } from "zod";

import type { FormLinkAnswers } from "./form-link-answers";

export const FORM_LINK_DRAFT_PREFIX = "content-form-answers:";
export const FORM_LINK_SIGN_IN_PREFIX = "content-form-sign-in:";
export const FORM_LINK_SIGNED_OUT = "signed-out";
export const FORM_LINK_DRAFT_TTL_MS =
  CONTENT_FORM_DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000;

const browserDraftSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  idempotencyKey: z.string().min(16).max(200),
  updatedAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  attempt: contentFormAnswersSchema.optional(),
});

export interface FormLinkBrowserDraft {
  answers: FormLinkAnswers;
  idempotencyKey: string;
  updatedAt: string;
  attempt?: ContentFormAnswerEntry[] | undefined;
}

export type FormLinkBrowserDraftRead =
  | { status: "draft"; draft: FormLinkBrowserDraft }
  | { status: "none" }
  | { status: "unavailable" };

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function formLinkBrowserStorage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // coercion-ok: a browser that blocks storage keeps answers only on the page, and the page says so.
    return null;
  }
}

export function formLinkTabStorage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    // coercion-ok: without tab storage a sign-in from the link page brings back only the account's own draft.
    return null;
  }
}

export function formLinkDraftOwner(email: string | null): string {
  return email ? `account:${email.trim().toLowerCase()}` : FORM_LINK_SIGNED_OUT;
}

function draftKey(token: string, owner: string) {
  return `${FORM_LINK_DRAFT_PREFIX}${token}:${owner}`;
}

export function readFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
  owner: string,
  now = Date.now(),
): FormLinkBrowserDraftRead {
  if (!storage) return { status: "unavailable" };
  let text: string | null;
  try {
    text = storage.getItem(draftKey(token, owner));
  } catch {
    // coercion-ok: a read the browser refuses is reported as unavailable, not as no draft.
    return { status: "unavailable" };
  }
  if (text === null) return { status: "none" };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // coercion-ok: a draft this page can't read is dropped so the next save starts clean.
    json = null;
  }
  const parsed = browserDraftSchema.safeParse(json);
  if (
    !parsed.success ||
    Date.parse(parsed.data.updatedAt) + FORM_LINK_DRAFT_TTL_MS <= now
  ) {
    clearFormLinkBrowserDraft(storage, token, owner);
    return { status: "none" };
  }
  return {
    status: "draft",
    draft: {
      answers: parsed.data.answers as FormLinkAnswers,
      idempotencyKey: parsed.data.idempotencyKey,
      updatedAt: parsed.data.updatedAt,
      ...(parsed.data.attempt ? { attempt: parsed.data.attempt } : {}),
    },
  };
}

export function writeFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
  owner: string,
  draft: FormLinkBrowserDraft,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(draftKey(token, owner), JSON.stringify(draft));
    return true;
  } catch {
    // coercion-ok: the caller shows that this browser couldn't keep the answers.
    return false;
  }
}

export function clearFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
  owner: string,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(draftKey(token, owner));
    return true;
  } catch {
    // coercion-ok: a draft the browser won't remove expires on its own after 30 days.
    return false;
  }
}

export function markFormLinkSignIn(
  tab: DraftStorage | null,
  token: string,
): boolean {
  if (!tab) return false;
  try {
    tab.setItem(`${FORM_LINK_SIGN_IN_PREFIX}${token}`, "1");
    return true;
  } catch {
    // coercion-ok: an unmarked sign-in brings back only the account's own draft.
    return false;
  }
}

function takeFormLinkSignIn(tab: DraftStorage | null, token: string) {
  if (!tab) return false;
  const key = `${FORM_LINK_SIGN_IN_PREFIX}${token}`;
  try {
    const marked = tab.getItem(key) !== null;
    tab.removeItem(key);
    return marked;
  } catch {
    // coercion-ok: an unreadable mark is no sign-in from this page.
    return false;
  }
}

export function restoreFormLinkBrowserDraft(
  storage: DraftStorage | null,
  tab: DraftStorage | null,
  token: string,
  owner: string,
  now = Date.now(),
): FormLinkBrowserDraftRead {
  const own = readFormLinkBrowserDraft(storage, token, owner, now);
  if (!takeFormLinkSignIn(tab, token) || owner === FORM_LINK_SIGNED_OUT) {
    return own;
  }
  const signedOut = readFormLinkBrowserDraft(
    storage,
    token,
    FORM_LINK_SIGNED_OUT,
    now,
  );
  if (
    signedOut.status !== "draft" ||
    (own.status === "draft" &&
      Date.parse(own.draft.updatedAt) > Date.parse(signedOut.draft.updatedAt))
  ) {
    return own;
  }
  if (!writeFormLinkBrowserDraft(storage, token, owner, signedOut.draft)) {
    return own;
  }
  clearFormLinkBrowserDraft(storage, token, FORM_LINK_SIGNED_OUT);
  return signedOut;
}

export function newFormLinkIdempotencyKey(): string {
  return `form-link-${crypto.randomUUID()}`;
}

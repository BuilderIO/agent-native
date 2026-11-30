import { CONTENT_FORM_DRAFT_TTL_DAYS } from "@shared/content-forms";
import { z } from "zod";

import type { FormLinkAnswers } from "./form-link-answers";

export const FORM_LINK_DRAFT_PREFIX = "content-form-answers:";
export const FORM_LINK_DRAFT_TTL_MS =
  CONTENT_FORM_DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000;

const browserDraftSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  idempotencyKey: z.string().min(16).max(200),
  updatedAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
});

export interface FormLinkBrowserDraft {
  answers: FormLinkAnswers;
  idempotencyKey: string;
  updatedAt: string;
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

function draftKey(token: string) {
  return `${FORM_LINK_DRAFT_PREFIX}${token}`;
}

export function readFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
  now = Date.now(),
): FormLinkBrowserDraftRead {
  if (!storage) return { status: "unavailable" };
  let text: string | null;
  try {
    text = storage.getItem(draftKey(token));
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
    clearFormLinkBrowserDraft(storage, token);
    return { status: "none" };
  }
  return {
    status: "draft",
    draft: {
      answers: parsed.data.answers as FormLinkAnswers,
      idempotencyKey: parsed.data.idempotencyKey,
      updatedAt: parsed.data.updatedAt,
    },
  };
}

export function writeFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
  draft: FormLinkBrowserDraft,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(draftKey(token), JSON.stringify(draft));
    return true;
  } catch {
    // coercion-ok: the caller shows that this browser couldn't keep the answers.
    return false;
  }
}

export function clearFormLinkBrowserDraft(
  storage: DraftStorage | null,
  token: string,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(draftKey(token));
    return true;
  } catch {
    // coercion-ok: a draft the browser won't remove expires on its own after 30 days.
    return false;
  }
}

export function newFormLinkIdempotencyKey(): string {
  return `form-link-${crypto.randomUUID()}`;
}

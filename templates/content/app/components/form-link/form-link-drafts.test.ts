import { describe, expect, it } from "vitest";

import {
  clearFormLinkBrowserDraft,
  FORM_LINK_DRAFT_PREFIX,
  FORM_LINK_DRAFT_TTL_MS,
  readFormLinkBrowserDraft,
  writeFormLinkBrowserDraft,
} from "./form-link-drafts";

const TOKEN = "tokentokentokentokentoken1";
const KEY = "form-link-0000000000000000";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function refusingStorage() {
  return {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("full");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
}

describe("form link browser drafts", () => {
  it("keeps answers and the submission's key until they're cleared", () => {
    const storage = memoryStorage();
    const updatedAt = new Date().toISOString();
    expect(
      writeFormLinkBrowserDraft(storage, TOKEN, {
        answers: { name: "Ada" },
        idempotencyKey: KEY,
        updatedAt,
      }),
    ).toBe(true);
    expect(readFormLinkBrowserDraft(storage, TOKEN)).toEqual({
      status: "draft",
      draft: { answers: { name: "Ada" }, idempotencyKey: KEY, updatedAt },
    });
    expect(
      readFormLinkBrowserDraft(storage, "another-form-token-000000"),
    ).toEqual({
      status: "none",
    });
    expect(clearFormLinkBrowserDraft(storage, TOKEN)).toBe(true);
    expect(readFormLinkBrowserDraft(storage, TOKEN)).toEqual({
      status: "none",
    });
  });

  it("forgets a draft 30 days after its last change, and one it can't read", () => {
    const storage = memoryStorage();
    const now = Date.now();
    writeFormLinkBrowserDraft(storage, TOKEN, {
      answers: { name: "Ada" },
      idempotencyKey: KEY,
      updatedAt: new Date(now - FORM_LINK_DRAFT_TTL_MS).toISOString(),
    });
    expect(readFormLinkBrowserDraft(storage, TOKEN, now)).toEqual({
      status: "none",
    });
    expect(storage.items.size).toBe(0);

    storage.setItem(`${FORM_LINK_DRAFT_PREFIX}${TOKEN}`, "{not json");
    expect(readFormLinkBrowserDraft(storage, TOKEN, now)).toEqual({
      status: "none",
    });
    expect(storage.items.size).toBe(0);
  });

  it("says when the browser keeps nothing, rather than reporting no draft", () => {
    expect(readFormLinkBrowserDraft(null, TOKEN)).toEqual({
      status: "unavailable",
    });
    expect(readFormLinkBrowserDraft(refusingStorage(), TOKEN)).toEqual({
      status: "unavailable",
    });
    expect(
      writeFormLinkBrowserDraft(refusingStorage(), TOKEN, {
        answers: {},
        idempotencyKey: KEY,
        updatedAt: new Date().toISOString(),
      }),
    ).toBe(false);
  });
});

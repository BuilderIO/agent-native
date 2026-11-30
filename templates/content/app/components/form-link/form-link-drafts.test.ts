import { describe, expect, it } from "vitest";

import {
  clearFormLinkBrowserDraft,
  FORM_LINK_DRAFT_PREFIX,
  FORM_LINK_DRAFT_TTL_MS,
  FORM_LINK_SIGNED_OUT,
  formLinkDraftOwner,
  markFormLinkSignIn,
  readFormLinkBrowserDraft,
  restoreFormLinkBrowserDraft,
  writeFormLinkBrowserDraft,
} from "./form-link-drafts";

const TOKEN = "tokentokentokentokentoken1";
const KEY = "form-link-0000000000000000";
const SAM = formLinkDraftOwner("Sam@sleeplab.test");
const RILEY = formLinkDraftOwner("riley@sleeplab.test");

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

function draft(answers: Record<string, string>, updatedAt = Date.now()) {
  return {
    answers,
    idempotencyKey: KEY,
    updatedAt: new Date(updatedAt).toISOString(),
  };
}

describe("form link browser drafts", () => {
  it("keeps answers and the submission's key until they're cleared", () => {
    const storage = memoryStorage();
    const updatedAt = new Date().toISOString();
    expect(
      writeFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT, {
        answers: { name: "Ada" },
        idempotencyKey: KEY,
        updatedAt,
      }),
    ).toBe(true);
    expect(
      readFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT),
    ).toEqual({
      status: "draft",
      draft: { answers: { name: "Ada" }, idempotencyKey: KEY, updatedAt },
    });
    expect(
      readFormLinkBrowserDraft(
        storage,
        "another-form-token-000000",
        FORM_LINK_SIGNED_OUT,
      ),
    ).toEqual({ status: "none" });
    expect(
      clearFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT),
    ).toBe(true);
    expect(
      readFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT),
    ).toEqual({ status: "none" });
  });

  it("keeps a send's exact answers apart from the answers on the page until its outcome is known", () => {
    const storage = memoryStorage();
    const sent = [
      { question: "name", value: "Ada" },
      { question: "sleep", value: "badly" },
    ];
    writeFormLinkBrowserDraft(storage, TOKEN, SAM, {
      ...draft({ name: "Ada" }),
      attempt: sent,
    });

    expect(readFormLinkBrowserDraft(storage, TOKEN, SAM)).toMatchObject({
      status: "draft",
      draft: { answers: { name: "Ada" }, idempotencyKey: KEY, attempt: sent },
    });
    writeFormLinkBrowserDraft(storage, TOKEN, SAM, draft({ name: "Ada" }));
    const settled = readFormLinkBrowserDraft(storage, TOKEN, SAM);
    expect(settled.status === "draft" && "attempt" in settled.draft).toBe(
      false,
    );
  });

  it("keeps each account's answers apart from another's and from signed-out answers", () => {
    const storage = memoryStorage();
    writeFormLinkBrowserDraft(storage, TOKEN, SAM, draft({ name: "Sam" }));

    expect(formLinkDraftOwner("sam@sleeplab.test")).toBe(SAM);
    expect(readFormLinkBrowserDraft(storage, TOKEN, SAM)).toMatchObject({
      status: "draft",
      draft: { answers: { name: "Sam" } },
    });
    expect(readFormLinkBrowserDraft(storage, TOKEN, RILEY)).toEqual({
      status: "none",
    });
    expect(
      readFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT),
    ).toEqual({ status: "none" });
  });

  it("moves signed-out answers to the account once, only after a sign-in from the link page", () => {
    const storage = memoryStorage();
    const tab = memoryStorage();
    writeFormLinkBrowserDraft(
      storage,
      TOKEN,
      FORM_LINK_SIGNED_OUT,
      draft({ name: "Typed before signing in" }),
    );

    expect(restoreFormLinkBrowserDraft(storage, tab, TOKEN, RILEY)).toEqual({
      status: "none",
    });

    markFormLinkSignIn(tab, TOKEN);
    expect(restoreFormLinkBrowserDraft(storage, tab, TOKEN, SAM)).toMatchObject(
      {
        status: "draft",
        draft: { answers: { name: "Typed before signing in" } },
      },
    );
    expect(readFormLinkBrowserDraft(storage, TOKEN, SAM)).toMatchObject({
      status: "draft",
      draft: { answers: { name: "Typed before signing in" } },
    });
    expect(
      readFormLinkBrowserDraft(storage, TOKEN, FORM_LINK_SIGNED_OUT),
    ).toEqual({ status: "none" });
    expect(tab.items.size).toBe(0);
  });

  it("keeps the account's own answers when they're newer than the signed-out ones", () => {
    const storage = memoryStorage();
    const tab = memoryStorage();
    const now = Date.now();
    writeFormLinkBrowserDraft(
      storage,
      TOKEN,
      FORM_LINK_SIGNED_OUT,
      draft({ name: "Older, signed out" }, now - 60_000),
    );
    writeFormLinkBrowserDraft(
      storage,
      TOKEN,
      SAM,
      draft({ name: "Newer, as Sam" }, now),
    );
    markFormLinkSignIn(tab, TOKEN);

    expect(
      restoreFormLinkBrowserDraft(storage, tab, TOKEN, SAM, now),
    ).toMatchObject({ draft: { answers: { name: "Newer, as Sam" } } });
    expect(tab.items.size).toBe(0);
  });

  it("forgets a draft 30 days after its last change, and one it can't read", () => {
    const storage = memoryStorage();
    const now = Date.now();
    writeFormLinkBrowserDraft(storage, TOKEN, SAM, {
      answers: { name: "Ada" },
      idempotencyKey: KEY,
      updatedAt: new Date(now - FORM_LINK_DRAFT_TTL_MS).toISOString(),
    });
    expect(readFormLinkBrowserDraft(storage, TOKEN, SAM, now)).toEqual({
      status: "none",
    });
    expect(storage.items.size).toBe(0);

    storage.setItem(`${FORM_LINK_DRAFT_PREFIX}${TOKEN}:${SAM}`, "{not json");
    expect(readFormLinkBrowserDraft(storage, TOKEN, SAM, now)).toEqual({
      status: "none",
    });
    expect(storage.items.size).toBe(0);
  });

  it("says when the browser keeps nothing, rather than reporting no draft", () => {
    expect(readFormLinkBrowserDraft(null, TOKEN, SAM)).toEqual({
      status: "unavailable",
    });
    expect(readFormLinkBrowserDraft(refusingStorage(), TOKEN, SAM)).toEqual({
      status: "unavailable",
    });
    expect(
      writeFormLinkBrowserDraft(refusingStorage(), TOKEN, SAM, {
        answers: {},
        idempotencyKey: KEY,
        updatedAt: new Date().toISOString(),
      }),
    ).toBe(false);
  });
});

import assert from "node:assert/strict";
import test from "node:test";

import {
  assertMailConnected,
  MailPreconditionStateUnreadableError,
  MAIL_DISCONNECTED_TEXT,
} from "./qa-mail-precondition.ts";

type MailState = "connected" | "disconnected" | "unreadable";

function mailPage(state: MailState) {
  let waits = 0;
  const locator = (visible: boolean) => ({
    or(other: ReturnType<typeof locator>) {
      return locator(visible || other.visible);
    },
    first() {
      return this;
    },
    async waitFor() {
      waits++;
      if (state === "unreadable") {
        const error = new Error("wait timed out");
        error.name = "TimeoutError";
        throw error;
      }
      if (!visible) throw new Error("unexpected hidden target");
    },
    async isVisible() {
      return visible;
    },
    visible,
  });
  return {
    locator: () => locator(state === "connected"),
    getByText: (text: string) =>
      locator(text === MAIL_DISCONNECTED_TEXT && state === "disconnected"),
    waits: () => waits,
  };
}

test("reports a disconnected mailbox before a row assertion can time out", async () => {
  const page = mailPage("disconnected");
  await assert.rejects(
    assertMailConnected(
      page as never,
      "mail-2",
      { expectVisible: "[data-mail-row-index], [data-inbox-thread-id]" },
      20_000,
    ),
    /QA precondition: Mail-2 shows "Gmail is not connected"/,
  );
  assert.equal(page.waits(), 1);
});

test("allows a visible row for a connected mailbox", async () => {
  const page = mailPage("connected");
  assert.equal(
    await assertMailConnected(
      page as never,
      "mail-2",
      { expectVisible: "[data-mail-row-index]" },
      20_000,
    ),
    true,
  );
});

test("keeps unreadable mailbox state distinct from disconnected", async () => {
  const page = mailPage("unreadable");
  await assert.rejects(
    assertMailConnected(
      page as never,
      "mail-2",
      { expectVisible: "[data-mail-row-index]" },
      20_000,
    ),
    MailPreconditionStateUnreadableError,
  );
});

test("does not intercept an explicit disconnected-state assertion", async () => {
  const page = mailPage("disconnected");
  assert.equal(
    await assertMailConnected(
      page as never,
      "mail-2",
      { expectVisible: `text=${MAIL_DISCONNECTED_TEXT}` },
      20_000,
    ),
    undefined,
  );
  assert.equal(page.waits(), 0);
});

test("does not apply the Mail precondition to other apps", async () => {
  const page = mailPage("disconnected");
  assert.equal(
    await assertMailConnected(
      page as never,
      "forms-2",
      { expectVisible: "[data-mail-row-index]" },
      20_000,
    ),
    undefined,
  );
  assert.equal(page.waits(), 0);
});

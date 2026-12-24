import assert from "node:assert/strict";
import test from "node:test";

import type { Page } from "@playwright/test";

import { runStep, type QaStep, type QaStepRuntime } from "./qa-live-steps.ts";
import {
  assertMailConnected,
  MailPreconditionStateUnreadableError,
  mailContentTarget,
} from "./qa-mail-precondition.ts";

type MailPage = Parameters<typeof assertMailConnected>[0];
type MailLocator = ReturnType<MailPage["locator"]>;
type MailState = "connected" | "disconnected" | "unreadable" | "closed";

function mailPage(state: MailState) {
  let waits = 0;
  let clicks = 0;
  const locator = (visible: boolean) => ({
    or(other: MailLocator): MailLocator {
      return locator(visible || ("visible" in other && other.visible === true));
    },
    first() {
      return this;
    },
    async waitFor() {
      waits++;
      if (state === "closed") throw new Error("Target page closed");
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
    async click() {
      clicks++;
    },
    visible,
  });
  return {
    locator: () => locator(state === "connected"),
    getByText: (text: string) =>
      locator(text === "Gmail is not connected" && state === "disconnected"),
    waits: () => waits,
    clicks: () => clicks,
  };
}

const runtime: QaStepRuntime = {
  target: { app: "mail-2", write: "none" },
  appBase: "https://qa.example/mail-2",
  vars: {},
  actionReadbacks: [],
  interpolate: <T>(value: T) => value,
  callAction: async () => {
    throw new Error("unexpected action");
  },
  shot: async () => {
    throw new Error("unexpected screenshot");
  },
};

await test("the runner stops disconnected inbox reads and clicks before using a row", async () => {
  const row = "[data-mail-row-index], [data-inbox-thread-id]";
  const steps: QaStep[] = [
    { expectVisible: row },
    { expectText: "QA conversation 1" },
    { expectAttr: row, attr: "aria-selected", value: "true" },
    { expectValue: row, value: "fixture" },
    { click: row },
  ];
  for (const step of steps) {
    const page = mailPage("disconnected");
    await assert.rejects(
      runStep(page as unknown as Page, step, runtime),
      /QA precondition: Mail-2 shows "Gmail is not connected"/,
    );
    assert.equal(page.waits(), 1);
    assert.equal(page.clicks(), 0);
  }
});

await test("optional Mail rows distinguish a disconnected mailbox from an absent target", async () => {
  const conditionalRuntime = {
    ...runtime,
    target: { app: "mail-2", write: "app-state" },
  };
  const run = (page: ReturnType<typeof mailPage>, ifVisible: string) =>
    runStep(
      page as unknown as Page,
      { ifVisible, then: [{ click: "Inbox" }] },
      conditionalRuntime,
    );
  const row = '[data-mail-row-index="0"]';
  for (const condition of [row, "text=QA conversation 1"]) {
    const page = mailPage("disconnected");
    await assert.rejects(
      run(page, condition),
      /QA precondition: Mail-2 shows "Gmail is not connected"/,
    );
    assert.equal(page.clicks(), 0);
  }
  for (const state of ["unreadable", "connected"] as const) {
    const page = mailPage(state);
    await run(page, row);
    assert.equal(page.clicks(), state === "connected" ? 1 : 0);
    assert.equal(page.waits(), 1);
  }
  await assert.rejects(run(mailPage("closed"), row), /Target page closed/);
});

await test("the runner clicks a visible row once for a connected mailbox", async () => {
  const page = mailPage("connected");
  await runStep(
    page as unknown as Page,
    { click: "[data-mail-row-index]" },
    runtime,
  );
  assert.equal(page.waits(), 1);
  assert.equal(page.clicks(), 1);
});

await test("detects row selectors with attribute values", async () => {
  const page = mailPage("disconnected");
  await assert.rejects(
    assertMailConnected(
      page,
      "mail-2",
      { expectVisible: '[data-mail-row-index="0"]' },
      20_000,
    ),
    /QA precondition: Mail-2 shows "Gmail is not connected"/,
  );
});

await test("keeps unreadable mailbox state distinct from disconnected", async () => {
  const page = mailPage("unreadable");
  await assert.rejects(
    assertMailConnected(
      page,
      "mail-2",
      { expectVisible: "[data-mail-row-index]" },
      20_000,
    ),
    MailPreconditionStateUnreadableError,
  );
});

await test("does not intercept an explicit disconnected-state assertion", async () => {
  const page = mailPage("disconnected");
  assert.equal(
    await assertMailConnected(
      page,
      "mail-2",
      { expectVisible: "text=Gmail is not connected" },
      20_000,
    ),
    undefined,
  );
  assert.equal(page.waits(), 0);
});

await test("does not apply the Mail precondition to other apps", async () => {
  const page = mailPage("disconnected");
  assert.equal(
    await assertMailConnected(
      page,
      "forms-2",
      { expectVisible: "[data-mail-row-index]" },
      20_000,
    ),
    undefined,
  );
  assert.equal(page.waits(), 0);
});

await test("does not treat ordinary Mail text clicks as row selectors", async () => {
  const page = mailPage("disconnected");
  assert.equal(
    await assertMailConnected(page, "mail-2", { click: "Inbox" }, 5_000),
    undefined,
  );
  assert.equal(page.waits(), 0);
});

await test("checks mandatory conversations and row values but allows an explicit disconnected state", () => {
  const row = '[data-thread-id="fixture"]';
  assert.equal(
    mailContentTarget({ expectText: "QA conversation 1" }, "mail-2"),
    "QA conversation 1",
  );
  assert.equal(mailContentTarget({ expectValue: row }, "mail-2"), row);
  assert.equal(mailContentTarget({ expectAttr: row }, "mail-2"), row);
  assert.equal(
    mailContentTarget({ ifVisible: "text=Connect Gmail" }, "mail-2"),
    null,
  );
  assert.equal(
    mailContentTarget(
      { expectVisible: row + ", text=Gmail is not connected" },
      "mail-2",
    ),
    null,
  );
  assert.equal(
    mailContentTarget({ expectVisible: "[data-thread-id-other]" }, "mail-2"),
    null,
  );
});

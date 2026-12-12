import assert from "node:assert/strict";
import test from "node:test";

import {
  mailContentTarget,
  MailPreconditionStateUnreadableError,
  isTimeoutError,
  mailDisconnectedPreconditionError,
} from "./qa-mail-precondition.ts";

test("mail-2 row selectors, conversation text and Inbox label are guarded", () => {
  for (const expectVisible of [
    "[data-mail-row-index]",
    "[data-inbox-thread-id]",
    "[data-mail-thread-id]",
    "[data-thread-id]",
  ])
    assert.equal(mailContentTarget({ expectVisible }, "mail-2"), expectVisible);
  assert.equal(
    mailContentTarget({ expectText: "QA conversation 1" }, "mail-2"),
    "QA conversation 1",
  );
  assert.equal(
    mailContentTarget({ expectText: "QA conversation 3" }, "mail-2"),
    "QA conversation 3",
  );
  assert.equal(mailContentTarget({ expectText: "Inbox" }, "mail-2"), "Inbox");
});

test("attribute and value assertions on Mail rows are guarded", () => {
  for (const target of ["[data-thread-id]", "[data-mail-row-index]"]) {
    assert.equal(
      mailContentTarget(
        { expectAttr: target, attr: "aria-current", value: "true" },
        "mail-2",
      ),
      target,
    );
    assert.equal(
      mailContentTarget({ expectValue: target, value: "thread-1" }, "mail-2"),
      target,
    );
  }
});

test("explicit disconnected assertion and other apps/selectors are left alone", () => {
  assert.equal(
    mailContentTarget({ expectText: "Gmail is not connected" }, "mail-2"),
    null,
  );
  assert.equal(
    mailContentTarget({ expectVisible: "[data-mail-row-index]" }, "forms-2"),
    null,
  );
  assert.equal(
    mailContentTarget(
      { expectAttr: "[data-thread-id]", attr: "aria-current", value: "true" },
      "forms-2",
    ),
    null,
  );
  assert.equal(
    mailContentTarget({ expectVisible: ".compose-button" }, "mail-2"),
    null,
  );
});

test("click steps on rows and QA conversations are guarded", () => {
  for (const click of [
    "text=QA conversation 1",
    'role=button[name="QA conversation 1"]',
    "[data-mail-row-index]",
    "[data-inbox-thread-id]",
    "[data-mail-thread-id]",
    "[data-thread-id]",
  ])
    assert.equal(mailContentTarget({ click }, "mail-2"), click);
  assert.equal(
    mailContentTarget({ click: "text=QA conversation 1" }, "forms-2"),
    null,
  );
});

test("clicks and assertions that address the disconnected state are exempt", () => {
  for (const step of [
    { click: "text=Gmail is not connected" },
    { click: 'role=button[name="Connect Gmail"]' },
    { expectVisible: "text=Gmail is not connected" },
    { expectVisible: "[data-mail-row-index], text=Gmail is not connected" },
    { expectText: "Gmail is not connected" },
  ])
    assert.equal(mailContentTarget(step, "mail-2"), null);
  assert.equal(mailContentTarget({ click: ".compose-button" }, "mail-2"), null);
});

test("conditional row and QA conversation targets are guarded", () => {
  for (const ifVisible of [
    "[data-mail-row-index]",
    "[data-inbox-thread-id]",
    "[data-mail-thread-id]",
    "[data-thread-id]",
    "text=QA conversation 1",
    'role=button[name="QA conversation 3"]',
  ])
    assert.equal(mailContentTarget({ ifVisible }, "mail-2"), ifVisible);
  assert.equal(
    mailContentTarget({ ifVisible: "[data-mail-row-index]" }, "forms-2"),
    null,
  );
});

test("conditional disconnected-state targets are exempt", () => {
  for (const ifVisible of [
    "text=Gmail is not connected",
    'role=button[name="Connect Gmail"]',
    "[data-mail-row-index], text=Gmail is not connected",
    "text=QA conversation 1, text=Connect Gmail",
    ".compose-button",
  ])
    assert.equal(mailContentTarget({ ifVisible }, "mail-2"), null);
});

test("disconnected error is generic and never echoes a target", () => {
  const error = mailDisconnectedPreconditionError();
  assert.match(error.message, /^QA precondition: /);
  assert.equal(mailDisconnectedPreconditionError.length, 0);
  assert.doesNotMatch(error.message, /QA conversation|data-mail|Inbox/);
});

test("unreadable state is a distinct typed error, not a precondition", () => {
  const error = new MailPreconditionStateUnreadableError();
  assert.ok(error instanceof MailPreconditionStateUnreadableError);
  assert.equal(error.name, "MailPreconditionStateUnreadableError");
  assert.match(error.message, /^QA precondition state unreadable: /);
  assert.notEqual(error.message, mailDisconnectedPreconditionError().message);
});

test("only a TimeoutError counts as an absent target", () => {
  const timeout = new Error("waiting for locator");
  timeout.name = "TimeoutError";
  assert.equal(isTimeoutError(timeout), true);
  assert.equal(isTimeoutError(new Error("Target page closed")), false);
  assert.equal(isTimeoutError("TimeoutError"), false);
  assert.equal(isTimeoutError(undefined), false);
});

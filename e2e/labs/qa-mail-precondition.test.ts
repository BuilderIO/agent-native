import assert from "node:assert/strict";
import test from "node:test";

import {
  mailContentAssertion,
  requireConnectedMailAccount,
} from "./qa-mail-precondition.ts";

test("mail-2 row selectors, conversation text and Inbox label are guarded", () => {
  for (const expectVisible of [
    "[data-mail-row-index]",
    "[data-inbox-thread-id]",
    "[data-mail-thread-id]",
  ])
    assert.equal(
      mailContentAssertion({ expectVisible }, "mail-2"),
      expectVisible,
    );
  assert.equal(
    mailContentAssertion({ expectText: "QA conversation 1" }, "mail-2"),
    "QA conversation 1",
  );
  assert.equal(
    mailContentAssertion({ expectText: "QA conversation 3" }, "mail-2"),
    "QA conversation 3",
  );
  assert.equal(
    mailContentAssertion({ expectText: "Inbox" }, "mail-2"),
    "Inbox",
  );
});

test("explicit disconnected assertion and other apps/selectors are left alone", () => {
  assert.equal(
    mailContentAssertion({ expectText: "Gmail is not connected" }, "mail-2"),
    null,
  );
  assert.equal(
    mailContentAssertion({ expectVisible: "[data-mail-row-index]" }, "forms-2"),
    null,
  );
  assert.equal(
    mailContentAssertion({ expectVisible: ".compose-button" }, "mail-2"),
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
  ])
    assert.equal(mailContentAssertion({ click }, "mail-2"), click);
  assert.equal(
    mailContentAssertion({ click: "text=QA conversation 1" }, "forms-2"),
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
    assert.equal(mailContentAssertion(step, "mail-2"), null);
  assert.equal(
    mailContentAssertion({ click: ".compose-button" }, "mail-2"),
    null,
  );
});

test("conditional row and QA conversation targets are guarded", () => {
  for (const ifVisible of [
    "[data-mail-row-index]",
    "[data-inbox-thread-id]",
    "[data-mail-thread-id]",
    "text=QA conversation 1",
    'role=button[name="QA conversation 3"]',
  ])
    assert.equal(mailContentAssertion({ ifVisible }, "mail-2"), ifVisible);
  assert.equal(
    mailContentAssertion({ ifVisible: "[data-mail-row-index]" }, "forms-2"),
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
    assert.equal(mailContentAssertion({ ifVisible }, "mail-2"), null);
});

test("a connected account satisfies the precondition", () => {
  requireConnectedMailAccount(
    { accounts: [{ status: "error" }, { status: "connected" }] },
    "Inbox",
  );
});

test("no accounts or only non-connected statuses throw a QA precondition", () => {
  assert.throws(
    () => requireConnectedMailAccount({ accounts: [] }, "Inbox"),
    /^Error: QA precondition: .*no accounts/,
  );
  for (const status of ["checking", "needs_reauth", "error", "disabled"])
    assert.throws(
      () => requireConnectedMailAccount({ accounts: [{ status }] }, "Inbox"),
      new RegExp(`^Error: QA precondition: .*statuses: ${status}`),
    );
});

test("malformed responses throw a distinct unreadable error", () => {
  for (const bad of [
    null,
    undefined,
    {},
    { accounts: "none" },
    { accounts: [null] },
    { accounts: [{}] },
    { accounts: [{ status: 1 }] },
  ])
    assert.throws(
      () => requireConnectedMailAccount(bad, "Inbox"),
      /^Error: QA mail connection state unreadable/,
    );
});

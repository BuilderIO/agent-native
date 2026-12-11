import assert from "node:assert/strict";
import test from "node:test";

import {
  mailContentAssertion,
  mailDisconnectedPreconditionError,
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

test("precondition error carries the QA precondition prefix", () => {
  assert.match(
    mailDisconnectedPreconditionError("Inbox").message,
    /^QA precondition: /,
  );
});

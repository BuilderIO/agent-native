import assert from "node:assert/strict";
import test from "node:test";

import { qaUrlMatches } from "./qa-expect-url.ts";

const origin = "https://labs.agent-native.com";
const reminders = "^/settings/mail-settings-reminders(\\?|$)";
const selected =
  "^/home\\?sample=1&split=important&selected=sample-important-001$";

test("anchored expectations match route path plus query", () => {
  assert.equal(
    qaUrlMatches(
      new URL(origin + "/settings/mail-settings-reminders"),
      reminders,
    ),
    true,
  );
  assert.equal(
    qaUrlMatches(
      new URL(origin + "/settings/mail-settings-reminders?x=1"),
      reminders,
    ),
    true,
  );
  assert.equal(
    qaUrlMatches(
      new URL(
        origin +
          "/home?sample=1&split=important&selected=sample-important-001",
      ),
      selected,
    ),
    true,
  );
});

test("anchors and query constraints are honored", () => {
  assert.equal(
    qaUrlMatches(
      new URL(origin + "/settings/mail-settings-reminders-extra"),
      reminders,
    ),
    false,
  );
  assert.equal(
    qaUrlMatches(
      new URL(origin + "/x/settings/mail-settings-reminders"),
      reminders,
    ),
    false,
  );
  assert.equal(
    qaUrlMatches(
      new URL(
        origin +
          "/home?sample=1&split=important&selected=sample-important-001&x=1",
      ),
      selected,
    ),
    false,
  );
  assert.equal(
    qaUrlMatches(
      new URL(origin + "/home?sample=1&split=important&selected=other"),
      selected,
    ),
    false,
  );
});

test("literal expectations keep substring semantics", () => {
  const expected = "/forms/abc123";
  assert.equal(qaUrlMatches(new URL(origin + expected), expected), true);
  assert.equal(qaUrlMatches(new URL(origin + "/forms/other"), expected), false);
});

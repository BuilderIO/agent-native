import assert from "node:assert/strict";
import test from "node:test";

import { matchesQaUrlExpectation } from "./qa-history-navigation.ts";
const settingsExpectation = String.raw`^/settings/mail-settings-reminders(\?|$)`;
const importantExpectation = String.raw`^/home\?sample=1&split=important&selected=sample-important-001$`;

await test("matches anchored app-relative route patterns", () => {
  for (const href of [
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders",
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders?tab=general",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", settingsExpectation),
      true,
    );
  }

  for (const href of [
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders-archive",
    "https://labs.agent-native.com/content-2/settings/mail-settings-reminders",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", settingsExpectation),
      false,
    );
  }
});

await test("preserves unanchored route expectations", () => {
  assert.equal(
    matchesQaUrlExpectation(
      new URL("https://labs.agent-native.com/mail-2/forms/form-123/edit"),
      "mail-2",
      "/forms/form-123",
    ),
    true,
  );
});

await test("matches exact query-string constraints", () => {
  assert.equal(
    matchesQaUrlExpectation(
      new URL(
        "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-001",
      ),
      "mail-2",
      importantExpectation,
    ),
    true,
  );

  for (const href of [
    "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-002",
    "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-001&sort=newest",
    "https://labs.agent-native.com/mail-2/home?split=important&sample=1&selected=sample-important-001",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", importantExpectation),
      false,
    );
  }
});

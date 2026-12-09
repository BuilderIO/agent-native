import assert from "node:assert/strict";
import test from "node:test";

import { qaUrlMatchesPattern } from "./qa-url-pattern.ts";

void test("matches anchored route patterns and preserves literal expectations", () => {
  const url = new URL("https://labs.agent-native.com/mail-2/home?split=other");
  const appBase = "https://labs.agent-native.com/mail-2";

  assert.equal(
    qaUrlMatchesPattern(url, appBase, String.raw`^/home\?split=other$`),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/mail-2/settings"),
      appBase,
      String.raw`^/settings(/|\?|$)`,
    ),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/mail-2/settings/"),
      appBase,
      String.raw`^/settings(/|\?|$)`,
    ),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/mail-2/settings?tab=general"),
      appBase,
      String.raw`^/settings(/|\?|$)`,
    ),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/mail-2/settingsish"),
      appBase,
      String.raw`^/settings(/|\?|$)`,
    ),
    false,
  );
  assert.equal(
    qaUrlMatchesPattern(url, appBase, String.raw`^/home\?split=inbox$`),
    false,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/analytics-2/home?split=other"),
      appBase,
      String.raw`^/home\?split=other$`,
    ),
    false,
  );
  assert.equal(qaUrlMatchesPattern(url, appBase, "/home?split=other"), true);
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/forms-2/forms/abc123"),
      "https://labs.agent-native.com/forms-2",
      "/forms/abc123",
    ),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://labs.agent-native.com/forms-2/forms/other"),
      "https://labs.agent-native.com/forms-2",
      "/forms/abc123",
    ),
    false,
  );
});

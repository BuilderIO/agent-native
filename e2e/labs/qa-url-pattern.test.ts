import assert from "node:assert/strict";
import test from "node:test";

import { qaUrlMatchesPattern } from "./qa-url-pattern.ts";

void test("matches anchored route patterns against pathname and query", () => {
  const url = new URL(
    "https://mail-2.agent-native.com/mail-2/home?split=other",
  );

  assert.equal(
    qaUrlMatchesPattern(
      url,
      "https://mail-2.agent-native.com/mail-2",
      String.raw`^/home\?split=other$`,
    ),
    true,
  );
  assert.equal(
    qaUrlMatchesPattern(
      url,
      "https://mail-2.agent-native.com/mail-2",
      String.raw`^/home\?split=inbox$`,
    ),
    false,
  );
  assert.equal(
    qaUrlMatchesPattern(
      new URL("https://mail-2.agent-native.com/analytics-2/home?split=other"),
      "https://mail-2.agent-native.com/mail-2",
      String.raw`^/home\?split=other$`,
    ),
    false,
  );
});

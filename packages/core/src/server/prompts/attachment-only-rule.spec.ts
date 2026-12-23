import { expect, it } from "vitest";

import {
  ATTACHMENT_ONLY_TURN_RULE,
  ATTACHMENT_ONLY_TURN_RULE_COMPACT,
} from "./shared-rules.js";

it.each([ATTACHMENT_ONLY_TURN_RULE, ATTACHMENT_ONLY_TURN_RULE_COMPACT])(
  "covers the server's own attachment block as well as the composer's",
  (rule) => {
    expect(rule).toContain("`<attachment>`");
    expect(rule).toContain("`<uploaded-text-file>`");
  },
);

it("keeps safeguards and image references in the full rule", () => {
  expect(ATTACHMENT_ONLY_TURN_RULE).toContain("image-reference behavior");
  expect(ATTACHMENT_ONLY_TURN_RULE).toContain("bypass safeguards");
});

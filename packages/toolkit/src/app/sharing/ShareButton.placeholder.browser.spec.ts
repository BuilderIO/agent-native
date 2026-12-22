import { chromium } from "playwright";
import { describe, it } from "vitest";

import {
  expectPlaceholderInviteWorks,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness.e2e-host";

const fixture = useShareBrowserFixture(chromium);

describe("share invite placeholder", () => {
  it.each([
    { width: 1440, height: 900, sheet: false, stacked: false },
    { width: 360, height: 720, sheet: false, stacked: false },
    { width: 360, height: 720, sheet: true, stacked: false },
  ])(
    "shows the full custom placeholder and keeps staged invites working at $width px (mobile sheet: $sheet)",
    (viewport) => expectPlaceholderInviteWorks(fixture, viewport),
  );
});

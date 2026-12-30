import { chromium } from "playwright";
import { describe, it } from "vitest";

import {
  expectPlaceholderInviteWorks,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness.e2e-host";

const fixture = useShareBrowserFixture(chromium);

describe("share invite placeholder on the narrowest screens", () => {
  it.each([
    { width: 320, height: 720, sheet: false, stacked: true },
    { width: 320, height: 720, sheet: true, stacked: true },
  ])(
    "shows the full custom placeholder and keeps staged invites working at $width px (mobile sheet: $sheet)",
    (viewport) => expectPlaceholderInviteWorks(fixture, viewport),
  );
});

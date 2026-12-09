import { describe, expect, it } from "vitest";

import {
  CLIPS_FEATURE_FLAGS,
  CLIPS_HOSTED_FREE_CLIPS_FLAG,
  CLIPS_LEGACY_FEATURE_FLAGS,
  REWIND_PASSIVE_FIVE_FPS_FLAG,
} from "./feature-flags.js";

describe("Clips feature flags", () => {
  // oracle-change: first-run credits is no longer registered as a flag.
  it("registers hosted free Clips as default-off without legacy migration", () => {
    expect(CLIPS_HOSTED_FREE_CLIPS_FLAG).toMatchObject({
      key: "clips-hosted-free-clips",
      defaultValue: false,
    });
    expect(
      CLIPS_FEATURE_FLAGS.find(
        ({ key }) => key === CLIPS_HOSTED_FREE_CLIPS_FLAG.key,
      ),
    ).toEqual(CLIPS_HOSTED_FREE_CLIPS_FLAG);
    expect(
      CLIPS_LEGACY_FEATURE_FLAGS.some(
        ({ key }) => key === CLIPS_HOSTED_FREE_CLIPS_FLAG.key,
      ),
    ).toBe(false);
  });

  it("registers passive Rewind five fps as default-off without legacy migration", () => {
    expect(REWIND_PASSIVE_FIVE_FPS_FLAG).toMatchObject({
      key: "rewindPassiveFiveFps",
      defaultValue: false,
    });
    expect(
      CLIPS_FEATURE_FLAGS.find(
        ({ key }) => key === REWIND_PASSIVE_FIVE_FPS_FLAG.key,
      ),
    ).toEqual(REWIND_PASSIVE_FIVE_FPS_FLAG);
    expect(
      CLIPS_LEGACY_FEATURE_FLAGS.some(
        ({ key }) => key === REWIND_PASSIVE_FIVE_FPS_FLAG.key,
      ),
    ).toBe(false);
  });
});
